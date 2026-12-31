import { describe, expect, it } from 'vitest'
import { OBSERVED_LATEST_LEAVE_NUMBER, nextLeaveNumber } from '../../src/lib/ids'

describe('nextLeaveNumber', () => {
  it('在最新观测编号之上生成 6 位数字且不重复', () => {
    for (let i = 0; i < 200; i += 1) {
      const value = nextLeaveNumber([])
      expect(value).toMatch(/^\d{6}$/)
      expect(Number(value)).toBeGreaterThan(OBSERVED_LATEST_LEAVE_NUMBER)
      expect(Number(value)).toBeLessThanOrEqual(999999)
    }
  })

  it('高于现有最大编号并避开已使用编号', () => {
    const records = [{ leaveNumber: '337297' }, { leaveNumber: '500000' }, { leaveNumber: 'LV-2026-0001' }]
    for (let i = 0; i < 100; i += 1) {
      const value = Number(nextLeaveNumber(records))
      expect(value).toBeGreaterThan(500000)
      expect(value).not.toBe(500000)
    }
  })

  it('编号耗尽时明确失败', () => {
    expect(() => nextLeaveNumber([{ leaveNumber: '999999' }])).toThrow('假务编号空间已用尽')
  })
})
