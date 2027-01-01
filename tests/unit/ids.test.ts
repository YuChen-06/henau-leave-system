import { describe, expect, it } from 'vitest'
import {
  LEAVE_NUMBER_MAX,
  LEAVE_NUMBER_MIN,
  nextLeaveNumber,
} from '../../src/lib/ids'

describe('nextLeaveNumber', () => {
  it('在 No.337300–No.339999 内生成 No.33xxxx 且不重复', () => {
    for (let i = 0; i < 200; i += 1) {
      const value = nextLeaveNumber([])
      expect(value).toMatch(/^33\d{4}$/)
      expect(Number(value)).toBeGreaterThanOrEqual(LEAVE_NUMBER_MIN)
      expect(Number(value)).toBeLessThanOrEqual(LEAVE_NUMBER_MAX)
    }
  })

  it('避开已使用的编号及旧数据中的其它编号', () => {
    const records = [
      ...Array.from({ length: 2699 }, (_, index) => ({ leaveNumber: String(337300 + index) })),
      { leaveNumber: '500000' },
      { leaveNumber: 'No.337399' },
    ]
    expect(nextLeaveNumber(records)).toBe('339999')
  })

  it('整个 33 区间耗尽时明确失败', () => {
    const records = Array.from(
      { length: LEAVE_NUMBER_MAX - LEAVE_NUMBER_MIN + 1 },
      (_, index) => ({ leaveNumber: String(LEAVE_NUMBER_MIN + index) }),
    )
    expect(() => nextLeaveNumber(records)).toThrow('假务编号空间已用尽')
  })
})
