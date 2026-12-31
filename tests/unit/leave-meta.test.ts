import { describe, expect, it } from 'vitest'
import { formatApproverLabel } from '../../src/lib/leave-meta'
import { createDefaultState } from '../../src/lib/state'

describe('批假人展示', () => {
  it('按原版格式输出姓名与天数说明', () => {
    expect(formatApproverLabel({ name: '林老师', scope: '1至7天' })).toBe('林老师 (1至7天)')
    expect(formatApproverLabel({ name: ' 王老师 ', scope: ' 7天以上 ' })).toBe('王老师 (7天以上)')
    expect(formatApproverLabel({ name: '周老师', scope: '' })).toBe('周老师')
  })

  it('默认批假人脱敏且不带前缀', () => {
    const state = createDefaultState()
    expect(state.applyConfig.approvers.map(formatApproverLabel)).toEqual(['林老师 (1至7天)', '王老师 (7天以上)'])
  })
})
