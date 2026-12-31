<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  EVIDENCE_STATUS_META,
  LEAVE_STATUS_META,
  canReportRecord,
  canUploadRecordEvidence,
  canWithdrawRecord,
} from '../../lib/leave-meta'
import type { LeaveRecord } from '../../types/leave'

const props = defineProps<{
  record: LeaveRecord
  index: number
}>()
const emit = defineEmits<{
  (e: 'report', record: LeaveRecord): void
  (e: 'withdraw', record: LeaveRecord): void
  (e: 'upload', record: LeaveRecord): void
  (e: 'preview', record: LeaveRecord): void
}>()

const expanded = ref(false)
const statusMeta = computed(() => LEAVE_STATUS_META[props.record.status])
const badgeClass = computed(() => `layui-bg-${statusMeta.value.tone}`)
const studentLine = computed(() => props.record.student.gradeMajorClass || '—')
const evidenceText = computed(() => props.record.evidenceName || EVIDENCE_STATUS_META[props.record.evidenceStatus].label)
const canUpload = computed(() => canUploadRecordEvidence(props.record))
const canPreview = computed(() => Boolean(props.record.evidenceName))

function toggle(): void {
  expanded.value = !expanded.value
}
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    toggle()
  }
}
function act(event: MouseEvent, name: 'report' | 'withdraw' | 'upload'): void {
  event.stopPropagation()
  if (name === 'report') emit('report', props.record)
  else if (name === 'withdraw') emit('withdraw', props.record)
  else emit('upload', props.record)
}
function onPreview(event: MouseEvent): void {
  event.stopPropagation()
  if (canPreview.value) emit('preview', props.record)
}
function onPreviewKeydown(event: KeyboardEvent): void {
  event.stopPropagation()
  event.preventDefault()
  if (canPreview.value) emit('preview', props.record)
}
</script>

<template>
  <article class="layui-col-md12 record-col" data-testid="record-card" :data-leave-number="record.leaveNumber">
    <div class="layui-card">
      <div
        class="layui-card-body card_header clearfix"
        role="button"
        tabindex="0"
        :aria-expanded="expanded"
        data-testid="record-card-header"
        @click="toggle"
        @keydown="onKeydown"
      >
        <p class="card-line">
          <span>开始：{{ record.startTime || '未填写' }}</span>
          <span class="layui-badge card-badge" :class="badgeClass" data-testid="record-status">{{ statusMeta.label }}</span>
        </p>
        <p class="card-line">截止：{{ record.endTime || '未填写' }}</p>
      </div>

      <div v-show="expanded" class="layui-card-body record_detail" data-testid="record-card-detail">
        <div class="layui-row bottom_line"><span class="line-label">假务编号</span><span class="line-value">No.{{ record.leaveNumber }}</span></div>
        <div class="layui-row bottom_line"><span class="line-label">提交时间</span><span class="line-value">{{ record.createdAt }}</span></div>
        <div class="layui-row bottom_line"><span class="line-label">请假人</span><span class="line-value">{{ record.student.name || '未填写' }}</span></div>
        <div class="layui-row bottom_line"><span class="line-label">专业班级</span><span class="line-value">{{ studentLine }}</span></div>
        <div class="layui-row bottom_line"><span class="line-label">学号</span><span class="line-value">{{ record.student.studentNumber || '未填写' }}</span></div>
        <div class="layui-row bottom_line"><span class="line-label">手机号</span><span class="line-value">{{ record.student.phone || '未填写' }}</span></div>
        <div class="layui-row bottom_line"><span class="line-label">开始时间</span><span class="line-value">{{ record.startTime || '未填写' }}</span></div>
        <div class="layui-row bottom_line"><span class="line-label">截止时间</span><span class="line-value">{{ record.endTime || '未填写' }}</span></div>
        <div class="layui-row bottom_line"><span class="line-label">请假时长</span><span class="line-value">{{ record.duration || '—' }}</span></div>
        <div class="layui-row bottom_line"><span class="line-label">请假类型</span><span class="line-value">{{ record.leaveType || '未填写' }}</span></div>
        <div class="layui-row bottom_line bottom_line--block"><span class="line-label">请假缘由</span><span class="line-value auto_break">{{ record.reason || '未填写' }}</span></div>
        <div class="layui-row bottom_line">
          <span class="line-label">相关证明</span>
          <span
            class="line-value auto_break"
            :class="{ evidence_link_font: canPreview }"
            :role="canPreview ? 'button' : undefined"
            :tabindex="canPreview ? 0 : undefined"
            :title="canPreview ? '点击预览证明图片' : undefined"
            data-testid="record-evidence-text"
            @click="onPreview"
            @keydown.enter="onPreviewKeydown"
          >{{ evidenceText }}</span>
        </div>
        <div v-if="record.overdueCount > 0" class="layui-row bottom_line"><span class="line-label">近期逾期</span><span class="line-value overdue_text">{{ record.overdueCount }} 次</span></div>

        <template v-for="(step, stepIndex) in record.approvers" :key="step.id">
          <div class="layui-row bottom_line"><span class="line-label">批假人{{ stepIndex > 0 ? stepIndex + 1 : '' }}</span><span class="line-value">{{ step.name || '未填写' }}</span></div>
          <div class="layui-row bottom_line"><span class="line-label">审批意见{{ stepIndex > 0 ? stepIndex + 1 : '' }}</span><span class="line-value auto_break">{{ step.approved ? step.comment || '同意' : '待审批' }}</span></div>
        </template>
        <div v-if="record.reportTime" class="layui-row bottom_line"><span class="line-label">销假时间</span><span class="line-value">{{ record.reportTime }}</span></div>
        <div v-if="record.reportComment" class="layui-row bottom_line"><span class="line-label">{{ record.status === 6 ? '逾期原因' : '销假说明' }}</span><span class="line-value auto_break">{{ record.reportComment }}</span></div>

        <div v-if="canUpload || canWithdrawRecord(record) || canReportRecord(record)" class="button_div clearfix">
          <button
            v-if="canUpload"
            type="button"
            class="layui-btn button_body upload_button"
            :class="canWithdrawRecord(record) || canReportRecord(record) ? 'layui-col-xs4' : 'layui-col-xs10'"
            data-testid="record-upload-evidence"
            @click="act($event, 'upload')"
          >上传证明</button>
          <button
            v-if="canWithdrawRecord(record)"
            type="button"
            class="layui-btn button_body layui-btn-warm"
            :class="canUpload ? 'layui-col-xs4' : 'layui-col-xs10'"
            data-testid="record-withdraw"
            @click="act($event, 'withdraw')"
          >撤回申请</button>
          <button
            v-else-if="canReportRecord(record)"
            type="button"
            class="layui-btn button_body upload_button"
            :class="canUpload ? 'layui-col-xs4' : 'layui-col-xs10'"
            data-testid="record-report"
            @click="act($event, 'report')"
          >立即销假</button>
        </div>
      </div>
    </div>
  </article>
</template>
