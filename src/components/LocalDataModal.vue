<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseModal from './ui/BaseModal.vue'
import ConfirmDialog from './ui/ConfirmDialog.vue'
import AppIcon from './ui/AppIcon.vue'
import { useLeaveStore } from '../stores/leave'
import { useLocalDataModal } from '../composables/useLocalDataModal'
import { useToast } from '../composables/useToast'
import { downloadStateBackup, serializeBackup } from '../lib/export'
import { MAX_IMPORT_BYTES, validateState } from '../lib/state'
import type { LeaveState } from '../types/leave'

const store = useLeaveStore()
const { isOpen, closeLocalDataModal } = useLocalDataModal()
const { pushToast } = useToast()

const exportJson = computed(() => serializeBackup(store.state))
const summary = computed(() => ({
  records: store.state.records.length,
  types: store.state.applyConfig.leaveTypes.length,
  approvers: store.state.applyConfig.approvers.length,
  evidence: Object.keys(store.state.evidenceByKey).length,
}))

const exportArea = ref<HTMLTextAreaElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const importText = ref('')
const importError = ref('')
const importSummary = ref('')
const selectedName = ref('')
const pendingImport = ref<LeaveState | null>(null)
const resetOpen = ref(false)

function clearPending(): void {
  pendingImport.value = null
  importSummary.value = ''
  importError.value = ''
}

function selectExport(): void {
  exportArea.value?.select()
}

function handleDownload(): void {
  const filename = downloadStateBackup(store.state)
  pushToast(`已导出 JSON 备份：${filename}`)
}

async function copyExport(): Promise<void> {
  try {
    await navigator.clipboard.writeText(exportJson.value)
    pushToast('备份 JSON 已复制到剪贴板')
  } catch {
    exportArea.value?.focus()
    exportArea.value?.select()
    pushToast('当前环境不允许自动复制，已为你全选备份文本，请手动复制', 'warn')
  }
}

function pickFile(): void {
  fileInput.value?.click()
}

function prepareImport(): void {
  clearPending()
  const text = importText.value.trim()
  if (!text) {
    importError.value = '请先粘贴备份 JSON，或选择一个 .json 备份文件。'
    return
  }
  if (new Blob([text]).size > MAX_IMPORT_BYTES) {
    importError.value = '备份文本超过 2MB 上限，请确认文件是否选择正确。'
    return
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    importError.value = 'JSON 解析失败：请检查文本或文件是否完整，确认没有缺少括号或引号。'
    return
  }
  const result = validateState(parsed)
  if (!result.ok) {
    importError.value = `校验未通过：${result.error}`
    return
  }
  pendingImport.value = result.state
  importSummary.value = `校验通过：${result.state.records.length} 条销假记录、${result.state.applyConfig.leaveTypes.length} 种请假类型、${result.state.applyConfig.approvers.length} 位批假人、${Object.keys(result.state.evidenceByKey).length} 条证明元数据。`
}

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  clearPending()
  selectedName.value = file?.name ?? ''
  if (!file) {
    if (!importText.value.trim()) importError.value = '未选择文件。'
    return
  }
  if (file.size > MAX_IMPORT_BYTES) {
    importError.value = `“${file.name}”大小为 ${(file.size / 1024 / 1024).toFixed(2)} MB，超过 2MB 的备份上限。`
    input.value = ''
    return
  }
  try {
    importText.value = await file.text()
    prepareImport()
  } catch {
    importError.value = '读取文件失败，请确认文件可访问后重试。'
  }
  input.value = ''
}

function onTextInput(): void {
  selectedName.value = ''
  clearPending()
}

async function confirmImport(): Promise<void> {
  const next = pendingImport.value
  if (!next) return
  await store.importState(next)
  clearPending()
  importText.value = ''
  selectedName.value = ''
  pushToast('已导入本地数据，页面内容已更新')
  closeLocalDataModal()
}

async function confirmReset(): Promise<void> {
  resetOpen.value = false
  await store.resetAll()
  clearPending()
  importText.value = ''
  selectedName.value = ''
  pushToast('已恢复演示默认数据')
  closeLocalDataModal()
}

function closeModal(): void {
  if (resetOpen.value) {
    resetOpen.value = false
    return
  }
  closeLocalDataModal()
}

watch(isOpen, (open) => {
  if (!open) {
    clearPending()
    resetOpen.value = false
  }
})
</script>

<template>
  <BaseModal
    :open="isOpen"
    title="本地数据与配置"
    subtitle="备份、导入与重置只作用于当前浏览器，不会连接学校服务器。"
    size="lg"
    @close="closeModal"
  >
    <div class="data-stack">
      <section class="data-card" aria-labelledby="data-export-title">
        <header class="card-head">
          <span class="card-icon"><AppIcon name="download" :size="17" /></span>
          <div class="card-copy">
            <h3 id="data-export-title" class="card-title">导出 JSON 备份</h3>
            <p class="card-desc">包含全部可编辑内容、销假记录与缩略图元数据；原始证明图片 Blob 留在本机 IndexedDB，不写入备份。</p>
          </div>
        </header>
        <div class="count-row" aria-label="当前数据概览">
          <span><b>{{ summary.records }}</b> 条记录</span>
          <span><b>{{ summary.types }}</b> 种类型</span>
          <span><b>{{ summary.approvers }}</b> 位批假人</span>
          <span><b>{{ summary.evidence }}</b> 条证明元数据</span>
        </div>
        <textarea
          ref="exportArea"
          class="code-area"
          :value="exportJson"
          rows="5"
          readonly
          aria-label="当前本地数据 JSON 备份"
          data-testid="export-json"
          @focus="selectExport"
        />
        <div class="action-row">
          <button type="button" class="btn btn-primary btn-sm" data-testid="download-backup" @click="handleDownload">
            <AppIcon name="download" :size="15" />下载 .json 备份
          </button>
          <button type="button" class="btn btn-ghost btn-sm" data-testid="copy-backup" @click="copyExport">
            复制 JSON 文本
          </button>
        </div>
      </section>

      <section class="data-card" aria-labelledby="data-import-title">
        <header class="card-head">
          <span class="card-icon"><AppIcon name="upload" :size="17" /></span>
          <div class="card-copy">
            <h3 id="data-import-title" class="card-title">导入 JSON 备份</h3>
            <p class="card-desc">支持粘贴或选择 .json 文件，校验通过后才会替换当前数据。导入会清空当前页面里的本地证明原图缓存。</p>
          </div>
        </header>
        <input
          ref="fileInput"
          class="sr-only"
          type="file"
          accept=".json,application/json"
          aria-label="选择 JSON 备份文件"
          data-testid="import-file"
          tabindex="-1"
          @change="onFileChange"
        />
        <div class="action-row">
          <button type="button" class="btn btn-ghost btn-sm" data-testid="choose-import-file" @click="pickFile">
            <AppIcon name="file" :size="15" />选择 JSON 文件
          </button>
          <span v-if="selectedName" class="file-name" :title="selectedName">{{ selectedName }}</span>
        </div>
        <label class="sr-only" for="import-json-text">备份 JSON 文本</label>
        <textarea
          id="import-json-text"
          v-model="importText"
          class="code-area code-area--input"
          rows="4"
          spellcheck="false"
          placeholder="在此粘贴导出的备份 JSON，或点击上方按钮选择文件…"
          data-testid="import-json"
          @input="onTextInput"
        />
        <p v-if="importError" class="import-error" role="alert" data-testid="import-error">
          <AppIcon name="alert" :size="15" />{{ importError }}
        </p>
        <div v-if="pendingImport" class="import-preview" role="status" data-testid="import-preview">
          <div class="preview-copy">
            <span class="preview-icon"><AppIcon name="check" :size="14" /></span>
            <span>{{ importSummary }}</span>
          </div>
          <button type="button" class="btn btn-danger btn-sm" data-testid="confirm-import" @click="confirmImport">
            确认覆盖导入
          </button>
        </div>
        <div v-else class="action-row">
          <button type="button" class="btn btn-soft btn-sm" data-testid="validate-import" @click="prepareImport">
            校验备份
          </button>
          <span class="tiny-note">单份备份上限 {{ Math.round(MAX_IMPORT_BYTES / 1024 / 1024) }}MB</span>
        </div>
      </section>

      <section class="data-card data-card--danger" aria-labelledby="data-reset-title">
        <header class="card-head">
          <span class="card-icon card-icon--danger"><AppIcon name="refresh" :size="17" /></span>
          <div class="card-copy">
            <h3 id="data-reset-title" class="card-title">重置为演示默认值</h3>
            <p class="card-desc">清除所有本地编辑、上传记录与证明缩略图，恢复内置的示例账户、请假配置、9 条演示记录与默认主题。</p>
          </div>
        </header>
        <div class="action-row">
          <button type="button" class="btn btn-ghost btn-sm danger-text" data-testid="request-reset" @click="resetOpen = true">
            恢复演示默认值
          </button>
        </div>
      </section>
    </div>

    <ConfirmDialog
      :open="resetOpen"
      title="恢复演示默认值？"
      message="将清空所有本地编辑、销假记录与证明缓存，恢复为内置示例数据；此操作不可撤销。"
      confirm-text="清空并恢复"
      tone="danger"
      @confirm="confirmReset"
      @cancel="resetOpen = false"
    />
  </BaseModal>
</template>

<style scoped>
.data-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.data-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
}
.data-card--danger {
  border-color: var(--danger-border);
  background: var(--danger-soft);
}
.card-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.card-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--primary-soft);
  color: var(--primary-strong);
}
.card-icon--danger {
  background: var(--danger-soft);
  color: var(--danger);
}
.card-copy {
  min-width: 0;
}
.card-title {
  margin: 0;
  color: var(--text);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.4;
}
.card-desc {
  margin: 3px 0 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.count-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.count-row span {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  padding: 3px 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--text-muted);
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
}
.count-row b {
  color: var(--text);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.code-area {
  display: block;
  width: 100%;
  min-height: 96px;
  padding: 10px 11px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.55;
  resize: vertical;
  word-break: break-all;
}
.code-area:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--focus-ring);
}
.code-area--input {
  min-height: 84px;
  color: var(--text);
  resize: vertical;
}
.action-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.file-name {
  min-width: 0;
  overflow: hidden;
  color: var(--text-muted);
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tiny-note {
  color: var(--text-faint);
  font-size: 11px;
}
.import-error {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid var(--danger-border);
  border-radius: 10px;
  background: var(--danger-soft);
  color: var(--danger-strong);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.import-error :deep(svg) {
  margin-top: 2px;
}
.import-preview {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 9px;
  padding: 10px;
  border: 1px solid var(--tone-green-border);
  border-radius: var(--radius-md);
  background: var(--tone-green-bg);
}
.preview-copy {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  color: var(--tone-green-fg);
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.preview-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 19px;
  height: 19px;
  margin-top: 0;
  border-radius: 50%;
  background: var(--tone-green-fg);
  color: var(--surface);
}
.danger-text {
  color: var(--danger-strong);
  border-color: var(--danger-border);
}
.danger-text:hover:not(:disabled) {
  background: var(--danger-soft);
}
@container appviewport (max-width: 359px) {
  .data-card {
    padding: 12px;
  }
  .code-area {
    font-size: 10.5px;
  }
}
</style>
