let counter = 0

export function makeId(prefix = 'id'): string {
  const cryptoObj = globalThis.crypto as Crypto | undefined
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `${prefix}-${cryptoObj.randomUUID()}`
  }
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 8)}`
}

/** 上游抓取页面中观察到的最新假务编号（No.337297），本地新编号只在此基础上递增。 */
export const OBSERVED_LATEST_LEAVE_NUMBER = 337297

/**
 * 生成 6 位数字假务编号：在“已观察最新编号”与现有记录的最大纯数字编号之上随机递增，
 * 既不重复已保存记录，也让新申请看起来与原站的连续编号一致。
 */
export function nextLeaveNumber(records: Array<{ leaveNumber: string }>, _now: Date = new Date()): string {
  const used = new Set(records.map((record) => record.leaveNumber.trim()))
  let highest = OBSERVED_LATEST_LEAVE_NUMBER
  for (const record of records) {
    const value = Number(record.leaveNumber.trim())
    if (/^\d{6}$/.test(record.leaveNumber.trim()) && Number.isFinite(value) && value > highest) highest = value
  }
  const room = 999999 - highest
  if (room > 0) {
    const span = room + 1
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = String(highest + 1 + Math.floor(Math.random() * span))
      if (!used.has(candidate)) return candidate
    }
  }
  for (let value = highest + 1; value <= 999999; value += 1) {
    const candidate = String(value)
    if (!used.has(candidate)) return candidate
  }
  throw new Error('假务编号空间已用尽')
}
