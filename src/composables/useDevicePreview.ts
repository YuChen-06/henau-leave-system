import { computed, ref } from 'vue'

export type DeviceFamily = 'iOS' | 'Android' | 'Custom'

export interface DevicePreset {
  id: string
  label: string
  width: number
  height: number
  family: DeviceFamily
  note: string
}

export const DEVICE_PRESETS: DevicePreset[] = [
  { id: 'iphone-se', label: 'iPhone SE', width: 375, height: 667, family: 'iOS', note: '标准小屏' },
  { id: 'iphone-13-mini', label: 'iPhone 13 mini', width: 375, height: 812, family: 'iOS', note: '紧凑小屏' },
  { id: 'iphone-390', label: 'iPhone 14 / 15 / 16', width: 390, height: 844, family: 'iOS', note: '主流 iOS' },
  { id: 'iphone-393', label: 'iPhone 15 / 16 Pro', width: 393, height: 852, family: 'iOS', note: 'Pro 主流' },
  { id: 'iphone-402', label: 'iPhone 16 Pro', width: 402, height: 874, family: 'iOS', note: '大屏 Pro' },
  { id: 'iphone-430', label: 'iPhone 15 / 16 Plus', width: 430, height: 932, family: 'iOS', note: 'Plus 大屏' },
  { id: 'iphone-16-pro-max', label: 'iPhone 16 Pro Max', width: 440, height: 956, family: 'iOS', note: 'Pro Max' },
  { id: 'android-360-780', label: 'Android 小屏', width: 360, height: 780, family: 'Android', note: '紧凑 Android' },
  { id: 'android-360', label: 'Android 常规', width: 360, height: 800, family: 'Android', note: '常见 360 宽' },
  { id: 'android-384', label: '小米 / 荣耀', width: 384, height: 854, family: 'Android', note: '常见小米 / 荣耀' },
  { id: 'android-393-873', label: '小米 / 荣耀大屏', width: 393, height: 873, family: 'Android', note: '393 宽' },
  { id: 'android-390', label: '华为 / 主流中屏', width: 390, height: 844, family: 'Android', note: '390 宽' },
  { id: 'android-412', label: 'Pixel / 大屏 Android', width: 412, height: 915, family: 'Android', note: 'Pixel 主流' },
  { id: 'android-428', label: '大屏旗舰', width: 428, height: 926, family: 'Android', note: '428 宽' },
]

export const CUSTOM_WIDTH_MIN = 280
export const CUSTOM_WIDTH_MAX = 1200
export const CUSTOM_HEIGHT_MIN = 480
export const CUSTOM_HEIGHT_MAX = 1600

const activeId = ref('iphone-390')
const customWidth = ref(390)
const customHeight = ref(844)

const activePreset = computed(() => DEVICE_PRESETS.find((preset) => preset.id === activeId.value) ?? null)
const isCustom = computed(() => activeId.value === 'custom')
const deviceWidth = computed(() => (isCustom.value ? customWidth.value : (activePreset.value?.width ?? 390)))
const deviceHeight = computed(() => (isCustom.value ? customHeight.value : (activePreset.value?.height ?? 844)))
const currentLabel = computed(() => activePreset.value?.label ?? '自定义视口')
const currentFamily = computed<DeviceFamily>(() => activePreset.value?.family ?? 'Custom')

function selectPreset(id: string): void {
  if (DEVICE_PRESETS.some((preset) => preset.id === id)) activeId.value = id
}

function isValidCustomSize(width: number, height: number): boolean {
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

function setCustomSize(width: number, height: number): boolean {
  if (!isValidCustomSize(width, height)) return false
  customWidth.value = width
  customHeight.value = height
  activeId.value = 'custom'
  return true
}

/** 桌面工作台的机型预设是模块级共享状态，切换后立即驱动外壳尺寸。 */
export function useDevicePreview() {
  return {
    presets: DEVICE_PRESETS,
    activeId,
    activePreset,
    customWidth,
    customHeight,
    isCustom,
    deviceWidth,
    deviceHeight,
    currentLabel,
    currentFamily,
    selectPreset,
    setCustomSize,
    isValidCustomSize,
  }
}
