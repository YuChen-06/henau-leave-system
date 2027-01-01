import type { ThemeMode } from '../types/leave'

export type ExportFormat = 'png' | 'jpeg' | 'webp'
export type PreferenceCookieKey = 'theme' | 'devicePresetId' | 'exportFormat'

export const PREF_STORAGE_KEY = 'henau-leave:v1:preferences'
export const COOKIE_MAX_AGE_SECONDS = 31_536_000

const COOKIE_NAMES: Record<PreferenceCookieKey, string> = {
  theme: 'henau_pref_theme',
  devicePresetId: 'henau_pref_device',
  exportFormat: 'henau_pref_export',
}

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light' || value === 'auto'
}

export function isExportFormat(value: unknown): value is ExportFormat {
  return value === 'png' || value === 'jpeg' || value === 'webp'
}

/** 偏好 Cookie 只保存非敏感 UI 枚举值，不保存姓名、学号、草稿或任何图片。 */
export function readPreferenceCookie(key: PreferenceCookieKey): string | null {
  try {
    if (typeof document === 'undefined') return null
    const target = COOKIE_NAMES[key]
    for (const part of document.cookie.split(';')) {
      const separator = part.indexOf('=')
      if (separator < 0) continue
      if (part.slice(0, separator).trim() !== target) continue
      const raw = part.slice(separator + 1).trim()
      try {
        return decodeURIComponent(raw)
      } catch {
        return raw
      }
    }
  } catch {
    // Cookie 被禁用时静默降级为非持久偏好。
  }
  return null
}

export function writePreferenceCookie(key: PreferenceCookieKey, value: string): void {
  try {
    if (typeof document === 'undefined') return
    document.cookie = `${COOKIE_NAMES[key]}=${encodeURIComponent(value)}; Path=/; SameSite=Lax; max-age=${COOKIE_MAX_AGE_SECONDS}`
  } catch {
    // 隐私模式或策略禁止 Cookie 时不影响页面使用。
  }
}

export function clearPreferenceCookies(keys: PreferenceCookieKey[] = ['theme', 'devicePresetId', 'exportFormat']): void {
  try {
    if (typeof document === 'undefined') return
    for (const key of keys) {
      document.cookie = `${COOKIE_NAMES[key]}=; Path=/; SameSite=Lax; max-age=0`
    }
  } catch {
    // 忽略 Cookie 清理失败，页面仍会清空其他可用存储。
  }
}

export function readPreferenceRecord(): Record<string, unknown> | null {
  try {
    if (typeof localStorage === 'undefined') return null
    const raw = localStorage.getItem(PREF_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed as Record<string, unknown>
  } catch {
    return null
  }
}

export function writePreferenceRecord(value: unknown): boolean {
  try {
    if (typeof localStorage === 'undefined') return false
    localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function removePreferenceRecord(): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.removeItem(PREF_STORAGE_KEY)
  } catch {
    // 存储被禁用时无需额外处理。
  }
}
