import { describe, expect, it } from 'vitest'
import { hasApplyErrors, validateApplyDraft } from '../../src/lib/validation'
import { createDefaultState, MAX_IMPORT_BYTES, MAX_RECORDS, validateState } from '../../src/lib/state'
import { isEvidenceStatus, isLeaveStatus } from '../../src/lib/leave-meta'
import { serializeBackup } from '../../src/lib/export'
import { avatarInitial } from '../../src/lib/avatar'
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
  return {
    id: 'record-test',
    leaveNumber: '337001',
    createdAt: '2027-01-05 08:55',
    startTime: '2027-01-06 10:00',
    endTime: '2027-01-07 18:00',
    leaveType: '病假',
    reason: '医院复诊',
    duration: '1 天 8 小时',
    status: 0,
    student: { name: '示例同学', studentNumber: '20270001', gradeMajorClass: '示例专业 1 班', phone: '13800000000' },
    approvers: [{ id: 'step-1', name: '示例审批人', comment: '', approved: false }],
    evidenceStatus: 'none',
    evidenceName: '',
    evidenceId: '',
    overdueCount: 0,
    reportTime: '',
    reportComment: '',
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
    const equal = { ...validDraft(), startTime: '2027-01-05 09:00', endTime: '2027-01-06 10:00' }
    expect(validateApplyDraft(equal, state.applyConfig, NOW).startTime).toBeUndefined()
  })

  it('截止时间必须晚于开始时间', () => {
    const draft = { ...validDraft(), startTime: '2027-01-06 10:00', endTime: '2027-01-06 10:00' }
    expect(validateApplyDraft(draft, state.applyConfig, NOW).endTime).toBe('截止时间必须晚于开始时间。')
  })

  it('续假必须选择原假记录，但开始时间只做自动回填、不强制锁死', () => {
    const config = state.applyConfig
    const draft = validDraft()
    const special = config.leaveTypes.find((item) => item.special)
    const renewal = config.renewalOptions[0]
    if (special && renewal) {
      draft.leaveTypeId = special.id
      draft.renewalId = renewal.id
      draft.startTime = renewal.endTime
      draft.endTime = '2099-01-02 18:00'
      expect(validateApplyDraft(draft, config, NOW).startTime).toBeUndefined()
      draft.startTime = '2099-01-01 08:00'
      expect(validateApplyDraft(draft, config, NOW).startTime).toBeUndefined()
      draft.renewalId = ''
      expect(validateApplyDraft(draft, config, NOW).renewalId).toBe('请选择需要续假的记录。')
    }
  })

  it('姓名/原因长度和批假人合法性', () => {
    const draft = { ...validDraft(), name: '名'.repeat(41), reason: '因'.repeat(1001), approverId: 'missing' }
    const errors = validateApplyDraft(draft, state.applyConfig, NOW)
    expect(errors.name).toContain('40')
    expect(errors.reason).toContain('1000')
    expect(errors.approverId).toBe('请选择批假人。')
  })
})

describe('状态元数据', () => {
  it('类型守卫', () => {
    expect(isLeaveStatus(0)).toBe(true)
    expect(isLeaveStatus(8)).toBe(true)
    expect(isLeaveStatus(9)).toBe(false)
    expect(isLeaveStatus('4')).toBe(false)
    expect(isEvidenceStatus('uploaded')).toBe(true)
    expect(isEvidenceStatus('done')).toBe(false)
  })

  it('首字头像取姓名第一个字并回退', () => {
    expect(avatarInitial('陈同学')).toBe('陈')
    expect(avatarInitial('  张 三')).toBe('张')
    expect(avatarInitial('')).toBe('同')
  })
})

describe('state 默认值、导入导出与校验', () => {
  it('默认状态可序列化并通过校验，且精简掉微信号与头像首字', () => {
    expect('wechatId' in state.account).toBe(false)
    expect('initials' in state.avatar).toBe(false)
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

  it('旧备份中的 wechatId/initials/editMode 等多余字段不会进入重建后的状态', () => {
    const legacy = {
      ...JSON.parse(JSON.stringify(state)),
      editMode: true,
      account: { ...state.account, wechatId: 'legacy' },
      avatar: { ...state.avatar, initials: '旧' },
    }
    const result = validateState(legacy)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect('editMode' in result.state).toBe(false)
      expect('wechatId' in result.state.account).toBe(false)
      expect('initials' in result.state.avatar).toBe(false)
    }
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
