export type ThemeMode = 'auto' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'
export type LeaveStatus = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
export type EvidenceStatus = 'none' | 'required' | 'uploaded' | 'reviewed'
export type EvidenceContext = 'apply' | string
export type BadgeTone = 'blue' | 'green' | 'red' | 'orange' | 'gray'

export interface AccountInfo {
  displayName: string
  studentNumber: string
  majorClass: string
  phone: string
  role: string
  bindTime: string
  pushEnabled: boolean
}

export interface AvatarStyle {
  hue: number
  /** 侧栏上传压缩后的本地头像（data URL，仅存浏览器 localStorage）。 */
  dataUrl?: string
}

export interface LeaveTypeOption {
  id: string
  label: string
  special: boolean
}

export interface RenewalOption {
  id: string
  label: string
  endTime: string
}

export interface ApproverOption {
  id: string
  name: string
  scope: string
}

export interface ApplyConfig {
  notice: string
  leaveTypes: LeaveTypeOption[]
  renewalOptions: RenewalOption[]
  approvers: ApproverOption[]
  commentPlaceholder: string
}

export interface ApplyDraft {
  name: string
  startTime: string
  endTime: string
  leaveTypeId: string
  renewalId: string
  approverId: string
  reason: string
}

export interface EvidenceMeta {
  id: string
  name: string
  mime: string
  size: number
  uploadedAt: string
  previewDataUrl: string
  width: number
  height: number
}

export interface ApprovalStep {
  id: string
  name: string
  comment: string
  approved: boolean
}

export interface RecordStudent {
  name: string
  studentNumber: string
  gradeMajorClass: string
  phone: string
}

export interface LeaveRecord {
  id: string
  leaveNumber: string
  createdAt: string
  startTime: string
  endTime: string
  duration: string
  leaveType: string
  /** 续假对应的原假务编号（不含 No. 前缀）；非续假为空。 */
  renewalNumber?: string
  reason: string
  status: LeaveStatus
  evidenceStatus: EvidenceStatus
  evidenceName: string
  evidenceId: string
  approvers: ApprovalStep[]
  student: RecordStudent
  overdueCount: number
  reportTime: string
  reportComment: string
}

export interface LeaveState {
  schemaVersion: 1
  theme: ThemeMode
  account: AccountInfo
  avatar: AvatarStyle
  registerNotice: string
  recordsNotice: string
  applyConfig: ApplyConfig
  applyDraft: ApplyDraft
  evidenceByKey: Record<string, EvidenceMeta>
  records: LeaveRecord[]
}

export type EvidenceFileLike = Pick<File, 'name' | 'type' | 'size'>
