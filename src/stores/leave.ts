import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { ApplyValidationErrors } from '../lib/validation'
import { hasApplyErrors, validateApplyDraft } from '../lib/validation'
import type {
  ApproverOption,
  EvidenceMeta,
  LeaveRecord,
  LeaveState,
  LeaveTypeOption,
  RenewalOption,
  ThemeMode,
} from '../types/leave'
import { createDefaultState } from '../lib/state'
import { loadState, removePersistedState, saveState } from '../lib/storage'
import { formatDateTime, startOfDay, addDays, setClock, computeDuration } from '../lib/datetime'
import { makeId, nextLeaveNumber } from '../lib/ids'
import { clearEvidenceBlobs, deleteEvidenceBlob } from '../lib/evidence-db'
import { usePreferencesStore } from './preferences'

type SubmitResult = { ok: true; record: LeaveRecord } | { ok: false; errors: ApplyValidationErrors }

export const useLeaveStore = defineStore('leave', () => {
  const preferences = usePreferencesStore()
  const state = ref<LeaveState>(loadState())
  const storageError = ref<string | null>(null)
  const lastSavedAt = ref('')
  /** 侧栏与手机预览共同选中的销假记录；运行时状态，同时同步到偏好存储。 */
  const activeRecordId = ref(
    state.value.records.some((item) => item.id === preferences.activeRecordId)
      ? preferences.activeRecordId
      : (state.value.records[0]?.id ?? ''),
  )
  let persistPaused = false

  watch(
    state,
    (value) => {
      if (persistPaused) return
      const error = saveState(value)
      storageError.value = error
      if (!error) lastSavedAt.value = formatDateTime(new Date())
    },
    { deep: true, flush: 'sync' },
  )

  // 账户姓名与请假页姓名是同一份内容：无论在侧栏还是手机预览里修改，都实时双向同步。
  watch(
    () => state.value.account.displayName,
    (name) => {
      if (state.value.applyDraft.name !== name) state.value.applyDraft.name = name
    },
  )
  watch(
    () => state.value.applyDraft.name,
    (name) => {
      if (state.value.account.displayName !== name) state.value.account.displayName = name
    },
  )

  function setTheme(theme: ThemeMode): void {
    state.value.theme = theme
  }

  function setEvidence(key: string, meta: EvidenceMeta): void {
    const previous = state.value.evidenceByKey[key]
    state.value.evidenceByKey[key] = meta
    if (previous && previous.id !== meta.id) {
      void deleteEvidenceBlob(previous.id).catch(() => undefined)
    }
    if (key === 'apply') return
    const record = state.value.records.find((item) => item.id === key)
    if (record) {
      record.evidenceName = meta.name
      record.evidenceId = meta.id
      record.evidenceStatus = 'uploaded'
    }
  }

  async function removeEvidence(key: string): Promise<void> {
    const meta = state.value.evidenceByKey[key]
    delete state.value.evidenceByKey[key]
    if (key !== 'apply') {
      const record = state.value.records.find((item) => item.id === key)
      if (record) {
        record.evidenceName = ''
        record.evidenceId = ''
        record.evidenceStatus = 'required'
      }
    }
    if (meta?.id) {
      try {
        await deleteEvidenceBlob(meta.id)
      } catch {
        // 索引库不可用时仍以元数据为准，避免阻断删除操作。
      }
    }
  }

  function collectEvidenceIds(value: LeaveState): Set<string> {
    const ids = new Set<string>()
    for (const meta of Object.values(value.evidenceByKey)) ids.add(meta.id)
    for (const record of value.records) {
      if (record.evidenceId) ids.add(record.evidenceId)
    }
    return ids
  }

  async function deleteUnreferencedBlobs(previousIds: Set<string>, keepIds: Set<string>): Promise<void> {
    const stale = Array.from(previousIds).filter((id) => !keepIds.has(id))
    await Promise.allSettled(stale.map((id) => deleteEvidenceBlob(id)))
  }

  /** 清空本应用的状态/偏好存储、偏好 Cookie 与全部证明原图，并恢复默认数据（不再回写默认状态）。 */
  async function resetAll(): Promise<void> {
    persistPaused = true
    try {
      state.value = createDefaultState()
      storageError.value = null
      lastSavedAt.value = ''
      removePersistedState()
      preferences.resetAll()
      activeRecordId.value = state.value.records[0]?.id ?? ''
      const results = await Promise.allSettled([clearEvidenceBlobs()])
      if (results[0]?.status === 'rejected') {
        storageError.value = '浏览器拒绝清理证明图片缓存，请检查隐私设置后重试。'
      }
    } finally {
      persistPaused = false
    }
  }

  async function importState(next: LeaveState): Promise<void> {
    // 导入本机备份时需保留备份内元数据仍引用的原图，只清理被替换且不再引用的 Blob。
    const previousIds = collectEvidenceIds(state.value)
    state.value = next
    if (!next.records.some((item) => item.id === activeRecordId.value)) {
      activeRecordId.value = next.records[0]?.id ?? ''
    }
    preferences.setActiveRecordId(activeRecordId.value)
    await deleteUnreferencedBlobs(previousIds, collectEvidenceIds(next))
  }

  function resetApplyDraft(): void {
    const config = state.value.applyConfig
    state.value.applyDraft = {
      name: state.value.account.displayName,
      startTime: '',
      endTime: '',
      leaveTypeId: config.leaveTypes[0]?.id ?? '',
      renewalId: config.renewalOptions[0]?.id ?? '',
      approverId: config.approvers[0]?.id ?? '',
      reason: '',
    }
  }

  async function resetApply(): Promise<void> {
    await removeEvidence('apply')
    resetApplyDraft()
  }

  /** 选择“续假”或更换续假条目时，用原假截止时间回填开始时间。 */
  function syncRenewalStart(): void {
    const config = state.value.applyConfig
    const type = config.leaveTypes.find((item) => item.id === state.value.applyDraft.leaveTypeId)
    if (!type?.special) return
    const renewal = config.renewalOptions.find((item) => item.id === state.value.applyDraft.renewalId)
    if (renewal) state.value.applyDraft.startTime = renewal.endTime
  }

  function submitApplication(now: Date = new Date()): SubmitResult {
    const config = state.value.applyConfig
    const draft = state.value.applyDraft
    const errors = validateApplyDraft(draft, config, now)
    if (hasApplyErrors(errors)) return { ok: false, errors }
    const type = config.leaveTypes.find((item) => item.id === draft.leaveTypeId)
    const approver = config.approvers.find((item) => item.id === draft.approverId)
    if (!type || !approver) {
      return { ok: false, errors: { leaveTypeId: '请假类型或批假人不存在。' } }
    }
    const renewal = config.renewalOptions.find((item) => item.id === draft.renewalId)
    const id = makeId('rec')
    const meta = state.value.evidenceByKey.apply
    const record: LeaveRecord = {
      id,
      leaveNumber: nextLeaveNumber(state.value.records, now),
      createdAt: formatDateTime(now),
      startTime: draft.startTime,
      endTime: draft.endTime,
      duration: computeDuration(draft.startTime, draft.endTime),
      leaveType: type.label,
      ...(type.special && renewal ? { renewalNumber: renewal.label.replace(/^No\.\s*/i, '') } : {}),
      reason: draft.reason.trim(),
      status: 0,
      evidenceStatus: meta ? 'uploaded' : 'none',
      evidenceName: meta?.name ?? '',
      evidenceId: meta?.id ?? '',
      approvers: [{ id: makeId('step'), name: approver.name, comment: '待审批', approved: false }],
      student: {
        name: draft.name.trim(),
        studentNumber: state.value.account.studentNumber,
        gradeMajorClass: state.value.account.majorClass,
        phone: state.value.account.phone,
      },
      overdueCount: 0,
      reportTime: '',
      reportComment: '',
    }
    state.value.records.unshift(record)
    if (meta) {
      state.value.evidenceByKey[id] = meta
      delete state.value.evidenceByKey.apply
    }
    resetApplyDraft()
    return { ok: true, record }
  }

  function addLeaveType(): LeaveTypeOption {
    const item: LeaveTypeOption = { id: makeId('type'), label: '新请假类型', special: false }
    state.value.applyConfig.leaveTypes.push(item)
    return item
  }

  function setActiveRecord(id: string): void {
    if (!state.value.records.some((item) => item.id === id)) return
    activeRecordId.value = id
    preferences.setActiveRecordId(id)
  }

  function withdrawRecord(id: string): boolean {
    const record = state.value.records.find((item) => item.id === id)
    if (!record || record.status !== 0) return false
    record.status = 1
    return true
  }

  /** 立即销假：3 → 4；逾期 5 → 6，逾期原因必填并保留在记录中。 */
  function reportRecord(id: string, now: Date = new Date()): boolean {
    const record = state.value.records.find((item) => item.id === id)
    if (!record || (record.status !== 3 && record.status !== 5)) return false
    if (record.status === 5 && !record.reportComment.trim()) return false
    record.status = record.status === 3 ? 4 : 6
    record.reportTime = formatDateTime(now)
    return true
  }

  function removeLeaveType(id: string): boolean {
    const list = state.value.applyConfig.leaveTypes
    if (list.length <= 1) return false
    const index = list.findIndex((item) => item.id === id)
    if (index < 0) return false
    list.splice(index, 1)
    if (state.value.applyDraft.leaveTypeId === id) {
      state.value.applyDraft.leaveTypeId = list[0].id
      syncRenewalStart()
    }
    return true
  }

  function addRenewalOption(now: Date = new Date()): RenewalOption {
    const endTime = formatDateTime(setClock(addDays(startOfDay(now), 2), 18))
    const item: RenewalOption = { id: makeId('renew'), label: '新续假条目', endTime }
    state.value.applyConfig.renewalOptions.push(item)
    if (!state.value.applyDraft.renewalId) state.value.applyDraft.renewalId = item.id
    return item
  }

  function removeRenewalOption(id: string): boolean {
    const list = state.value.applyConfig.renewalOptions
    const index = list.findIndex((item) => item.id === id)
    if (index < 0) return false
    list.splice(index, 1)
    if (state.value.applyDraft.renewalId === id) {
      state.value.applyDraft.renewalId = list[0]?.id ?? ''
      syncRenewalStart()
    }
    return true
  }

  function addApprover(): ApproverOption {
    const item: ApproverOption = { id: makeId('approver'), name: '新增批假人', scope: '全部天数' }
    state.value.applyConfig.approvers.push(item)
    return item
  }

  function removeApprover(id: string): boolean {
    const list = state.value.applyConfig.approvers
    if (list.length <= 1) return false
    const index = list.findIndex((item) => item.id === id)
    if (index < 0) return false
    list.splice(index, 1)
    if (state.value.applyDraft.approverId === id) state.value.applyDraft.approverId = list[0].id
    return true
  }

  function setAvatarDataUrl(dataUrl: string): void {
    state.value.avatar.dataUrl = dataUrl
  }

  function clearAvatarDataUrl(): void {
    delete state.value.avatar.dataUrl
  }

  return {
    state,
    storageError,
    lastSavedAt,
    activeRecordId,
    setTheme,
    setAvatarDataUrl,
    clearAvatarDataUrl,
    setActiveRecord,
    withdrawRecord,
    reportRecord,
    setEvidence,
    removeEvidence,
    resetAll,
    importState,
    resetApplyDraft,
    resetApply,
    syncRenewalStart,
    submitApplication,
    addLeaveType,
    removeLeaveType,
    addRenewalOption,
    removeRenewalOption,
    addApprover,
    removeApprover,
  }
})
