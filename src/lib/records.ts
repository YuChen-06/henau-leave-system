import type { LeaveRecord, LeaveState } from '../types/leave'
import { formatDateTime } from './datetime'
import { makeId, nextLeaveNumber } from './ids'

export function cloneRecord(record: LeaveRecord): LeaveRecord {
  return {
    ...record,
    student: { ...record.student },
    approvers: record.approvers.map((step) => ({ ...step })),
  }
}

/** 新增空白记录的默认模板：沿用当前账户和第一位批假人，状态为待批准。 */
export function createBlankRecord(state: LeaveState, now: Date = new Date()): LeaveRecord {
  const timestamp = formatDateTime(now)
  const firstApprover = state.applyConfig.approvers[0]
  return {
    id: makeId('rec'),
    leaveNumber: nextLeaveNumber(state.records, now),
    createdAt: timestamp,
    startTime: timestamp,
    endTime: timestamp,
    duration: '',
    leaveType: state.applyConfig.leaveTypes[0]?.label ?? '事假',
    reason: '',
    status: 0,
    evidenceStatus: 'none',
    evidenceName: '',
    evidenceId: '',
    approvers: firstApprover
      ? [{ id: makeId('step'), name: firstApprover.name, comment: '待审批', approved: false }]
      : [],
    student: {
      name: state.account.displayName,
      studentNumber: state.account.studentNumber,
      gradeMajorClass: state.account.majorClass,
      phone: state.account.phone,
    },
    overdueCount: 0,
    reportTime: '',
    reportComment: '',
  }
}
