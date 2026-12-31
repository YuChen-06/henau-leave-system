import { describe, expect, it } from 'vitest'
import {
  addDays,
  ceilToStep,
  compareDateTime,
  computeDuration,
  formatBytes,
  formatDateKey,
  formatDateTime,
  getMonthMatrix,
  isValidDateTime,
  minSelectableTime,
  parseDateTime,
  setClock,
  shiftMonth,
} from '../../src/lib/datetime'

describe('datetime 基础格式化与解析', () => {
  it('格式化本地日期与时间', () => {
    const date = new Date(2027, 0, 5, 8, 7, 9)
    expect(formatDateKey(date)).toBe('2027-01-05')
    expect(formatDateTime(date)).toBe('2027-01-05 08:07')
  })

  it('parseDateTime 接受严格 YYYY-MM-DD HH:mm 并保留秒为 0', () => {
    const value = parseDateTime('2027-01-10 10:20')
    expect(value).not.toBeNull()
    expect(value?.getFullYear()).toBe(2027)
    expect(value?.getMonth()).toBe(0)
    expect(value?.getDate()).toBe(10)
    expect(value?.getHours()).toBe(10)
    expect(value?.getMinutes()).toBe(20)
    expect(value?.getSeconds()).toBe(0)
  })

  it.each([
    '2027-02-30 10:00',
    '2027-13-01 10:00',
    '2027-01-10 24:00',
    '2027-01-10 10:60',
    '2027-1-10 10:00',
    '2027-01-10T10:00',
    ' 2027-01-10 10:00',
    '',
  ])('parseDateTime 拒绝非法输入 %j', (raw) => {
    expect(parseDateTime(raw)).toBeNull()
    expect(isValidDateTime(raw)).toBe(false)
  })
})

describe('minSelectableTime 与整 10 分钟档位', () => {
  it('整档时间不做偏移', () => {
    expect(minSelectableTime(new Date(2027, 0, 5, 8, 20, 0, 0))).toBe('2027-01-05 08:20')
  })

  it('有秒数时上取整到下一档', () => {
    expect(minSelectableTime(new Date(2027, 0, 5, 8, 20, 1, 0))).toBe('2027-01-05 08:30')
  })

  it('分钟不落在档位时上取整', () => {
    expect(minSelectableTime(new Date(2027, 0, 5, 8, 21, 0, 0))).toBe('2027-01-05 08:30')
    expect(minSelectableTime(new Date(2027, 0, 5, 8, 29, 59, 999))).toBe('2027-01-05 08:30')
  })

  it('跨小时、跨日与跨年上取整', () => {
    expect(minSelectableTime(new Date(2027, 0, 5, 8, 59, 0))).toBe('2027-01-05 09:00')
    expect(minSelectableTime(new Date(2027, 11, 31, 23, 55, 0))).toBe('2028-01-01 00:00')
  })

  it('ceilToStep 支持自定义步长且结果秒与毫秒归零', () => {
    const result = ceilToStep(new Date(2027, 0, 5, 8, 7, 30, 500), 15)
    expect(formatDateTime(result)).toBe('2027-01-05 08:15')
    expect(result.getSeconds()).toBe(0)
    expect(result.getMilliseconds()).toBe(0)
  })
})

describe('computeDuration 时长预览', () => {
  it('组合天、小时与分钟', () => {
    expect(computeDuration('2027-01-10 10:00', '2027-01-11 18:30')).toBe('1天8小时30分钟')
    expect(computeDuration('2027-01-10 10:00', '2027-01-10 10:10')).toBe('10分钟')
    expect(computeDuration('2027-01-10 10:00', '2027-01-10 12:00')).toBe('2小时')
    expect(computeDuration('2027-01-10 10:00', '2027-01-11 10:00')).toBe('1天')
  })

  it('跨月与闰年由本地 Date 正确计算', () => {
    expect(computeDuration('2028-02-28 23:50', '2028-03-01 00:00')).toBe('1天10分钟')
  })

  it('无效或非正时长返回空字符串', () => {
    expect(computeDuration('', '2027-01-10 10:00')).toBe('')
    expect(computeDuration('2027-01-10 10:00', 'bad')).toBe('')
    expect(computeDuration('2027-01-10 10:00', '2027-01-10 10:00')).toBe('')
    expect(computeDuration('2027-01-11 10:00', '2027-01-10 10:00')).toBe('')
  })
})

describe('日历与日期比较', () => {
  it('getMonthMatrix 返回对齐周一的 6×7 网格', () => {
    const cells = getMonthMatrix(2027, 0)
    expect(cells).toHaveLength(42)
    expect(cells[0].key).toBe('2026-12-28')
    expect(cells[0].inMonth).toBe(false)
    expect(cells.find((cell) => cell.key === '2027-01-01')?.inMonth).toBe(true)
    expect(cells[41].key).toBe('2027-02-07')
  })

  it('getMonthMatrix 对闰年二月正确', () => {
    const cells = getMonthMatrix(2028, 1)
    const february = cells.filter((cell) => cell.inMonth)
    expect(february).toHaveLength(29)
    expect(february.at(-1)?.key).toBe('2028-02-29')
  })

  it('shiftMonth 跨年', () => {
    expect(shiftMonth(2027, 0, -1)).toEqual({ year: 2026, month: 11 })
    expect(shiftMonth(2027, 11, 1)).toEqual({ year: 2028, month: 0 })
  })

  it('compareDateTime 比较有效值，无效输入返回 0', () => {
    expect(compareDateTime('2027-01-10 10:00', '2027-01-10 10:10')).toBeLessThan(0)
    expect(compareDateTime('2027-01-10 10:10', '2027-01-10 10:10')).toBe(0)
    expect(compareDateTime('bad', '2027-01-10 10:10')).toBe(0)
  })

  it('addDays / setClock 不修改原 Date', () => {
    const source = new Date(2027, 0, 5, 8, 30)
    expect(formatDateKey(addDays(source, 2))).toBe('2027-01-07')
    expect(formatDateTime(setClock(source, 18, 40))).toBe('2027-01-05 18:40')
    expect(formatDateTime(source)).toBe('2027-01-05 08:30')
  })

  it('formatBytes 处理边界', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1024)).toBe('1.0 KB')
    expect(formatBytes(16 * 1024 * 1024)).toBe('16.00 MB')
    expect(formatBytes(-1)).toBe('0 B')
  })
})
