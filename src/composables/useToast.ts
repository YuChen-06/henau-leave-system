import { ref } from 'vue'

export type ToastTone = 'success' | 'error' | 'info' | 'warn'
export type ToastScope = 'preview' | 'workbench'

export interface ToastItem {
  id: number
  message: string
  tone: ToastTone
  scope: ToastScope
}

const toasts = ref<ToastItem[]>([])
let nextId = 1
const timers = new Map<number, ReturnType<typeof setTimeout>>()

function dismissToast(id: number): void {
  const timer = timers.get(id)
  if (timer) {
    clearTimeout(timer)
    timers.delete(id)
  }
  toasts.value = toasts.value.filter((item) => item.id !== id)
}

const MAX_VISIBLE_TOASTS = 2

function pushScopedToast(scope: ToastScope, message: string, tone: ToastTone, duration: number): number {
  const id = nextId++
  const next = [...toasts.value, { id, message, tone, scope }]
  while (next.filter((item) => item.scope === scope).length > MAX_VISIBLE_TOASTS) {
    const index = next.findIndex((item) => item.scope === scope)
    if (index < 0) break
    const [dropped] = next.splice(index, 1)
    const droppedTimer = timers.get(dropped.id)
    if (droppedTimer) {
      clearTimeout(droppedTimer)
      timers.delete(dropped.id)
    }
  }
  toasts.value = next
  timers.set(
    id,
    setTimeout(() => dismissToast(id), duration),
  )
  return id
}

/** 工作台级反馈（侧栏/截屏/备份等），显示在手机预览之外。 */
function pushToast(message: string, tone: ToastTone = 'success', duration = 3200): number {
  return pushScopedToast('workbench', message, tone, duration)
}

/** 学校系统级反馈（对应原版 layer.msg），只显示在手机视口内部。 */
function pushPreviewToast(message: string, tone: ToastTone = 'success', duration = 3200): number {
  return pushScopedToast('preview', message, tone, duration)
}

function dismissAllToasts(): void {
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
  toasts.value = []
}

export function useToast() {
  return { toasts, pushToast, pushPreviewToast, dismissToast, dismissAllToasts }
}
