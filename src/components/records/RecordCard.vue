<script setup lang="ts">
import { computed, ref } from 'vue'
import { LEAVE_STATUS_META } from '../../lib/leave-meta'
import { computeDuration, formatDateTime, parseDateTime } from '../../lib/datetime'
import type { LeaveRecord } from '../../types/leave'

const props = defineProps<{ record: LeaveRecord }>()
const emit = defineEmits<{
  select: [record: LeaveRecord]
  preview: [record: LeaveRecord]
  upload: [record: LeaveRecord]
  withdraw: [record: LeaveRecord]
  report: [record: LeaveRecord]
}>()

const expanded = ref(false)

const status = computed(() => LEAVE_STATUS_META[props.record.status] ?? LEAVE_STATUS_META[0])
const badgeClass = computed(() => `layui-badge layui-bg-${status.value.tone}`)

function displayTime(value: string): string {
  const parsed = parseDateTime(value)
  return parsed ? formatDateTime(parsed) : value
}
function withNo(value: string): string {
  const text = value.trim()
  if (!text) return '—'
  return /^No\./i.test(text) ? text : `No.${text}`
}

const startLabel = computed(() => displayTime(props.record.startTime))
const endLabel = computed(() => displayTime(props.record.endTime))
const createdLabel = computed(() => displayTime(props.record.createdAt))
const durationLabel = computed(() => computeDuration(props.record.startTime, props.record.endTime) || props.record.duration || '—')
const leaveTypeLabel = computed(() => {
  const base = props.record.leaveType.trim() || '—'
  const renewal = (props.record.renewalNumber ?? '').trim()
  return renewal ? `${base} (No.${renewal.replace(/^No\.\s*/i, '')})` : base
})
const hasUploadedProof = computed(
  () => props.record.evidenceStatus === 'uploaded' && Boolean(props.record.evidenceName.trim()),
)
const proofText = computed(() => {
  if (hasUploadedProof.value) return props.record.evidenceName.trim()
  if (props.record.evidenceStatus === 'required') return '需要但还未上传'
  if (props.record.evidenceStatus === 'reviewed') return '已审核'
  return '未上传'
})
const approvalRows = computed(() =>
  props.record.approvers.map((step, index) => ({
    id: step.id,
    suffix: index === 0 ? '' : `[${index + 1}]`,
    name: step.name.trim() || '—',
    comment: step.comment.trim() || (step.approved ? '—' : '待审批'),
  })),
)
const showReportTime = computed(() => (props.record.status === 4 || props.record.status === 6))
const showOverdueInput = computed(() => props.record.status === 5)
const showOverdueReadonly = computed(() => props.record.status === 6)
const canWithdraw = computed(() => props.record.status === 0)
const canReport = computed(() => props.record.status === 3 || props.record.status === 5)
const canUpload = computed(
  () =>
    (props.record.status === 0 || props.record.status === 3 || props.record.status === 5) &&
    (props.record.evidenceStatus === 'none' || props.record.evidenceStatus === 'required'),
)
const uploadButtonClass = computed(() => (canWithdraw.value || canReport.value ? 'layui-col-xs4' : 'layui-col-xs10'))

function toggle(): void {
  expanded.value = !expanded.value
  if (expanded.value) emit('select', props.record)
}
function onOverdueInput(event: Event): void {
  props.record.reportComment = (event.target as HTMLTextAreaElement).value
}
</script>

<template>
  <article class="layui-card record-card" :class="{ 'is-expanded': expanded }" data-testid="record-card" :data-record-id="record.id">
    <div
      class="layui-card-body card_header clearfix"
      role="button"
      tabindex="0"
      :aria-expanded="expanded"
      data-testid="record-header"
      @click="toggle"
      @keydown.enter.prevent="toggle"
      @keydown.space.prevent="toggle"
    >
      <span class="card-header-text">
        <span class="card-line">开始：{{ startLabel }}</span>
        <span class="card-line">截止：{{ endLabel }}</span>
      </span>
      <span :class="badgeClass" data-testid="record-status-badge">{{ status.label }}</span>
    </div>

    <div v-show="expanded" class="layui-card-body record_detail" data-testid="record-detail">
      <div class="layui-row bottom_line record-line">
        <span class="record-label">假务编号</span>
        <span class="float_right auto_break record-value" data-testid="record-leave-number">{{ withNo(record.leaveNumber) }}</span>
      </div>
      <div class="layui-row bottom_line record-line">
        <span class="record-label">提交时间</span>
        <span class="float_right auto_break record-value" data-testid="record-created-at">{{ createdLabel }}</span>
      </div>
      <div class="layui-row bottom_line record-line">
        <span class="record-label">请假人</span>
        <span class="float_right auto_break record-value" data-testid="record-student-name">{{ record.student.name || '—' }}</span>
      </div>
      <div class="layui-row bottom_line record-line">
        <span class="record-label">专业班级</span>
        <span class="float_right auto_break record-value" data-testid="record-student-class">{{ record.student.gradeMajorClass || '—' }}</span>
      </div>
      <div class="layui-row bottom_line record-line">
        <span class="record-label">学号</span>
        <span class="float_right auto_break record-value" data-testid="record-student-number">{{ record.student.studentNumber || '—' }}</span>
      </div>
      <div class="layui-row bottom_line record-line">
        <span class="record-label">手机号</span>
        <span class="float_right auto_break record-value" data-testid="record-student-phone">{{ record.student.phone || '—' }}</span>
      </div>
      <div class="layui-row bottom_line record-line">
        <span class="record-label">开始时间</span>
        <span class="float_right auto_break record-value" data-testid="record-start-time">{{ startLabel }}</span>
      </div>
      <div class="layui-row bottom_line record-line">
        <span class="record-label">截止时间</span>
        <span class="float_right auto_break record-value" data-testid="record-end-time">{{ endLabel }}</span>
      </div>
      <div class="layui-row bottom_line record-line">
        <span class="record-label">请假时长</span>
        <span class="float_right auto_break record-value" data-testid="record-duration">{{ durationLabel }}</span>
      </div>
      <div class="layui-row bottom_line record-line">
        <span class="record-label">请假类型</span>
        <span class="float_right auto_break record-value" data-testid="record-leave-type">{{ leaveTypeLabel }}</span>
      </div>

      <div class="layui-row bottom_line record-block-row">
        <span class="record-label">请假缘由</span>
        <p class="auto_break record-reason" data-testid="record-reason">{{ record.reason || '—' }}</p>
      </div>

      <div class="layui-row bottom_line record-line">
        <span class="record-label">相关证明</span>
        <span class="float_right auto_break record-value">
          <a
            v-if="hasUploadedProof"
            href="javascript:;"
            class="download_link evidence_link_font"
            data-testid="record-proof-link"
            @click.prevent.stop="emit('preview', record)"
          >{{ proofText }}</a>
          <span v-else data-testid="record-proof-status">{{ proofText }}</span>
        </span>
      </div>

      <div v-if="record.overdueCount > 0" class="layui-row bottom_line record-line">
        <span class="record-label">近期逾期</span>
        <span class="float_right auto_break overdue_count_font record-value" data-testid="record-overdue-count">近期逾期 {{ record.overdueCount }} 次</span>
      </div>

      <template v-for="row in approvalRows" :key="row.id">
        <div class="layui-row bottom_line record-line">
          <span class="record-label">批假人{{ row.suffix }}</span>
          <span class="float_right auto_break record-value" data-testid="record-approver-name">{{ row.name }}</span>
        </div>
        <div class="layui-row bottom_line record-line">
          <span class="record-label">审批意见{{ row.suffix }}</span>
          <span class="float_right auto_break record-value" data-testid="record-approval-comment">{{ row.comment }}</span>
        </div>
      </template>

      <div v-if="showReportTime" class="layui-row bottom_line record-line">
        <span class="record-label">销假时间</span>
        <span class="float_right auto_break record-value" data-testid="record-report-time">{{ displayTime(record.reportTime) || '—' }}</span>
      </div>

      <div v-if="showOverdueInput" class="layui-row bottom_line record-block-row overdue-reason-row">
        <label class="record-label" :for="`overdue-reason-${record.id}`">逾期原因</label>
        <textarea
          :id="`overdue-reason-${record.id}`"
          class="comment_input layui-textarea"
          rows="2"
          maxlength="1000"
          placeholder="请输入逾期原因"
          data-testid="overdue-reason-input"
          :value="record.reportComment"
          @input="onOverdueInput"
          @keydown.enter.prevent
        ></textarea>
      </div>

      <div v-if="showOverdueReadonly" class="layui-row bottom_line record-block-row">
        <span class="record-label">逾期原因</span>
        <p class="auto_break record-reason" data-testid="record-overdue-reason">{{ record.reportComment || '—' }}</p>
      </div>

      <div v-if="canUpload || canWithdraw || canReport" class="button_div layui-row" data-testid="record-actions">
        <button
          v-if="canUpload"
          type="button"
          class="layui-btn upload_button_button"
          :class="uploadButtonClass"
          data-testid="record-upload-proof"
          @click="emit('upload', record)"
        >上传证明</button>
        <button
          v-if="canReport"
          type="button"
          class="layui-btn"
          :class="canUpload ? 'layui-col-xs8' : 'layui-col-xs12'"
          data-testid="record-action-report"
          @click="emit('report', record)"
        >立即销假</button>
        <button
          v-if="canWithdraw"
          type="button"
          class="layui-btn layui-btn-warm"
          :class="canUpload ? 'layui-col-xs8' : 'layui-col-xs12'"
          data-testid="record-action-withdraw"
          @click="emit('withdraw', record)"
        >撤回申请</button>
      </div>
    </div>
  </article>
</template>
