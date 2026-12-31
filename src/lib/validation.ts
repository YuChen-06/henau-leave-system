import type { ApplyConfig, ApplyDraft } from '../types/leave'
import { parseDateTime } from './datetime'

export type ApplyField = 'name' | 'startTime' | 'endTime' | 'leaveTypeId' | 'renewalId' | 'approverId' | 'reason'
export type ApplyValidationErrors = Partial<Record<ApplyField, string>>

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
