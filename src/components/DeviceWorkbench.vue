<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './ui/AppIcon.vue'
import LocalDataModal from './LocalDataModal.vue'
import { useLocalDataModal } from '../composables/useLocalDataModal'
import WorkbenchContentPanel from './workbench/WorkbenchContentPanel.vue'
import WorkbenchExportPanel from './workbench/WorkbenchExportPanel.vue'
import { useLeaveStore } from '../stores/leave'
import {
  CUSTOM_HEIGHT_MAX,
  CUSTOM_HEIGHT_MIN,
  CUSTOM_WIDTH_MAX,
  CUSTOM_WIDTH_MIN,
  useDevicePreview,
  type DevicePreset,
} from '../composables/useDevicePreview'

const FRAME_PADDING = 10
const store = useLeaveStore()
const preview = useDevicePreview()
const { openLocalDataModal } = useLocalDataModal()
type WorkbenchTab = 'devices' | 'content' | 'export'
const activeTab = ref<WorkbenchTab>('devices')

function computeAutoFullscreen(): boolean {
  if (typeof window === 'undefined') return false
  const narrow = window.innerWidth < 900
  const touchDevice = window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 1100
  return narrow || touchDevice
}

const isFullscreen = ref(computeAutoFullscreen())
const stageRef = ref<HTMLElement | null>(null)
const scale = ref(1)
let resizeObserver: ResizeObserver | null = null

const outerWidth = computed(() => preview.deviceWidth.value + FRAME_PADDING * 2)
const outerHeight = computed(() => preview.deviceHeight.value + FRAME_PADDING * 2)
const zoomPercent = computed(() => Math.round(scale.value * 100))
const frameStyle = computed(() => ({
  width: `${outerWidth.value}px`,
  height: `${outerHeight.value}px`,
  transform: `scale(${scale.value})`,
}))
const scaleWrapperStyle = computed(() => ({
  width: `${Math.round(outerWidth.value * scale.value)}px`,
  height: `${Math.round(outerHeight.value * scale.value)}px`,
}))

const groups = computed(() => [
  { key: 'iOS', label: 'iOS', items: preview.presets.filter((preset) => preset.family === 'iOS') },
  { key: 'Android', label: 'Android', items: preview.presets.filter((preset) => preset.family === 'Android') },
])

function glyphStyle(preset: DevicePreset): Record<string, string> {
  const height = 22
  const width = Math.max(10, Math.round((preset.width / preset.height) * height))
  return { width: `${width}px`, height: `${height}px` }
}

function measureStage(): void {
  const element = stageRef.value
  if (!element) return
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) {
    scale.value = 1
    return
  }
  // 顶部给浮动信息条留白、底部给「手机视图」说明留白；只缩放外壳，不改内部视口
  const factor = Math.min(1, (rect.width - 48) / outerWidth.value, (rect.height - 96) / outerHeight.value)
  scale.value = Math.max(0.2, Math.floor(factor * 1000) / 1000)
}

function bindStage(): void {
  resizeObserver?.disconnect()
  resizeObserver = null
  if (isFullscreen.value || !stageRef.value) return
  resizeObserver = new ResizeObserver(measureStage)
  resizeObserver.observe(stageRef.value)
  measureStage()
}

function onViewportChange(): void {
  isFullscreen.value = computeAutoFullscreen()
}

watch(isFullscreen, async () => {
  await nextTick()
  bindStage()
})

watch(
  [outerWidth, outerHeight],
  async () => {
    await nextTick()
    measureStage()
  },
  { flush: 'post' },
)

onMounted(() => {
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('orientationchange', onViewportChange)
  nextTick(bindStage)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('orientationchange', onViewportChange)
  resizeObserver?.disconnect()
})

// 自定义宽高：草稿字符串允许输入过程不完整；数值合法时立即联动舞台，失焦时回填当前值。
const widthDraft = ref(String(preview.customWidth.value))
const heightDraft = ref(String(preview.customHeight.value))

watch(
  () => preview.customWidth.value,
  (value) => {
    widthDraft.value = String(value)
  },
)
watch(
  () => preview.customHeight.value,
  (value) => {
    heightDraft.value = String(value)
  },
)

const customIssue = computed(() => {
  const widthText = widthDraft.value.trim()
  const heightText = heightDraft.value.trim()
  if (!widthText || !heightText) return '请输入完整的宽度和高度（整数像素）。'
  const width = Number(widthText)
  const height = Number(heightText)
  if (!Number.isInteger(width) || !Number.isInteger(height)) return '宽高必须是整数像素值。'
  if (!preview.isValidCustomSize(width, height)) {
    return `宽 ${CUSTOM_WIDTH_MIN}–${CUSTOM_WIDTH_MAX} px，高 ${CUSTOM_HEIGHT_MIN}–${CUSTOM_HEIGHT_MAX} px。`
  }
  return ''
})

function readInputs(): { width: number; height: number } {
  return { width: Number(widthDraft.value), height: Number(heightDraft.value) }
}

function applyCustomDraft(): void {
  if (customIssue.value) return
  const { width, height } = readInputs()
  preview.setCustomSize(width, height)
}

function onWidthInput(event: Event): void {
  widthDraft.value = (event.target as HTMLInputElement).value
  applyCustomDraft()
}

function onHeightInput(event: Event): void {
  heightDraft.value = (event.target as HTMLInputElement).value
  applyCustomDraft()
}

function commitCustom(): void {
  applyCustomDraft()
}

function syncDraftFromStore(): void {
  widthDraft.value = String(preview.customWidth.value)
  heightDraft.value = String(preview.customHeight.value)
}
</script>

<template>
  <div v-if="isFullscreen" class="workbench workbench--fullscreen" data-testid="workbench-fullscreen">
    <slot />
  </div>

  <div v-else class="workbench workbench--desktop" data-testid="workbench-desktop">
    <aside class="wb-side" aria-label="机型切换、页面内容编辑与截图导出侧边栏">
      <header class="wb-brand">
        <div class="wb-logo" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
            <path d="M16 5c-5.5 2.2-9 6.3-9 11.2C7 21.3 11 25 16 27c5-2 9-5.7 9-10.8C25 11.3 21.5 7.2 16 5Z" fill="currentColor" opacity="0.22" />
            <path d="M16 25V11m0 7c-2.8-.2-5-1.6-6.4-4.1M16 15c2.6-.2 4.8-1.5 6.2-4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
          </svg>
        </div>
        <div class="wb-brand-copy">
          <p class="wb-eyebrow">HENAU · LeaveSystem v1.2.1</p>
          <h1 class="wb-title">本地复刻调试台</h1>
        </div>
      </header>

      <div class="wb-local-note">
        <span class="wb-local-dot" aria-hidden="true" />
        <div>
          <strong>纯本地安全模式</strong>
          <p>编辑、请销假、上传与截图均在本机闭环，不连接学校线上接口。</p>
        </div>
      </div>

      <nav class="wb-tabs" aria-label="侧边栏功能">
        <button type="button" class="wb-tab" :class="{ 'is-active': activeTab === 'devices' }" :aria-pressed="activeTab === 'devices'" data-testid="wb-tab-devices" @click="activeTab = 'devices'">
          <AppIcon name="monitor" :size="15" /><span>机型</span>
        </button>
        <button type="button" class="wb-tab" :class="{ 'is-active': activeTab === 'content' }" :aria-pressed="activeTab === 'content'" data-testid="wb-tab-content" @click="activeTab = 'content'">
          <AppIcon name="pencil" :size="15" /><span>内容编辑</span>
        </button>
        <button type="button" class="wb-tab" :class="{ 'is-active': activeTab === 'export' }" :aria-pressed="activeTab === 'export'" data-testid="wb-tab-export" @click="activeTab = 'export'">
          <AppIcon name="download" :size="15" /><span>截图导出</span>
        </button>
      </nav>

      <div v-show="activeTab === 'devices'" class="wb-tab-pane" data-testid="wb-pane-devices">
      <section class="wb-section" aria-labelledby="wb-devices-title">
        <div class="wb-section-head">
          <h2 id="wb-devices-title">机型视口</h2>
          <span>8 组标称尺寸</span>
        </div>

        <div v-for="group in groups" :key="group.key" class="preset-group">
          <p class="preset-group-label">{{ group.label }} <span>{{ group.items.length }}</span></p>
          <div class="preset-list">
            <button
              v-for="preset in group.items"
              :key="preset.id"
              type="button"
              class="preset-btn"
              :class="{ 'is-active': preview.activeId.value === preset.id }"
              :data-testid="`preset-${preset.id}`"
              :aria-pressed="preview.activeId.value === preset.id"
              @click="preview.selectPreset(preset.id)"
            >
              <span class="preset-glyph-wrap" aria-hidden="true">
                <span class="preset-glyph" :style="glyphStyle(preset)" />
              </span>
              <span class="preset-copy">
                <span class="preset-name">{{ preset.label }}</span>
                <span class="preset-note">{{ preset.note }}</span>
              </span>
              <span class="preset-dims">{{ preset.width }}×{{ preset.height }}</span>
              <span v-if="preview.activeId.value === preset.id" class="preset-check" aria-hidden="true">
                <AppIcon name="check" :size="13" />
              </span>
            </button>
          </div>
        </div>
      </section>

      <section class="wb-section wb-custom" aria-labelledby="wb-custom-title">
        <div class="wb-section-head">
          <h2 id="wb-custom-title">自定义宽高</h2>
          <span :class="{ 'is-active-text': preview.isCustom.value }">{{ preview.isCustom.value ? '生效中' : 'px' }}</span>
        </div>
        <div class="custom-grid">
          <label class="custom-field">
            <span>宽度</span>
            <span class="custom-input-wrap">
              <input
                data-testid="custom-width"
                type="number"
                inputmode="numeric"
                step="1"
                :min="CUSTOM_WIDTH_MIN"
                :max="CUSTOM_WIDTH_MAX"
                :value="widthDraft"
                aria-label="自定义视口宽度（像素）"
                @input="onWidthInput"
                @blur="syncDraftFromStore"
                @keydown.enter="commitCustom"
              />
              <span>px</span>
            </span>
          </label>
          <label class="custom-field">
            <span>高度</span>
            <span class="custom-input-wrap">
              <input
                data-testid="custom-height"
                type="number"
                inputmode="numeric"
                step="1"
                :min="CUSTOM_HEIGHT_MIN"
                :max="CUSTOM_HEIGHT_MAX"
                :value="heightDraft"
                aria-label="自定义视口高度（像素）"
                @input="onHeightInput"
                @blur="syncDraftFromStore"
                @keydown.enter="commitCustom"
              />
              <span>px</span>
            </span>
          </label>
        </div>
        <p v-if="customIssue" class="custom-issue" role="alert">{{ customIssue }}</p>
        <button type="button" class="btn btn-primary btn-block custom-apply" data-testid="apply-custom" :disabled="Boolean(customIssue)" @click="commitCustom">
          <AppIcon name="monitor" :size="16" />
          应用自定义视口
        </button>
        <p class="custom-hint">宽 {{ CUSTOM_WIDTH_MIN }}–{{ CUSTOM_WIDTH_MAX }}，高 {{ CUSTOM_HEIGHT_MIN }}–{{ CUSTOM_HEIGHT_MAX }}，合法整数即时生效。</p>
      </section>
      </div>

      <div v-show="activeTab === 'content'" class="wb-tab-pane" data-testid="wb-pane-content">
        <WorkbenchContentPanel />
      </div>

      <div v-show="activeTab === 'export'" class="wb-tab-pane" data-testid="wb-pane-export">
        <WorkbenchExportPanel />
      </div>

      <footer class="wb-foot">
        <span>Layui · 纯本地运行</span>
        <button type="button" class="wb-foot-btn" data-testid="open-local-data" @click="openLocalDataModal">备份 / 导入 / 重置</button>
      </footer>
    </aside>

    <main class="wb-main">
      <header class="wb-topbar">
        <div class="wb-metrics">
          <span class="wb-chip wb-chip--muted">{{ preview.currentLabel.value }}</span>
          <span class="wb-chip" data-testid="current-size">{{ preview.deviceWidth.value }} × {{ preview.deviceHeight.value }} px</span>
          <span class="wb-chip wb-chip--muted">缩放 {{ zoomPercent }}%</span>
        </div>
      </header>

      <section ref="stageRef" class="wb-stage" aria-label="设备预览舞台">
        <div class="wb-stage-grid" aria-hidden="true" />
        <div class="device-scale" :style="scaleWrapperStyle">
          <div class="device-frame" :style="frameStyle" data-testid="device-frame">
            <div
              class="device-viewport"
              data-testid="device-viewport"
              :style="{ width: `${preview.deviceWidth.value}px`, height: `${preview.deviceHeight.value}px` }"
            >
              <slot />
            </div>
          </div>
        </div>
        <p class="wb-stage-caption">
          <span>手机视图 · {{ preview.currentLabel.value }} · {{ preview.deviceWidth.value }} × {{ preview.deviceHeight.value }}</span>
        </p>
      </section>
    </main>
    <LocalDataModal />
  </div>
</template>

<style scoped src="../styles/device-workbench.css"></style>
