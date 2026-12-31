<script setup lang="ts">
import { computed } from 'vue'
import { LEAVE_STATUS_META } from '../../lib/leave-meta'
import { formatDateTime } from '../../lib/datetime'
import type { LeaveRecord } from '../../types/leave'

const props = defineProps<{ record: LeaveRecord }>()
const status = computed(() => LEAVE_STATUS_META[props.record.status] ?? LEAVE_STATUS_META[0])
const badgeClass = computed(() => `layui-badge badge-${status.value.tone}`)
</script>

<template>
  <article class="layui-card record-card" data-testid="record-card" :data-record-id="record.id">
    <header class="layui-card-header card_header">
      <span class="record-number">No.{{ record.leaveNumber }}</span>
      <span :class="badgeClass" data-testid="record-status-badge">{{ status.label }}</span>
    </header>
    <div class="layui-card-body">
      <p>开始：{{ formatDateTime(new Date(record.startTime)) }}</p>
      <p>截止：{{ formatDateTime(new Date(record.endTime)) }}</p>
    </div>
  </article>
</template>
