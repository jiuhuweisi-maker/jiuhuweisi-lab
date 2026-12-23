/**
 * 统一动效降级开关（当前按用户要求显式忽略系统 `prefers-reduced-motion`）。
 * 保留单点函数，后续如需新增站内手动开关，只需在此处接状态即可。
 */
export function useReducedMotionPref(): boolean {
  return false;
}
