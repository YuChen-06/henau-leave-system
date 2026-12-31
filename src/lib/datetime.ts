export const MINUTE_STEP = 10
export const HOURS = Array.from({ length: 24 }, (_, i) => i)
export const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => i * MINUTE_STEP)
export const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'] as const

export function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function formatDateTime(date: Date): string {
  return `${formatDateKey(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

export function parseDateTime(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  const [, y, m, d, hh, mm] = match.map(Number)
  const date = new Date(y, m - 1, d, hh, mm, 0, 0)
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d ||
    date.getHours() !== hh ||
    date.getMinutes() !== mm
  ) {
    return null
  }
  return date
}

export function isValidDateTime(value: unknown): value is string {
  return typeof value === 'string' && parseDateTime(value) !== null
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

export function setClock(date: Date, hour: number, minute = 0): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute, 0, 0)
}

/** 向上取整到 10 分钟边界，用于 laydate 默认可选的最早时间。 */
export function ceilToStep(date: Date, step = MINUTE_STEP): Date {
  const next = new Date(date)
  next.setSeconds(0, 0)
  const remainder = next.getMinutes() % step
  if (remainder !== 0 || date.getSeconds() > 0 || date.getMilliseconds() > 0) {
    next.setMinutes(next.getMinutes() + (step - remainder))
  }
  return next
}

export function minSelectableTime(now: Date = new Date()): string {
  return formatDateTime(ceilToStep(now))
}

/** 本地时长预览，替代上游服务端生成的 duration 文本。 */
export function computeDuration(startTime: string, endTime: string): string {
  const start = parseDateTime(startTime)
  const end = parseDateTime(endTime)
  if (!start || !end) return ''
  const minutes = Math.round((end.getTime() - start.getTime()) / 60000)
  if (minutes <= 0) return ''
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = minutes % 60
  const parts: string[] = []
  if (days > 0) parts.push(`${days}天`)
  if (hours > 0) parts.push(`${hours}小时`)
  if (mins > 0) parts.push(`${mins}分钟`)
  return parts.join('') || '不足1分钟'
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export interface CalendarCell {
  date: Date
  key: string
  day: number
  inMonth: boolean
}

/** 以周一为一周起点生成 6×7 日历格。 */
export function getMonthMatrix(year: number, month: number): CalendarCell[] {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7
  const start = addDays(first, -offset)
  return Array.from({ length: 42 }, (_, index) => {
    const date = startOfDay(addDays(start, index))
    return {
      date,
      key: formatDateKey(date),
      day: date.getDate(),
      inMonth: date.getMonth() === month,
    }
  })
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const next = new Date(year, month + delta, 1)
  return { year: next.getFullYear(), month: next.getMonth() }
}

export function compareDateTime(a: string, b: string): number {
  const da = parseDateTime(a)
  const db = parseDateTime(b)
  if (!da || !db) return 0
  return da.getTime() - db.getTime()
}
