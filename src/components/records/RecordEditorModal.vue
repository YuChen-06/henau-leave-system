<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import AppIcon from '../ui/AppIcon.vue'
import BaseModal from '../ui/BaseModal.vue'
import DateTimePicker from '../ui/DateTimePicker.vue'
import { useLeaveStore } from '../../stores/leave'
import { useToast } from '../../composables/useToast'
import { cloneRecord } from '../../lib/records'
import { computeDuration } from '../../lib/datetime'
import { makeId } from '../../lib/ids'
import { EVIDENCE_STATUS_META, EVIDENCE_STATUS_OPTIONS, LEAVE_STATUS_META, LEAVE_STATUS_OPTIONS } from '../../lib/leave-meta'
import type { RecordField, RecordValidationErrors } from '../../lib/validation'
import type { EvidenceStatus, LeaveRecord, LeaveStatus } from '../../types/leave'

const props = defineProps<{
  open: boolean
  record: LeaveRecord | null
  isNew: boolean
}>()
const emit = defineEmits<{ close: []; saved: [record: LeaveRecord, isNew: boolean] }>()

const store = useLeaveStore()
const { pushToast } = useToast()
const uid = useId()
const bodyRef = ref<HTMLElement | null>(null)
const form = ref<LeaveRecord | null>(null)
const errors = ref<RecordValidationErrors>({})
let initializedKey = ''

watch(
  [() => props.open, () => props.record] as const,
  ([open, record]) => {
    if (!open) {
      initializedKey = ''
      return
    }
    if (!record) return
    const key = `${props.isNew ? 'new' : 'edit'}:${record.id}`
    if (key === initializedKey && form.value) return
    initializedKey = key
    form.value = cloneRecord(record)
    errors.value = {}
  },
  { immediate: true },
)

function fid(name: string): string {
  return `record-${uid}-${name}`
}

const durationPreview = computed(() => (form.value ? computeDuration(form.value.startTime, form.value.endTime) : ''))
const leaveStatusLabel = (status: LeaveStatus): string => LEAVE_STATUS_META[status].label
const evidenceStatusLabel = (status: EvidenceStatus): string => EVIDENCE_STATUS_META[status].label

function clearError(field: RecordField): void {
  if (!(field in errors.value)) return
  const next = { ...errors.value }
  delete next[field]
  errors.value = next
}

function onTimeUpdate(field: 'createdAt' | 'startTime' | 'endTime' | 'reportTime', value: string): void {
  if (!form.value) return
  form.value[field] = value
  clearError(field)
  if (field === 'startTime' || field === 'endTime') {
    if (form.value.startTime && form.value.endTime && computeDuration(form.value.startTime, form.value.endTime)) {
      form.value.duration = computeDuration(form.value.startTime, form.value.endTime)
    }
  }
}

function clearReportTime(): void {
  if (!form.value) return
  form.value.reportTime = ''
  clearError('reportTime')
}

function addApprover(): void {
  if (!form.value) return
  form.value.approvers.push({ id: makeId('step'), name: '', comment: '', approved: false })
  clearError('approvers')
  const index = form.value.approvers.length - 1
  void nextTick(() => {
    bodyRef.value?.querySelector<HTMLInputElement>(`[data-testid="approver-name-${index}"]`)?.focus()
  })
}

function removeApprover(index: number): void {
  if (!form.value) return
  form.value.approvers.splice(index, 1)
  clearError('approvers')
}

function onEvidenceStatusChange(): void {
  clearError('evidenceStatus')
  clearError('evidenceName')
}

async function save(): Promise<void> {
  if (!form.value) return
  const payload = cloneRecord(form.value)
  payload.leaveNumber = payload.leaveNumber.trim()
  payload.leaveType = payload.leaveType.trim()
  payload.reason = payload.reason.trim()
  payload.evidenceName = payload.evidenceName.trim()
  payload.reportTime = payload.reportTime.trim()
  payload.reportComment = payload.reportComment.trim()
  payload.student.name = payload.student.name.trim()
  payload.student.studentNumber = payload.student.studentNumber.trim()
  payload.student.gradeMajorClass = payload.student.gradeMajorClass.trim()
  payload.student.phone = payload.student.phone.trim()
  payload.approvers = payload.approvers.map((step) => ({
    ...step,
    name: step.name.trim(),
    comment: step.comment.trim(),
  }))
  if (typeof payload.overdueCount === 'number' && Number.isFinite(payload.overdueCount)) {
    payload.overdueCount = Math.trunc(payload.overdueCount)
  }
  const computed = computeDuration(payload.startTime, payload.endTime)
  if (computed) payload.duration = computed

  const result = props.isNew ? store.addRecord(payload) : store.updateRecord(payload)
  if (!result.ok) {
    errors.value = result.errors
    const count = Object.keys(result.errors).length
    pushToast(`还有 ${count} 项需要修正，请检查标红的字段。`, 'error')
    await nextTick()
    const approverInput = bodyRef.value?.querySelector<HTMLElement>('[data-testid^="approver-name-"]')
    const target =
      errors.value.approvers && approverInput
        ? approverInput
        : bodyRef.value?.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (target) {
      target.scrollIntoView({ block: 'center', behavior: 'smooth' })
      target.focus({ preventScroll: true })
    }
    return
  }
  errors.value = {}
  pushToast(
    props.isNew ? `已新增记录 ${payload.leaveNumber}` : `已保存记录 ${payload.leaveNumber} 的修改`,
    'success',
  )
  emit('saved', payload, props.isNew)
  emit('close')
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="isNew ? '新增销假记录' : '编辑销假记录'"
    :subtitle="isNew ? '填写信息后保存' : `编辑 ${record?.leaveNumber ?? ''}`"
    size="lg"
    :close-on-backdrop="false"
    @close="emit('close')"
  >
    <div v-if="form" ref="bodyRef" class="record-form" data-testid="record-editor">
      <section class="editor-section">
        <h3 class="section-title">基本信息</h3>
        <div class="form-grid-2">
          <div class="form-field">
            <label class="form-label" :for="fid('number')">
              <span class="form-label-text">假务编号<span class="required-mark" aria-hidden="true">*</span></span>
            </label>
            <input
              :id="fid('number')"
              v-model="form.leaveNumber"
              class="text-input"
              :class="{ 'is-invalid': Boolean(errors.leaveNumber) }"
              type="text"
              maxlength="60"
              :aria-invalid="Boolean(errors.leaveNumber)"
              :aria-describedby="errors.leaveNumber ? `${uid}-number-error` : undefined"
              data-testid="record-number"
              @input="clearError('leaveNumber')"
            />
            <p v-if="errors.leaveNumber" :id="`${uid}-number-error`" class="field-error" role="alert">{{ errors.leaveNumber }}</p>
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('createdAt')">
              <span class="form-label-text">提交时间<span class="required-mark" aria-hidden="true">*</span></span>
            </label>
            <DateTimePicker
              :id="fid('createdAt')"
              :open="false"
              :model-value="form.createdAt"
              :error="errors.createdAt"
              title="选择提交日期与时间"
              placeholder="选择提交日期与时间"
              data-testid="record-created-at"
              @update:model-value="onTimeUpdate('createdAt', $event)"
            />
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('studentName')">
              <span class="form-label-text">请假人姓名<span class="required-mark" aria-hidden="true">*</span></span>
            </label>
            <input
              :id="fid('studentName')"
              v-model="form.student.name"
              class="text-input"
              :class="{ 'is-invalid': Boolean(errors.studentName) }"
              type="text"
              maxlength="40"
              :aria-invalid="Boolean(errors.studentName)"
              data-testid="record-student-name"
              @input="clearError('studentName')"
            />
            <p v-if="errors.studentName" class="field-error" role="alert">{{ errors.studentName }}</p>
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('studentNumber')">
              <span class="form-label-text">学号<span class="required-mark" aria-hidden="true">*</span></span>
            </label>
            <input
              :id="fid('studentNumber')"
              v-model="form.student.studentNumber"
              class="text-input"
              :class="{ 'is-invalid': Boolean(errors.studentNumber) }"
              type="text"
              maxlength="30"
              :aria-invalid="Boolean(errors.studentNumber)"
              data-testid="record-student-number"
              @input="clearError('studentNumber')"
            />
            <p v-if="errors.studentNumber" class="field-error" role="alert">{{ errors.studentNumber }}</p>
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('gradeClass')">年级专业班级</label>
            <input
              :id="fid('gradeClass')"
              v-model="form.student.gradeMajorClass"
              class="text-input"
              type="text"
              maxlength="60"
              data-testid="record-grade-class"
            />
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('phone')">手机号</label>
            <input
              :id="fid('phone')"
              v-model="form.student.phone"
              class="text-input"
              type="tel"
              maxlength="30"
              data-testid="record-phone"
            />
          </div>
        </div>
      </section>

      <section class="editor-section">
        <h3 class="section-title">请假详情</h3>
        <div class="form-grid-2">
          <div class="form-field">
            <label class="form-label" :for="fid('leaveType')">
              <span class="form-label-text">请假类型<span class="required-mark" aria-hidden="true">*</span></span>
            </label>
            <input
              :id="fid('leaveType')"
              v-model="form.leaveType"
              class="text-input"
              :class="{ 'is-invalid': Boolean(errors.leaveType) }"
              type="text"
              maxlength="60"
              list="record-leave-type-suggestions"
              :aria-invalid="Boolean(errors.leaveType)"
              data-testid="record-leave-type"
              @input="clearError('leaveType')"
            />
            <datalist id="record-leave-type-suggestions">
              <option v-for="item in store.state.applyConfig.leaveTypes" :key="item.id" :value="item.label"></option>
            </datalist>
            <p v-if="errors.leaveType" class="field-error" role="alert">{{ errors.leaveType }}</p>
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('status')">
              <span class="form-label-text">记录状态<span class="required-mark" aria-hidden="true">*</span></span>
            </label>
            <select
              :id="fid('status')"
              v-model.number="form.status"
              class="form-select"
              data-testid="record-status"
              @change="clearError('reportComment')"
            >
              <option v-for="status in LEAVE_STATUS_OPTIONS" :key="status" :value="status">
                {{ status }} · {{ leaveStatusLabel(status) }}
              </option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('startTime')">
              <span class="form-label-text">开始时间<span class="required-mark" aria-hidden="true">*</span></span>
            </label>
            <DateTimePicker
              :id="fid('startTime')"
              :open="false"
              :model-value="form.startTime"
              :error="errors.startTime"
              title="选择开始日期与时间（记录编辑）"
              placeholder="选择开始日期与时间"
              data-testid="record-start"
              @update:model-value="onTimeUpdate('startTime', $event)"
            />
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('endTime')">
              <span class="form-label-text">截止时间<span class="required-mark" aria-hidden="true">*</span></span>
            </label>
            <DateTimePicker
              :id="fid('endTime')"
              :open="false"
              :model-value="form.endTime"
              :error="errors.endTime"
              title="选择截止日期与时间（记录编辑）"
              placeholder="选择截止日期与时间"
              data-testid="record-end"
              @update:model-value="onTimeUpdate('endTime', $event)"
            />
          </div>
        </div>
        <div class="duration-preview" :class="{ 'is-empty': !durationPreview }" aria-live="polite">
          <AppIcon name="clock" :size="14" />
          <span v-if="durationPreview">请假时长：<strong>{{ durationPreview }}</strong>（随起止时间自动计算）</span>
          <span v-else>截止时间需晚于开始时间，保存时会校验。</span>
        </div>
        <div class="form-field">
          <label class="form-label" :for="fid('reason')">
            <span class="form-label-text">请假缘由<span class="required-mark" aria-hidden="true">*</span></span>
            <span class="form-meta">{{ form.reason.length }} / 300</span>
          </label>
          <textarea
            :id="fid('reason')"
            v-model="form.reason"
            class="form-textarea"
            :class="{ 'is-invalid': Boolean(errors.reason) }"
            rows="3"
            maxlength="300"
            :aria-invalid="Boolean(errors.reason)"
            data-testid="record-reason"
            @input="clearError('reason')"
          ></textarea>
          <p v-if="errors.reason" class="field-error" role="alert">{{ errors.reason }}</p>
        </div>
      </section>

      <section class="editor-section">
        <h3 class="section-title">证明与逾期</h3>
        <div class="form-grid-2">
          <div class="form-field">
            <label class="form-label" :for="fid('evidenceStatus')">证明状态</label>
            <select
              :id="fid('evidenceStatus')"
              v-model="form.evidenceStatus"
              class="form-select"
              data-testid="record-evidence-status"
              @change="onEvidenceStatusChange"
            >
              <option v-for="status in EVIDENCE_STATUS_OPTIONS" :key="status" :value="status">
                {{ evidenceStatusLabel(status) }}
              </option>
            </select>
            <p v-if="errors.evidenceStatus" class="field-error" role="alert">{{ errors.evidenceStatus }}</p>
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('evidenceName')">证明文件名</label>
            <input
              :id="fid('evidenceName')"
              v-model="form.evidenceName"
              class="text-input"
              :class="{ 'is-invalid': Boolean(errors.evidenceName) }"
              type="text"
              maxlength="120"
              placeholder="例如：诊断证明.jpg"
              :aria-invalid="Boolean(errors.evidenceName)"
              data-testid="record-evidence-name"
              @input="clearError('evidenceName')"
            />
            <p v-if="errors.evidenceName" class="field-error" role="alert">{{ errors.evidenceName }}</p>
            <p v-else class="field-helper">“已上传 / 已审核”状态必须填写文件名。</p>
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('overdueCount')">近期逾期次数</label>
            <input
              :id="fid('overdueCount')"
              v-model.number="form.overdueCount"
              class="text-input"
              :class="{ 'is-invalid': Boolean(errors.overdueCount) }"
              type="number"
              min="0"
              max="999"
              step="1"
              inputmode="numeric"
              :aria-invalid="Boolean(errors.overdueCount)"
              data-testid="record-overdue-count"
              @input="clearError('overdueCount')"
            />
            <p v-if="errors.overdueCount" class="field-error" role="alert">{{ errors.overdueCount }}</p>
            <p v-else class="field-helper">请输入 0–999 的整数。</p>
          </div>
          <div class="form-field evidence-preview-note">
            <span class="form-label">相关证明图片</span>
            <p v-if="store.state.evidenceByKey[form.id]" class="linked-evidence">
              <AppIcon name="image" :size="14" />已关联图片（{{ store.state.evidenceByKey[form.id].width }}×{{ store.state.evidenceByKey[form.id].height }}），可在详情中预览
            </p>
            <p v-else class="field-helper">本条记录没有保留原始图片；如需上传或替换证明，请在请假申请页操作后提交生成。</p>
          </div>
        </div>
      </section>

      <section class="editor-section">
        <h3 class="section-title">销假信息</h3>
        <div class="form-grid-2">
          <div class="form-field">
            <div class="label-with-action">
              <label class="form-label" :for="fid('reportTime')">销假时间</label>
              <button v-if="form.reportTime" type="button" class="btn-link clear-link" data-testid="clear-report-time" @click="clearReportTime">
                清空
              </button>
            </div>
            <DateTimePicker
              :id="fid('reportTime')"
              :open="false"
              :model-value="form.reportTime"
              :error="errors.reportTime"
              title="选择销假日期与时间"
              placeholder="尚未销假可留空"
              data-testid="record-report-time"
              @update:model-value="onTimeUpdate('reportTime', $event)"
            />
            <p v-if="!errors.reportTime" class="field-helper">“正常销假 / 逾期已销假”状态必须填写。</p>
          </div>
          <div class="form-field">
            <label class="form-label" :for="fid('reportComment')">
              <span class="form-label-text">销假说明</span>
              <span class="form-meta">{{ form.reportComment.length }} / 300</span>
            </label>
            <textarea
              :id="fid('reportComment')"
              v-model="form.reportComment"
              class="form-textarea report-comment"
              :class="{ 'is-invalid': Boolean(errors.reportComment) }"
              rows="2"
              maxlength="300"
              placeholder="逾期销假时必须填写原因说明"
              :aria-invalid="Boolean(errors.reportComment)"
              data-testid="record-report-comment"
              @input="clearError('reportComment')"
            ></textarea>
            <p v-if="errors.reportComment" class="field-error" role="alert">{{ errors.reportComment }}</p>
          </div>
        </div>
      </section>

      <section class="editor-section">
        <div class="section-head">
          <h3 class="section-title">审批人列表</h3>
          <button type="button" class="btn btn-soft btn-xs" data-testid="add-approver-step" @click="addApprover">
            <AppIcon name="plus" :size="13" />添加审批人
          </button>
        </div>
        <p v-if="errors.approvers" class="field-error approvers-error" role="alert">{{ errors.approvers }}</p>
        <div v-if="form.approvers.length === 0" class="empty-approvers">暂无审批人，请点击“添加审批人”。</div>
        <div v-for="(step, index) in form.approvers" :key="step.id" class="approver-item">
          <div class="approver-main">
            <input
              v-model="step.name"
              class="text-input"
              type="text"
              maxlength="60"
              placeholder="审批人名称"
              :aria-label="`第 ${index + 1} 位审批人名称`"
              :aria-invalid="Boolean(errors.approvers)"
              :data-testid="`approver-name-${index}`"
              @input="clearError('approvers')"
            />
            <label class="approve-check">
              <input v-model="step.approved" type="checkbox" :data-testid="`approver-approved-${index}`" />
              <span>已同意</span>
            </label>
            <button
              type="button"
              class="icon-action danger"
              :aria-label="`删除第 ${index + 1} 位审批人`"
              :data-testid="`remove-approver-${index}`"
              @click="removeApprover(index)"
            >
              <AppIcon name="trash" :size="15" />
            </button>
          </div>
          <input
            v-model="step.comment"
            class="text-input approver-comment"
            type="text"
            maxlength="120"
            placeholder="审批意见（选填）"
            :aria-label="`第 ${index + 1} 位审批意见`"
            :data-testid="`approver-comment-${index}`"
          />
        </div>
      </section>
    </div>

    <template #footer>
      <button type="button" class="btn btn-ghost" data-testid="record-cancel" @click="emit('close')">取消</button>
      <button type="button" class="btn btn-primary" data-testid="record-save" @click="save">
        <AppIcon name="check" :size="15" />{{ isNew ? '新增记录' : '保存修改' }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped>
.record-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.editor-section {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 13px;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
}
.section-title {
  margin: 0;
  color: var(--text);
  font-size: 13px;
  font-weight: 750;
  line-height: 1.4;
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.editor-section .form-grid-2 {
  align-items: start;
  gap: 11px 10px;
}
.editor-section .text-input,
.editor-section .form-select,
.editor-section .form-textarea {
  font-size: 13.5px;
}
.editor-section .form-select {
  padding-left: 11px;
  padding-right: 32px;
  text-overflow: ellipsis;
}
.editor-section .form-textarea {
  min-height: 76px;
}
.editor-section .form-label {
  font-size: 12.5px;
  font-weight: 650;
}
.editor-section .form-meta {
  font-size: 10.5px;
}
.report-comment {
  min-height: 68px !important;
}
.duration-preview {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  border: 1px solid var(--success-border);
  border-radius: var(--radius-md);
  background: var(--success-soft);
  color: var(--success);
  font-size: 12px;
  line-height: 1.5;
}
.duration-preview strong {
  font-weight: 750;
}
.duration-preview.is-empty {
  border-color: var(--warning-border);
  background: var(--warning-soft);
  color: var(--warning);
}
.duration-preview :deep(.app-icon) {
  flex: none;
}
.linked-evidence {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin: 0;
  color: var(--success);
  font-size: 12px;
  line-height: 1.55;
}
.linked-evidence :deep(.app-icon) {
  flex: none;
  margin-top: 2px;
}
.evidence-preview-note {
  justify-content: flex-start;
  min-height: 0;
  align-self: end;
  gap: 4px;
}
.linked-evidence + .field-helper,
.evidence-preview-note > .field-helper {
  font-size: 11px;
}
.label-with-action {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 18px;
}
.clear-link {
  font-size: 11.5px;
  font-weight: 600;
}
.clear-link:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
  border-radius: 4px;
}
.approvers-error {
  margin: 0;
}
.empty-approvers {
  padding: 10px;
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-md);
  color: var(--text-muted);
  font-size: 12px;
  text-align: center;
}
.approver-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
}
.approver-main {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 36px;
  align-items: center;
  gap: 6px;
}
.approver-main .text-input {
  min-height: 38px;
  padding: 7px 10px;
  border-radius: 10px;
  font-size: 13px;
}
.approver-comment {
  min-height: 38px !important;
  padding: 7px 10px;
  border-radius: 10px;
  font-size: 12.5px;
  background: var(--surface-2);
}
.approve-check {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 32px;
  color: var(--text-muted);
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
}
.approve-check input {
  width: 15px;
  height: 15px;
  margin: 0;
  accent-color: var(--primary);
  cursor: pointer;
}
.icon-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-2);
  color: var(--text-muted);
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.icon-action.danger:hover {
  border-color: var(--danger-border);
  background: var(--danger-soft);
  color: var(--danger-strong);
}
.icon-action:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--focus-ring);
}
@container appviewport (max-width: 339px) {
  .editor-section {
    padding: 11px 10px;
  }
  .approver-main {
    grid-template-columns: minmax(0, 1fr) auto 32px;
    gap: 5px;
  }
  .approver-main .icon-action {
    width: 32px;
  }
}
</style>
