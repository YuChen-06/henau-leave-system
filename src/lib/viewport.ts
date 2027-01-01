/** 窄屏或触屏窄视口自动进入无壳全屏模式。 */
export function computeAutoFullscreen(): boolean {
  if (typeof window === 'undefined') return false
  const narrow = window.innerWidth < 900
  const touchDevice = window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 1100
  return narrow || touchDevice
}
