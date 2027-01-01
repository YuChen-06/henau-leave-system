import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import {
  COOKIE_MAX_AGE_SECONDS,
  PREF_STORAGE_KEY,
  clearPreferenceCookies,
  isExportFormat,
  isThemeMode,
  readPreferenceCookie,
  readPreferenceRecord,
  removePreferenceRecord,
  writePreferenceCookie,
  writePreferenceRecord,
} from '../../src/lib/browser-preferences'
import {
  DEFAULT_CUSTOM_HEIGHT,
  DEFAULT_CUSTOM_WIDTH,
  DEFAULT_DEVICE_ID,
  DEVICE_PRESETS,
  isKnownDeviceId,
  isValidCustomSize,
} from '../../src/lib/device-presets'
import { usePreferencesStore } from '../../src/stores/preferences'

class MemoryStorage {
  private data = new Map<string, string>()
  failRead = false
  failWrite = false

  getItem(key: string): string | null {
    if (this.failRead) throw new Error('read blocked')
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    if (this.failWrite) throw new Error('quota exceeded')
    this.data.set(key, String(value))
  }
  removeItem(key: string): void {
    this.data.delete(key)
  }
  clear(): void {
    this.data.clear()
  }
  keys(): string[] {
    return Array.from(this.data.keys())
  }
}

let jar: Map<string, string>
let lastCookieWrite: string
let cookieBlocked: boolean

function installBrowserMocks(): void {
  const storage = new MemoryStorage()
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })
  Object.defineProperty(globalThis, 'document', {
    value: {
      get cookie(): string {
        if (cookieBlocked) throw new Error('cookie blocked')
        return Array.from(jar.entries())
          .map(([name, value]) => `${name}=${value}`)
          .join('; ')
      },
      set cookie(raw: string) {
        if (cookieBlocked) throw new Error('cookie blocked')
        lastCookieWrite = raw
        const [pair, ...attributes] = raw.split(';').map((part) => part.trim())
        const index = pair.indexOf('=')
        if (index < 0) return
        const name = pair.slice(0, index)
        const value = pair.slice(index + 1)
        const expired = attributes.some((attr) => /^max-age=0$/i.test(attr))
        if (expired || !value) jar.delete(name)
        else jar.set(name, value)
      },
    },
    configurable: true,
    writable: true,
  })
}

beforeEach(() => {
  jar = new Map()
  lastCookieWrite = ''
  cookieBlocked = false
  installBrowserMocks()
  setActivePinia(createPinia())
})

describe('非敏感偏好 Cookie 与 localStorage 读写', () => {
  it('写入同源偏好 Cookie 时带 Path、SameSite 与一年 max-age', () => {
    writePreferenceCookie('theme', 'light')
    expect(lastCookieWrite).toBe(`henau_pref_theme=light; Path=/; SameSite=Lax; max-age=${COOKIE_MAX_AGE_SECONDS}`)
    expect(readPreferenceCookie('theme')).toBe('light')
    writePreferenceCookie('devicePresetId', 'iphone-16-pro-max')
    expect(readPreferenceCookie('devicePresetId')).toBe('iphone-16-pro-max')
    expect(readPreferenceCookie('exportFormat')).toBeNull()
    clearPreferenceCookies()
    expect(readPreferenceCookie('theme')).toBeNull()
    expect(readPreferenceCookie('devicePresetId')).toBeNull()
  })

  it('Cookie 被禁用时安全降级且不抛出', () => {
    cookieBlocked = true
    expect(() => writePreferenceCookie('theme', 'dark')).not.toThrow()
    expect(readPreferenceCookie('theme')).toBeNull()
    expect(() => clearPreferenceCookies()).not.toThrow()
  })

  it('偏好记录的损坏 JSON、缺失与非对象回退为 null', () => {
    expect(readPreferenceRecord()).toBeNull()
    localStorage.setItem(PREF_STORAGE_KEY, '{broken')
    expect(readPreferenceRecord()).toBeNull()
    localStorage.setItem(PREF_STORAGE_KEY, '[]')
    expect(readPreferenceRecord()).toBeNull()
    expect(writePreferenceRecord({ exportFormat: 'webp' })).toBe(true)
    expect(readPreferenceRecord()).toEqual({ exportFormat: 'webp' })
    removePreferenceRecord()
    expect(readPreferenceRecord()).toBeNull()
  })

  it('localStorage 抛错时偏好读写和删除均不抛出', () => {
    const storage = localStorage as unknown as MemoryStorage
    storage.failWrite = true
    expect(writePreferenceRecord({ exportFormat: 'png' })).toBe(false)
    storage.failWrite = false
    storage.failRead = true
    expect(readPreferenceRecord()).toBeNull()
    expect(() => removePreferenceRecord()).not.toThrow()
  })

  it('主题与格式枚举校验只接受白名单值', () => {
    expect(isThemeMode('dark')).toBe(true)
    expect(isThemeMode('light')).toBe(true)
    expect(isThemeMode('auto')).toBe(true)
    expect(isThemeMode('system')).toBe(false)
    expect(isExportFormat('png')).toBe(true)
    expect(isExportFormat('jpeg')).toBe(true)
    expect(isExportFormat('webp')).toBe(true)
    expect(isExportFormat('gif')).toBe(false)
  })
})

describe('机型预设表', () => {
  it('提供 24 组唯一 id 且互不重复的逻辑尺寸', () => {
    expect(DEVICE_PRESETS).toHaveLength(24)
    expect(new Set(DEVICE_PRESETS.map((item) => item.id)).size).toBe(24)
    expect(new Set(DEVICE_PRESETS.map((item) => `${item.width}x${item.height}`)).size).toBe(24)
    expect(DEVICE_PRESETS.some((item) => item.family === 'iOS')).toBe(true)
    expect(DEVICE_PRESETS.some((item) => item.family === 'Android')).toBe(true)
    expect(isKnownDeviceId(DEFAULT_DEVICE_ID)).toBe(true)
  })

  it('自定义宽高边界校验', () => {
    expect(isValidCustomSize(224, 480)).toBe(false)
    expect(isValidCustomSize(280, 480)).toBe(true)
    expect(isValidCustomSize(1200, 1600)).toBe(true)
    expect(isValidCustomSize(1201, 800)).toBe(false)
    expect(isValidCustomSize(390.5, 844)).toBe(false)
    expect(isValidCustomSize(360, 479)).toBe(false)
  })
})

describe('偏好 store 持久化与清理', () => {
  it('默认值正确，选择机型/格式与自定义尺寸会同步写入 localStorage 与 Cookie', () => {
    const store = usePreferencesStore()
    expect(store.devicePresetId).toBe(DEFAULT_DEVICE_ID)
    expect(store.exportFormat).toBe('png')
    expect(store.exportRatio).toBe(2)
    expect(store.exportFullPage).toBe(false)
    expect(store.showRecordsDot).toBe(false)

    store.selectPreset('iphone-16-pro-max')
    store.setExportFormat('webp')
    store.showRecordsDot = true
    store.setRecordExpanded('rec-1', true)
    store.setActiveRecordId('rec-2')
    store.setRecordsPage(2)

    expect(readPreferenceCookie('devicePresetId')).toBe('iphone-16-pro-max')
    expect(readPreferenceCookie('exportFormat')).toBe('webp')
    expect(readPreferenceRecord()).toMatchObject({
      devicePresetId: 'iphone-16-pro-max',
      exportFormat: 'webp',
      showRecordsDot: true,
      expandedRecordIds: ['rec-1'],
      activeRecordId: 'rec-2',
      recordsPage: 2,
    })

    store.setRecordExpanded('rec-1', false)
    expect(store.isRecordExpanded('rec-1')).toBe(false)
    expect(store.setCustomSize(224, 480)).toBe(false)
    expect(store.devicePresetId).toBe('iphone-16-pro-max')
    expect(store.setCustomSize(360, 800)).toBe(true)
    expect(store.devicePresetId).toBe('custom')
    expect(store.customWidth).toBe(360)
    expect(store.customHeight).toBe(800)
    store.setExportFormat('gif' as never)
    expect(store.exportFormat).toBe('webp')
    store.selectPreset('not-a-device')
    expect(store.devicePresetId).toBe('custom')
  })

  it('localStorage 偏好被清空时使用 Cookie 回退并回写 localStorage', () => {
    writePreferenceCookie('devicePresetId', 'pixel-9-pro')
    writePreferenceCookie('exportFormat', 'jpeg')
    const store = usePreferencesStore()
    expect(store.devicePresetId).toBe('pixel-9-pro')
    expect(store.exportFormat).toBe('jpeg')
    expect(readPreferenceRecord()).toMatchObject({ devicePresetId: 'pixel-9-pro', exportFormat: 'jpeg' })
  })

  it('忽略损坏的偏好字段并用默认值兜底', () => {
    localStorage.setItem(
      PREF_STORAGE_KEY,
      JSON.stringify({
        devicePresetId: 'ghost-phone',
        customWidth: 12,
        customHeight: 'tall',
        exportFormat: 'bmp',
        exportRatio: 9,
        showRecordsDot: 'yes',
        expandedRecordIds: ['a', 'a', 3],
        recordsPage: 0,
      }),
    )
    const store = usePreferencesStore()
    expect(store.devicePresetId).toBe(DEFAULT_DEVICE_ID)
    expect(store.customWidth).toBe(DEFAULT_CUSTOM_WIDTH)
    expect(store.customHeight).toBe(DEFAULT_CUSTOM_HEIGHT)
    expect(store.exportFormat).toBe('png')
    expect(store.exportRatio).toBe(2)
    expect(store.showRecordsDot).toBe(false)
    expect(store.expandedRecordIds).toEqual(['a'])
    expect(store.recordsPage).toBe(1)
  })

  it('resetAll 恢复全部默认值、清除偏好记录与三个 Cookie，且不把默认值回写', () => {
    const store = usePreferencesStore()
    store.selectPreset('iphone-430')
    store.setExportFormat('webp')
    store.showRecordsDot = true
    store.setCustomSize(414, 896)
    store.setRecordExpanded('rec-x', true)
    store.setActiveRecordId('rec-x')
    store.setRecordsPage(3)

    store.resetAll()
    expect(store.devicePresetId).toBe(DEFAULT_DEVICE_ID)
    expect(store.customWidth).toBe(DEFAULT_CUSTOM_WIDTH)
    expect(store.customHeight).toBe(DEFAULT_CUSTOM_HEIGHT)
    expect(store.exportFormat).toBe('png')
    expect(store.exportRatio).toBe(2)
    expect(store.exportFullPage).toBe(false)
    expect(store.showRecordsDot).toBe(false)
    expect(store.expandedRecordIds).toEqual([])
    expect(store.activeRecordId).toBe('')
    expect(store.recordsPage).toBe(1)
    expect(readPreferenceRecord()).toBeNull()
    expect(readPreferenceCookie('devicePresetId')).toBeNull()
    expect(readPreferenceCookie('exportFormat')).toBeNull()
    expect(jar.size).toBe(0)

    store.selectPreset('iphone-402')
    expect(readPreferenceCookie('devicePresetId')).toBe('iphone-402')
  })
})
