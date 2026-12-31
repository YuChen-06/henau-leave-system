import { ref } from 'vue'

export type ToastTone = 'success' | 'error' | 'info' | 'warn'

export interface ToastItem {
  id: number
  message: string
  tone: ToastTone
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

function pushToast(message: string, tone: ToastTone = 'success', duration = 3200): number {
  const id = nextId++
  const next = [...toasts.value, { id, message, tone }]
  while (next.length > MAX_VISIBLE_TOASTS) {
    const dropped = next.shift()
    if (!dropped) break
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

function dismissAllToasts(): void {
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
  toasts.value = []
}

export function useToast() {
  return { toasts, pushToast, dismissToast, dismissAllToasts }
}
