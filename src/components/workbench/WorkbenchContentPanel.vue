<script setup lang="ts">
import { computed, ref } from 'vue'
import ApplyConfigPanel from '../apply/ApplyConfigPanel.vue'
import ConfirmDialog from '../ui/ConfirmDialog.vue'
import RecordEditorModal from '../records/RecordEditorModal.vue'
import { CalendarDays, ChevronDown, FileText, Megaphone, Pencil, Plus, RotateCcw, Upload, UserRound } from 'lucide-vue-next'
import { createAvatarDataUrl } from '../../lib/image'
import { useLeaveStore } from '../../stores/leave'
import { useToast } from '../../composables/useToast'
import { LEAVE_STATUS_META, LEAVE_STATUS_OPTIONS, formatApproverLabel } from '../../lib/leave-meta'
import { createBlankRecord } from '../../lib/records'
import { formatDateTime } from '../../lib/datetime'
import type { LeaveRecord, LeaveStatus } from '../../types/leave'

const store = useLeaveStore()
const { pushToast } = useToast()

const draft = computed(() => store.state.applyDraft)
const config = computed(() => store.state.applyConfig)
const isSpecialType = computed(() => config.value.leaveTypes.find((item) => item.id === draft.value.leaveTypeId)?.special === true)
const applyEvidence = computed(() => store.state.evidenceByKey.apply ?? null)

function syncAfterTypeChange(): void {
  const current = store.state.applyDraft
  if (isSpecialType.value && !config.value.renewalOptions.some((item) => item.id === current.renewalId)) {
    current.renewalId = config.value.renewalOptions[0]?.id ?? ''
  }
  store.syncRenewalStart()
}

function toLocalInput(value: string): string {
  return value.trim().replace(' ', 'T').slice(0, 16)
}

function fromLocalInput(value: string): string {
  return value ? value.replace('T', ' ') : ''
}

function onStartInput(event: Event): void {
  draft.value.startTime = fromLocalInput((event.target as HTMLInputElement).value)
}

function onEndInput(event: Event): void {
  draft.value.endTime = fromLocalInput((event.target as HTMLInputElement).value)
}

function clearApplyEvidence(): void {
  void store.removeEvidence('apply')
  pushToast('已清除申请草稿的证明图片', 'info')
}

// —— 头像：本地选图、压缩为小尺寸 data URL 并随状态持久化 ——
const avatarFileInput = ref<HTMLInputElement | null>(null)
const avatarError = ref('')
const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const AVATAR_MAX_BYTES = 5 * 1024 * 1024

const avatarPreviewStyle = computed(() => {
  const avatar = store.state.avatar
  if (avatar.dataUrl) {
    return {
      backgroundImage: `url("${avatar.dataUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  return { background: `hsl(${avatar.hue} 38% 42%)` }
})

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

// —— 销假记录：新增 / 编辑 / 删除 / 状态标签 ——
const editorOpen = ref(false)
const editorIsNew = ref(false)
const editorRecord = ref<LeaveRecord | null>(null)
function createRecord(): void {
  editorRecord.value = createBlankRecord(store.state)
  editorIsNew.value = true
  editorOpen.value = true
}
function editRecord(record: LeaveRecord): void {
  editorRecord.value = record
  editorIsNew.value = false
  editorOpen.value = true
}

const deleteOpen = ref(false)
const deleteTarget = ref<LeaveRecord | null>(null)
function askDelete(record: LeaveRecord): void {
  deleteTarget.value = record
  deleteOpen.value = true
}
async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value
  deleteOpen.value = false
  if (!target) return
  let ok = false
  try {
    ok = await store.deleteRecord(target.id)
  } catch {
    ok = false
  }
  if (ok) pushToast(`已删除记录 ${target.leaveNumber}`, 'success')
  else pushToast('删除失败，记录可能已被移除。', 'error')
}

function setRecordStatus(record: LeaveRecord, event: Event): void {
  const select = event.target as HTMLSelectElement
  const next = Number(select.value) as LeaveStatus
  if (!LEAVE_STATUS_OPTIONS.includes(next)) {
    select.value = String(record.status)
    return
  }
  record.status = next
  if ((next === 4 || next === 6) && !record.reportTime) record.reportTime = formatDateTime(new Date())
  pushToast(`记录 ${record.leaveNumber} 已标记为「${LEAVE_STATUS_META[next].label}」`, 'success')
}
</script>

<template>
  <div class="wbx" data-testid="wb-content-panel">
    <p class="wbx-lead">
      <Pencil :size="13" />所有修改即时保存，并实时同步到右侧手机预览。
    </p>

    <details class="wbx-group" open>
      <summary class="wbx-summary">
        <span><UserRound :size="14" />账户与头像</span>
        <ChevronDown :size="14" class="wbx-chev" />
      </summary>
      <div class="wbx-group-body">
        <div class="wbx-avatar-editor">
          <span class="wbx-avatar-preview" :style="avatarPreviewStyle" role="img" aria-label="当前头像预览">
            <template v-if="!store.state.avatar.dataUrl">{{ store.state.avatar.initials || '农' }}</template>
          </span>
          <div class="wbx-avatar-fields">
            <label class="wbx-field">
              <span class="wbx-label">头像首字</span>
              <input v-model="store.state.avatar.initials" class="wbx-input" type="text" maxlength="4" data-testid="wb-avatar-initials" placeholder="如：农" />
            </label>
            <label class="wbx-field">
              <span class="wbx-label">头像色相 <em>{{ store.state.avatar.hue }}°</em></span>
              <input v-model.number="store.state.avatar.hue" class="wbx-range" type="range" min="0" max="359" step="1" data-testid="wb-avatar-hue" aria-label="头像色相" />
            </label>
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
            v-if="store.state.avatar.dataUrl"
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
            <span class="wbx-label">微信号</span>
            <input v-model="store.state.account.wechatId" class="wbx-input" type="text" maxlength="40" data-testid="wb-account-wechat" />
          </label>
        </div>
        <label class="wbx-field">
          <span class="wbx-label">角色</span>
          <input v-model="store.state.account.role" class="wbx-input" type="text" maxlength="30" data-testid="wb-account-role" />
        </label>
      </div>
    </details>

    <details class="wbx-group">
      <summary class="wbx-summary">
        <span><Megaphone :size="14" />横幅与提示文案</span>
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
      </div>
    </details>

    <details class="wbx-group">
      <summary class="wbx-summary">
        <span><CalendarDays :size="14" />当前申请草稿</span>
        <ChevronDown :size="14" class="wbx-chev" />
      </summary>
      <div class="wbx-group-body">
        <label class="wbx-field">
          <span class="wbx-label">请假人姓名</span>
          <input v-model="draft.name" class="wbx-input" type="text" maxlength="30" data-testid="wb-draft-name" />
        </label>
        <label class="wbx-field">
          <span class="wbx-label">请假类型</span>
          <select v-model="draft.leaveTypeId" class="wbx-select" data-testid="wb-draft-type" @change="syncAfterTypeChange">
            <option v-for="item in config.leaveTypes" :key="item.id" :value="item.id">{{ item.label }}{{ item.special ? '（续假）' : '' }}</option>
          </select>
        </label>
        <label v-if="isSpecialType" class="wbx-field">
          <span class="wbx-label">续假记录（开始时间自动对齐）</span>
          <select v-model="draft.renewalId" class="wbx-select" data-testid="wb-draft-renewal" @change="store.syncRenewalStart()">
            <option value="" disabled>请选择续假记录</option>
            <option v-for="item in config.renewalOptions" :key="item.id" :value="item.id">{{ item.label }}（{{ item.endTime }}）</option>
          </select>
        </label>
        <div class="wbx-grid-2">
          <label class="wbx-field">
            <span class="wbx-label">开始时间</span>
            <input class="wbx-input wbx-datetime" type="datetime-local" step="600" :value="toLocalInput(draft.startTime)" :disabled="isSpecialType" data-testid="wb-draft-start" @input="onStartInput" />
          </label>
          <label class="wbx-field">
            <span class="wbx-label">截止时间</span>
            <input class="wbx-input wbx-datetime" type="datetime-local" step="600" :value="toLocalInput(draft.endTime)" data-testid="wb-draft-end" @input="onEndInput" />
          </label>
        </div>
        <label class="wbx-field">
          <span class="wbx-label">批假人</span>
          <select v-model="draft.approverId" class="wbx-select" data-testid="wb-draft-approver">
            <option v-for="item in config.approvers" :key="item.id" :value="item.id">{{ formatApproverLabel(item) }}</option>
          </select>
        </label>
        <label class="wbx-field">
          <span class="wbx-label">请假缘由 <em>{{ draft.reason.length }} / 1000</em></span>
          <textarea v-model="draft.reason" class="wbx-textarea" rows="4" maxlength="1000" data-testid="wb-draft-reason"></textarea>
        </label>
        <div v-if="applyEvidence" class="wbx-evidence-line">
          <img :src="applyEvidence.previewDataUrl" alt="申请草稿证明缩略图" />
          <span>{{ applyEvidence.name }}</span>
          <button type="button" class="wbx-mini-btn danger" data-testid="wb-clear-apply-evidence" @click="clearApplyEvidence">清除证明</button>
        </div>
        <p class="wbx-hint">开始/截止时间在侧栏按 10 分钟步进快捷修改；需要日历与整十分钟档位选择时，请点手机预览里的时间字段。</p>
      </div>
    </details>

    <details class="wbx-group">
      <summary class="wbx-summary">
        <span><FileText :size="14" />请假类型、批假人与续假条目</span>
        <ChevronDown :size="14" class="wbx-chev" />
      </summary>
      <div class="wbx-group-body wbx-config-body">
        <ApplyConfigPanel hide-placeholder />
      </div>
    </details>

    <details class="wbx-group">
      <summary class="wbx-summary">
        <span><FileText :size="14" />销假记录 <small>{{ store.state.records.length }} 条</small></span>
        <ChevronDown :size="14" class="wbx-chev" />
      </summary>
      <div class="wbx-group-body">
        <button type="button" class="wbx-add-btn" data-testid="wb-add-record" @click="createRecord">
          <Plus :size="14" />新增销假记录
        </button>
        <p v-if="store.state.records.length === 0" class="wbx-hint">暂无记录。点击上方按钮新增，或在手机「销假」页提交请假申请后自动生成。</p>
        <div v-else class="wbx-record-list">
          <div v-for="record in store.state.records" :key="record.id" class="wbx-record" data-testid="wb-record-row">
            <div class="wbx-record-top">
              <strong>{{ record.leaveNumber }}</strong>
              <span class="wbx-record-type">{{ record.leaveType }}</span>
            </div>
            <div class="wbx-record-meta">{{ record.student.name }} · {{ record.startTime }} → {{ record.endTime }}</div>
            <div class="wbx-record-actions">
              <select class="wbx-select wbx-status-select" :value="record.status" :aria-label="`修改 ${record.leaveNumber} 的状态标签`" :data-testid="`wb-record-status-${record.id}`" @change="setRecordStatus(record, $event)">
                <option v-for="status in LEAVE_STATUS_OPTIONS" :key="status" :value="status">{{ LEAVE_STATUS_META[status].label }}</option>
              </select>
              <button type="button" class="wbx-mini-btn" :data-testid="`wb-record-edit-${record.id}`" @click="editRecord(record)">编辑</button>
              <button type="button" class="wbx-mini-btn danger" :data-testid="`wb-record-delete-${record.id}`" @click="askDelete(record)">删除</button>
            </div>
          </div>
        </div>
      </div>
    </details>

    <RecordEditorModal :open="editorOpen" :record="editorRecord" :is-new="editorIsNew" @close="editorOpen = false" />
    <ConfirmDialog
      :open="deleteOpen"
      title="删除这条销假记录？"
      :message="`记录 ${deleteTarget?.leaveNumber ?? ''} 删除后无法恢复，本地保存的证明图片也会一并清理。`"
      confirm-text="删除记录"
      cancel-text="保留记录"
      tone="danger"
      @confirm="confirmDelete"
      @cancel="deleteOpen = false"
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
.wbx-summary small { color: var(--text-faint); font-size: 10.5px; font-weight: 400; }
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
.wbx-input:disabled { background: var(--surface-3); color: var(--text-faint); cursor: not-allowed; }
.wbx-datetime { padding-right: 4px; font-size: 11px; }
.wbx-avatar-editor { display: flex; align-items: center; gap: 10px; }
.wbx-avatar-preview { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; border: 1px solid var(--border-strong); border-radius: 50%; color: #fff; font-size: 18px; font-weight: 600; background-size: cover; background-position: center; }
.wbx-avatar-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.wbx-file-input { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.wbx-error { margin: 0; color: var(--danger-strong); font-size: 11px; line-height: 1.5; }
.wbx-avatar-fields { display: flex; flex: 1; flex-direction: column; gap: 5px; min-width: 0; }
.wbx-range { width: 100%; height: 20px; margin: 0; accent-color: var(--primary); cursor: pointer; }
.wbx-check-field { justify-content: flex-end; }
.wbx-check-row { display: flex; align-items: center; gap: 6px; min-height: 34px; color: var(--text); font-size: 12px; }
.wbx-check-row input { width: 15px; height: 15px; margin: 0; accent-color: var(--primary); }
.wbx-hint { margin: 0; color: var(--text-faint); font-size: 10.5px; line-height: 1.6; }
.wbx-evidence-line { display: flex; align-items: center; gap: 7px; min-width: 0; padding: 6px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); }
.wbx-evidence-line img { flex: none; width: 34px; height: 34px; border-radius: 2px; object-fit: cover; }
.wbx-evidence-line span { flex: 1; min-width: 0; overflow: hidden; color: var(--text-muted); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.wbx-mini-btn, .wbx-add-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; min-height: 28px; padding: 4px 8px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); background: transparent; color: var(--text); font: inherit; font-size: 11.5px; font-weight: 500; white-space: nowrap; cursor: pointer; }
.wbx-mini-btn:hover { border-color: var(--primary); color: var(--primary-strong); }
.wbx-mini-btn.danger { color: var(--danger-strong); }
.wbx-mini-btn.danger:hover { border-color: var(--danger); background: transparent; }
.wbx-mini-btn:focus-visible, .wbx-add-btn:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 1px; }
.wbx-add-btn { width: 100%; min-height: 32px; border-style: dashed; color: var(--text-muted); }
.wbx-add-btn:hover { border-color: var(--primary); background: var(--primary-soft); color: var(--primary-strong); }
.wbx-record-list { display: flex; flex-direction: column; gap: 7px; }
.wbx-record { display: flex; flex-direction: column; gap: 5px; padding: 8px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface-2); }
.wbx-record-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.wbx-record-top strong { color: var(--text); font-size: 12px; font-weight: 600; }
.wbx-record-type { overflow: hidden; color: var(--text-muted); font-size: 10.5px; text-overflow: ellipsis; white-space: nowrap; }
.wbx-record-meta { overflow: hidden; color: var(--text-faint); font-size: 10.5px; line-height: 1.5; text-overflow: ellipsis; white-space: nowrap; }
.wbx-record-actions { display: flex; align-items: center; gap: 5px; }
.wbx-status-select { flex: 1; min-width: 0; min-height: 28px; padding: 4px 6px; font-size: 11px; }
</style>
