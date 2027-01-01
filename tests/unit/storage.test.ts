import { beforeEach, describe, expect, it } from 'vitest'
import { createDefaultState } from '../../src/lib/state'
import { STORAGE_KEY, loadState, removePersistedState, saveState } from '../../src/lib/storage'
import { readPreferenceCookie } from '../../src/lib/browser-preferences'

class MemoryStorage {
  private data = new Map<string, string>()
  failRead = false
  failWrite: Error | null = null

  getItem(key: string): string | null {
    if (this.failRead) throw new Error('read blocked')
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    if (this.failWrite) throw this.failWrite
    this.data.set(key, String(value))
  }
  removeItem(key: string): void {
    this.data.delete(key)
  }
  has(key: string): boolean {
    return this.data.has(key)
  }
}

let storage: MemoryStorage
let jar: Map<string, string>

beforeEach(() => {
  storage = new MemoryStorage()
  jar = new Map()
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })
  Object.defineProperty(globalThis, 'document', {
    value: {
      get cookie(): string {
        return Array.from(jar.entries())
          .map(([name, value]) => `${name}=${value}`)
          .join('; ')
      },
      set cookie(raw: string) {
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
})

describe('状态持久化与主题 Cookie 兜底', () => {
  it('saveState 写入 localStorage 并同步主题 Cookie', () => {
    const state = createDefaultState(new Date('2026-12-31T08:00:00+08:00'))
    state.theme = 'light'
    expect(saveState(state)).toBeNull()
    expect(storage.has(STORAGE_KEY)).toBe(true)
    expect(readPreferenceCookie('theme')).toBe('light')
    expect(loadState().theme).toBe('light')
  })

  it('localStorage 状态缺失时用主题 Cookie 回退，其余用默认虚构数据', () => {
    jar.set('henau_pref_theme', 'light')
    const restored = loadState(new Date('2026-12-31T08:00:00+08:00'))
    expect(restored.theme).toBe('light')
    expect(restored.account.displayName).toBe('陈同学')
    expect(storage.has(STORAGE_KEY)).toBe(false)
  })

  it('损坏或非法 localStorage 状态回退到 Cookie 主题或默认暗色', () => {
    storage.setItem(STORAGE_KEY, '{broken json')
    jar.set('henau_pref_theme', 'light')
    expect(loadState().theme).toBe('light')
    storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, theme: 'nope' }))
    jar.clear()
    expect(loadState().theme).toBe('dark')
  })

  it('localStorage 读被禁用时不抛出并回退 Cookie', () => {
    storage.failRead = true
    jar.set('henau_pref_theme', 'light')
    expect(loadState().theme).toBe('light')
  })

  it('localStorage 写失败时返回错误文案且仍写入主题 Cookie', () => {
    const state = createDefaultState()
    state.theme = 'light'
    storage.failWrite = new Error('quota')
    expect(saveState(state)).toContain('无法写入浏览器本地存储')
    expect(readPreferenceCookie('theme')).toBe('light')
    storage.failWrite = new DOMException('quota', 'QuotaExceededError')
    expect(saveState(state)).toContain('本地存储空间不足')
  })

  it('removePersistedState 仅移除状态记录', () => {
    const state = createDefaultState()
    saveState(state)
    expect(storage.has(STORAGE_KEY)).toBe(true)
    removePersistedState()
    expect(storage.has(STORAGE_KEY)).toBe(false)
    expect(readPreferenceCookie('theme')).toBe('dark')
  })
})
