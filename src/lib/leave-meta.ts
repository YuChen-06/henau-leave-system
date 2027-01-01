import type { BadgeTone, EvidenceStatus, LeaveStatus } from '../types/leave'

export interface LeaveStatusMeta {
  label: string
  tone: BadgeTone
}

/** 状态编号、标签与色板语义对齐上游 report/status 映射。 */
export const LEAVE_STATUS_META: Record<LeaveStatus, LeaveStatusMeta> = {
  0: { label: '待批准', tone: 'blue' },
  1: { label: '已撤回', tone: 'green' },
  2: { label: '已驳回', tone: 'red' },
  3: { label: '已批准未销假', tone: 'orange' },
  4: { label: '正常销假', tone: 'green' },
  5: { label: '逾期未销假', tone: 'red' },
  6: { label: '逾期已销假', tone: 'red' },
  7: { label: '已截止', tone: 'red' },
  8: { label: '已续假', tone: 'green' },
}

export const LEAVE_STATUS_OPTIONS: LeaveStatus[] = [0, 1, 2, 3, 4, 5, 6, 7, 8]

const APPROVED_LEAVE_STATUSES: LeaveStatus[] = [3, 4, 5, 6, 8]
const PENDING_APPROVAL_STATUSES: LeaveStatus[] = [0, 7]
export const DEFAULT_APPROVAL_STATUSES: LeaveStatus[] = [0, 3, 4, 5, 6, 7, 8]

export interface DefaultApproval {
  comment: string
  approved: boolean
}

/** 已通过类状态默认意见为“已同意”，待批准/已截止默认“待审批”；撤回、驳回保留自定义意见。 */
export function defaultApprovalForStatus(status: LeaveStatus): DefaultApproval | null {
  if (APPROVED_LEAVE_STATUSES.includes(status)) return { comment: '已同意', approved: true }
  if (PENDING_APPROVAL_STATUSES.includes(status)) return { comment: '待审批', approved: false }
  return null
}

export interface EvidenceStatusMeta {
  label: string
  tone: BadgeTone
}

export const EVIDENCE_STATUS_META: Record<EvidenceStatus, EvidenceStatusMeta> = {
  none: { label: '未上传', tone: 'gray' },
  required: { label: '需要但还未上传', tone: 'orange' },
  uploaded: { label: '已上传', tone: 'blue' },
  reviewed: { label: '已审核', tone: 'green' },
}

export const EVIDENCE_STATUS_OPTIONS: EvidenceStatus[] = ['none', 'required', 'uploaded', 'reviewed']

/** 批假人展示格式对齐上游：`姓名 (1至7天)`，无范围时仅显示姓名。 */
export function formatApproverLabel(item: { name: string; scope?: string }): string {
  const name = item.name.trim()
  const scope = (item.scope ?? '').trim()
  return scope ? `${name} (${scope})` : name
}

export function isLeaveStatus(value: unknown): value is LeaveStatus {
  return typeof value === 'number' && Number.isInteger(value) && value in LEAVE_STATUS_META
}

export function isEvidenceStatus(value: unknown): value is EvidenceStatus {
  return typeof value === 'string' && value in EVIDENCE_STATUS_META
}
