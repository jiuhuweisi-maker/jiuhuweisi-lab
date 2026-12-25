import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Moon, RotateCcw, Sun, Volume2, VolumeX } from 'lucide-react';
import { usePerfTier } from '../../hooks/usePerfTier';
import { MonolithStackEngine } from './sceneEngine';
import { MonolithSoundEngine } from './soundEngine';
import type { GameSnapshot, StudioTheme } from './types';

const STORAGE_BEST = 'jiuhuweisi:monolith-stack:best';
const STORAGE_THEME = 'jiuhuweisi:monolith-stack:theme';
const STORAGE_MUTED = 'jiuhuweisi:monolith-stack:muted';

function readStoredBest(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_BEST);
    const n = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function readStoredTheme(): StudioTheme {
  try {
    return window.localStorage.getItem(STORAGE_THEME) === 'night' ? 'night' : 'studio';
  } catch {
    return 'studio';
  }
}

function readStoredMuted(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_MUTED) === '1';
  } catch {
    return false;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 隐私模式或空间不足时静默忽略 */
  }
}

export function MonolithStackGame() {
  const perfTier = usePerfTier();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MonolithStackEngine | null>(null);
  const soundRef = useRef<MonolithSoundEngine | null>(null);

  const [theme, setTheme] = useState<StudioTheme>(() => readStoredTheme());
  const [muted, setMuted] = useState<boolean>(() => readStoredMuted());
  const [webglError, setWebglError] = useState(false);

  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => ({
    phase: 'idle',
    score: 0,
    bestScore: readStoredBest(),
    combo: 0,
    maxCombo: 0,
    perfectTick: 0,
    expandedTick: 0,
    isNewBest: false,
    areaRatio: 1,
  }));

  // 跟踪拖拽旋转视角（仅结束态/待机态赏析）
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const phaseRef = useRef(snapshot.phase);
  phaseRef.current = snapshot.phase;

  // 持久化最高分
  useEffect(() => {
    if (snapshot.bestScore > 0) {
      writeStorage(STORAGE_BEST, String(snapshot.bestScore));
    }
  }, [snapshot.bestScore]);

  // 初始化音效与 3D 场景引擎（StrictMode 双挂载安全清理）
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const sound = new MonolithSoundEngine(readStoredMuted());
    soundRef.current = sound;

    let engine: MonolithStackEngine | null = null;
    try {
      engine = new MonolithStackEngine({
        container,
        theme: readStoredTheme(),
        perfTier,
        initialBestScore: readStoredBest(),
        onStateChange: (next) => setSnapshot(next),
        onSound: {
          drop: (ratio) => sound.playDrop(ratio),
          perfect: (combo) => sound.playPerfect(combo),
          expand: () => sound.playExpand(),
          gameOver: () => sound.playGameOver(),
        },
      });
      engineRef.current = engine;
      setWebglError(false);
    } catch {
      setWebglError(true);
      sound.dispose();
      soundRef.current = null;
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
      sound.dispose();
      soundRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 同步性能降级档位
  useEffect(() => {
    engineRef.current?.setPerfTier(perfTier);
  }, [perfTier]);

  // 同步光影主题
  useEffect(() => {
    engineRef.current?.setTheme(theme);
    writeStorage(STORAGE_THEME, theme);
  }, [theme]);

  // 同步静音偏好
  useEffect(() => {
    soundRef.current?.setMuted(muted);
    writeStorage(STORAGE_MUTED, muted ? '1' : '0');
  }, [muted]);

  const handleStart = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
    engineRef.current?.start();
  }, []);

  const handleRestart = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
    engineRef.current?.restart();
  }, []);

  const handleToggleTheme = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
    setTheme((prev) => (prev === 'studio' ? 'night' : 'studio'));
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (!next) {
        soundRef.current?.unlock();
        soundRef.current?.setMuted(false);
        soundRef.current?.playUiClick();
      }
      return next;
    });
  }, []);

  // 键盘快捷键：Space / Enter 开始或落子，R 重开，M 静音，T 切换光影
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space' || e.key === 'Enter') {
        if (target && target.tagName === 'BUTTON') return;
        e.preventDefault();
        soundRef.current?.unlock();
        if (phaseRef.current === 'idle') {
          engineRef.current?.start();
        } else if (phaseRef.current === 'playing') {
          engineRef.current?.drop();
        } else {
          engineRef.current?.restart();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (phaseRef.current !== 'idle') {
          e.preventDefault();
          handleRestart();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMute();
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        handleToggleTheme();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRestart, handleToggleMute, handleToggleTheme]);

  // 画布指针交互（与 HUD 独立 sibling 隔离，不会误触按钮）
  const onStagePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    soundRef.current?.unlock();
    if (phaseRef.current === 'playing') {
      engineRef.current?.drop();
      return;
    }
    dragRef.current = { active: true, lastX: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const onStagePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    dragRef.current.lastX = e.clientX;
    engineRef.current?.rotateInspect(dx);
  }, []);

  const onStagePointerUp = useCallback(() => {
    dragRef.current.active = false;
  }, []);

  const isNight = theme === 'night';
  const glassPill = isNight
    ? 'border-white/15 bg-white/10 text-slate-100 hover:bg-white/18'
    : 'border-black/[0.08] bg-white/75 text-[#1d1e26] hover:bg-white/95';

  const subtleText = isNight ? 'text-slate-300/80' : 'text-[#585b68]';

  if (webglError) {
    return (
      <section className="flex h-[68dvh] min-h-[460px] flex-col items-center justify-center rounded-[24px] border border-black/[0.08] bg-white p-8 text-center shadow-[var(--shadow-card)]">
        <h2 className="text-[20px] font-semibold text-[#1d1e26]">当前环境暂不支持 WebGL 3D 渲染</h2>
        <p className="mt-2 max-w-[42ch] text-[14px] text-[#585b68]">
          请尝试启用浏览器硬件加速，或更换新版 Chrome / Edge / Safari 浏览器访问。
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="静物叠塔 3D 游戏舞台"
      data-monolith-phase={snapshot.phase}
      data-monolith-theme={theme}
      className={`relative h-[62dvh] min-h-[430px] max-h-[780px] sm:h-[74dvh] sm:min-h-[520px] w-full overflow-hidden rounded-[24px] border transition-colors duration-300 ${
        isNight
          ? 'border-white/12 bg-[#0d1520] shadow-[0_24px_64px_rgba(4,8,16,0.45)]'
          : 'border-black/[0.08] bg-[#f4f3ef] shadow-[var(--shadow-card)]'
      }`}
    >
      {/* 独立 3D Canvas 交互层 */}
      <div
        ref={stageRef}
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUp={onStagePointerUp}
        onPointerCancel={onStagePointerUp}
        className={`absolute inset-0 touch-none select-none ${
          snapshot.phase === 'playing' ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* 顶部极简 HUD（pointer-events-none，仅按钮开启点击） */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-4 sm:p-6">
        {/* 左上：最高分 + 精准连击 */}
        <div className="flex flex-col items-start gap-2">
          <div
            className={`inline-flex items-baseline gap-2 rounded-full border px-3.5 py-1.5 backdrop-blur-md ${
              isNight
                ? 'border-white/12 bg-white/8 text-slate-200'
                : 'border-black/[0.07] bg-white/70 text-[#1d1e26]'
            }`}
          >
            <span className={`text-[11px] font-medium tracking-[0.06em] ${subtleText}`}>BEST</span>
            <span className="tabular-nums text-[14px] font-semibold">{snapshot.bestScore}</span>
          </div>

          <AnimatePresence>
            {snapshot.phase === 'playing' && snapshot.combo >= 2 && (
              <motion.div
                key={`combo-${snapshot.combo}`}
                initial={{ opacity: 0, y: -4, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.22, ease: [0, 0, 0.3, 1] }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold backdrop-blur-md ${
                  isNight
                    ? 'border-amber-200/30 bg-amber-300/15 text-amber-100'
                    : 'border-teal-700/20 bg-teal-600/10 text-teal-800'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                <span className="tabular-nums">精准 ×{snapshot.combo}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 正中：大号得分 + 精准脉冲提示 */}
        <div className="flex flex-col items-center">
          {snapshot.phase !== 'idle' && (
            <motion.div
              key={`score-${snapshot.score}`}
              initial={{ scale: 1.08, y: -2 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0.38, 0.9] }}
              data-monolith-score={snapshot.score}
              className={`tabular-nums text-[clamp(44px,6vw,64px)] font-medium leading-none tracking-[-0.03em] ${
                isNight ? 'text-white/95' : 'text-[#1d1e26]'
              }`}
            >
              {snapshot.score}
            </motion.div>
          )}

          <div className="mt-1.5 h-5">
            <AnimatePresence mode="wait">
              {snapshot.phase === 'playing' && snapshot.expandedTick > 0 && (
                <motion.span
                  key={`exp-${snapshot.expandedTick}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.32 }}
                  className={`inline-block text-[11.5px] font-semibold tracking-[0.08em] ${
                    isNight ? 'text-sky-200' : 'text-teal-700'
                  }`}
                >
                  共振延展
                </motion.span>
              )}
              {snapshot.phase === 'playing' &&
                snapshot.perfectTick > 0 &&
                snapshot.expandedTick === 0 && (
                  <motion.span
                    key={`perf-${snapshot.perfectTick}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 0.95, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.28 }}
                    className={`inline-block text-[11.5px] font-medium tracking-[0.1em] ${subtleText}`}
                  >
                    PERFECT
                  </motion.span>
                )}
            </AnimatePresence>
          </div>
        </div>

        {/* 右上：光影切换 / 静音 / 重开 */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleTheme}
            title={isNight ? '切换白昼棚拍（T）' : '切换暗夜展厅（T）'}
            aria-label={isNight ? '切换白昼棚拍光影' : '切换暗夜展厅光影'}
            className={`btn-interactive inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md ${glassPill}`}
          >
            {isNight ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-pressed={muted}
            title={muted ? '开启音效（M）' : '静音（M）'}
            aria-label={muted ? '开启音效' : '静音'}
            className={`btn-interactive inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md ${glassPill}`}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {snapshot.phase !== 'idle' && (
            <button
              type="button"
              onClick={handleRestart}
              title="重新开始（R）"
              aria-label="重新开始"
              className={`btn-interactive inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md ${glassPill}`}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 开始态：底部极简浮层（完整留白中央 3D 底座） */}
      <AnimatePresence>
        {snapshot.phase === 'idle' && (
          <motion.div
            key="idle-overlay"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.28, ease: [0, 0, 0.3, 1] }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center px-6 pb-8 text-center sm:pb-10"
          >
            <p
              className={`text-[11px] font-medium tracking-[0.16em] uppercase ${subtleText}`}
            >
              Monolith Stack
            </p>
            <h2
              className={`mt-1 text-[clamp(22px,3vw,28px)] font-semibold tracking-tight ${
                isNight ? 'text-white' : 'text-[#1d1e26]'
              }`}
            >
              静物叠塔
            </h2>
            <p className={`mt-1.5 text-[13px] ${subtleText}`}>
              点击画面或按空格落子 · 对齐触发精准吸附
            </p>

            <button
              type="button"
              onClick={handleStart}
              data-monolith-start="true"
              className={`btn-interactive pointer-events-auto mt-5 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full px-8 text-[14px] font-medium shadow-[0_10px_28px_rgba(0,0,0,0.16)] ${
                isNight
                  ? 'bg-white text-[#0d1520] hover:bg-slate-100'
                  : 'bg-[#1d1e26] text-white hover:bg-black'
              }`}
            >
              开始
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 游戏进行中的极轻底部提示 */}
      {snapshot.phase === 'playing' && snapshot.score === 0 && (
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-5 z-10 text-center text-[12px] tracking-[0.04em] ${subtleText}`}
        >
          轻触 / 点击 / 空格落子
        </div>
      )}

      {/* 结束态：底部居中磨砂浮卡（让上半屏完整露出整座 3D 塔身） */}
      <AnimatePresence>
        {snapshot.phase === 'gameover' && (
          <motion.div
            key="gameover-overlay"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.3, ease: [0, 0, 0.3, 1] }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center px-4 pb-6 sm:pb-8"
          >
            <div
              className={`pointer-events-auto w-full max-w-[360px] rounded-[22px] border p-5 text-center backdrop-blur-xl ${
                isNight
                  ? 'border-white/14 bg-[#0d1520]/78 text-white shadow-[0_20px_48px_rgba(0,0,0,0.5)]'
                  : 'border-black/[0.08] bg-white/82 text-[#1d1e26] shadow-[0_18px_42px_rgba(29,30,38,0.12)]'
              }`}
            >
              {snapshot.isNewBest && (
                <span
                  className={`mb-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isNight
                      ? 'bg-amber-300/20 text-amber-200'
                      : 'bg-teal-600/12 text-teal-800'
                  }`}
                >
                  新纪录
                </span>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <p className={`text-[11px] ${subtleText}`}>层数</p>
                  <p className="tabular-nums mt-0.5 text-[24px] font-semibold tracking-tight">
                    {snapshot.score}
                  </p>
                </div>
                <div>
                  <p className={`text-[11px] ${subtleText}`}>最高</p>
                  <p className="tabular-nums mt-0.5 text-[24px] font-semibold tracking-tight">
                    {snapshot.bestScore}
                  </p>
                </div>
                <div>
                  <p className={`text-[11px] ${subtleText}`}>最高连击</p>
                  <p className="tabular-nums mt-0.5 text-[24px] font-semibold tracking-tight">
                    {snapshot.maxCombo}
                  </p>
                </div>
              </div>

              <p className={`mt-2.5 text-[11.5px] ${subtleText}`}>
                左右拖拽可旋转欣赏塔身
              </p>

              <button
                type="button"
                onClick={handleRestart}
                data-monolith-restart="true"
                className={`btn-interactive mt-4 inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[13.5px] font-medium ${
                  isNight
                    ? 'bg-white text-[#0d1520] hover:bg-slate-100'
                    : 'bg-[#1d1e26] text-white hover:bg-black'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>再来一局</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export default MonolithStackGame;
