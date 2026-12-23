import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play } from 'lucide-react';
import { DOMAIN_META, projects, type ProjectItem } from '../../data/projects';
import { usePerfTier } from '../../hooks/usePerfTier';
import { ProjectPreviewGraphic } from '../ProjectPreviewGraphic';
import { SlidingNumber } from '../motion/SlidingNumber';

const TOTAL = projects.length;
const wrap = (n: number) => ((n % TOTAL) + TOTAL) % TOTAL;
const TOTAL_STR = String(TOTAL).padStart(2, '0');

const AUTO_INTERVAL_MS = 4700;
const MANUAL_HOLD_MS = 12000;

interface LaneState {
  active: number;
  moving: boolean;
}

interface SingleLaneProps {
  id: string;
  symbol: string;
  name: string;
  directionLabel: string;
  direction: 1 | -1;
  state: LaneState;
  pausedVisual: boolean;
  onAdvance: (step: 1 | -1) => void;
}

function renderCardVisual(project: ProjectItem) {
  return (
    <div className="moving-drift-inner h-full w-full">
      <ProjectPreviewGraphic
        kind={project.preview.kind}
        image={project.preview.image}
        alt={project.preview.alt}
        title={project.title}
        stockVariant={project.slug === 'stock-price-reveal' ? 'reveal' : 'kline'}
      />
    </div>
  );
}

function QueueLane({
  id,
  symbol,
  name,
  directionLabel,
  state,
  pausedVisual,
  onAdvance,
}: SingleLaneProps) {
  const slots = [
    { pos: 'pos-left' as const, index: wrap(state.active - 1), step: -1 as const },
    { pos: 'pos-center' as const, index: state.active, step: 0 as const },
    { pos: 'pos-right' as const, index: wrap(state.active + 1), step: 1 as const },
  ];
  const centerProject = projects[state.active];
  const centerDomain = DOMAIN_META[centerProject.domain].shortLabel;

  return (
    <article
      id={id}
      aria-label={`${name}, ${directionLabel}`}
      className={`moving-lane min-w-0 ${state.moving ? 'is-moving' : ''} ${
        pausedVisual ? 'moving-lane-paused' : ''
      }`}
    >
      <div
        className="mb-3 flex min-h-[38px] items-center justify-between gap-2 border-b pb-2.5"
        style={{ borderColor: 'var(--page-border)' }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center border-r pr-2 text-[12px] font-medium text-[#8a7bff]"
            style={{ borderColor: 'var(--page-border)' }}
          >
            {symbol}
          </span>
          <span
            className="truncate text-[13px] font-medium"
            style={{ color: 'var(--page-fg)' }}
          >
            {name}
          </span>
          <span
            className="hidden truncate text-[11px] sm:inline"
            style={{ color: 'var(--page-muted)' }}
          >
            {directionLabel}
          </span>
        </div>
        <span
          className="tabular-nums inline-flex shrink-0 items-baseline gap-1 text-[15px] font-medium tracking-tight"
          style={{ color: 'var(--page-fg)' }}
        >
          <SlidingNumber value={state.active + 1} padStart={2} />
          <span style={{ color: 'var(--page-muted)' }}>/ {TOTAL_STR}</span>
        </span>
      </div>

      {/* 纯净无叠字预览窗：稳定 key=slug 保留子树不销毁，CSS left/transform 真正丝滑过渡 */}
      <div className="moving-lane-window">
        {slots.map(({ pos, index, step }) => {
          const project = projects[index];
          const isCenter = pos === 'pos-center';

          return (
            <div
              key={project.slug}
              className={`moving-card ${pos} group bg-[#121520]`}
            >
              {renderCardVisual(project)}
              {isCenter ? (
                <Link
                  to={`/play/${project.slug}`}
                  className="absolute inset-0 z-10 block"
                  aria-label={`Open ${project.title}`}
                />
              ) : (
                <>
                  <div className="pointer-events-none absolute inset-0 bg-[#0b0e18]/26" />
                  <button
                    type="button"
                    onClick={() => onAdvance(step as 1 | -1)}
                    aria-label={`Advance to ${project.title}`}
                    className="absolute inset-0 z-10 block h-full w-full cursor-pointer border-0 bg-transparent p-0"
                  />
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* 外置编辑感图注栏（避免任何文字压在封面内建标题/图表上，随整页变色） */}
      <div className="mt-3 flex items-baseline justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <Link
            to={`/play/${centerProject.slug}`}
            className="block truncate text-[14.5px] font-medium tracking-tight transition-opacity hover:opacity-80"
            style={{ color: 'var(--page-fg)' }}
          >
            {centerProject.title}
          </Link>
          <span
            className="block truncate text-[11.5px]"
            style={{ color: 'var(--page-muted)' }}
          >
            {centerProject.subtitle}
          </span>
        </div>
        <span
          className="shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium"
          style={{
            backgroundColor: 'var(--page-pill-bg)',
            borderColor: 'var(--page-border)',
            color: 'var(--page-fg)',
          }}
        >
          {centerDomain}
        </span>
      </div>
    </article>
  );
}

/**
 * 全宽双列反向弧线队列（The moving index）：
 * - 轮换全部 6 件真实作品，两条序列反向推进并带克制弧线弹性停稳。
 * - 中央卡与下方图注均直达 `/play/:slug`；点击左右侧卡可手动推进并暂缓自动轮换。
 * - 支持悬停、焦点、后台、离屏与手动暂停；恢复时平缓继续、不连跳。
 */
export function MovingIndexRail() {
  const perfTier = usePerfTier();
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(true);
  const [paused, setPaused] = useState(false);
  const [hoverOrFocus, setHoverOrFocus] = useState(false);
  const [docHidden, setDocHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [holdUntil, setHoldUntil] = useState(0);

  const [laneA, setLaneA] = useState<LaneState>({ active: 1, moving: false });
  const [laneB, setLaneB] = useState<LaneState>({ active: wrap(4), moving: false });
  const busyARef = useRef(false);
  const busyBRef = useRef(false);
  const flipRef = useRef(false);
  const timersRef = useRef<Set<number>>(new Set());

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onVisibility = () => setDocHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (holdUntil <= Date.now()) return;
    const ms = Math.max(0, holdUntil - Date.now());
    const id = window.setTimeout(() => setHoldUntil(0), ms + 20);
    return () => window.clearTimeout(id);
  }, [holdUntil]);

  const holdAuto = useCallback(() => {
    setHoldUntil(Date.now() + MANUAL_HOLD_MS);
  }, []);

  const stepLaneA = useCallback(
    (step: 1 | -1) => {
      if (busyARef.current) return;
      busyARef.current = true;
      setLaneA((prev) => ({ active: wrap(prev.active + step), moving: true }));
      scheduleTimeout(() => {
        setLaneA((prev) => ({ ...prev, moving: false }));
        busyARef.current = false;
      }, 460);
    },
    [scheduleTimeout]
  );

  const stepLaneB = useCallback(
    (step: 1 | -1) => {
      if (busyBRef.current) return;
      busyBRef.current = true;
      setLaneB((prev) => ({ active: wrap(prev.active + step), moving: true }));
      scheduleTimeout(() => {
        setLaneB((prev) => ({ ...prev, moving: false }));
        busyBRef.current = false;
      }, 460);
    },
    [scheduleTimeout]
  );

  const inHold = holdUntil > Date.now();
  const canAuto = !paused && !hoverOrFocus && !docHidden && inView && !inHold;

  // 仅在真正需要自动轮换时挂载定时器，离屏/后台/悬停/手动暂停时零空转
  useEffect(() => {
    if (!canAuto) return;

    const intervalMs = perfTier >= 2 ? Math.round(AUTO_INTERVAL_MS * 1.4) : AUTO_INTERVAL_MS;
    let secondaryTimer = 0;

    const timer = window.setInterval(() => {
      if (!flipRef.current) {
        stepLaneA(1);
        secondaryTimer = window.setTimeout(() => {
          stepLaneB(-1);
        }, 420);
      } else {
        stepLaneB(-1);
        secondaryTimer = window.setTimeout(() => {
          stepLaneA(1);
        }, 420);
      }
      flipRef.current = !flipRef.current;
    }, intervalMs);

    return () => {
      window.clearInterval(timer);
      if (secondaryTimer) window.clearTimeout(secondaryTimer);
    };
  }, [canAuto, perfTier, stepLaneA, stepLaneB]);

  return (
    <div
      ref={sectionRef}
      data-moving-rail="ready"
      data-rail-paused={paused ? 'true' : 'false'}
      data-lane-a-slug={projects[laneA.active].slug}
      data-lane-b-slug={projects[laneB.active].slug}
      onPointerEnter={() => setHoverOrFocus(true)}
      onPointerLeave={() => setHoverOrFocus(false)}
      onFocusCapture={() => setHoverOrFocus(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setHoverOrFocus(false);
        }
      }}
      onTouchStart={holdAuto}
      className="hero-entry-rail page-container relative z-20 pb-2 pt-4 sm:pb-4"
    >
      <div
        className="mb-6 flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end sm:justify-between"
        style={{ borderColor: 'var(--page-border)' }}
      >
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2
            className="text-[clamp(24px,2.8vw,34px)] font-medium tracking-[-0.02em]"
            style={{ color: 'var(--page-fg)' }}
          >
            The moving index
          </h2>
          <p className="text-[13px]" style={{ color: 'var(--page-muted)' }}>
            Two sequences, passing in opposite directions.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <span
            className="tabular-nums text-[10.5px] font-medium tracking-[0.12em]"
            style={{ color: 'var(--page-muted)' }}
          >
            INDEX ·{' '}
            <span
              className="text-[17px] font-medium"
              style={{ color: 'var(--page-fg)' }}
            >
              {TOTAL_STR}
            </span>
            <span className="ml-2">真实作品</span>
          </span>

          <button
            type="button"
            aria-pressed={paused}
            onClick={() => setPaused((p) => !p)}
            className="btn-interactive inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[11.5px] font-medium shadow-[0_4px_14px_rgba(43,40,70,0.06)] hover:opacity-90"
            style={{
              backgroundColor: 'var(--page-pill-bg)',
              borderColor: 'var(--page-border)',
              color: 'var(--page-fg)',
            }}
          >
            {paused ? (
              <>
                <Play className="h-3 w-3 translate-x-[0.5px] fill-current" />
                <span>Resume motion</span>
              </>
            ) : (
              <>
                <Pause className="h-3 w-3 fill-current" />
                <span>Pause motion</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 底部卡片在桌面端压进过渡带 32px（translateY(32px)）形成前后景层，窄屏轻压 12px */}
      <div className="relative z-20 grid grid-cols-1 gap-8 translate-y-3 md:translate-y-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:items-start md:gap-10">
        <QueueLane
          id="laneA"
          symbol="I"
          name="Sequence one"
          directionLabel="Forward flow"
          direction={1}
          state={laneA}
          pausedVisual={!canAuto || perfTier >= 2}
          onAdvance={(step) => {
            holdAuto();
            stepLaneA(step);
          }}
        />
        <div className="md:mt-9">
          <QueueLane
            id="laneB"
            symbol="II"
            name="Sequence two"
            directionLabel="Reverse flow"
            direction={-1}
            state={laneB}
            pausedVisual={!canAuto || perfTier >= 2}
            onAdvance={(step) => {
              holdAuto();
              stepLaneB(step);
            }}
          />
        </div>
      </div>
    </div>
  );
}
