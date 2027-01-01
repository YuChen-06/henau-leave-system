let counter = 0

export function makeId(prefix = 'id'): string {
  const cryptoObj = globalThis.crypto as Crypto | undefined
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `${prefix}-${cryptoObj.randomUUID()}`
  }
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 8)}`
}

/** 上游抓取页面中观察到的最新假务编号为 No.337297；新编号在 337300–339999 内随机分配。 */
export const LEAVE_NUMBER_MIN = 337300
export const LEAVE_NUMBER_MAX = 339999

/**
 * 生成 337300–339999 的 6 位随机假务编号（No.33xxxx），避开已保存记录；
 * 随机尝试 20 次后从随机起点顺序扫描，全部占用时明确失败。
 */
export function nextLeaveNumber(records: Array<{ leaveNumber: string }>, _now: Date = new Date()): string {
  const used = new Set(records.map((record) => record.leaveNumber.trim()))
  const span = LEAVE_NUMBER_MAX - LEAVE_NUMBER_MIN + 1
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = String(LEAVE_NUMBER_MIN + Math.floor(Math.random() * span))
    if (!used.has(candidate)) return candidate
  }
  const start = Math.floor(Math.random() * span)
  for (let offset = 0; offset < span; offset += 1) {
    const candidate = String(LEAVE_NUMBER_MIN + ((start + offset) % span))
    if (!used.has(candidate)) return candidate
  }
  throw new Error('假务编号空间已用尽')
}
