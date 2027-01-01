<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ConfirmDialog from '../components/ui/ConfirmDialog.vue'
import BaseModal from '../components/ui/BaseModal.vue'
import RecordCard from '../components/records/RecordCard.vue'
import { useLeaveStore } from '../stores/leave'
import { usePreferencesStore } from '../stores/preferences'
import { useToast } from '../composables/useToast'
import { formatDateTime } from '../lib/datetime'
import { EVIDENCE_ERROR_MESSAGES, getExtension, validateEvidenceFile } from '../lib/evidence-file'
import { getEvidenceBlob, putEvidenceBlob } from '../lib/evidence-db'
import { createThumbnail } from '../lib/image'
import { makeId } from '../lib/ids'
import type { EvidenceMeta, LeaveRecord } from '../types/leave'

const PAGE_SIZE = 6
const store = useLeaveStore()
const preferences = usePreferencesStore()
const { pushPreviewToast } = useToast()

const jumpPage = ref('1')
const hasRecords = computed(() => store.state.records.length > 0)
const recordsNotice = computed(() => store.state.recordsNotice.trim())
const allRecords = computed(() => store.state.records)
const totalPages = computed(() => Math.max(1, Math.ceil(allRecords.value.length / PAGE_SIZE)))
const allPages = computed(() => Array.from({ length: totalPages.value }, (_, index) => index + 1))
const currentPage = ref(Math.min(Math.max(1, preferences.recordsPage), totalPages.value))
const pageRecords = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return allRecords.value.slice(start, start + PAGE_SIZE)
})

watch(totalPages, (total) => {
  if (currentPage.value > total) currentPage.value = total
})
watch(
  currentPage,
  (page) => {
    jumpPage.value = String(page)
    preferences.setRecordsPage(page)
  },
  { immediate: true },
)
watch(
  () => preferences.recordsPage,
  (page) => {
    const target = Math.min(Math.max(1, page), totalPages.value)
    if (currentPage.value !== target) currentPage.value = target
  },
)
watch(
  [pageRecords, () => store.activeRecordId],
  ([items]) => {
    if (items.length && !items.some((item) => item.id === store.activeRecordId)) {
      store.setActiveRecord(items[0].id)
    }
  },
  { immediate: true },
)

function goToPage(page: number): void {
  currentPage.value = Math.min(Math.max(1, page), totalPages.value)
  const first = pageRecords.value[0]
  if (first) store.setActiveRecord(first.id)
}
function jumpToPage(): void {
  const page = Number(jumpPage.value.trim())
  if (!Number.isInteger(page) || page < 1 || page > totalPages.value) {
    pushPreviewToast(`请输入 1–${totalPages.value} 之间的页码`, 'warn')
    return
  }
  goToPage(page)
}

// —— 立即销假（原版 layer 风格确认框） ——
const reportOpen = ref(false)
const reportTargetId = ref('')
const reportRecord = computed(() => store.state.records.find((item) => item.id === reportTargetId.value) ?? null)
function askReport(record: LeaveRecord): void {
  if (record.status === 5 && !record.reportComment.trim()) {
    pushPreviewToast('逾期未销假须先填写逾期原因。', 'error')
    return
  }
  reportTargetId.value = record.id
  reportOpen.value = true
}
function confirmReport(): void {
  const target = reportRecord.value
  reportOpen.value = false
  if (!target) return
  if (store.reportRecord(target.id)) pushPreviewToast('销假成功', 'success')
  else pushPreviewToast('销假失败，请填写逾期原因。', 'error')
}

// —— 撤回申请 ——
const withdrawOpen = ref(false)
const withdrawTargetId = ref('')
function askWithdraw(record: LeaveRecord): void {
  withdrawTargetId.value = record.id
  withdrawOpen.value = true
}
function confirmWithdraw(): void {
  const id = withdrawTargetId.value
  withdrawOpen.value = false
  if (id && store.withdrawRecord(id)) pushPreviewToast('已撤回该请假申请。', 'success')
  else pushPreviewToast('撤回失败：只有待批准的记录可以撤回。', 'error')
}

// —— 上传证明（纯本地，图片 ≤16MB） ——
const proofInput = ref<HTMLInputElement | null>(null)
const uploadTargetId = ref('')
const uploadError = ref('')
function resolveMime(file: File): string {
  if (file.type) return file.type.toLowerCase()
  const ext = getExtension(file.name)
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg'
  if (ext === 'png') return 'image/png'
  if (ext === 'gif') return 'image/gif'
  if (ext === 'bmp') return 'image/bmp'
  return 'application/octet-stream'
}
function chooseRecordProof(record: LeaveRecord): void {
  uploadError.value = ''
  uploadTargetId.value = record.id
  store.setActiveRecord(record.id)
  if (proofInput.value) {
    proofInput.value.value = ''
    proofInput.value.click()
  }
}
async function onProofPicked(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  const recordId = uploadTargetId.value
  uploadError.value = ''
  if (!file) {
    uploadError.value = EVIDENCE_ERROR_MESSAGES.empty
    input.value = ''
    return
  }
  const validation = validateEvidenceFile(file)
  if (!validation.ok) {
    uploadError.value = validation.message
    pushPreviewToast(validation.message, 'error')
    input.value = ''
    return
  }
  try {
    let thumb: Awaited<ReturnType<typeof createThumbnail>>
    try {
      thumb = await createThumbnail(file, 420)
    } catch {
      uploadError.value = '图片解析失败，请更换未损坏的 JPG、PNG、GIF 或 BMP 图片。'
      pushPreviewToast(uploadError.value, 'error')
      return
    }
    const id = makeId('evidence')
    try {
      await putEvidenceBlob(id, file)
    } catch {
      uploadError.value = '图片保存失败，请清理浏览器存储后重试。'
      pushPreviewToast(uploadError.value, 'error')
      return
    }
    const meta: EvidenceMeta = {
      id,
      name: file.name,
      mime: resolveMime(file),
      size: file.size,
      uploadedAt: formatDateTime(new Date()),
      previewDataUrl: thumb.dataUrl,
      width: thumb.width,
      height: thumb.height,
    }
    store.setEvidence(recordId, meta)
    uploadTargetId.value = ''
    pushPreviewToast('证明图片上传成功', 'success')
  } finally {
    input.value = ''
  }
}

// —— 证明图片预览 ——
const previewOpen = ref(false)
const previewTitle = ref('证明图片')
const previewUrl = ref('')
let objectUrl = ''
function releaseObjectUrl(): void {
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl)
    objectUrl = ''
  }
}
async function openProof(record: LeaveRecord): Promise<void> {
  releaseObjectUrl()
  previewTitle.value = record.evidenceName || '证明图片'
  previewUrl.value = ''
  const meta = store.state.evidenceByKey[record.id]
  if (meta) {
    try {
      const blob = await getEvidenceBlob(meta.id)
      if (blob) {
        objectUrl = URL.createObjectURL(blob)
        previewUrl.value = objectUrl
      } else {
        previewUrl.value = meta.previewDataUrl
      }
    } catch {
      previewUrl.value = meta.previewDataUrl
    }
  }
  previewOpen.value = true
}
function closePreview(): void {
  previewOpen.value = false
  releaseObjectUrl()
  previewUrl.value = ''
}
onBeforeUnmount(releaseObjectUrl)
</script>

<template>
  <div class="layui-container leave-page records-classic" data-testid="records-page">
    <blockquote v-if="recordsNotice" class="layui-elem-quote layui-quote-nm records-quote">
      {{ recordsNotice }}
    </blockquote>

    <input
      ref="proofInput"
      class="sr-only"
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
      tabindex="-1"
      aria-hidden="true"
      data-testid="record-proof-input"
      @change="onProofPicked"
    />

    <div v-if="hasRecords" id="leave_list_div" class="records-list" data-testid="records-list">
      <RecordCard
        v-for="record in pageRecords"
        :key="record.id"
        :record="record"
        @select="store.setActiveRecord($event.id)"
        @preview="openProof"
        @upload="chooseRecordProof"
        @withdraw="askWithdraw"
        @report="askReport"
      />
    </div>
    <div v-else class="records-empty" data-testid="records-empty">暂无记录</div>
    <p v-if="uploadError" class="records-upload-error" role="alert" data-testid="records-upload-error">{{ uploadError }}</p>

    <div v-if="hasRecords" id="pagebar" class="layui-laypage layui-laypage-default" data-testid="records-pagination">
      <span class="layui-laypage-count">共 {{ allRecords.length }} 条</span>
      <a
        href="javascript:;"
        class="layui-laypage-prev"
        :class="{ 'layui-disabled': currentPage <= 1 }"
        :aria-disabled="currentPage <= 1"
        data-testid="records-page-prev"
        @click.prevent="goToPage(currentPage - 1)"
      >上一页</a>
      <a
        v-for="pageNumber in allPages"
        :key="pageNumber"
        href="javascript:;"
        class="layui-laypage-num"
        :class="{ 'is-active': pageNumber === currentPage, 'layui-laypage-curr': pageNumber === currentPage }"
        :aria-current="pageNumber === currentPage ? 'page' : undefined"
        :data-testid="`records-page-${pageNumber}`"
        @click.prevent="goToPage(pageNumber)"
      >
        <em v-if="pageNumber === currentPage" class="layui-laypage-em"></em>
        <em>{{ pageNumber }}</em>
      </a>
      <a
        href="javascript:;"
        class="layui-laypage-next"
        :class="{ 'layui-disabled': currentPage >= totalPages }"
        :aria-disabled="currentPage >= totalPages"
        data-testid="records-page-next"
        @click.prevent="goToPage(currentPage + 1)"
      >下一页</a>
      <span class="layui-laypage-skip">
        到第<input
          v-model="jumpPage"
          type="text"
          inputmode="numeric"
          class="layui-input"
          aria-label="跳转页码"
          data-testid="records-jump-input"
          @keydown.enter.prevent="jumpToPage"
        />页<button type="button" class="layui-laypage-btn" data-testid="records-jump" @click="jumpToPage">确定</button>
      </span>
    </div>

    <ConfirmDialog
      :open="reportOpen"
      layer
      title="信息"
      message="确定要现在销假吗"
      confirm-text="确定"
      cancel-text="取消"
      tone="primary"
      @confirm="confirmReport"
      @cancel="reportOpen = false"
    />
    <ConfirmDialog
      :open="withdrawOpen"
      layer
      title="信息"
      message="确定要撤回此请假申请吗"
      confirm-text="确定"
      cancel-text="取消"
      tone="primary"
      @confirm="confirmWithdraw"
      @cancel="withdrawOpen = false"
    />

    <BaseModal :open="previewOpen" :title="previewTitle" size="lg" variant="proof-preview" @close="closePreview">
      <div v-if="previewUrl" class="record-proof-preview">
        <img :src="previewUrl" :alt="`证明图片预览：${previewTitle}`" data-testid="record-proof-preview-image" />
      </div>
      <p v-else class="record-proof-missing">当前仅保留了证明文件名，本地原图已不存在。</p>
      <template #footer>
        <button type="button" class="layui-btn layui-btn-primary" data-testid="record-proof-close" @click="closePreview">关闭</button>
      </template>
    </BaseModal>
  </div>
</template>
