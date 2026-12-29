import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import type { ReactNode } from 'react';

export interface StageBorderBeamProps {
  children: ReactNode;
  theme?: 'dark' | 'light';
  accentTheme?: 'neon' | 'akina' | 'tavern' | 'demon' | 'stock' | 'sim';
  active?: boolean;
  hovered?: boolean;
  radiusClass?: string;
  className?: string;
}

/**
 * 轻量低强度细边缘单向绕边流光（替代有 React 19 `setState` 依赖循环的 border-beam 1.4.1）：
 * - 零 useEffect、零动态 <style> 注入、纯 CSS @property + conic-gradient mask。
 * - 默认强度约 0.35，一圈 7s，颜色可随当前头图主题切换，离屏/后台自动暂停。
 */
export function StageBorderBeam({
  children,
  theme = 'dark',
  accentTheme,
  active = true,
  hovered = false,
  radiusClass = 'rounded-[26px]',
  className = '',
}: StageBorderBeamProps) {
  const reduced = useReducedMotionPref();
  const showBeam = !reduced;
  const beamVariantClass = accentTheme
    ? `stage-beam-${accentTheme}`
    : theme === 'dark'
      ? 'stage-beam-dark'
      : 'stage-beam-light';

  return (
    <div
      data-beam="stage-css"
      data-beam-theme={accentTheme || theme}
      data-beam-active={active && showBeam ? 'true' : 'false'}
      data-beam-hovered={hovered ? 'true' : 'false'}
      className={`relative ${radiusClass} ${className}`}
    >
      {children}
      {showBeam && (
        <span
          aria-hidden="true"
          className={`stage-beam-ring pointer-events-none absolute -inset-[1px] z-20 ${radiusClass} ${beamVariantClass}`}
        />
      )}
    </div>
  );
}
