<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AppIcon from '../ui/AppIcon.vue'
import BaseModal from '../ui/BaseModal.vue'
import { useLeaveStore } from '../../stores/leave'
import { useToast } from '../../composables/useToast'
import { LEAVE_STATUS_META } from '../../lib/leave-meta'
import type { LeaveRecord } from '../../types/leave'

const props = defineProps<{
  open: boolean
  record: LeaveRecord | null
}>()
const emit = defineEmits<{ close: []; reported: [record: LeaveRecord] }>()

const store = useLeaveStore()
const { pushToast } = useToast()
const comment = ref('')
const error = ref('')

const overdue = computed(() => props.record?.status === 5)

watch(
  () => props.open,
  (open) => {
    if (open) {
      comment.value = ''
      error.value = ''
    }
  },
)
watch(comment, () => {
  if (error.value) error.value = ''
})

function confirmedLabel(): string {
  return props.record ? (overdue.value ? LEAVE_STATUS_META[6].label : LEAVE_STATUS_META[4].label) : ''
}

function submit(): void {
  const record = props.record
  if (!record) return
  const trimmed = comment.value.trim()
  if (overdue.value && !trimmed) {
    error.value = '逾期销假需要填写原因说明。'
    return
  }
  // 先读取目标标签：store 更新后 overdue 会立刻变为 false，不能事后再计算。
  const targetLabel = confirmedLabel()
  const result = store.reportRecord(record.id, trimmed)
  if (!result.ok) {
    error.value = result.error
    return
  }
  pushToast(`记录 ${record.leaveNumber} 已更新为「${targetLabel}」`, 'success')
  emit('reported', record)
  emit('close')
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="overdue ? '逾期销假确认' : '确认销假'"
    :subtitle="record ? `${record.leaveNumber} · ${record.leaveType}` : ''"
    size="sm"
    :close-on-backdrop="false"
    @close="emit('close')"
  >
    <div v-if="record" class="report-dialog" data-testid="report-dialog">
      <div class="report-info">
        <div class="info-row">
          <span>当前状态</span>
          <span class="badge" :class="`badge--${LEAVE_STATUS_META[record.status].tone}`">{{ LEAVE_STATUS_META[record.status].label }}</span>
        </div>
        <div class="info-row">
          <span>销假后状态</span>
          <span class="badge badge--green">{{ confirmedLabel() }}</span>
        </div>
        <div class="info-row">
          <span>销假时间</span>
          <strong>保存时按系统当前时间记录</strong>
        </div>
      </div>
      <div class="form-field">
        <label class="form-label" for="report-comment">
          <span class="form-label-text">{{ overdue ? '逾期原因说明' : '销假说明' }}<span v-if="overdue" class="required-mark" aria-hidden="true">*</span></span>
          <span class="form-meta">{{ overdue ? '必填' : '选填' }}</span>
        </label>
        <textarea
          id="report-comment"
          v-model="comment"
          class="form-textarea"
          :class="{ 'is-invalid': Boolean(error) }"
          :aria-invalid="Boolean(error)"
          :aria-describedby="error ? 'report-comment-error' : 'report-comment-helper'"
          rows="3"
          maxlength="300"
          :placeholder="overdue ? '请说明逾期原因，例如：病假延长，已补交证明' : '可补充说明，例如：已按时返校报到'"
          data-testid="report-comment"
        ></textarea>
        <p v-if="error" id="report-comment-error" class="field-error" role="alert">{{ error }}</p>
        <p v-else id="report-comment-helper" class="field-helper">
          <AppIcon name="info" :size="12" />
          {{ overdue ? '逾期未销假记录必须填写原因说明。' : '确认后将记录本次销假时间。' }}
        </p>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn btn-ghost" data-testid="cancel-report" @click="emit('close')">取消</button>
      <button type="button" class="btn btn-primary" data-testid="confirm-report" @click="submit">
        <AppIcon name="check" :size="15" />确认销假
      </button>
    </template>
  </BaseModal>
</template>

<style scoped>
.report-dialog {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.report-info {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 11px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
}
.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.5;
}
.info-row strong {
  color: var(--text);
  font-size: 12px;
  font-weight: 650;
  text-align: right;
}
.form-textarea {
  min-height: 92px;
  font-size: 13.5px;
}
.field-helper {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}
.field-helper :deep(.app-icon) {
  flex: none;
  margin-top: 2px;
}
</style>
