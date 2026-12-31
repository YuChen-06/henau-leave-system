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
import { loadState, saveState } from '../lib/storage'
import { formatDateTime, startOfDay, addDays, setClock, computeDuration } from '../lib/datetime'
import { makeId, nextLeaveNumber } from '../lib/ids'
import { deleteEvidenceBlob } from '../lib/evidence-db'

type SubmitResult = { ok: true; record: LeaveRecord } | { ok: false; errors: ApplyValidationErrors }

export const useLeaveStore = defineStore('leave', () => {
  const state = ref<LeaveState>(loadState())
  const storageError = ref<string | null>(null)
  const lastSavedAt = ref('')

  watch(
    state,
    (value) => {
      const error = saveState(value)
      storageError.value = error
      if (!error) lastSavedAt.value = formatDateTime(new Date())
    },
    { deep: true },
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

  function bindAccount(payload: { displayName: string; studentNumber: string; phone: string }, now: Date = new Date()): void {
    state.value.account.displayName = payload.displayName
    state.value.account.studentNumber = payload.studentNumber
    state.value.account.phone = payload.phone
    state.value.account.bindTime = formatDateTime(now)
    state.value.applyDraft.name = payload.displayName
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

  async function resetAll(): Promise<void> {
    const previousIds = collectEvidenceIds(state.value)
    state.value = createDefaultState()
    storageError.value = null
    lastSavedAt.value = ''
    await deleteUnreferencedBlobs(previousIds, collectEvidenceIds(state.value))
  }

  async function importState(next: LeaveState): Promise<void> {
    // 导入本机备份时需保留备份内元数据仍引用的原图，只清理被替换且不再引用的 Blob。
    const previousIds = collectEvidenceIds(state.value)
    state.value = next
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
      leaveType: type.special && renewal ? `${type.label}（${renewal.label}）` : type.label,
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
      const type = state.value.applyConfig.leaveTypes.find((item) => item.id === state.value.applyDraft.leaveTypeId)
      if (type?.special && list[0]) state.value.applyDraft.startTime = list[0].endTime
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
    setTheme,
    setAvatarDataUrl,
    clearAvatarDataUrl,
    bindAccount,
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
