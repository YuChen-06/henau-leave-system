import { describe, expect, it } from 'vitest'
import { DEFAULT_APPROVAL_STATUSES, defaultApprovalForStatus, formatApproverLabel } from '../../src/lib/leave-meta'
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

  it('审批意见默认值按状态统一，默认种子数据脱敏且无旧文案', () => {
    expect(defaultApprovalForStatus(3)).toEqual({ comment: '已同意', approved: true })
    expect(defaultApprovalForStatus(4)).toEqual({ comment: '已同意', approved: true })
    expect(defaultApprovalForStatus(5)).toEqual({ comment: '已同意', approved: true })
    expect(defaultApprovalForStatus(6)).toEqual({ comment: '已同意', approved: true })
    expect(defaultApprovalForStatus(8)).toEqual({ comment: '已同意', approved: true })
    expect(defaultApprovalForStatus(0)).toEqual({ comment: '待审批', approved: false })
    expect(defaultApprovalForStatus(7)).toEqual({ comment: '待审批', approved: false })
    expect(defaultApprovalForStatus(1)).toBeNull()
    expect(defaultApprovalForStatus(2)).toBeNull()

    const state = createDefaultState()
    expect(state.account.majorClass).toBe('2026级示例专业1班')
    for (const record of state.records) {
      if (DEFAULT_APPROVAL_STATUSES.includes(record.status)) {
        expect(record.approvers[0], `record ${record.leaveNumber}`).toMatchObject(defaultApprovalForStatus(record.status)!)
      }
    }
  })
})
