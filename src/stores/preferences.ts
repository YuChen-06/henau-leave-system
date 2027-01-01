import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import {
  CUSTOM_HEIGHT_MAX,
  CUSTOM_HEIGHT_MIN,
  CUSTOM_WIDTH_MAX,
  CUSTOM_WIDTH_MIN,
  DEFAULT_CUSTOM_HEIGHT,
  DEFAULT_CUSTOM_WIDTH,
  DEFAULT_DEVICE_ID,
  isKnownDeviceId,
  isValidCustomSize,
} from '../lib/device-presets'
import {
  clearPreferenceCookies,
  isExportFormat,
  readPreferenceCookie,
  readPreferenceRecord,
  removePreferenceRecord,
  writePreferenceCookie,
  writePreferenceRecord,
  type ExportFormat,
} from '../lib/browser-preferences'

export const EXPORT_FORMATS: ExportFormat[] = ['png', 'jpeg', 'webp']
export const EXPORT_RATIOS = [1, 2, 3] as const

function intInRange(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback
}

function formatOrNull(value: unknown): ExportFormat | null {
  return isExportFormat(value) ? value : null
}

function stringsOrEmpty(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(new Set(value.filter((item): item is string => typeof item === 'string' && item.length > 0)))
}

export const usePreferencesStore = defineStore('preferences', () => {
  const stored = readPreferenceRecord() ?? {}
  const storedDevice = stored.devicePresetId
  const cookieDevice = readPreferenceCookie('devicePresetId')
  const initialDevice =
    typeof storedDevice === 'string' && isKnownDeviceId(storedDevice)
      ? storedDevice
      : cookieDevice && isKnownDeviceId(cookieDevice)
        ? cookieDevice
        : DEFAULT_DEVICE_ID
  const initialFormat = formatOrNull(stored.exportFormat) ?? formatOrNull(readPreferenceCookie('exportFormat')) ?? 'png'

  const devicePresetId = ref(initialDevice)
  const customWidth = ref(intInRange(stored.customWidth, DEFAULT_CUSTOM_WIDTH, CUSTOM_WIDTH_MIN, CUSTOM_WIDTH_MAX))
  const customHeight = ref(intInRange(stored.customHeight, DEFAULT_CUSTOM_HEIGHT, CUSTOM_HEIGHT_MIN, CUSTOM_HEIGHT_MAX))
  const exportFormat = ref<ExportFormat>(initialFormat)
  const exportRatio = ref(intInRange(stored.exportRatio, 2, 1, 3))
  const exportFullPage = ref(typeof stored.exportFullPage === 'boolean' ? stored.exportFullPage : false)
  const showRecordsDot = ref(stored.showRecordsDot === true)
  const expandedRecordIds = ref<string[]>(stringsOrEmpty(stored.expandedRecordIds))
  const activeRecordId = ref(typeof stored.activeRecordId === 'string' ? stored.activeRecordId : '')
  const recordsPage = ref(intInRange(stored.recordsPage, 1, 1, 100_000))

  let resetting = false

  function persist(): void {
    if (resetting) return
    writePreferenceRecord({
      version: 1,
      devicePresetId: devicePresetId.value,
      customWidth: customWidth.value,
      customHeight: customHeight.value,
      exportFormat: exportFormat.value,
      exportRatio: exportRatio.value,
      exportFullPage: exportFullPage.value,
      showRecordsDot: showRecordsDot.value,
      expandedRecordIds: expandedRecordIds.value,
      activeRecordId: activeRecordId.value,
      recordsPage: recordsPage.value,
    })
    writePreferenceCookie('devicePresetId', devicePresetId.value)
    writePreferenceCookie('exportFormat', exportFormat.value)
  }

  // 只有 Cookie 回退成功、localStorage 缺失时，立刻回写 localStorage，保持两个存储同步。
  if (Object.keys(stored).length === 0 && (cookieDevice || readPreferenceCookie('exportFormat'))) persist()

  watch(
    [devicePresetId, customWidth, customHeight, exportFormat, exportRatio, exportFullPage, showRecordsDot, expandedRecordIds, activeRecordId, recordsPage],
    persist,
    { deep: true, flush: 'sync' },
  )

  function selectPreset(id: string): void {
    if (isKnownDeviceId(id)) devicePresetId.value = id
  }

  function setCustomSize(width: number, height: number): boolean {
    if (!isValidCustomSize(width, height)) return false
    customWidth.value = width
    customHeight.value = height
    devicePresetId.value = 'custom'
    return true
  }

  function setExportFormat(value: ExportFormat): void {
    if (isExportFormat(value)) exportFormat.value = value
  }

  function setRecordExpanded(id: string, expanded: boolean): void {
    if (!id) return
    const next = expanded ? Array.from(new Set([...expandedRecordIds.value, id])) : expandedRecordIds.value.filter((item) => item !== id)
    if (next.length !== expandedRecordIds.value.length || next.some((item, index) => item !== expandedRecordIds.value[index])) {
      expandedRecordIds.value = next
    }
  }

  function isRecordExpanded(id: string): boolean {
    return expandedRecordIds.value.includes(id)
  }

  function setActiveRecordId(id: string): void {
    activeRecordId.value = id
  }

  function setRecordsPage(page: number): void {
    if (Number.isInteger(page) && page >= 1) recordsPage.value = page
  }

  function resetAll(): void {
    resetting = true
    try {
      devicePresetId.value = DEFAULT_DEVICE_ID
      customWidth.value = DEFAULT_CUSTOM_WIDTH
      customHeight.value = DEFAULT_CUSTOM_HEIGHT
      exportFormat.value = 'png'
      exportRatio.value = 2
      exportFullPage.value = false
      showRecordsDot.value = false
      expandedRecordIds.value = []
      activeRecordId.value = ''
      recordsPage.value = 1
    } finally {
      resetting = false
    }
    removePreferenceRecord()
    clearPreferenceCookies()
  }

  return {
    devicePresetId,
    customWidth,
    customHeight,
    exportFormat,
    exportRatio,
    exportFullPage,
    showRecordsDot,
    expandedRecordIds,
    activeRecordId,
    recordsPage,
    selectPreset,
    setCustomSize,
    setExportFormat,
    setRecordExpanded,
    isRecordExpanded,
    setActiveRecordId,
    setRecordsPage,
    resetAll,
  }
})
