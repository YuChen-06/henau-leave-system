import { afterEach, describe, expect, it, vi } from 'vitest'
import { useToast } from '../../src/composables/useToast'

describe('useToast', () => {
  afterEach(() => {
    vi.useRealTimers()
    useToast().dismissAllToasts()
  })

  it('最多同时显示两条，过期或清空后不残留', () => {
    vi.useFakeTimers()
    const { toasts, pushToast, dismissAllToasts } = useToast()

    pushToast('第一条')
    pushToast('第二条')
    pushToast('第三条')
    expect(toasts.value.map((item) => item.message)).toEqual(['第二条', '第三条'])

    dismissAllToasts()
    expect(toasts.value).toEqual([])
    vi.advanceTimersByTime(10_000)
    expect(toasts.value).toEqual([])
  })
})
