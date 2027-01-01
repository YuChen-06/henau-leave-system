<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useLeaveStore } from '../stores/leave'
import { useToast } from '../composables/useToast'
import { minSelectableTime } from '../lib/datetime'
import { formatApproverLabel } from '../lib/leave-meta'
import type { ApplyValidationErrors } from '../lib/validation'
import type { EvidenceMeta } from '../types/leave'
import LayuiSelect from '../components/ui/LayuiSelect.vue'
import DateTimePicker from '../components/ui/DateTimePicker.vue'
import ConfirmDialog from '../components/ui/ConfirmDialog.vue'
import EvidenceUploader from '../components/EvidenceUploader.vue'

const store = useLeaveStore()
const { pushPreviewToast } = useToast()
const root = ref<HTMLElement | null>(null)
const errors = ref<ApplyValidationErrors>({})
const minTime = ref(minSelectableTime())
const startOpen = ref(false)
const endOpen = ref(false)
const resetOpen = ref(false)
const uploaderRef = ref<InstanceType<typeof EvidenceUploader> | null>(null)

const draft = computed(() => store.state.applyDraft)
const config = computed(() => store.state.applyConfig)
const selectedType = computed(() => config.value.leaveTypes.find((item) => item.id === draft.value.leaveTypeId) ?? null)
const isRenewal = computed(() => Boolean(selectedType.value?.special))
const typeOptions = computed(() => config.value.leaveTypes.map((item) => ({ value: item.id, label: item.label })))
const renewalOptions = computed(() =>
  config.value.renewalOptions.map((item) => {
    const label = item.label.trim()
    const numbered = /^No\./i.test(label) ? label : `No.${label}`
    return { value: item.id, label: `${numbered} ${item.endTime} 截止` }
  }),
)
watch([startOpen, endOpen], ([start, end]) => {
  if (start || end) minTime.value = minSelectableTime()
})
const approverOptions = computed(() =>
  config.value.approvers.map((item) => ({ value: item.id, label: formatApproverLabel(item) })),
)
const evidence = computed(() => store.state.evidenceByKey.apply ?? null)
function clearError(key: keyof ApplyValidationErrors): void {
  if (errors.value[key]) errors.value = { ...errors.value, [key]: undefined }
}
function clearTimeErrors(): void {
  errors.value = { ...errors.value, startTime: undefined, endTime: undefined, renewalId: undefined, leaveTypeId: undefined }
}
function onTypeChange(): void {
  clearTimeErrors()
  if (isRenewal.value && !draft.value.renewalId && config.value.renewalOptions[0]) {
    draft.value.renewalId = config.value.renewalOptions[0].id
  }
  store.syncRenewalStart()
}
function onRenewalChange(): void {
  clearTimeErrors()
  store.syncRenewalStart()
}
function onStart(value: string): void {
  draft.value.startTime = value
  startOpen.value = false
  clearError('startTime')
}
function onEnd(value: string): void {
  draft.value.endTime = value
  endOpen.value = false
  clearError('endTime')
}
function onApproverCustom(value: string): void {
  const label = value.trim()
  if (!label) return
  const matched = config.value.approvers.find((item) => formatApproverLabel(item) === label)
  if (matched) {
    draft.value.approverId = matched.id
    clearError('approverId')
    return
  }
  const parsed = label.match(/^(.+?)(?:\s*[（(]([^（）()]+)[)）])?$/u)
  const name = (parsed?.[1] ?? label).trim().slice(0, 30) || label.slice(0, 30)
  const scope = (parsed?.[2] ?? '').trim().slice(0, 60)
  const target = config.value.approvers.find((item) => item.id === draft.value.approverId) ?? store.addApprover()
  target.name = name
  target.scope = scope
  draft.value.approverId = target.id
  clearError('approverId')
}
function onEvidence(meta: EvidenceMeta | null): void {
  const previous = store.state.evidenceByKey.apply
  if (meta) {
    store.setEvidence('apply', meta)
    if (previous && previous.id !== meta.id) void deleteBlob(previous.id)
  } else if (previous) {
    void store.removeEvidence('apply')
  }
}
async function deleteBlob(id: string): Promise<void> {
  try {
    const { deleteEvidenceBlob } = await import('../lib/evidence-db')
    await deleteEvidenceBlob(id)
  } catch {
    // 原图片索引清理失败不影响替换后的草稿。
  }
}
function triggerUpload(): void {
  uploaderRef.value?.chooseFile()
}
async function onSubmit(): Promise<void> {
  minTime.value = minSelectableTime()
  const result = store.submitApplication()
  if (!result.ok) {
    errors.value = result.errors
    pushPreviewToast(`还有 ${Object.values(result.errors).filter(Boolean).length} 项需要修正，请检查标红字段。`, 'error')
    await nextTick()
    const first = root.value?.querySelector<HTMLElement>('.is-invalid, [aria-invalid="true"]')
    first?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    first?.focus({ preventScroll: true })
    return
  }
  errors.value = {}
  minTime.value = minSelectableTime()
  pushPreviewToast(`申请已提交，编号 No.${result.record.leaveNumber}（待批准）`, 'success')
}
async function confirmReset(): Promise<void> {
  resetOpen.value = false
  errors.value = {}
  await store.resetApply()
  minTime.value = minSelectableTime()
  pushPreviewToast('已重置请假表单', 'info')
}
</script>

<template>
  <div ref="root" class="layui-container leave-page apply-classic" data-testid="apply-page">
    <blockquote v-if="config.notice.trim()" class="layui-elem-quote layui-quote-nm apply-notice" data-testid="apply-notice">
      {{ config.notice }}
    </blockquote>

    <form class="layui-form layui-form-pane leave-form" novalidate @submit.prevent="onSubmit">
      <div class="layui-form-item">
        <label class="layui-form-label" for="stu_name">姓名</label>
        <div class="layui-input-block">
          <input
            id="stu_name"
            v-model="draft.name"
            class="layui-input"
            :class="{ 'is-invalid': errors.name }"
            type="text"
            name="stu_name"
            placeholder="您的姓名"
            maxlength="30"
            autocomplete="name"
            data-testid="apply-name"
            :aria-invalid="Boolean(errors.name)"
            @input="clearError('name')"
          />
        </div>
        <p v-if="errors.name" class="leave-field-error" role="alert">{{ errors.name }}</p>
      </div>

      <div class="layui-form-item leave-date-item">
        <label class="layui-form-label" for="start_time">开始时间</label>
        <div class="layui-input-block">
          <DateTimePicker
            id="start_time"
            :open="startOpen"
            :model-value="draft.startTime"
            :min-time="minTime"
            title="选择开始时间"
            placeholder="选择请假开始时间"
            :error="errors.startTime"
            data-testid="start-trigger"
            @update:model-value="onStart"
            @close="startOpen = false"
          />
        </div>
      </div>

      <div class="layui-form-item leave-date-item">
        <label class="layui-form-label" for="end_time">截止时间</label>
        <div class="layui-input-block">
          <DateTimePicker
            id="end_time"
            :open="endOpen"
            :model-value="draft.endTime"
            :min-time="minTime"
            title="选择截止时间"
            placeholder="选择请假截止时间"
            :error="errors.endTime"
            data-testid="end-trigger"
            @update:model-value="onEnd"
            @close="endOpen = false"
          />
        </div>
      </div>

      <div class="layui-form-item">
        <label class="layui-form-label">请假类型</label>
        <div class="layui-input-block">
          <LayuiSelect
            :model-value="draft.leaveTypeId"
            :options="typeOptions"
            placeholder="请选择"
            aria-label="请假类型"
            testid="leave-type"
            :invalid="Boolean(errors.leaveTypeId)"
            @update:model-value="draft.leaveTypeId = $event"
            @change="onTypeChange"
          />
        </div>
        <p v-if="errors.leaveTypeId" class="leave-field-error" role="alert">{{ errors.leaveTypeId }}</p>
      </div>

      <div v-if="isRenewal" id="renewal_div" class="layui-form-item">
        <label class="layui-form-label">续假条目</label>
        <div class="layui-input-block">
          <LayuiSelect
            :model-value="draft.renewalId"
            :options="renewalOptions"
            :placeholder="renewalOptions.length ? '请选择' : '暂无续假条目'"
            aria-label="续假条目"
            testid="leave-renewal"
            :disabled="!renewalOptions.length"
            :invalid="Boolean(errors.renewalId)"
            @update:model-value="draft.renewalId = $event"
            @change="onRenewalChange"
          />
        </div>
        <p v-if="errors.renewalId" class="leave-field-error" role="alert">{{ errors.renewalId }}</p>
      </div>

      <div class="layui-form-item">
        <label class="layui-form-label">批假人</label>
        <div class="layui-input-block">
          <LayuiSelect
            :model-value="draft.approverId"
            :options="approverOptions"
            placeholder="请选择"
            aria-label="批假人"
            testid="approver"
            allow-custom
            :invalid="Boolean(errors.approverId)"
            @update:model-value="draft.approverId = $event"
            @change="clearError('approverId')"
            @custom="onApproverCustom"
          />
        </div>
        <p v-if="errors.approverId" class="leave-field-error" role="alert">{{ errors.approverId }}</p>
      </div>

      <div class="layui-form-item layui-form-text">
        <label class="layui-form-label" for="leave_comment">请假缘由</label>
        <div class="layui-input-block">
          <textarea
            id="leave_comment"
            v-model="draft.reason"
            class="layui-textarea"
            :class="{ 'is-invalid': errors.reason }"
            name="leave_comment"
            rows="4"
            maxlength="1000"
            :placeholder="config.commentPlaceholder || '请输入内容'"
            :aria-invalid="Boolean(errors.reason)"
            @input="clearError('reason')"
          ></textarea>
        </div>
        <p v-if="errors.reason" class="leave-field-error" role="alert">{{ errors.reason }}</p>
      </div>

      <div class="upload_button_box">
        <div class="layui-btn-container leave-actions">
          <button id="upload_button" type="button" class="layui-btn layui-btn-fluid" @click="triggerUpload">
            <i class="layui-icon layui-icon-upload-drag"></i>相关证明上传 (只允许16M以内的图片)
          </button>
        </div>
        <EvidenceUploader ref="uploaderRef" :meta="evidence" @update:meta="onEvidence" />
        <div class="layui-btn-container leave-actions">
          <button id="submit" type="button" class="layui-btn layui-btn-fluid" data-testid="submit-apply" @click="onSubmit">立即提交</button>
          <button id="reset" type="reset" class="layui-btn layui-btn-primary layui-btn-fluid" data-testid="reset-apply" @click.prevent="resetOpen = true">重置</button>
        </div>
      </div>
    </form>
  </div>

  <ConfirmDialog
    :open="resetOpen"
    title="重置请假表单"
    message="确定重置当前填写的请假信息与已选证明吗？"
    confirm-text="确定"
    cancel-text="取消"
    tone="danger"
    @cancel="resetOpen = false"
    @confirm="confirmReset"
  />
</template>
