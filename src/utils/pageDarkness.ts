/**
 * 整页滚动驱动明暗插值引擎：
 * - 以 #featured 进入/离开视口的滚动位置为单一进度源 p ∈ [0, 1]。
 * - 避开浑浊中紫灰停留区：近白 #f7f7f4 → 清亮淡雾紫 #e3e0f2 → 深邃暮紫 #35325c → 深夜靛蓝 #1a1d32 → #0d111a。
 * - 前景切白阈值提至 L < 0.22，杜绝中紫底上出现黑字；药丸底色改为通透玻璃，彻底杜绝发灰胶囊与纯白跳出。
 */

type RGB = readonly [number, number, number];

interface ColorStop {
  p: number;
  rgb: RGB;
}

const BG_STOPS: readonly ColorStop[] = [
  { p: 0.0, rgb: [247, 247, 244] }, // #f7f7f4 近白
  { p: 0.24, rgb: [227, 224, 242] }, // #e3e0f2 清亮淡雾紫 (L ≈ 0.76)
  { p: 0.44, rgb: [53, 50, 92] }, // #35325c 深邃暮紫 (L ≈ 0.041)
  { p: 0.72, rgb: [26, 29, 50] }, // #1a1d32 深夜靛蓝
  { p: 1.0, rgb: [13, 17, 26] }, // #0d111a 精选暗夜
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

function srgbToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(rgb: RGB): number {
  return (
    0.2126 * srgbToLinear(rgb[0]) +
    0.7152 * srgbToLinear(rgb[1]) +
    0.0722 * srgbToLinear(rgb[2])
  );
}

export function rgbString(rgb: RGB): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

export function rgbaString(rgb: RGB, alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
}

export function interpolateBgRgb(p: number): RGB {
  const t = clamp01(p);
  for (let i = 0; i < BG_STOPS.length - 1; i++) {
    const cur = BG_STOPS[i];
    const next = BG_STOPS[i + 1];
    if (t <= next.p) {
      const local = (t - cur.p) / Math.max(0.0001, next.p - cur.p);
      return lerpRgb(cur.rgb, next.rgb, clamp01(local));
    }
  }
  return BG_STOPS[BG_STOPS.length - 1].rgb;
}

export interface PageThemeVars {
  p: number;
  bgRgb: RGB;
  luminance: number;
  isDark: boolean;
  bg: string;
  fg: string;
  muted: string;
  accent: string;
  border: string;
  navBg: string;
  pillBg: string;
  pillActiveBg: string;
  surface: string;
}

export function computePageTheme(rawP: number): PageThemeVars {
  const p = clamp01(rawP);
  const bgRgb = interpolateBgRgb(p);
  const L = relativeLuminance(bgRgb);
  // 提早切白（L < 0.22），确保中紫过渡区一律使用高对比纯白文字与通透暗玻璃药丸
  const isLight = L >= 0.22;

  const navAlpha = lerp(0.84, 0.80, p);

  if (isLight) {
    const fgMix = L > 0.72 ? 0 : clamp01((0.72 - L) / (0.72 - 0.22));
    const fgRgb = lerpRgb([22, 23, 31], [10, 11, 16], fgMix);

    const mutedMix = L > 0.76 ? 0 : clamp01((0.76 - L) / (0.76 - 0.22));
    const mutedRgb = lerpRgb([66, 70, 86], [24, 26, 38], mutedMix);

    const accentRgb = lerpRgb([67, 56, 202], [49, 46, 129], fgMix);
    const borderAlpha = 0.09 + (1 - L) * 0.06;

    return {
      p,
      bgRgb,
      luminance: L,
      isDark: false,
      bg: rgbString(bgRgb),
      fg: rgbString(fgRgb),
      muted: rgbString(mutedRgb),
      accent: rgbString(accentRgb),
      border: `rgba(22, 23, 31, ${Math.min(0.18, borderAlpha).toFixed(3)})`,
      navBg: rgbaString(bgRgb, navAlpha),
      pillBg: 'rgba(255, 255, 255, 0.72)',
      pillActiveBg: 'rgba(255, 255, 255, 0.94)',
      surface: 'rgba(255, 255, 255, 0.88)',
    };
  }

  // 深邃暮紫 → 深夜暗黑（L < 0.22）：通透白玻璃药丸 + 纯白/亮灰文字，绝不发灰脏
  const fgRgb: RGB = L < 0.05 ? [248, 250, 252] : [255, 255, 255];
  const mutedMix = L < 0.04 ? 0 : clamp01((L - 0.04) / (0.22 - 0.04));
  const mutedRgb = lerpRgb([219, 228, 240], [255, 255, 255], mutedMix);
  const accentRgb = lerpRgb([125, 211, 252], [224, 242, 254], mutedMix);

  return {
    p,
    bgRgb,
    luminance: L,
    isDark: true,
    bg: rgbString(bgRgb),
    fg: rgbString(fgRgb),
    muted: rgbString(mutedRgb),
    accent: rgbString(accentRgb),
    border: 'rgba(255, 255, 255, 0.16)',
    navBg: rgbaString(bgRgb, navAlpha),
    pillBg: 'rgba(255, 255, 255, 0.10)',
    pillActiveBg: 'rgba(255, 255, 255, 0.20)',
    surface: 'rgba(255, 255, 255, 0.08)',
  };
}

export function applyPageDarknessToRoot(rawP: number): PageThemeVars {
  const vars = computePageTheme(rawP);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.style.setProperty('--page-darkness', vars.p.toFixed(3));
    root.style.setProperty('--page-bg', vars.bg);
    root.style.setProperty('--page-fg', vars.fg);
    root.style.setProperty('--page-muted', vars.muted);
    root.style.setProperty('--page-accent', vars.accent);
    root.style.setProperty('--page-border', vars.border);
    root.style.setProperty('--page-nav-bg', vars.navBg);
    root.style.setProperty('--page-pill-bg', vars.pillBg);
    root.style.setProperty('--page-pill-active-bg', vars.pillActiveBg);
    root.style.setProperty('--page-surface', vars.surface);
    root.dataset.pageDarkness = vars.p.toFixed(3);
    root.dataset.pageScheme = vars.isDark ? 'dark' : 'light';
  }
  return vars;
}
