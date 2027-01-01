import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import {
  CUSTOM_HEIGHT_MAX,
  CUSTOM_HEIGHT_MIN,
  CUSTOM_WIDTH_MAX,
  CUSTOM_WIDTH_MIN,
  DEVICE_PRESETS,
  isKnownDeviceId,
  isValidCustomSize,
  type DeviceFamily,
  type DevicePreset,
} from '../lib/device-presets'
import { usePreferencesStore } from '../stores/preferences'

export { CUSTOM_HEIGHT_MAX, CUSTOM_HEIGHT_MIN, CUSTOM_WIDTH_MAX, CUSTOM_WIDTH_MIN, DEVICE_PRESETS }
export type { DeviceFamily, DevicePreset }

/** 机型选择与自定义宽高由偏好 store 驱动，刷新或重开浏览器后继续沿用。 */
export function useDevicePreview() {
  const preferences = usePreferencesStore()
  const { devicePresetId: activeId, customWidth, customHeight } = storeToRefs(preferences)

  const activePreset = computed(() => DEVICE_PRESETS.find((preset) => preset.id === activeId.value) ?? null)
  const isCustom = computed(() => activeId.value === 'custom')
  const deviceWidth = computed(() => (isCustom.value ? customWidth.value : (activePreset.value?.width ?? 390)))
  const deviceHeight = computed(() => (isCustom.value ? customHeight.value : (activePreset.value?.height ?? 844)))
  const currentLabel = computed(() => activePreset.value?.label ?? '自定义视口')
  const currentFamily = computed<DeviceFamily>(() => activePreset.value?.family ?? 'Custom')

  function selectPreset(id: string): void {
    if (isKnownDeviceId(id)) preferences.selectPreset(id)
  }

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
    setCustomSize: preferences.setCustomSize,
    isValidCustomSize,
  }
}
