/**
 * 全站三档硬件预判 + FPS 自适应性能降级引擎（单点状态源）：
 * - Tier 0（完整动效）：桌面常规/高配设备默认档，100% 保留完整动效 1C。
 * - Tier 1（轻量档）：低核数/低内存/省流量/窄屏起手档，或连续 2 秒 avgDt > 24ms / 单秒长帧 >= 6 触发；
 *   粒子减半去尾迹、Canvas dpr<=1.25、流光暂停变形并减半模糊、关鼠标聚光 rAF、迷你走势限帧 24fps。
 * - Tier 2（流畅优先档）：Tier 1 下连续 2 秒 avgDt > 32ms 触发；
 *   粒子静帧停 rAF、暂停 BorderBeam 旋转、关闭 3D 倾斜视差、停队列待机漂浮。
 * - 迟滞恢复 + 防乒乓熔断：每次降级后锁定 8s，之后连续 4s avgDt < 18.5ms 且无长帧逐级升回一档；
 *   单会话若出现 >= 2 次「降级→恢复→再降级」，锁定当前档位不再自动升级。
 */

export type PerfTier = 0 | 1 | 2;

export type PerfReason =
  | 'default'
  | 'hardware-compact'
  | 'fps-degrade'
  | 'fps-recover'
  | 'oscillation-lock'
  | 'manual';

export interface PerfTierSnapshot {
  tier: PerfTier;
  reason: PerfReason;
  avgFrameMs: number;
  locked: boolean;
}

type Listener = (snap: PerfTierSnapshot) => void;

const WARMUP_MS = 1500;
const WINDOW_MS = 1000;
const LONG_FRAME_MS = 34;
const DEGRADE_T0_AVG_MS = 24;
const DEGRADE_T1_AVG_MS = 32;
const DEGRADE_LONG_FRAMES = 6;
const RECOVER_HOLD_MS = 8000;
const RECOVER_AVG_MS = 18.5;
const RECOVER_GOOD_WINDOWS = 4;
const MAX_OSCILLATIONS = 2;

function detectInitialHardwareTier(): { tier: PerfTier; reason: PerfReason } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { tier: 0, reason: 'default' };
  }
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 8;
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8;
  const saveData = Boolean(nav.connection?.saveData);
  const compactViewport = window.innerWidth < 768;

  if (saveData || cores <= 4 || mem <= 4 || compactViewport) {
    return { tier: 1, reason: 'hardware-compact' };
  }
  return { tier: 0, reason: 'default' };
}

const initial = detectInitialHardwareTier();
let currentTier: PerfTier = initial.tier;
let currentReason: PerfReason = initial.reason;
let currentAvgMs = 16.7;
let locked = false;
let manualOverride: PerfTier | null = null;

// 监控状态
const listeners = new Set<Listener>();
let rafId = 0;
let monitoring = false;
let startedAt = 0;
let lastFrameTs = 0;
let winStartTs = 0;
let winDtSum = 0;
let winFrames = 0;
let winLongFrames = 0;
let badStreak = 0;
let goodStreak = 0;
let lastDegradeTs = 0;
let hasRecoveredOnce = false;
let oscillationCount = 0;

function syncRootDataset() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.perfTier = String(currentTier);
  root.dataset.perfReason = currentReason;
  root.dataset.perfAvgMs = currentAvgMs.toFixed(1);
  root.dataset.perfLocked = locked ? 'true' : 'false';
}

function getSnapshot(): PerfTierSnapshot {
  return {
    tier: currentTier,
    reason: currentReason,
    avgFrameMs: currentAvgMs,
    locked,
  };
}

function emit() {
  syncRootDataset();
  const snap = getSnapshot();
  for (const fn of listeners) {
    fn(snap);
  }
}

function applyTransition(nextTier: PerfTier, reason: PerfReason, now: number) {
  if (nextTier === currentTier && reason === currentReason) return;
  const isDegrade = nextTier > currentTier;
  const isRecover = nextTier < currentTier;

  if (isDegrade) {
    lastDegradeTs = now;
    if (hasRecoveredOnce) {
      oscillationCount += 1;
      if (oscillationCount >= MAX_OSCILLATIONS) {
        locked = true;
        reason = 'oscillation-lock';
      }
    }
  } else if (isRecover) {
    hasRecoveredOnce = true;
  }

  currentTier = nextTier;
  currentReason = reason;
  badStreak = 0;
  goodStreak = 0;
  emit();
}

/**
 * 供内部帧循环与自动化测试注入单帧样本（单位 ms）
 */
export function feedPerfFrameSample(dtMs: number, nowMs = performance.now()): void {
  if (manualOverride !== null) return;
  if (!Number.isFinite(dtMs) || dtMs <= 0 || dtMs > 120) return;

  if (winStartTs === 0) winStartTs = nowMs;
  winDtSum += dtMs;
  winFrames += 1;
  if (dtMs > LONG_FRAME_MS) {
    winLongFrames += 1;
  }

  if (nowMs - winStartTs < WINDOW_MS) return;

  const avg = winFrames > 0 ? winDtSum / winFrames : 16.7;
  currentAvgMs = avg;
  const longCount = winLongFrames;

  winStartTs = nowMs;
  winDtSum = 0;
  winFrames = 0;
  winLongFrames = 0;

  if (typeof document !== 'undefined') {
    document.documentElement.dataset.perfAvgMs = currentAvgMs.toFixed(1);
  }

  // 降级判定
  const isBadForT0 = currentTier === 0 && (avg > DEGRADE_T0_AVG_MS || longCount >= DEGRADE_LONG_FRAMES);
  const isBadForT1 = currentTier === 1 && (avg > DEGRADE_T1_AVG_MS || longCount >= DEGRADE_LONG_FRAMES + 2);

  if (isBadForT0 || isBadForT1) {
    badStreak += 1;
    goodStreak = 0;
    if (badStreak >= 2) {
      const next = (currentTier + 1) as PerfTier;
      applyTransition(next, 'fps-degrade', nowMs);
    }
    return;
  }

  badStreak = 0;

  // 迟滞恢复判定
  if (!locked && currentTier > 0 && nowMs - lastDegradeTs >= RECOVER_HOLD_MS) {
    if (avg < RECOVER_AVG_MS && longCount === 0) {
      goodStreak += 1;
      if (goodStreak >= RECOVER_GOOD_WINDOWS) {
        const next = (currentTier - 1) as PerfTier;
        applyTransition(next, 'fps-recover', nowMs);
      }
    } else {
      goodStreak = 0;
    }
  }
}

function resetWindow(now: number) {
  lastFrameTs = now;
  winStartTs = now;
  winDtSum = 0;
  winFrames = 0;
  winLongFrames = 0;
}

function tick(now: number) {
  if (!monitoring) return;
  if (typeof document !== 'undefined' && document.hidden) {
    resetWindow(now);
    rafId = 0;
    return;
  }

  const dt = lastFrameTs > 0 ? now - lastFrameTs : 16.7;
  lastFrameTs = now;

  if (now - startedAt >= WARMUP_MS) {
    feedPerfFrameSample(dt, now);
  }

  rafId = requestAnimationFrame(tick);
}

function onVisibilityChange() {
  if (typeof document === 'undefined') return;
  if (document.hidden) {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  } else if (monitoring && !rafId) {
    const now = performance.now();
    resetWindow(now);
    rafId = requestAnimationFrame(tick);
  }
}

function startMonitor() {
  if (monitoring || typeof window === 'undefined') return;
  monitoring = true;
  const now = performance.now();
  startedAt = now;
  resetWindow(now);
  syncRootDataset();
  document.addEventListener('visibilitychange', onVisibilityChange);
  if (!document.hidden) {
    rafId = requestAnimationFrame(tick);
  }
}

function stopMonitor() {
  if (!monitoring || typeof window === 'undefined') return;
  monitoring = false;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  document.removeEventListener('visibilitychange', onVisibilityChange);
}

export function getPerfTierSnapshot(): PerfTierSnapshot {
  syncRootDataset();
  return getSnapshot();
}

export function subscribePerfTier(listener: Listener): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    startMonitor();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stopMonitor();
    }
  };
}

/**
 * 供手动切换或实测验证的控制器（挂载到 window.__perfTierCtl 便于 DevTools / Playwright 验收）
 */
export function setManualPerfTier(tier: PerfTier | null): void {
  manualOverride = tier;
  if (tier === null) {
    const hw = detectInitialHardwareTier();
    currentTier = hw.tier;
    currentReason = hw.reason;
    locked = false;
    oscillationCount = 0;
    hasRecoveredOnce = false;
    badStreak = 0;
    goodStreak = 0;
    emit();
  } else {
    currentTier = tier;
    currentReason = 'manual';
    emit();
  }
}

if (typeof window !== 'undefined') {
  syncRootDataset();
  (window as unknown as Record<string, unknown>).__perfTierCtl = {
    get: getPerfTierSnapshot,
    setManual: setManualPerfTier,
    feedSample: feedPerfFrameSample,
  };
}
