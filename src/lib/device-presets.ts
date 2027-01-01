export type DeviceFamily = 'iOS' | 'Android' | 'Custom'

export interface DevicePreset {
  id: string
  label: string
  width: number
  height: number
  family: DeviceFamily
  note: string
}

/**
 * 标称逻辑屏幕尺寸（竖屏）。数据取自 Playwright 1.66 自带设备描述符的 screen / viewport，
 * 不使用带浏览器地址栏扣除后的 viewport 高度；通用 Android 预设作为补充。
 */
export const DEVICE_PRESETS: DevicePreset[] = [
  { id: 'iphone-se', label: 'iPhone SE (3rd gen)', width: 375, height: 667, family: 'iOS', note: '标准小屏' },
  { id: 'iphone-13-mini', label: 'iPhone 13 mini', width: 375, height: 812, family: 'iOS', note: '紧凑小屏' },
  { id: 'iphone-390', label: 'iPhone 14 / 15 / 16', width: 390, height: 844, family: 'iOS', note: '主流 iOS' },
  { id: 'iphone-393', label: 'iPhone 15 / 16 Pro', width: 393, height: 852, family: 'iOS', note: 'Pro 主流' },
  { id: 'iphone-402', label: 'iPhone 16 Pro', width: 402, height: 874, family: 'iOS', note: '大屏 Pro' },
  { id: 'iphone-414', label: 'iPhone 11 / XR', width: 414, height: 896, family: 'iOS', note: 'LCD 全面屏' },
  { id: 'iphone-air', label: 'iPhone Air', width: 420, height: 912, family: 'iOS', note: '轻薄大屏' },
  { id: 'iphone-14-plus', label: 'iPhone 14 Plus', width: 428, height: 926, family: 'iOS', note: 'Plus 大屏' },
  { id: 'iphone-430', label: 'iPhone 15 / 16 Plus', width: 430, height: 932, family: 'iOS', note: 'Plus 主流' },
  { id: 'iphone-16-pro-max', label: 'iPhone 16 Pro Max', width: 440, height: 956, family: 'iOS', note: 'Pro Max' },
  { id: 'galaxy-s8', label: 'Galaxy S8', width: 360, height: 740, family: 'Android', note: '经典小屏' },
  { id: 'galaxy-s24', label: 'Galaxy S24', width: 360, height: 780, family: 'Android', note: '小屏旗舰' },
  { id: 'android-360', label: 'Android 常规', width: 360, height: 800, family: 'Android', note: '常见 360 宽' },
  { id: 'pixel-9', label: 'Pixel 9', width: 360, height: 808, family: 'Android', note: 'Pixel 小屏' },
  { id: 'galaxy-fold7-cover', label: 'Galaxy Z Fold 7 外屏', width: 360, height: 840, family: 'Android', note: '折叠屏外屏' },
  { id: 'galaxy-z-flip6', label: 'Galaxy Z Flip 6', width: 360, height: 880, family: 'Android', note: '竖向折叠' },
  { id: 'android-384', label: 'Android 384 宽', width: 384, height: 854, family: 'Android', note: '中屏通用' },
  { id: 'pixel-5', label: 'Pixel 5', width: 393, height: 851, family: 'Android', note: 'Pixel 中屏' },
  { id: 'android-412', label: 'Pixel 6 / 7 / 8', width: 412, height: 915, family: 'Android', note: 'Pixel 主流' },
  { id: 'pixel-9-pro', label: 'Pixel 9 Pro', width: 427, height: 952, family: 'Android', note: 'Pixel 大屏' },
  { id: 'pixel-8-pro', label: 'Pixel 8 / 9 Pro XL', width: 448, height: 997, family: 'Android', note: 'Pixel 超大屏' },
  { id: 'galaxy-flip7-cover', label: 'Galaxy Z Flip 7 外屏', width: 474, height: 524, family: 'Android', note: '折叠屏方形外屏' },
  { id: 'galaxy-a55', label: 'Galaxy A55', width: 480, height: 1040, family: 'Android', note: '大屏 Galaxy' },
  { id: 'galaxy-fold6-cover', label: 'Galaxy Z Fold 6 外屏', width: 484, height: 1188, family: 'Android', note: '折叠屏外屏' },
]

export const CUSTOM_WIDTH_MIN = 280
export const CUSTOM_WIDTH_MAX = 1200
export const CUSTOM_HEIGHT_MIN = 480
export const CUSTOM_HEIGHT_MAX = 1600
export const DEFAULT_DEVICE_ID = 'iphone-390'
export const DEFAULT_CUSTOM_WIDTH = 390
export const DEFAULT_CUSTOM_HEIGHT = 844

export function isKnownDeviceId(id: string): boolean {
  return id === 'custom' || DEVICE_PRESETS.some((preset) => preset.id === id)
}

export function isValidCustomSize(width: number, height: number): boolean {
  return (
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width >= CUSTOM_WIDTH_MIN &&
    width <= CUSTOM_WIDTH_MAX &&
    height >= CUSTOM_HEIGHT_MIN &&
    height <= CUSTOM_HEIGHT_MAX
  )
}
