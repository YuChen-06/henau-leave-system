<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../ui/AppIcon.vue'
import DateTimePicker from '../ui/DateTimePicker.vue'
import { useLeaveStore } from '../../stores/leave'
import { useToast } from '../../composables/useToast'
import type { ApproverOption, LeaveTypeOption, RenewalOption } from '../../types/leave'

withDefaults(defineProps<{ hidePlaceholder?: boolean }>(), { hidePlaceholder: false })
const emit = defineEmits<{ changed: [] }>()
const store = useLeaveStore()
const { pushToast } = useToast()
const renewalPickerId = ref<string | null>(null)

function notifyChanged(): void {
  emit('changed')
}

function addType(): void {
  store.addLeaveType()
  pushToast('已添加请假类型，可直接修改名称', 'info')
  notifyChanged()
}

function normalizeType(item: LeaveTypeOption): void {
  item.label = item.label.trim().slice(0, 40) || '未命名类型'
}

function onTypeSpecialChange(): void {
  store.syncRenewalStart()
  notifyChanged()
}

function removeType(item: LeaveTypeOption): void {
  if (!store.removeLeaveType(item.id)) {
    pushToast('至少保留 1 种请假类型。', 'warn')
    return
  }
  notifyChanged()
}

function addApprover(): void {
  store.addApprover()
  pushToast('已添加批假人，可直接修改名称与审批范围', 'info')
  notifyChanged()
}

function normalizeApprover(item: ApproverOption): void {
  item.name = item.name.trim().slice(0, 60) || '未命名批假人'
  item.scope = item.scope.trim().slice(0, 60)
}

function removeApprover(item: ApproverOption): void {
  if (!store.removeApprover(item.id)) {
    pushToast('至少保留 1 位批假人。', 'warn')
    return
  }
  notifyChanged()
}

function addRenewal(): void {
  const item = store.addRenewalOption()
  pushToast('已添加续假条目，请为其选择截止时间', 'info')
  renewalPickerId.value = item.id
  notifyChanged()
}

function normalizeRenewal(item: RenewalOption): void {
  item.label = item.label.trim().slice(0, 80) || '未命名续假条目'
}

function onRenewalTimeUpdate(item: RenewalOption, value: string): void {
  item.endTime = value
  renewalPickerId.value = null
  if (store.state.applyDraft.renewalId === item.id) store.syncRenewalStart()
  notifyChanged()
}

function removeRenewal(item: RenewalOption): void {
  if (renewalPickerId.value === item.id) renewalPickerId.value = null
  store.removeRenewalOption(item.id)
  pushToast('已删除续假条目', 'info')
  notifyChanged()
}
</script>

<template>
  <div class="config-card" data-testid="apply-config-panel">
    <section class="config-group">
      <div class="group-head">
        <div>
          <h3 class="group-title">请假类型</h3>
          <p class="group-hint">至少保留 1 项；勾选“需续假”后，选择该类型会带出续假记录并锁定开始时间。</p>
        </div>
        <button type="button" class="btn btn-soft btn-xs" data-testid="add-leave-type" @click="addType">
          <AppIcon name="plus" :size="13" />添加类型
        </button>
      </div>
      <div class="rows">
        <div v-for="(item, index) in store.state.applyConfig.leaveTypes" :key="item.id" class="type-row">
          <input
            v-model="item.label"
            class="text-input config-input"
            type="text"
            maxlength="40"
            :aria-label="`请假类型 ${index + 1} 名称`"
            :data-testid="`leave-type-label-${index}`"
            @blur="normalizeType(item)"
          />
          <label class="check-inline">
            <input v-model="item.special" type="checkbox" @change="onTypeSpecialChange" />
            <span>需续假</span>
          </label>
          <button
            type="button"
            class="icon-action danger"
            :disabled="store.state.applyConfig.leaveTypes.length <= 1"
            :aria-label="`删除请假类型：${item.label || index + 1}`"
            @click="removeType(item)"
          >
            <AppIcon name="trash" :size="15" />
          </button>
        </div>
      </div>
    </section>

    <section class="config-group">
      <div class="group-head">
        <div>
          <h3 class="group-title">批假人列表</h3>
          <p class="group-hint">名称与审批范围均可直接修改；新增后可在上面的“批假人”下拉中选中。</p>
        </div>
        <button type="button" class="btn btn-soft btn-xs" data-testid="add-approver" @click="addApprover">
          <AppIcon name="plus" :size="13" />添加批假人
        </button>
      </div>
      <div class="rows">
        <div v-for="(item, index) in store.state.applyConfig.approvers" :key="item.id" class="approver-row">
          <input
            v-model="item.name"
            class="text-input config-input name-input"
            type="text"
            maxlength="60"
            :aria-label="`批假人 ${index + 1} 名称`"
            :data-testid="`approver-name-${index}`"
            placeholder="批假人名称"
            @blur="normalizeApprover(item)"
          />
          <input
            v-model="item.scope"
            class="text-input config-input scope-input"
            type="text"
            maxlength="60"
            :aria-label="`批假人 ${index + 1} 审批范围`"
            :data-testid="`approver-scope-${index}`"
            placeholder="审批范围（选填）"
            @blur="normalizeApprover(item)"
          />
          <button
            type="button"
            class="icon-action danger"
            :disabled="store.state.applyConfig.approvers.length <= 1"
            :aria-label="`删除批假人：${item.name || index + 1}`"
            @click="removeApprover(item)"
          >
            <AppIcon name="trash" :size="15" />
          </button>
        </div>
      </div>
    </section>

    <section class="config-group">
      <div class="group-head">
        <div>
          <h3 class="group-title">续假条目</h3>
          <p class="group-hint">每项记录“原假截止时间”，续假申请的开始时间会自动对齐到所选条目的截止时间。</p>
        </div>
        <button type="button" class="btn btn-soft btn-xs" data-testid="add-renewal" @click="addRenewal">
          <AppIcon name="plus" :size="13" />添加续假
        </button>
      </div>
      <p v-if="store.state.applyConfig.renewalOptions.length === 0" class="empty-renewal">
        暂无续假条目。若需要使用“续假”类型，请先添加一条原假截止时间。
      </p>
      <div v-else class="rows">
        <div v-for="(item, index) in store.state.applyConfig.renewalOptions" :key="item.id" class="renewal-row">
          <div class="renewal-head">
            <input
              v-model="item.label"
              class="text-input config-input"
              type="text"
              maxlength="80"
              :aria-label="`续假条目 ${index + 1} 名称`"
              placeholder="例如：No.337293"
              @blur="normalizeRenewal(item)"
            />
            <button type="button" class="icon-action danger" :aria-label="`删除续假条目：${item.label || index + 1}`" @click="removeRenewal(item)">
              <AppIcon name="trash" :size="15" />
            </button>
          </div>
          <DateTimePicker
            :open="renewalPickerId === item.id"
            :model-value="item.endTime"
            :title="`续假截止时间 · ${item.label || `条目 ${index + 1}`}`"
            placeholder="选择原假截止日期与时间"
            :data-testid="`renewal-time-${index}`"
            @update:model-value="onRenewalTimeUpdate(item, $event)"
            @close="renewalPickerId = null"
          />
        </div>
      </div>
    </section>

    <section v-if="!hidePlaceholder" class="config-group">
      <div class="group-head">
        <div>
          <h3 class="group-title">请假原因占位文案</h3>
          <p class="group-hint">用于“请假缘由”输入框为空时的提示，最多 80 个字符。</p>
        </div>
      </div>
      <input
        v-model="store.state.applyConfig.commentPlaceholder"
        class="text-input config-input"
        type="text"
        maxlength="80"
        aria-label="请假原因占位文案"
        data-testid="comment-placeholder"
        placeholder="例如：请填写请假原因"
      />
    </section>
  </div>
</template>

<style scoped>
.config-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 10px;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
}
.config-group {
  min-width: 0;
}
.config-group + .config-group {
  padding-top: 15px;
  border-top: 1px dashed var(--border);
}
.group-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.group-head > div {
  min-width: 0;
}
.group-title {
  margin: 0;
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  line-height: 1.4;
}
.group-hint {
  margin: 3px 0 0;
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.55;
}
.group-head .btn {
  flex: none;
}
.rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.config-input {
  min-height: 40px;
  padding: 8px 10px;
  border-width: 1.5px;
  border-radius: 10px;
  font-size: 13px;
}
.type-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 7px;
}
.check-inline {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 34px;
  padding: 0 2px;
  color: var(--text-muted);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}
.check-inline input {
  width: 15px;
  height: 15px;
  margin: 0;
  accent-color: var(--primary);
  cursor: pointer;
}
.approver-row {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr) auto;
  align-items: center;
  gap: 7px;
}
.icon-action {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
  color: var(--text-muted);
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.icon-action:hover:not(:disabled) {
  border-color: var(--danger-border);
  background: var(--danger-soft);
  color: var(--danger-strong);
}
.icon-action:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--focus-ring);
}
.icon-action:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}
.renewal-row {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
}
.renewal-head {
  display: flex;
  align-items: center;
  gap: 7px;
}
.renewal-head .config-input {
  flex: 1;
  min-width: 0;
}
.renewal-row :deep(.datetime-trigger) {
  min-height: 40px;
  font-size: 13px;
}
.empty-renewal {
  margin: 0;
  padding: 10px 12px;
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-md);
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.6;
}
@container appviewport (max-width: 339px) {
  .config-card {
    padding: 12px;
  }
  .approver-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .approver-row .name-input {
    grid-column: 1;
    grid-row: 1;
  }
  .approver-row .scope-input {
    grid-column: 1 / -1;
    grid-row: 2;
  }
  .approver-row .icon-action {
    grid-column: 2;
    grid-row: 1;
  }
  .group-head {
    flex-direction: column;
  }
}
</style>
