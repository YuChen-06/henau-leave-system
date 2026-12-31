<script setup lang="ts">
import { computed } from 'vue'
import RecordCard from '../components/records/RecordCard.vue'
import { useLeaveStore } from '../stores/leave'

const store = useLeaveStore()
const recordsNotice = computed(() => store.state.recordsNotice.trim())
// 静态示例列表：仅展示原版卡片外观与状态徽标，不提供任何销假业务流程。
const sampleRecords = computed(() => store.state.records.slice(0, 4))
</script>

<template>
  <div class="layui-container leave-page records-classic" data-testid="records-page">
    <blockquote v-if="recordsNotice" class="layui-elem-quote layui-quote-nm records-quote">
      {{ recordsNotice }}
    </blockquote>
    <div v-if="sampleRecords.length" class="records-list" data-testid="records-list">
      <RecordCard v-for="record in sampleRecords" :key="record.id" :record="record" />
    </div>
    <p v-else class="records-empty">暂无销假记录</p>
  </div>
</template>
