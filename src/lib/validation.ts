import type { ApplyConfig, ApplyDraft, LeaveRecord } from '../types/leave'
import { parseDateTime } from './datetime'
import { isEvidenceStatus, isLeaveStatus } from './leave-meta'

export type ApplyField = 'name' | 'startTime' | 'endTime' | 'leaveTypeId' | 'renewalId' | 'approverId' | 'reason'
export type ApplyValidationErrors = Partial<Record<ApplyField, string>>
export type RecordField =
  | 'leaveNumber'
  | 'createdAt'
  | 'startTime'
  | 'endTime'
  | 'leaveType'
  | 'reason'
  | 'studentName'
  | 'studentNumber'
  | 'evidenceStatus'
  | 'evidenceName'
  | 'overdueCount'
  | 'reportTime'
  | 'reportComment'
  | 'approvers'
export type RecordValidationErrors = Partial<Record<RecordField, string>>

function floorToMinute(now: Date): Date {
  const value = new Date(now)
  value.setSeconds(0, 0)
  return value
}

/** 请假表单校验；与上游“开始/截止、续假开始时间、原因必填”等约束对齐，并适配本地时间。 */
export function validateApplyDraft(draft: ApplyDraft, config: ApplyConfig, now: Date = new Date()): ApplyValidationErrors {
  const errors: ApplyValidationErrors = {}
  if (!draft.name.trim()) errors.name = '请填写请假人姓名。'
  else if (draft.name.length > 40) errors.name = '姓名不能超过 40 个字符。'

  const type = config.leaveTypes.find((item) => item.id === draft.leaveTypeId)
  if (!type) errors.leaveTypeId = '请选择有效的请假类型。'

  const start = draft.startTime ? parseDateTime(draft.startTime) : null
  const end = draft.endTime ? parseDateTime(draft.endTime) : null
  let startOk = true
  if (!draft.startTime) {
    errors.startTime = '请选择开始时间。'
    startOk = false
  } else if (!start) {
    errors.startTime = '开始时间格式无效，请重新选择。'
    startOk = false
  } else if (start.getTime() < floorToMinute(now).getTime()) {
    errors.startTime = '开始时间不能早于当前时间。'
    startOk = false
  }

  if (type?.special) {
    const renewal = config.renewalOptions.find((item) => item.id === draft.renewalId)
    if (!renewal) {
      errors.renewalId = '请选择需要续假的记录。'
    } else if (startOk && draft.startTime && start && parseDateTime(renewal.endTime)?.getTime() !== start.getTime()) {
      errors.startTime = '续假的开始时间需与所选记录的截止时间一致。'
    }
  }

  if (!draft.endTime) {
    errors.endTime = '请选择截止时间。'
  } else if (!end) {
    errors.endTime = '截止时间格式无效，请重新选择。'
  } else if (start && end.getTime() <= start.getTime()) {
    errors.endTime = '截止时间必须晚于开始时间。'
  }

  if (!config.approvers.some((item) => item.id === draft.approverId)) {
    errors.approverId = '请选择批假人。'
  }
  if (!draft.reason.trim()) errors.reason = '请填写请假原因。'
  else if (draft.reason.length > 1000) errors.reason = '请假原因不能超过 1000 个字符。'
  return errors
}

export function hasApplyErrors(errors: ApplyValidationErrors): boolean {
  return Object.keys(errors).length > 0
}

/** 销假记录编辑校验：用于新增与编辑弹窗，错误按字段返回。 */
export function validateRecordForSave(
  record: LeaveRecord,
  existingRecords: LeaveRecord[],
  now: Date = new Date(),
): RecordValidationErrors {
  const errors: RecordValidationErrors = {}
  const leaveNumber = record.leaveNumber.trim()
  if (!leaveNumber) errors.leaveNumber = '请填写假务编号。'
  else if (leaveNumber.length > 60) errors.leaveNumber = '假务编号不能超过 60 个字符。'
  else if (existingRecords.some((item) => item.id !== record.id && item.leaveNumber === leaveNumber)) {
    errors.leaveNumber = '该假务编号已存在，请更换后重试。'
  }

  if (!parseDateTime(record.createdAt)) errors.createdAt = '请填写有效的提交时间。'
  const start = parseDateTime(record.startTime)
  const end = parseDateTime(record.endTime)
  if (!start) errors.startTime = '请填写有效的开始时间。'
  if (!end) errors.endTime = '请填写有效的截止时间。'
  if (start && end && end.getTime() <= start.getTime()) errors.endTime = '截止时间必须晚于开始时间。'

  if (!record.leaveType.trim()) errors.leaveType = '请填写请假类型。'
  if (!record.reason.trim()) errors.reason = '请填写请假缘由（默认展示为“理由”）。'
  if (!record.student.name.trim()) errors.studentName = '请填写请假人姓名。'
  if (!record.student.studentNumber.trim()) errors.studentNumber = '请填写学号。'

  if (!isLeaveStatus(record.status)) {
    // 类型层已限定 LeaveStatus；保留防御，避免导入后绕过校验。
    errors.reportComment = '记录状态无效。'
  }
  if (!isEvidenceStatus(record.evidenceStatus)) errors.evidenceStatus = '请选择有效的证明状态。'
  if (
    (record.evidenceStatus === 'uploaded' || record.evidenceStatus === 'reviewed') &&
    !record.evidenceName.trim()
  ) {
    errors.evidenceName = '“已上传 / 已审核”状态需要证明文件名，上传达标后再保存。'
  }
  if (!Number.isInteger(record.overdueCount) || record.overdueCount < 0 || record.overdueCount > 999) {
    errors.overdueCount = '近期逾期次数需为 0–999 的整数。'
  }

  if (record.reportTime && !parseDateTime(record.reportTime)) {
    errors.reportTime = '销假时间格式无效。'
  }
  if ((record.status === 4 || record.status === 6) && !record.reportTime) {
    errors.reportTime = '“正常销假 / 逾期已销假”状态需要填写销假时间。'
  }
  if (record.status === 6 && !record.reportComment.trim()) {
    errors.reportComment = '“逾期已销假”状态需要填写销假原因说明。'
  }
  if (record.reportTime && parseDateTime(record.reportTime)!.getTime() > now.getTime() + 365 * 86400000) {
    errors.reportTime = '销假时间超出合理范围，请检查。'
  }

  if (record.approvers.length === 0) {
    errors.approvers = '请至少保留一位批假人（可在下方点击“添加审批人”）。'
  } else {
    const blankIndex = record.approvers.findIndex((step) => !step.name.trim())
    if (blankIndex >= 0) errors.approvers = `第 ${blankIndex + 1} 位审批人的名称不能为空。`
  }
  return errors
}

export function hasRecordErrors(errors: RecordValidationErrors): boolean {
  return Object.keys(errors).length > 0
}
