import { describe, expect, it } from 'vitest'
import { validateApplyDraft, validateRecordForSave, hasApplyErrors, hasRecordErrors } from '../../src/lib/validation'
import { createDefaultState, MAX_IMPORT_BYTES, MAX_RECORDS, validateState } from '../../src/lib/state'
import { createBlankRecord } from '../../src/lib/records'
import { canReportRecord, canUploadRecordEvidence, canWithdrawRecord, isEvidenceStatus, isLeaveStatus } from '../../src/lib/leave-meta'
import { serializeBackup } from '../../src/lib/export'
import type { ApplyDraft, LeaveRecord, LeaveState } from '../../src/types/leave'

const NOW = new Date(2027, 0, 5, 9, 0, 0)
const state = createDefaultState(NOW)

function validDraft(): ApplyDraft {
  const type = state.applyConfig.leaveTypes.find((item) => !item.special) ?? state.applyConfig.leaveTypes[0]
  return {
    name: '示例同学',
    leaveTypeId: type.id,
    renewalId: '',
    approverId: state.applyConfig.approvers[0].id,
    startTime: '2027-01-06 10:00',
    endTime: '2027-01-07 18:00',
    reason: '前往医院复诊，已向辅导员报备。',
  }
}

function validRecord(): LeaveRecord {
  const record = createBlankRecord(state, NOW)
  return {
    ...record,
    id: 'record-test',
    leaveNumber: '337001',
    createdAt: '2027-01-05 08:55',
    startTime: '2027-01-06 10:00',
    endTime: '2027-01-07 18:00',
    leaveType: '病假',
    reason: '医院复诊',
    status: 0,
    evidenceStatus: 'none',
    evidenceName: '',
    evidenceId: '',
    overdueCount: 0,
    reportTime: '',
    reportComment: '',
    approvers: [{ id: 'step-1', name: '示例审批人', comment: '', approved: false }],
  }
}

describe('validateApplyDraft', () => {
  it('完整有效的草稿没有错误', () => {
    expect(validateApplyDraft(validDraft(), state.applyConfig, NOW)).toEqual({})
  })

  it('空草稿返回必填项错误', () => {
    const blank: ApplyDraft = { name: '', leaveTypeId: '', renewalId: '', approverId: '', startTime: '', endTime: '', reason: '' }
    const errors = validateApplyDraft(blank, state.applyConfig, NOW)
    expect(hasApplyErrors(errors)).toBe(true)
    expect(Object.keys(errors).sort()).toEqual(['approverId', 'endTime', 'leaveTypeId', 'name', 'reason', 'startTime'])
  })

  it('开始时间早于当前时间被拒绝，正好等于当前分钟允许', () => {
    const before = { ...validDraft(), startTime: '2027-01-05 08:50', endTime: '2027-01-06 10:00' }
    expect(validateApplyDraft(before, state.applyConfig, NOW).startTime).toBe('开始时间不能早于当前时间。')
    const equal = { ...validDraft(), startTime: '2027-01-05 09:00', endTime: '2027-01-05 10:00' }
    expect(validateApplyDraft(equal, state.applyConfig, NOW).startTime).toBeUndefined()
  })

  it('截止时间必须晚于开始时间', () => {
    const equal = { ...validDraft(), endTime: '2027-01-06 10:00' }
    expect(validateApplyDraft(equal, state.applyConfig, NOW).endTime).toBe('截止时间必须晚于开始时间。')
    const before = { ...validDraft(), endTime: '2027-01-06 09:50' }
    expect(validateApplyDraft(before, state.applyConfig, NOW).endTime).toBe('截止时间必须晚于开始时间。')
  })

  it('接受非整 10 分钟但我们不会生成的格式错误时间', () => {
    const badStart = { ...validDraft(), startTime: '2027-01-06T10:00' }
    expect(validateApplyDraft(badStart, state.applyConfig, NOW).startTime).toContain('格式无效')
    const badEnd = { ...validDraft(), endTime: '2027-02-30 10:00' }
    expect(validateApplyDraft(badEnd, state.applyConfig, NOW).endTime).toContain('格式无效')
  })

  it('续假类型要求选择续假记录且开始时间与记录截止时间一致', () => {
    const special = state.applyConfig.leaveTypes.find((item) => item.special)
    expect(special).toBeTruthy()
    const renewal = state.applyConfig.renewalOptions[0]
    expect(renewal).toBeTruthy()
    const draft = {
      ...validDraft(),
      leaveTypeId: special!.id,
      renewalId: '',
      startTime: renewal.endTime,
      endTime: '2027-02-01 18:00',
    }
    const missing = validateApplyDraft(draft, state.applyConfig, NOW)
    expect(missing.renewalId).toBe('请选择需要续假的记录。')
    expect(missing.startTime).toBeUndefined()

    const mismatched = validateApplyDraft({ ...draft, renewalId: renewal.id, startTime: '2027-01-06 10:00' }, state.applyConfig, NOW)
    expect(mismatched.startTime).toBe('续假的开始时间需与所选记录的截止时间一致。')

    const valid = validateApplyDraft({ ...draft, renewalId: renewal.id }, state.applyConfig, NOW)
    expect(valid.renewalId).toBeUndefined()
    expect(valid.startTime).toBeUndefined()
  })

  it('姓名、原因长度与选项有效性', () => {
    const longName = { ...validDraft(), name: '名'.repeat(41) }
    expect(validateApplyDraft(longName, state.applyConfig, NOW).name).toBe('姓名不能超过 40 个字符。')
    const longReason = { ...validDraft(), reason: '因'.repeat(1001) }
    expect(validateApplyDraft(longReason, state.applyConfig, NOW).reason).toBe('请假原因不能超过 1000 个字符。')
    const badOptions = { ...validDraft(), leaveTypeId: 'missing', approverId: 'missing' }
    const errors = validateApplyDraft(badOptions, state.applyConfig, NOW)
    expect(errors.leaveTypeId).toBe('请选择有效的请假类型。')
    expect(errors.approverId).toBe('请选择批假人。')
  })
})

describe('validateRecordForSave', () => {
  it('有效记录可以保存', () => {
    expect(validateRecordForSave(validRecord(), state.records, NOW)).toEqual({})
  })

  it('假务编号必填、限长且不可重复（自身除外）', () => {
    expect(validateRecordForSave({ ...validRecord(), leaveNumber: '  ' }, state.records, NOW).leaveNumber).toBe('请填写假务编号。')
    expect(validateRecordForSave({ ...validRecord(), leaveNumber: 'L'.repeat(61) }, state.records, NOW).leaveNumber).toContain('不能超过 60')
    const existing = validRecord()
    const duplicate = { ...validRecord(), id: 'another', leaveNumber: existing.leaveNumber }
    expect(validateRecordForSave(duplicate, [existing], NOW).leaveNumber).toBe('该假务编号已存在，请更换后重试。')
    expect(validateRecordForSave({ ...duplicate, id: existing.id }, [existing], NOW).leaveNumber).toBeUndefined()
  })

  it('校验时间、姓名、学号、类型与原因', () => {
    const errors = validateRecordForSave(
      {
        ...validRecord(),
        createdAt: 'bad',
        startTime: 'bad',
        endTime: '2027-01-06 10:00',
        leaveType: '',
        reason: ' ',
        student: { ...validRecord().student, name: '', studentNumber: '' },
      },
      [],
      NOW,
    )
    expect(errors.createdAt).toBeTruthy()
    expect(errors.startTime).toBeTruthy()
    expect(errors.leaveType).toBeTruthy()
    expect(errors.reason).toBeTruthy()
    expect(errors.studentName).toBeTruthy()
    expect(errors.studentNumber).toBeTruthy()
    const reversed = validateRecordForSave({ ...validRecord(), startTime: '2027-01-07 18:00', endTime: '2027-01-06 10:00' }, [], NOW)
    expect(reversed.endTime).toBe('截止时间必须晚于开始时间。')
  })

  it('销假状态与销假时间、原因联动校验', () => {
    const normalNoTime = validateRecordForSave({ ...validRecord(), status: 4 }, [], NOW)
    expect(normalNoTime.reportTime).toContain('需要填写销假时间')
    const normal = validateRecordForSave({ ...validRecord(), status: 4, reportTime: '2027-01-07 18:00' }, [], NOW)
    expect(normal.reportTime).toBeUndefined()
    const overdueNoComment = validateRecordForSave({ ...validRecord(), status: 6, reportTime: '2027-01-07 18:00' }, [], NOW)
    expect(overdueNoComment.reportComment).toContain('需要填写销假原因说明')
    const overdue = validateRecordForSave({ ...validRecord(), status: 6, reportTime: '2027-01-07 18:00', reportComment: '已补交证明' }, [], NOW)
    expect(overdue.reportComment).toBeUndefined()
    const farFuture = validateRecordForSave({ ...validRecord(), status: 4, reportTime: '2029-01-01 10:00' }, [], NOW)
    expect(farFuture.reportTime).toContain('超出合理范围')
  })

  it('证明状态决定是否需要文件名', () => {
    const missingName = validateRecordForSave({ ...validRecord(), evidenceStatus: 'uploaded', evidenceName: '' }, [], NOW)
    expect(missingName.evidenceName).toContain('需要证明文件名')
    const uploaded = validateRecordForSave({ ...validRecord(), evidenceStatus: 'uploaded', evidenceName: '证明.png' }, [], NOW)
    expect(uploaded.evidenceName).toBeUndefined()
    const reviewed = validateRecordForSave({ ...validRecord(), evidenceStatus: 'reviewed', evidenceName: '证明.png' }, [], NOW)
    expect(reviewed.evidenceName).toBeUndefined()
    const none = validateRecordForSave({ ...validRecord(), evidenceStatus: 'none', evidenceName: '' }, [], NOW)
    expect(none.evidenceName).toBeUndefined()
  })

  it('审批人数量与名称、逾期次数校验', () => {
    expect(validateRecordForSave({ ...validRecord(), approvers: [] }, [], NOW).approvers).toContain('至少保留一位')
    const blank = validateRecordForSave({ ...validRecord(), approvers: [{ id: '1', name: '甲', comment: '', approved: false }, { id: '2', name: '  ', comment: '', approved: false }] }, [], NOW)
    expect(blank.approvers).toBe('第 2 位审批人的名称不能为空。')
    const badCount = validateRecordForSave({ ...validRecord(), overdueCount: 1.5 }, [], NOW)
    expect(badCount.overdueCount).toBeTruthy()
    const negative = validateRecordForSave({ ...validRecord(), overdueCount: -1 }, [], NOW)
    expect(negative.overdueCount).toBeTruthy()
  })
})

describe('状态元数据与记录动作', () => {
  it('类型守卫', () => {
    expect(isLeaveStatus(0)).toBe(true)
    expect(isLeaveStatus(8)).toBe(true)
    expect(isLeaveStatus(9)).toBe(false)
    expect(isLeaveStatus('4')).toBe(false)
    expect(isEvidenceStatus('uploaded')).toBe(true)
    expect(isEvidenceStatus('done')).toBe(false)
  })

  it('撤回、销假、补充证明的可用条件', () => {
    const base = validRecord()
    expect(canWithdrawRecord(base)).toBe(true)
    expect(canWithdrawRecord({ ...base, status: 1 })).toBe(false)
    expect(canReportRecord(base)).toBe(false)
    expect(canReportRecord({ ...base, status: 3 })).toBe(true)
    expect(canReportRecord({ ...base, status: 5 })).toBe(true)
    expect(canReportRecord({ ...base, status: 4 })).toBe(false)
    expect(canUploadRecordEvidence(base)).toBe(true)
    expect(canUploadRecordEvidence({ ...base, evidenceStatus: 'uploaded' })).toBe(false)
    expect(canUploadRecordEvidence({ ...base, evidenceStatus: 'required' })).toBe(true)
  })
})

describe('state 默认值、导入导出与校验', () => {
  it('默认状态可序列化并通过校验', () => {
    const result = validateState(JSON.parse(JSON.stringify(state)))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.records).toHaveLength(state.records.length)
      expect(result.state.applyConfig.leaveTypes.length).toBeGreaterThanOrEqual(2)
      expect(result.state.applyConfig.approvers.length).toBeGreaterThanOrEqual(1)
    }
  })

  it('校验拒绝非对象、缺失字段与不支持的 schemaVersion', () => {
    expect(validateState(null).ok).toBe(false)
    expect(validateState([]).ok).toBe(false)
    expect(validateState({ ...state, schemaVersion: 2 }).ok).toBe(false)
    expect(validateState({ ...state, records: 'oops' }).ok).toBe(false)
    expect(validateState({ ...state, theme: 'neon' }).ok).toBe(false)
  })

  it('校验拒绝重复的请假类型 / 批假人 / 记录编号', () => {
    const duplicatedTypes: LeaveState = JSON.parse(JSON.stringify(state))
    duplicatedTypes.applyConfig.leaveTypes.push({ ...duplicatedTypes.applyConfig.leaveTypes[0] })
    expect(validateState(duplicatedTypes).ok).toBe(false)

    const duplicatedRecords: LeaveState = JSON.parse(JSON.stringify(state))
    duplicatedRecords.records[1].leaveNumber = duplicatedRecords.records[0].leaveNumber
    expect(validateState(duplicatedRecords).ok).toBe(false)
  })

  it('校验超长记录数、危险键与无效图片 data URL', () => {
    const tooMany: LeaveState = JSON.parse(JSON.stringify(state))
    tooMany.records = Array.from({ length: MAX_RECORDS + 1 }, (_, index) => ({ ...validRecord(), id: `rec-${index}`, leaveNumber: `NO-${index}` }))
    expect(validateState(tooMany).ok).toBe(false)

    const polluted: LeaveState = JSON.parse(JSON.stringify(state))
    polluted.evidenceByKey['__proto__'] = {
      id: 'x',
      name: 'x.png',
      mime: 'image/png',
      size: 10,
      uploadedAt: '2027-01-05 09:00',
      previewDataUrl: 'data:text/html;base64,AAAA',
      width: 1,
      height: 1,
    }
    expect(validateState(polluted).ok).toBe(false)

    for (const previewDataUrl of [
      'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      'data:image/png;base64,AAAA"><script>alert(1)</script>',
    ]) {
      const unsafeImage: LeaveState = JSON.parse(JSON.stringify(state))
      unsafeImage.evidenceByKey.rec = {
        id: 'evidence-1',
        name: 'proof.png',
        mime: 'image/png',
        size: 10,
        uploadedAt: '2027-01-05 09:00',
        previewDataUrl,
        width: 1,
        height: 1,
      }
      expect(validateState(unsafeImage).ok).toBe(false)
    }
  })

  it('旧备份中的多余 editMode 字段不会进入重建后的状态', () => {
    const legacy = { ...JSON.parse(JSON.stringify(state)), editMode: true }
    const result = validateState(legacy)
    expect(result.ok).toBe(true)
    if (result.ok) expect('editMode' in result.state).toBe(false)
  })

  it('备份导出不包含原始图片 Blob，仅保留可读元数据', () => {
    const exported = serializeBackup(state)
    expect(exported).not.toContain('data:')
    const parsed = JSON.parse(exported) as LeaveState
    expect(parsed.schemaVersion).toBe(1)
    expect(JSON.stringify(parsed)).toBe(JSON.stringify(JSON.parse(JSON.stringify(state))))
    expect(MAX_IMPORT_BYTES).toBe(2 * 1024 * 1024)
  })
})

describe('本地上传头像校验', () => {
  it('接受压缩后的 png/jpeg/webp data URL，并随备份往返', () => {
    for (const dataUrl of [
      'data:image/png;base64,iVBORw0KGgo=',
      'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      'data:image/webp;base64,UklGRhIAAABXRUJQ',
    ]) {
      const next = JSON.parse(JSON.stringify(state)) as LeaveState
      next.avatar = { ...next.avatar, dataUrl }
      const result = validateState(next)
      expect(result.ok).toBe(true)
      if (result.ok) expect(result.state.avatar.dataUrl).toBe(dataUrl)
      expect(serializeBackup(next)).toContain(dataUrl)
    }
  })

  it('拒绝脚本、SVG、未知协议或过长的头像数据', () => {
    const invalid = [
      'javascript:alert(1)',
      'data:text/html;base64,PHNjcmlwdD4=',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'data:image/png;base64,not-base64!',
      `data:image/png;base64,${'A'.repeat(200_001)}`,
    ]
    for (const dataUrl of invalid) {
      const next = JSON.parse(JSON.stringify(state)) as LeaveState
      next.avatar = { ...next.avatar, dataUrl }
      expect(validateState(next).ok).toBe(false)
    }
  })
})
