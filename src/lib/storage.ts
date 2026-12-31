import type { LeaveState } from '../types/leave'
import { createDefaultState, validateState } from './state'

export const STORAGE_KEY = 'henau-leave:v1:state'

export function saveState(state: LeaveState): string | null {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return null
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'QuotaExceededError' || error.code === 22)) {
      return '本地存储空间不足：请删除部分证明或缩小备份后再试，本次更改尚未持久化。'
    }
    return '无法写入浏览器本地存储，本次更改可能仅在当前页面有效。'
  }
}

export function clearStoredState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // 隐私模式禁用存储时保持内存默认值即可。
  }
}

/** 读取失败或数据损坏时回退到全新默认状态，不抛出异常。 */
export function loadState(now: Date = new Date()): LeaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultState(now)
    const parsed: unknown = JSON.parse(raw)
    const result = validateState(parsed)
    if (result.ok) return result.state
  } catch {
    // 损坏的 localStorage 内容按首次访问处理。
  }
  return createDefaultState(now)
}
