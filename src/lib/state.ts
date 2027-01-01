import type {
  AccountInfo,
  ApplyConfig,
  ApplyDraft,
  ApprovalStep,
  ApproverOption,
  AvatarStyle,
  EvidenceMeta,
  EvidenceStatus,
  LeaveRecord,
  LeaveState,
  LeaveStatus,
  LeaveTypeOption,
  RecordStudent,
  RenewalOption,
  ThemeMode,
} from '../types/leave'
import { formatDateTime, parseDateTime, startOfDay, addDays, setClock, computeDuration, isValidDateTime } from './datetime'
import { MAX_EVIDENCE_BYTES } from './evidence-file'
import { EVIDENCE_STATUS_OPTIONS, isEvidenceStatus, isLeaveStatus } from './leave-meta'

export const SCHEMA_VERSION = 1 as const
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024
export const MAX_RECORDS = 200

export function createDefaultState(now: Date = new Date()): LeaveState {
  const at = (dayOffset: number, hour: number, minute = 0): string =>
    formatDateTime(setClock(addDays(startOfDay(now), dayOffset), hour, minute))
  const account: AccountInfo = {
    displayName: '陈同学',
    studentNumber: '2026000001',
    majorClass: '2026级数字经济1班',
    phone: '13800000000',
    role: '学生',
    bindTime: at(-120, 9, 30),
    pushEnabled: false,
  }
  const avatar: AvatarStyle = { hue: 164 }
  const applyConfig: ApplyConfig = {
    notice: '系统将使用当前账户的信息进行请假申请。',
    leaveTypes: [
      { id: 'type-personal', label: '事假', special: false },
      { id: 'type-sick', label: '病假', special: false },
      { id: 'type-renew', label: '续假', special: true },
    ],
    renewalOptions: [
      { id: 'renew-1', label: 'No.337293', endTime: at(2, 18) },
      { id: 'renew-2', label: 'No.337294', endTime: at(4, 12) },
      { id: 'renew-3', label: 'No.337295', endTime: at(6, 18) },
    ],
    approvers: [
      { id: 'approver-1', name: '林老师', scope: '1至7天' },
      { id: 'approver-2', name: '王老师', scope: '7天以上' },
    ],
    commentPlaceholder: '请输入内容',
  }
  const applyDraft: ApplyDraft = {
    name: account.displayName,
    startTime: '',
    endTime: '',
    leaveTypeId: 'type-personal',
    renewalId: 'renew-1',
    approverId: 'approver-1',
    reason: '',
  }
  const student: RecordStudent = {
    name: account.displayName,
    studentNumber: account.studentNumber,
    gradeMajorClass: account.majorClass,
    phone: account.phone,
  }
  const step = (id: string, name: string, comment: string, approved: boolean): ApprovalStep => ({
    id,
    name,
    comment,
    approved,
  })
  const record = (
    index: number,
    partial: Omit<LeaveRecord, 'id' | 'leaveNumber' | 'duration' | 'student' | 'reportTime' | 'reportComment' | 'evidenceId'> &
      Partial<Pick<LeaveRecord, 'reportTime' | 'reportComment' | 'evidenceId'>>,
  ): LeaveRecord => ({
    id: `demo-${index}`,
    leaveNumber: String(337297 - index),
    duration: computeDuration(partial.startTime, partial.endTime),
    student: { ...student },
    reportTime: partial.reportTime ?? '',
    reportComment: partial.reportComment ?? '',
    evidenceId: partial.evidenceId ?? '',
    ...partial,
  })
  const records: LeaveRecord[] = [
    record(1, {
      createdAt: at(-1, 9, 20),
      startTime: at(1, 8),
      endTime: at(1, 18),
      leaveType: '事假',
      reason: '参加学院组织的学科竞赛',
      status: 3,
      evidenceStatus: 'required',
      evidenceName: '',
      approvers: [
        step('demo-1-step-1', applyConfig.approvers[0].name, '同意，请按时返校', true),
        step('demo-1-step-2', applyConfig.approvers[1].name, '已知悉', true),
      ],
      overdueCount: 0,
    }),
    record(2, {
      createdAt: at(-3, 10),
      startTime: at(-2, 8),
      endTime: at(-1, 18),
      leaveType: '病假',
      reason: '感冒发热前往校医院就诊',
      status: 5,
      evidenceStatus: 'uploaded',
      evidenceName: '门诊证明.jpg',
      approvers: [step('demo-2-step-1', applyConfig.approvers[0].name, '同意，注意休息', true)],
      overdueCount: 1,
    }),
    record(3, {
      createdAt: at(-11, 8, 30),
      startTime: at(-10, 9),
      endTime: at(-9, 18),
      leaveType: '事假',
      reason: '家中有事返乡处理',
      status: 4,
      evidenceStatus: 'none',
      evidenceName: '',
      approvers: [step('demo-3-step-1', applyConfig.approvers[0].name, '同意', true)],
      overdueCount: 0,
      reportTime: at(-9, 20, 10),
      reportComment: '已按时返校',
    }),
    record(4, {
      createdAt: at(0, 9),
      startTime: at(3, 8),
      endTime: at(3, 12),
      leaveType: '事假',
      reason: '上午参加普通话水平测试',
      status: 0,
      evidenceStatus: 'none',
      evidenceName: '',
      approvers: [step('demo-4-step-1', applyConfig.approvers[0].name, '待审批', false)],
      overdueCount: 0,
    }),
    record(5, {
      createdAt: at(-5, 14),
      startTime: at(-4, 8),
      endTime: at(-4, 18),
      leaveType: '事假',
      reason: '前往市区办理个人事务',
      status: 2,
      evidenceStatus: 'required',
      evidenceName: '',
      approvers: [step('demo-5-step-1', applyConfig.approvers[0].name, '材料不完整，请补充后重新申请', false)],
      overdueCount: 0,
    }),
    record(6, {
      createdAt: at(-21, 7, 40),
      startTime: at(-20, 8),
      endTime: at(-18, 18),
      leaveType: '病假',
      reason: '住院复查并遵医嘱休息',
      status: 6,
      evidenceStatus: 'uploaded',
      evidenceName: '检查单.png',
      approvers: [step('demo-6-step-1', applyConfig.approvers[0].name, '同意，请安心休养', true)],
      overdueCount: 1,
      reportTime: at(-17, 10),
      reportComment: '因复诊延误，已补充说明',
    }),
    record(7, {
      createdAt: at(-1, 16),
      startTime: at(5, 8),
      endTime: at(5, 18),
      leaveType: '事假',
      reason: '原计划参加校外培训',
      status: 1,
      evidenceStatus: 'none',
      evidenceName: '',
      approvers: [step('demo-7-step-1', applyConfig.approvers[0].name, '待审批', false)],
      overdueCount: 0,
    }),
    record(8, {
      createdAt: at(-36, 9),
      startTime: at(-30, 8),
      endTime: at(-27, 18),
      leaveType: '续假（病假）',
      reason: '病情需要继续休养，原假已办理续假',
      status: 8,
      evidenceStatus: 'uploaded',
      evidenceName: '复诊记录.jpg',
      approvers: [step('demo-8-step-1', applyConfig.approvers[0].name, '同意续假', true)],
      overdueCount: 0,
    }),
    record(9, {
      createdAt: at(-16, 7),
      startTime: at(-15, 8),
      endTime: at(-14, 18),
      leaveType: '病假',
      reason: '发烧就医后居家观察',
      status: 7,
      evidenceStatus: 'reviewed',
      evidenceName: '校医院证明.jpg',
      approvers: [step('demo-9-step-1', applyConfig.approvers[0].name, '同意', true)],
      overdueCount: 0,
    }),
  ]
  return {
    schemaVersion: SCHEMA_VERSION,
    theme: 'dark',
    account,
    avatar,
    registerNotice:
      '由于您首次使用本系统或因账号设备变动，现需您输入以下信息进行账户绑定。新设备绑定需间隔 0 天以上，请勿频繁更换绑定设备。',
    recordsNotice: '',
    applyConfig,
    applyDraft,
    evidenceByKey: {},
    records,
  }
}

class StateValidationError extends Error {}

function fail(message: string): never {
  throw new StateValidationError(message)
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function readObject(value: unknown, path: string): Record<string, unknown> {
  if (!isPlainObject(value)) fail(`${path} 必须是对象`)
  return value
}

function readArray(value: unknown, path: string, max: number): unknown[] {
  if (!Array.isArray(value)) fail(`${path} 必须是数组`)
  if (value.length > max) fail(`${path} 最多允许 ${max} 项`)
  return value
}

function readString(value: unknown, path: string, options: { allowEmpty?: boolean; max?: number } = {}): string {
  if (typeof value !== 'string') fail(`${path} 必须是文本`)
  const { allowEmpty = false, max = 5000 } = options
  if (!allowEmpty && value.trim().length === 0) fail(`${path} 不能为空`)
  if (value.length > max) fail(`${path} 长度不能超过 ${max} 个字符`)
  return value
}

function readBoolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') fail(`${path} 必须是布尔值`)
  return value
}

function readNumber(value: unknown, path: string, min: number, max: number, integer = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${path} 必须是有效数字`)
  if (value < min || value > max || (integer && !Number.isInteger(value))) {
    fail(`${path} 超出允许范围（${min}–${max}）`)
  }
  return value
}

function readUniqueIds<T extends { id: string }>(items: T[], path: string): void {
  const seen = new Set<string>()
  for (const item of items) {
    if (seen.has(item.id)) fail(`${path} 存在重复的 id：${item.id}`)
    seen.add(item.id)
  }
}

function readDateTime(value: unknown, path: string, allowEmpty = false): string {
  if (allowEmpty && value === '') return ''
  if (!isValidDateTime(value)) fail(`${path} 必须是 YYYY-MM-DD HH:mm 格式的有效时间`)
  return value
}

function readOptionalDateTime(value: unknown, path: string): string {
  if (value === '') return ''
  if (!isValidDateTime(value)) fail(`${path} 必须是 YYYY-MM-DD HH:mm 格式的有效时间`)
  return value
}

function parseAccount(raw: unknown): AccountInfo {
  const source = readObject(raw, '账户信息')
  return {
    displayName: readString(source.displayName, '账户信息.displayName', { max: 40 }),
    studentNumber: readString(source.studentNumber, '账户信息.studentNumber', { max: 30 }),
    majorClass: readString(source.majorClass, '账户信息.majorClass', { max: 80 }),
    phone: readString(source.phone, '账户信息.phone', { max: 30 }),
    role: readString(source.role, '账户信息.role', { max: 30 }),
    bindTime: readDateTime(source.bindTime, '账户信息.bindTime'),
    pushEnabled: readBoolean(source.pushEnabled, '账户信息.pushEnabled'),
  }
}

const AVATAR_DATA_URL_PATTERN = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/
const AVATAR_DATA_URL_MAX_LENGTH = 200_000

function parseAvatar(raw: unknown): AvatarStyle {
  const source = readObject(raw, '头像样式')
  const avatar: AvatarStyle = {
    hue: readNumber(source.hue, '头像样式.hue', 0, 360),
  }
  if (source.dataUrl !== undefined) {
    if (
      typeof source.dataUrl !== 'string' ||
      source.dataUrl.length > AVATAR_DATA_URL_MAX_LENGTH ||
      !AVATAR_DATA_URL_PATTERN.test(source.dataUrl)
    ) {
      fail('头像图片数据格式不正确')
    }
    avatar.dataUrl = source.dataUrl
  }
  return avatar
}

function parseApplyConfig(raw: unknown): ApplyConfig {
  const source = readObject(raw, '请假配置')
  const rawTypes = readArray(source.leaveTypes, '请假类型', 30)
  if (rawTypes.length === 0) fail('请假类型至少保留 1 项')
  const leaveTypes: LeaveTypeOption[] = rawTypes.map((entry, index) => {
    const item = readObject(entry, `请假类型[${index}]`)
    return {
      id: readString(item.id, `请假类型[${index}].id`, { max: 80 }),
      label: readString(item.label, `请假类型[${index}].label`, { max: 40 }),
      special: readBoolean(item.special, `请假类型[${index}].special`),
    }
  })
  readUniqueIds(leaveTypes, '请假类型')
  const rawRenewals = readArray(source.renewalOptions, '续假条目', 30)
  const renewalOptions: RenewalOption[] = rawRenewals.map((entry, index) => {
    const item = readObject(entry, `续假条目[${index}]`)
    return {
      id: readString(item.id, `续假条目[${index}].id`, { max: 80 }),
      label: readString(item.label, `续假条目[${index}].label`, { max: 80 }),
      endTime: readDateTime(item.endTime, `续假条目[${index}].endTime`),
    }
  })
  readUniqueIds(renewalOptions, '续假条目')
  const rawApprovers = readArray(source.approvers, '批假人', 20)
  if (rawApprovers.length === 0) fail('批假人至少保留 1 项')
  const approvers: ApproverOption[] = rawApprovers.map((entry, index) => {
    const item = readObject(entry, `批假人[${index}]`)
    return {
      id: readString(item.id, `批假人[${index}].id`, { max: 80 }),
      name: readString(item.name, `批假人[${index}].name`, { max: 60 }),
      scope: readString(item.scope, `批假人[${index}].scope`, { allowEmpty: true, max: 60 }),
    }
  })
  readUniqueIds(approvers, '批假人')
  return {
    notice: readString(source.notice, '提示横幅文案', { allowEmpty: true, max: 500 }),
    leaveTypes,
    renewalOptions,
    approvers,
    commentPlaceholder: readString(source.commentPlaceholder, '请假原因占位文案', { allowEmpty: true, max: 80 }),
  }
}

function parseApplyDraft(raw: unknown, config: ApplyConfig): ApplyDraft {
  const source = readObject(raw, '请假草稿')
  const leaveTypeId = readString(source.leaveTypeId, '请假草稿.leaveTypeId', { max: 80 })
  const renewalId = readString(source.renewalId, '请假草稿.renewalId', { allowEmpty: true, max: 80 })
  const approverId = readString(source.approverId, '请假草稿.approverId', { max: 80 })
  return {
    name: readString(source.name, '请假草稿.name', { allowEmpty: true, max: 40 }),
    startTime: readDateTime(source.startTime, '请假草稿.startTime', true),
    endTime: readDateTime(source.endTime, '请假草稿.endTime', true),
    leaveTypeId: config.leaveTypes.some((item) => item.id === leaveTypeId) ? leaveTypeId : config.leaveTypes[0].id,
    renewalId: config.renewalOptions.some((item) => item.id === renewalId) ? renewalId : (config.renewalOptions[0]?.id ?? ''),
    approverId: config.approvers.some((item) => item.id === approverId) ? approverId : config.approvers[0].id,
    reason: readString(source.reason, '请假草稿.reason', { allowEmpty: true, max: 1500 }),
  }
}

function parseEvidenceMeta(raw: unknown, path: string): EvidenceMeta {
  const source = readObject(raw, path)
  const previewDataUrl = readString(source.previewDataUrl, `${path}.previewDataUrl`, { max: 700_000 })
  if (!/^data:image\/(?:png|jpeg|webp|gif|bmp);base64,[A-Za-z0-9+/]+={0,2}$/.test(previewDataUrl)) {
    fail(`${path}.previewDataUrl 必须是本地图片缩略图`)
  }
  return {
    id: readString(source.id, `${path}.id`, { max: 100 }),
    name: readString(source.name, `${path}.name`, { max: 255 }),
    mime: readString(source.mime, `${path}.mime`, { max: 80 }),
    size: readNumber(source.size, `${path}.size`, 1, MAX_EVIDENCE_BYTES),
    uploadedAt: readDateTime(source.uploadedAt, `${path}.uploadedAt`),
    previewDataUrl,
    width: readNumber(source.width, `${path}.width`, 1, 100_000),
    height: readNumber(source.height, `${path}.height`, 1, 100_000),
  }
}

function parseApprovalSteps(raw: unknown, path: string): ApprovalStep[] {
  const items = readArray(raw, path, 20)
  return items.map((entry, index) => {
    const item = readObject(entry, `${path}[${index}]`)
    return {
      id: readString(item.id, `${path}[${index}].id`, { max: 80 }),
      name: readString(item.name, `${path}[${index}].name`, { allowEmpty: true, max: 60 }),
      comment: readString(item.comment, `${path}[${index}].comment`, { allowEmpty: true, max: 1000 }),
      approved: readBoolean(item.approved, `${path}[${index}].approved`),
    }
  })
}

function parseRecord(raw: unknown, index: number): LeaveRecord {
  const path = `销假记录[${index}]`
  const source = readObject(raw, path)
  if (!isLeaveStatus(source.status)) fail(`${path}.status 不是有效的状态编号`)
  const status: LeaveStatus = source.status
  if (!isEvidenceStatus(source.evidenceStatus)) fail(`${path}.evidenceStatus 不是有效的证明状态`)
  const evidenceStatus: EvidenceStatus = source.evidenceStatus
  const startTime = readDateTime(source.startTime, `${path}.startTime`)
  const endTime = readDateTime(source.endTime, `${path}.endTime`)
  const start = parseDateTime(startTime) as Date
  const end = parseDateTime(endTime) as Date
  if (end.getTime() <= start.getTime()) fail(`${path} 的截止时间必须晚于开始时间`)
  const recordStudent = readObject(source.student, `${path}.student`)
  const student: RecordStudent = {
    name: readString(recordStudent.name, `${path}.student.name`, { allowEmpty: true, max: 40 }),
    studentNumber: readString(recordStudent.studentNumber, `${path}.student.studentNumber`, { allowEmpty: true, max: 30 }),
    gradeMajorClass: readString(recordStudent.gradeMajorClass, `${path}.student.gradeMajorClass`, { allowEmpty: true, max: 80 }),
    phone: readString(recordStudent.phone, `${path}.student.phone`, { allowEmpty: true, max: 30 }),
  }
  return {
    id: readString(source.id, `${path}.id`, { max: 100 }),
    leaveNumber: readString(source.leaveNumber, `${path}.leaveNumber`, { max: 60 }),
    createdAt: readDateTime(source.createdAt, `${path}.createdAt`),
    startTime,
    endTime,
    duration: readString(source.duration, `${path}.duration`, { allowEmpty: true, max: 60 }),
    leaveType: readString(source.leaveType, `${path}.leaveType`, { allowEmpty: true, max: 80 }),
    ...(source.renewalNumber !== undefined && source.renewalNumber !== null && source.renewalNumber !== ''
      ? { renewalNumber: readString(source.renewalNumber, `${path}.renewalNumber`, { max: 40 }) }
      : {}),
    reason: readString(source.reason, `${path}.reason`, { allowEmpty: true, max: 1500 }),
    status,
    evidenceStatus,
    evidenceName: readString(source.evidenceName, `${path}.evidenceName`, { allowEmpty: true, max: 255 }),
    evidenceId: readString(source.evidenceId, `${path}.evidenceId`, { allowEmpty: true, max: 100 }),
    approvers: parseApprovalSteps(source.approvers, `${path}.approvers`),
    student,
    overdueCount: readNumber(source.overdueCount, `${path}.overdueCount`, 0, 999, true),
    reportTime: readOptionalDateTime(source.reportTime, `${path}.reportTime`),
    reportComment: readString(source.reportComment, `${path}.reportComment`, { allowEmpty: true, max: 1000 }),
  }
}

export type StateValidationResult = { ok: true; state: LeaveState } | { ok: false; error: string }

/**
 * 严格校验导入的 JSON 并重建对象；用于 JSON 导入与 localStorage 读取。
 * 不修改传入对象，拒绝未知版本、越界值和超长资源。
 */
export function validateState(raw: unknown): StateValidationResult {
  try {
    if (!isPlainObject(raw)) fail('备份文件顶层必须是 JSON 对象')
    if (raw.schemaVersion !== SCHEMA_VERSION) fail(`备份版本不受支持，需要 schemaVersion = ${SCHEMA_VERSION}`)
    const theme = raw.theme
    if (theme !== 'auto' && theme !== 'light' && theme !== 'dark') fail('主题设置不是 auto / light / dark')
    const account = parseAccount(raw.account)
    const avatar = parseAvatar(raw.avatar)
    const registerNotice = readString(raw.registerNotice, '绑定页提示文案', { allowEmpty: true, max: 1000 })
    // 记录页提示文案是后加的兼容字段：旧版 v1 备份缺省时按空文案处理。
    const recordsNotice =
      raw.recordsNotice === undefined ? '' : readString(raw.recordsNotice, '记录页提示文案', { allowEmpty: true, max: 500 })
    const applyConfig = parseApplyConfig(raw.applyConfig)
    const applyDraft = parseApplyDraft(raw.applyDraft, applyConfig)
    const evidenceSource = readObject(raw.evidenceByKey, '本地证明元数据')
    const evidenceKeys = Object.keys(evidenceSource)
    if (evidenceKeys.length > 60) fail('本地证明元数据最多允许 60 条')
    const evidenceByKey: Record<string, EvidenceMeta> = {}
    for (const key of evidenceKeys) {
      if (UNSAFE_KEYS.has(key) || key.length === 0 || key.length > 100) fail('本地证明元数据包含不安全的键名')
      evidenceByKey[key] = parseEvidenceMeta(evidenceSource[key], `证明元数据[${key}]`)
    }
    const rawRecords = readArray(raw.records, '销假记录', MAX_RECORDS)
    const records = rawRecords.map((entry, index) => parseRecord(entry, index))
    readUniqueIds(records, '销假记录')
    const leaveNumbers = new Set<string>()
    for (const item of records) {
      if (leaveNumbers.has(item.leaveNumber)) fail(`销假记录存在重复的假务编号：${item.leaveNumber}`)
      leaveNumbers.add(item.leaveNumber)
    }
    return {
      ok: true,
      state: {
        schemaVersion: SCHEMA_VERSION,
        theme: theme as ThemeMode,
        account,
        avatar,
        registerNotice,
        recordsNotice,
        applyConfig,
        applyDraft,
        evidenceByKey,
        records,
      },
    }
  } catch (error) {
    if (error instanceof StateValidationError) return { ok: false, error: error.message }
    return { ok: false, error: '备份文件解析失败，请检查 JSON 内容' }
  }
}

export { EVIDENCE_STATUS_OPTIONS }
