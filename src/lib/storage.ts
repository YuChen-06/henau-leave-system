import type { LeaveState, ThemeMode } from '../types/leave'
import { createDefaultState, validateState } from './state'
import { isThemeMode, readPreferenceCookie, writePreferenceCookie } from './browser-preferences'

export const STORAGE_KEY = 'henau-leave:v1:state'

function cookieTheme(): ThemeMode | null {
  const value = readPreferenceCookie('theme')
  return isThemeMode(value) ? value : null
}

export function saveState(state: LeaveState): string | null {
  let error: string | null = null
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (cause) {
    if (cause instanceof DOMException && (cause.name === 'QuotaExceededError' || cause.code === 22)) {
      error = '本地存储空间不足：请删除部分证明或缩小备份后再试，本次更改尚未持久化。'
    } else {
      error = '无法写入浏览器本地存储，本次更改可能仅在当前页面有效。'
    }
  }
  // 主题是唯一的非敏感 UI 偏好，同时写入轻量 Cookie，作为 localStorage 被清理时的回退。
  writePreferenceCookie('theme', state.theme)
  return error
}

export function removePersistedState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // 存储被禁用时忽略。
  }
}

/** 读取失败或数据损坏时回退到全新默认状态（主题可回退到偏好 Cookie），不抛出异常。 */
export function loadState(now: Date = new Date()): LeaveState {
  let restored: LeaveState | null = null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      const result = validateState(parsed)
      if (result.ok) restored = result.state
    }
  } catch {
    // 损坏的 localStorage 内容按缺失处理，交由 Cookie / 默认值回退。
  }
  if (restored) {
    // localStorage 状态是完整来源；回写 Cookie 让两个存储保持一致。
    writePreferenceCookie('theme', restored.theme)
    return restored
  }
  const fallback = createDefaultState(now)
  const savedTheme = cookieTheme()
  if (savedTheme) fallback.theme = savedTheme
  return fallback
}
