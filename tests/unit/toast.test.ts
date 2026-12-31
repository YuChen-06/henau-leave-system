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

  it('工作台与预览提示按 scope 隔离，各自最多保留两条', () => {
    const { toasts, pushToast, pushPreviewToast, dismissAllToasts } = useToast()
    pushPreviewToast('学校校验提示', 'error')
    pushPreviewToast('学校提交成功')
    pushPreviewToast('学校第三条')
    pushToast('导出成功')
    pushToast('导入成功')
    expect(toasts.value.filter((item) => item.scope === 'preview').map((item) => item.message)).toEqual([
      '学校提交成功',
      '学校第三条',
    ])
    expect(toasts.value.filter((item) => item.scope === 'workbench').map((item) => item.message)).toEqual([
      '导出成功',
      '导入成功',
    ])
    dismissAllToasts()
  })
})
