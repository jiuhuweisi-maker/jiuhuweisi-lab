import type { PerfTier } from '../../utils/perfTier';

export type GamePhase = 'idle' | 'playing' | 'gameover';

export type StudioTheme = 'studio' | 'night';

export type SlideAxis = 'x' | 'z';

export interface GameSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  combo: number;
  maxCombo: number;
  /** 最近一次落子是否触发精准吸附（用于短促脉冲提示，附带递增序号便于前端重播动效） */
  perfectTick: number;
  /** 最近一次精准吸附是否同时触发共振延展 */
  expandedTick: number;
  isNewBest: boolean;
  /** 当前顶层剩余面积相对于初始底盘的比例（0..1），用于极简手感反馈 */
  areaRatio: number;
}

export interface MonolithEngineOptions {
  container: HTMLElement;
  theme: StudioTheme;
  perfTier: PerfTier;
  initialBestScore: number;
  onStateChange: (snapshot: GameSnapshot) => void;
  onSound?: {
    drop: (areaRatio: number) => void;
    perfect: (combo: number) => void;
    expand: () => void;
    gameOver: () => void;
  };
}
