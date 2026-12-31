<script setup lang="ts">
import { ref } from 'vue'
import BaseModal from './ui/BaseModal.vue'
import { useToast } from '../composables/useToast'
import { formatBytes, formatDateTime } from '../lib/datetime'
import { EVIDENCE_ERROR_MESSAGES, getExtension, validateEvidenceFile } from '../lib/evidence-file'
import { putEvidenceBlob } from '../lib/evidence-db'
import { createThumbnail } from '../lib/image'
import { makeId } from '../lib/ids'
import type { EvidenceMeta } from '../types/leave'

const props = withDefaults(defineProps<{ meta: EvidenceMeta | null }>(), { meta: null })
const emit = defineEmits<{ 'update:meta': [meta: EvidenceMeta | null] }>()
const { pushPreviewToast } = useToast()
const inputRef = ref<HTMLInputElement | null>(null)
const error = ref('')
const processing = ref(false)
const previewOpen = ref(false)

function resolveMime(file: File): string {
  if (file.type) return file.type.toLowerCase()
  const ext = getExtension(file.name)
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg'
  if (ext === 'png') return 'image/png'
  if (ext === 'gif') return 'image/gif'
  if (ext === 'bmp') return 'image/bmp'
  return 'application/octet-stream'
}

function resetInput(): void {
  if (inputRef.value) inputRef.value.value = ''
}

function fail(message: string): void {
  error.value = message
  pushPreviewToast(message, 'error')
}

async function processFile(file: File | null | undefined): Promise<void> {
  if (processing.value) return
  error.value = ''
  if (!file) {
    fail(EVIDENCE_ERROR_MESSAGES.empty)
    resetInput()
    return
  }
  const validation = validateEvidenceFile(file)
  if (!validation.ok) {
    fail(validation.message)
    resetInput()
    return
  }
  processing.value = true
  try {
    let thumb: Awaited<ReturnType<typeof createThumbnail>>
    try {
      thumb = await createThumbnail(file, 420)
    } catch {
      fail('图片解析失败，请更换未损坏的 JPG、PNG、GIF 或 BMP 图片。')
      return
    }
    const id = makeId('evidence')
    try {
      await putEvidenceBlob(id, file)
    } catch {
      fail('图片保存失败，请清理浏览器存储后重试。')
      return
    }
    emit('update:meta', {
      id,
      name: file.name,
      mime: resolveMime(file),
      size: file.size,
      uploadedAt: formatDateTime(new Date()),
      previewDataUrl: thumb.dataUrl,
      width: thumb.width,
      height: thumb.height,
    })
    pushPreviewToast('证明图片上传成功', 'success')
  } finally {
    processing.value = false
    resetInput()
  }
}

function chooseFile(): void {
  if (processing.value) return
  error.value = ''
  inputRef.value?.click()
}

function onInputChange(event: Event): void {
  const input = event.target as HTMLInputElement
  void processFile(input.files?.[0])
}

function onDrop(event: DragEvent): void {
  if (processing.value) return
  const files = event.dataTransfer?.files
  if (files && files.length > 1) pushPreviewToast('每次仅可上传 1 张证明图片，已选取第一张。', 'info')
  void processFile(files?.[0])
}

function removeEvidence(): void {
  if (processing.value) return
  error.value = ''
  previewOpen.value = false
  emit('update:meta', null)
  pushPreviewToast('已删除证明图片', 'info')
}

defineExpose({ chooseFile })
</script>

<template>
  <div class="proof-uploader" @dragover.prevent @drop.prevent="onDrop">
    <input
      ref="inputRef"
      class="proof-input"
      type="file"
      accept=".jpg,.jpeg,.png,.gif,.bmp,image/jpeg,image/png,image/gif,image/bmp"
      aria-label="选择证明图片"
      data-testid="evidence-input"
      tabindex="-1"
      hidden
      @change="onInputChange"
    />

    <div id="progress_div" aria-live="polite" data-testid="evidence-uploader" :style="{ display: processing || error || props.meta ? 'block' : 'none' }">
      <template v-if="processing">
        <p class="proof-caption">正在上传证明…</p>
        <div class="layui-progress" data-testid="evidence-processing">
          <div class="layui-progress-bar layui-bg-green" style="width: 60%"><span class="layui-progress-text">60%</span></div>
        </div>
      </template>

      <p v-else-if="error" class="proof-error" role="alert" data-testid="evidence-error">{{ error }}</p>

      <div v-else-if="props.meta" class="proof-file" data-testid="evidence-file">
        <img
          class="proof-thumb"
          :src="props.meta.previewDataUrl"
          :alt="`证明缩略图：${props.meta.name}`"
          data-testid="evidence-thumb"
          @click="previewOpen = true"
        />
        <div class="proof-file-info">
          <div class="proof-name" :title="props.meta.name" data-testid="evidence-name">{{ props.meta.name }}</div>
          <div class="proof-file-meta">{{ formatBytes(props.meta.size) }} · {{ props.meta.width }}×{{ props.meta.height }} px</div>
          <div class="proof-actions">
            <button type="button" class="proof-link" :disabled="processing" data-testid="evidence-replace" @click="chooseFile">重新上传</button>
            <span class="proof-sep" aria-hidden="true">|</span>
            <button type="button" class="proof-link" :disabled="processing" data-testid="evidence-delete" @click="removeEvidence">删除</button>
          </div>
        </div>
      </div>
    </div>

    <BaseModal
      :open="previewOpen"
      :title="props.meta?.name || '证明图片'"
      :subtitle="props.meta ? `${props.meta.width}×${props.meta.height} px · ${formatBytes(props.meta.size)}` : ''"
      size="lg"
      @close="previewOpen = false"
    >
      <div v-if="props.meta" class="proof-preview-stage">
        <img class="proof-preview-image" :src="props.meta.previewDataUrl" :alt="`证明图片预览：${props.meta.name}`" data-testid="evidence-preview-image" />
      </div>
      <template #footer>
        <button type="button" class="layui-btn layui-btn-primary" @click="previewOpen = false">关闭</button>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.proof-uploader {
  min-width: 0;
}
#progress_div {
  margin: 0 0 10px;
  padding: 0;
  background: transparent;
  color: #bfbfbf;
  font-size: 12px;
  line-height: 1.6;
}
.proof-caption {
  margin: 0 0 4px;
  font-size: 12px;
  line-height: 18px;
}
.proof-uploader :deep(.layui-progress) {
  height: 6px;
  margin: 5px 0 3px;
  border-radius: 20px;
  background-color: #383d3f;
}
.proof-uploader :deep(.layui-progress-bar) {
  height: 6px;
  border-radius: 20px;
  background-color: #009688;
}
.proof-uploader :deep(.layui-progress-text) {
  top: -17px;
  color: #bfbfbf;
  font-size: 10px;
  line-height: 16px;
}
.proof-error {
  margin: 0;
  padding: 6px 8px;
  border-left: 3px solid #d00000;
  background: rgba(208, 0, 0, 0.12);
  color: #e2786b;
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.proof-file {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  min-width: 0;
}
.proof-thumb {
  flex: none;
  width: 56px;
  height: 56px;
  padding: 0;
  border: 1px solid #44494a;
  border-radius: 0;
  background: #2d3132;
  object-fit: cover;
  cursor: zoom-in;
}
.proof-file-info {
  flex: 1;
  min-width: 0;
}
.proof-name {
  overflow: hidden;
  color: #bfbfbf;
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.proof-file-meta {
  margin-top: 1px;
  color: #8e8e8e;
  font-size: 11px;
  line-height: 16px;
}
.proof-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 3px;
  line-height: 18px;
}
.proof-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: #2ea9c7;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}
.proof-link:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.proof-sep {
  color: #555;
  font-size: 10px;
}
.proof-preview-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  max-height: 56vh;
  overflow: auto;
  background: #111213;
}
.proof-preview-image {
  display: block;
  max-width: 100%;
  max-height: 56vh;
  object-fit: contain;
}
html[data-theme='light'] #progress_div {
  color: #333;
}
html[data-theme='light'] .proof-caption {
  color: #555;
}
html[data-theme='light'] .proof-uploader :deep(.layui-progress) {
  background-color: #e6e6e6;
}
html[data-theme='light'] .proof-uploader :deep(.layui-progress-text) {
  color: #555;
}
html[data-theme='light'] .proof-thumb {
  border-color: #c9c9c9;
  background: #f2f2f2;
}
html[data-theme='light'] .proof-name {
  color: #333;
}
html[data-theme='light'] .proof-file-meta {
  color: #888;
}
html[data-theme='light'] .proof-link {
  color: #1e77b8;
}
html[data-theme='light'] .proof-file-meta {
  color: #888;
}
</style>
