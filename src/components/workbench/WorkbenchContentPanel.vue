<script setup lang="ts">
import { computed, ref } from 'vue'
import ApplyConfigPanel from '../apply/ApplyConfigPanel.vue'
import ConfirmDialog from '../ui/ConfirmDialog.vue'
import { ChevronDown, Download, Megaphone, Pencil, RotateCcw, SlidersHorizontal, Upload, UserRound } from 'lucide-vue-next'
import { createAvatarDataUrl } from '../../lib/image'
import { useLeaveStore } from '../../stores/leave'
import { useToast } from '../../composables/useToast'
import { downloadStateBackup } from '../../lib/export'
import { MAX_IMPORT_BYTES, validateState } from '../../lib/state'
import { avatarInitial } from '../../lib/avatar'
import { exportRatio } from '../../composables/useExportRatio'

const store = useLeaveStore()
const { pushToast } = useToast()
const avatar = computed(() => store.state.avatar)
const initial = computed(() => avatarInitial(store.state.account.displayName))
const avatarPreviewStyle = computed(() => {
  if (avatar.value.dataUrl) {
    return {
      backgroundImage: `url("${avatar.value.dataUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  return { background: `hsl(${avatar.value.hue} 38% 42%)` }
})

// 头像：仅保留本地选图、压缩为 data URL 与恢复首字；首字始终由姓名实时派生。
const avatarFileInput = ref<HTMLInputElement | null>(null)
const avatarError = ref('')
const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const AVATAR_MAX_BYTES = 5 * 1024 * 1024

function chooseAvatar(): void {
  avatarError.value = ''
  avatarFileInput.value?.click()
}

async function onAvatarFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!AVATAR_TYPES.includes(file.type) || file.size > AVATAR_MAX_BYTES) {
    avatarError.value = '请选择 5MB 以内的 JPG、PNG 或 WebP 图片。'
    pushToast(avatarError.value, 'error')
    return
  }
  try {
    const dataUrl = await createAvatarDataUrl(file)
    store.setAvatarDataUrl(dataUrl)
    avatarError.value = ''
    pushToast('头像已更新并保存到浏览器本地。', 'success')
  } catch {
    avatarError.value = '头像解析失败，请更换未损坏的图片。'
    pushToast(avatarError.value, 'error')
  }
}

function resetAvatar(): void {
  store.clearAvatarDataUrl()
  avatarError.value = ''
  pushToast('已恢复首字头像。', 'info')
}

// 高级选项：JSON 备份 / 导入与恢复默认数据只作用于当前浏览器。
const backupInput = ref<HTMLInputElement | null>(null)
const backupMessage = ref('')
const backupError = ref('')
const resetOpen = ref(false)

function downloadBackup(): void {
  backupMessage.value = ''
  backupError.value = ''
  try {
    const filename = downloadStateBackup(store.state)
    backupMessage.value = `已导出 JSON 备份：${filename}`
    pushToast(backupMessage.value, 'success')
  } catch {
    backupError.value = '导出备份失败，请确认浏览器允许下载后重试。'
    pushToast(backupError.value, 'error')
  }
}

function pickBackup(): void {
  backupMessage.value = ''
  backupError.value = ''
  backupInput.value?.click()
}

async function onBackupFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  backupMessage.value = ''
  backupError.value = ''
  if (!file) return
  if (file.size > MAX_IMPORT_BYTES) {
    backupError.value = `“${file.name}”超过 2MB 的备份上限。`
    return
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    backupError.value = 'JSON 解析失败：请检查备份文件是否完整。'
    return
  }
  const result = validateState(parsed)
  if (!result.ok) {
    backupError.value = `校验未通过：${result.error}`
    return
  }
  try {
    await store.importState(result.state)
    backupMessage.value = `已导入备份：${result.state.records.length} 条记录、${result.state.applyConfig.leaveTypes.length} 种请假类型。`
    pushToast('已导入 JSON 备份，页面内容已更新。', 'success')
  } catch {
    backupError.value = '导入失败，请稍后重试。'
  }
}

async function confirmReset(): Promise<void> {
  resetOpen.value = false
  backupMessage.value = ''
  backupError.value = ''
  try {
    await store.resetAll()
    exportRatio.value = 2
    backupMessage.value = '已恢复默认数据。'
    pushToast('已恢复默认数据', 'success')
  } catch {
    backupError.value = '恢复默认数据失败，请刷新页面后重试。'
  }
}
</script>

<template>
  <div class="wbx" data-testid="wb-content-panel">
    <p class="wbx-lead">
      <Pencil :size="13" />所有修改即时保存，并实时同步到右侧手机预览；也可以直接在预览里点击修改姓名、时间、类型、批假人和缘由。
    </p>

    <details class="wbx-group" open>
      <summary class="wbx-summary">
        <span><UserRound :size="14" />账户与头像</span>
        <ChevronDown :size="14" class="wbx-chev" />
      </summary>
      <div class="wbx-group-body">
        <div class="wbx-avatar-editor">
          <span class="wbx-avatar-preview" :style="avatarPreviewStyle" role="img" aria-label="当前头像预览">
            <template v-if="!avatar.dataUrl">{{ initial }}</template>
          </span>
          <div class="wbx-avatar-fields">
            <label class="wbx-field">
              <span class="wbx-label">头像色相 <em>{{ avatar.hue }}°</em></span>
              <input v-model.number="avatar.hue" class="wbx-range" type="range" min="0" max="359" step="1" data-testid="wb-avatar-hue" aria-label="头像色相" />
            </label>
            <p class="wbx-hint">未上传头像时，首字自动取「姓名」的第一个字并实时更新。</p>
          </div>
        </div>
        <div class="wbx-avatar-actions">
          <input
            ref="avatarFileInput"
            class="wbx-file-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            tabindex="-1"
            aria-hidden="true"
            data-testid="wb-avatar-file"
            @change="onAvatarFileChange"
          />
          <button type="button" class="wbx-mini-btn" data-testid="wb-avatar-upload" @click="chooseAvatar">
            <Upload :size="12" />上传头像
          </button>
          <button
            v-if="avatar.dataUrl"
            type="button"
            class="wbx-mini-btn"
            data-testid="wb-avatar-reset"
            @click="resetAvatar"
          >
            <RotateCcw :size="12" />恢复首字头像
          </button>
        </div>
        <p v-if="avatarError" class="wbx-error" role="alert" data-testid="wb-avatar-error">{{ avatarError }}</p>
        <p class="wbx-hint">JPG / PNG / WebP，≤ 5MB；自动压缩后仅保存到当前浏览器。</p>
        <div class="wbx-grid-2">
          <label class="wbx-field">
            <span class="wbx-label">姓名</span>
            <input v-model="store.state.account.displayName" class="wbx-input" type="text" maxlength="30" data-testid="wb-account-name" />
          </label>
          <label class="wbx-field">
            <span class="wbx-label">学号</span>
            <input v-model="store.state.account.studentNumber" class="wbx-input" type="text" maxlength="24" data-testid="wb-account-student-number" />
          </label>
        </div>
        <label class="wbx-field">
          <span class="wbx-label">专业班级</span>
          <input v-model="store.state.account.majorClass" class="wbx-input" type="text" maxlength="60" data-testid="wb-account-major" />
        </label>
        <div class="wbx-grid-2">
          <label class="wbx-field">
            <span class="wbx-label">手机号</span>
            <input v-model="store.state.account.phone" class="wbx-input" type="tel" maxlength="11" data-testid="wb-account-phone" />
          </label>
          <label class="wbx-field">
            <span class="wbx-label">角色</span>
            <input v-model="store.state.account.role" class="wbx-input" type="text" maxlength="30" data-testid="wb-account-role" />
          </label>
        </div>
      </div>
    </details>

    <details class="wbx-group">
      <summary class="wbx-summary">
        <span><Megaphone :size="14" />请假类型与批假人</span>
        <ChevronDown :size="14" class="wbx-chev" />
      </summary>
      <div class="wbx-group-body wbx-config-body">
        <ApplyConfigPanel hide-placeholder />
      </div>
    </details>

    <details class="wbx-group" data-testid="wb-advanced">
      <summary class="wbx-summary">
        <span><SlidersHorizontal :size="14" />高级选项</span>
        <ChevronDown :size="14" class="wbx-chev" />
      </summary>
      <div class="wbx-group-body">
        <label class="wbx-field wbx-check-field">
          <span class="wbx-label">账户页 · 消息推送开关</span>
          <span class="wbx-check-row">
            <input v-model="store.state.account.pushEnabled" type="checkbox" data-testid="wb-push-enabled" />
            <span>{{ store.state.account.pushEnabled ? '已开启' : '未开启' }}</span>
          </span>
        </label>
        <label class="wbx-field">
          <span class="wbx-label">请假页提示横幅</span>
          <textarea v-model="store.state.applyConfig.notice" class="wbx-textarea" rows="2" maxlength="500" data-testid="wb-apply-notice"></textarea>
        </label>
        <label class="wbx-field">
          <span class="wbx-label">请假原因占位文案</span>
          <input v-model="store.state.applyConfig.commentPlaceholder" class="wbx-input" type="text" maxlength="80" data-testid="wb-comment-placeholder" />
        </label>
        <label class="wbx-field">
          <span class="wbx-label">销假页提示横幅</span>
          <textarea v-model="store.state.recordsNotice" class="wbx-textarea" rows="2" maxlength="500" data-testid="wb-records-notice"></textarea>
        </label>
        <label class="wbx-field">
          <span class="wbx-label">绑定页提示横幅</span>
          <textarea v-model="store.state.registerNotice" class="wbx-textarea" rows="3" maxlength="1000" data-testid="wb-register-notice"></textarea>
        </label>
        <label class="wbx-field">
          <span class="wbx-label">截图导出倍率</span>
          <select v-model.number="exportRatio" class="wbx-select" data-testid="wb-export-ratio-advanced">
            <option :value="1">1×</option>
            <option :value="2">2×</option>
            <option :value="3">3×</option>
          </select>
        </label>

        <div class="wbx-data-actions">
          <input
            ref="backupInput"
            class="wbx-file-input"
            type="file"
            accept=".json,application/json"
            tabindex="-1"
            aria-hidden="true"
            data-testid="wb-import-file"
            @change="onBackupFileChange"
          />
          <button type="button" class="wbx-mini-btn" data-testid="wb-download-backup" @click="downloadBackup">
            <Download :size="12" />导出 JSON 备份
          </button>
          <button type="button" class="wbx-mini-btn" data-testid="wb-choose-backup" @click="pickBackup">
            <Upload :size="12" />导入 JSON 备份
          </button>
          <button type="button" class="wbx-mini-btn danger" data-testid="wb-reset-data" @click="resetOpen = true">
            <RotateCcw :size="12" />恢复默认数据
          </button>
        </div>
        <p v-if="backupMessage" class="wbx-hint" role="status" data-testid="wb-backup-message">{{ backupMessage }}</p>
        <p v-if="backupError" class="wbx-error" role="alert" data-testid="wb-backup-error">{{ backupError }}</p>
        <p class="wbx-hint">JSON 备份仅包含页面文字、记录与缩略图元数据；原始证明图片与头像仍只保存在当前浏览器。</p>
      </div>
    </details>

    <ConfirmDialog
      :open="resetOpen"
      title="恢复默认数据？"
      message="将清空当前浏览器里的全部编辑、头像、销假示例与证明缓存，并恢复内置默认数据；此操作不可撤销。"
      confirm-text="恢复默认"
      cancel-text="取消"
      tone="danger"
      @confirm="confirmReset"
      @cancel="resetOpen = false"
    />
  </div>
</template>

<style scoped>
.wbx { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.wbx-lead { display: flex; align-items: flex-start; gap: 6px; margin: 0; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface-2); color: var(--text-muted); font-size: 11px; line-height: 1.6; }
.wbx-lead > svg { flex: none; margin-top: 2px; color: var(--text-muted); }
.wbx-group { border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface); overflow: hidden; }
.wbx-summary { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 38px; padding: 8px 10px; color: var(--text); font-size: 12.5px; font-weight: 600; cursor: pointer; list-style: none; user-select: none; }
.wbx-summary::-webkit-details-marker { display: none; }
.wbx-summary > span { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.wbx-summary > span > svg { flex: none; color: var(--text-muted); }
.wbx-summary:hover { background: var(--surface-2); }
.wbx-summary:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: -2px; }
.wbx-chev { flex: none; color: var(--text-faint); transition: transform 0.15s ease; }
.wbx-group[open] .wbx-chev { transform: rotate(180deg); }
.wbx-group-body { display: flex; flex-direction: column; gap: 9px; padding: 10px; border-top: 1px solid var(--border); background: var(--surface); }
.wbx-config-body { padding: 0; }
.wbx-config-body :deep(.config-card) { margin-top: 0; padding: 0; border: 0; border-radius: 0; background: transparent; }
.wbx-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.wbx-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.wbx-label { display: flex; align-items: center; justify-content: space-between; gap: 6px; color: var(--text-muted); font-size: 11px; font-weight: 500; line-height: 1.5; }
.wbx-label em { color: var(--text-faint); font-size: 10px; font-style: normal; font-weight: 400; }
.wbx-input, .wbx-select, .wbx-textarea { width: 100%; min-width: 0; min-height: 34px; padding: 6px 8px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); background: var(--surface-2); color: var(--text); font: inherit; font-size: 12.5px; line-height: 1.5; }
.wbx-textarea { resize: vertical; min-height: 56px; }
.wbx-input:focus, .wbx-select:focus, .wbx-textarea:focus { outline: none; border-color: var(--primary); }
.wbx-avatar-editor { display: flex; align-items: center; gap: 10px; }
.wbx-avatar-preview { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; border: 1px solid var(--border-strong); border-radius: 50%; color: #fff; font-size: 18px; font-weight: 600; background-size: cover; background-position: center; }
.wbx-avatar-fields { display: flex; flex: 1; flex-direction: column; gap: 5px; min-width: 0; }
.wbx-avatar-actions, .wbx-data-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.wbx-file-input { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.wbx-error { margin: 0; color: var(--danger-strong); font-size: 11px; line-height: 1.5; }
.wbx-range { width: 100%; height: 20px; margin: 0; accent-color: var(--primary); cursor: pointer; }
.wbx-check-field { justify-content: flex-end; }
.wbx-check-row { display: flex; align-items: center; gap: 6px; min-height: 34px; color: var(--text); font-size: 12px; }
.wbx-check-row input { width: 15px; height: 15px; margin: 0; accent-color: var(--primary); }
.wbx-hint { margin: 0; color: var(--text-faint); font-size: 10.5px; line-height: 1.6; }
.wbx-mini-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; min-height: 28px; padding: 4px 8px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); background: transparent; color: var(--text); font: inherit; font-size: 11.5px; font-weight: 500; white-space: nowrap; cursor: pointer; }
.wbx-mini-btn:hover { border-color: var(--primary); color: var(--primary-strong); }
.wbx-mini-btn.danger { color: var(--danger-strong); }
.wbx-mini-btn.danger:hover { border-color: var(--danger); background: transparent; }
.wbx-mini-btn:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 1px; }
</style>
