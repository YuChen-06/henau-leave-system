<script setup lang="ts">
import { useLeaveStore } from '../stores/leave'
import { useToast } from '../composables/useToast'
import type { ThemeMode } from '../types/leave'

const store = useLeaveStore()
const { pushPreviewToast } = useToast()

const themeOptions: Array<{ value: ThemeMode; label: string }> = [
  { value: 'auto', label: '自动' },
  { value: 'light', label: '明亮' },
  { value: 'dark', label: '暗黑' },
]
const themeNames: Record<ThemeMode, string> = { auto: '自动', light: '明亮', dark: '暗黑' }

function chooseTheme(mode: ThemeMode): void {
  if (store.state.theme === mode) return
  store.setTheme(mode)
  pushPreviewToast(`系统主题已切换为「${themeNames[mode]}」`, 'info')
}

function togglePush(): void {
  store.state.account.pushEnabled = !store.state.account.pushEnabled
  pushPreviewToast(`主动推送已${store.state.account.pushEnabled ? '开启' : '关闭'}`, 'info')
}
</script>

<template>
  <div class="account-classic" data-testid="account-page">
    <div class="layui-container">
      <fieldset class="layui-elem-field layui-field-title account-title">
        <legend class="account_legend">账户信息</legend>
      </fieldset>

      <div class="layui-row bottom_line info_div">
        <div class="note_div">姓名</div>
        <div data-testid="account-name-value">{{ store.state.account.displayName || '—' }}</div>
      </div>
      <div class="layui-row bottom_line info_div">
        <div class="note_div">学号</div>
        <div data-testid="account-number-value">{{ store.state.account.studentNumber || '—' }}</div>
      </div>
      <div class="layui-row bottom_line info_div">
        <div class="note_div">专业班级</div>
        <div data-testid="account-major-value">{{ store.state.account.majorClass || '—' }}</div>
      </div>
      <div class="layui-row bottom_line info_div">
        <div class="note_div">手机号</div>
        <div data-testid="account-phone-value">{{ store.state.account.phone || '—' }}</div>
      </div>
      <div class="layui-row bottom_line info_div">
        <div class="note_div">微信号</div>
        <div data-testid="account-wechat-value">{{ store.state.account.wechatId || '—' }}</div>
      </div>
      <div class="layui-row bottom_line info_div">
        <div class="note_div">账户角色</div>
        <div data-testid="account-role-value">{{ store.state.account.role || '学生' }}</div>
      </div>
      <div class="layui-row info_div">
        <div class="note_div">绑定时间</div>
        <div data-testid="account-bindtime-value">{{ store.state.account.bindTime || '—' }}</div>
      </div>

      <fieldset class="layui-elem-field layui-field-title account-title">
        <legend class="account_legend">系统设置</legend>
      </fieldset>

      <div class="layui-form bottom_line info_div account-setting-row">
        <label class="note_div" for="account-push">主动推送</label>
        <div class="layui-input-block float_right account-control">
          <div
            id="account-push"
            class="layui-unselect layui-form-switch"
            :class="{ 'layui-form-onswitch': store.state.account.pushEnabled }"
            role="switch"
            tabindex="0"
            :aria-checked="store.state.account.pushEnabled"
            aria-label="主动推送"
            data-testid="account-push"
            @click="togglePush"
            @keydown.enter.prevent="togglePush"
            @keydown.space.prevent="togglePush"
          >
            <em>{{ store.state.account.pushEnabled ? '已开启' : '未开启' }}</em>
            <i aria-hidden="true"></i>
          </div>
        </div>
      </div>

      <div class="layui-form info_div account-setting-row">
        <div class="note_div">系统主题</div>
        <div class="layui-input-block float_right account-control theme-options" role="radiogroup" aria-label="系统主题">
          <label v-for="option in themeOptions" :key="option.value" class="theme-option">
            <input
              type="radio"
              class="theme-radio"
              name="themes"
              :value="option.value"
              :checked="store.state.theme === option.value"
              :data-testid="`theme-${option.value}`"
              @change="chooseTheme(option.value)"
            />
            <span class="theme-radio-label">{{ option.label }}</span>
          </label>
        </div>
      </div>
    </div>

    <div class="releave_div"> LeaveSystem v1.2.1 </div>
  </div>
</template>
