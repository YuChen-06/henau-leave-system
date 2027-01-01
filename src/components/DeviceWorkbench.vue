<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Check, Download, FileCheck2, Monitor, MonitorCog, Moon, Pencil, Sun } from 'lucide-vue-next'
import { computeAutoFullscreen } from '../lib/viewport'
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
type WorkbenchTab = 'devices' | 'content' | 'export'
const activeTab = ref<WorkbenchTab>('content')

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

const deviceQuery = ref('')
const groups = computed(() => {
  const query = deviceQuery.value.trim().toLowerCase()
  return [
    { key: 'iOS', label: 'iOS', items: preview.presets.filter((preset) => preset.family === 'iOS') },
    { key: 'Android', label: 'Android', items: preview.presets.filter((preset) => preset.family === 'Android') },
  ]
    .map((group) => ({
      ...group,
      items: query
        ? group.items.filter((preset) =>
            [preset.label, preset.note, preset.family, `${preset.width}`, `${preset.height}`, `${preset.width}×${preset.height}`, `${preset.width}x${preset.height}`]
              .join(' ')
              .toLowerCase()
              .includes(query),
          )
        : group.items,
    }))
    .filter((group) => group.items.length > 0)
})
const filteredDeviceCount = computed(() => groups.value.reduce((total, group) => total + group.items.length, 0))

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
  // 四周留白 + 底部一行尺寸标注；只缩放外壳，不改内部视口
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
        <div class="wb-brand-main">
          <div class="wb-logo" aria-hidden="true">
            <FileCheck2 :size="20" :stroke-width="1.75" />
          </div>
          <div class="wb-brand-copy">
            <p class="wb-eyebrow">v1.2.1</p>
            <h1 class="wb-title">HENAU LeaveSystem</h1>
          </div>
        </div>
        <div class="wb-theme-switch" role="group" aria-label="界面主题" data-testid="wb-theme-toggle">
          <button type="button" class="wb-theme-btn" :class="{ 'is-active': store.state.theme === 'dark' }" :aria-pressed="store.state.theme === 'dark'" data-testid="wb-theme-dark" @click="store.setTheme('dark')"><Moon :size="13" /><span>暗黑</span></button>
          <button type="button" class="wb-theme-btn" :class="{ 'is-active': store.state.theme === 'light' }" :aria-pressed="store.state.theme === 'light'" data-testid="wb-theme-light" @click="store.setTheme('light')"><Sun :size="13" /><span>明亮</span></button>
          <button type="button" class="wb-theme-btn" :class="{ 'is-active': store.state.theme === 'auto' }" :aria-pressed="store.state.theme === 'auto'" data-testid="wb-theme-auto" @click="store.setTheme('auto')"><MonitorCog :size="13" /><span>自动</span></button>
        </div>
      </header>

      <nav class="wb-tabs" aria-label="侧边栏功能">
        <button type="button" class="wb-tab" :class="{ 'is-active': activeTab === 'content' }" :aria-pressed="activeTab === 'content'" data-testid="wb-tab-content" @click="activeTab = 'content'">
          <Pencil :size="15" /><span>内容编辑</span>
        </button>
        <button type="button" class="wb-tab" :class="{ 'is-active': activeTab === 'devices' }" :aria-pressed="activeTab === 'devices'" data-testid="wb-tab-devices" @click="activeTab = 'devices'">
          <Monitor :size="15" /><span>机型</span>
        </button>
        <button type="button" class="wb-tab" :class="{ 'is-active': activeTab === 'export' }" :aria-pressed="activeTab === 'export'" data-testid="wb-tab-export" @click="activeTab = 'export'">
          <Download :size="15" /><span>截图导出</span>
        </button>
      </nav>

      <div v-show="activeTab === 'devices'" class="wb-tab-pane" data-testid="wb-pane-devices">
      <section class="wb-section" aria-labelledby="wb-devices-title">
        <div class="wb-section-head">
          <h2 id="wb-devices-title">机型视口</h2>
          <span data-testid="device-count">{{ filteredDeviceCount }} / {{ preview.presets.length }} 组标称尺寸</span>
        </div>

        <label class="preset-search">
          <span class="sr-only">搜索机型、品牌或宽度</span>
          <input
            v-model="deviceQuery"
            class="preset-search-input"
            type="search"
            inputmode="search"
            placeholder="搜索品牌、型号或宽度，如 Pixel、360"
            data-testid="device-search"
            aria-label="搜索机型、品牌或宽度"
          />
        </label>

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
                <Check :size="13" />
              </span>
            </button>
          </div>
        </div>
        <p v-if="!groups.length" class="preset-empty" data-testid="device-search-empty">没有匹配的机型，请尝试型号、品牌或宽度数字。</p>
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
          <Monitor :size="16" />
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

    </aside>

    <main class="wb-main">
      <section ref="stageRef" class="wb-stage" aria-label="设备预览舞台">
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
        <p class="wb-stage-caption" data-testid="current-size">
          {{ preview.currentLabel.value }} · {{ preview.deviceWidth.value }} × {{ preview.deviceHeight.value }} px · {{ zoomPercent }}%
        </p>
      </section>
    </main>
  </div>
</template>

<style scoped src="../styles/device-workbench.css"></style>
