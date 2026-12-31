<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toPng } from 'html-to-image'
import { Check, Download, Image as ImageIcon, RefreshCw } from 'lucide-vue-next'
import { useDevicePreview } from '../../composables/useDevicePreview'
import { useToast } from '../../composables/useToast'

type ExportFormat = 'png' | 'jpeg' | 'webp'
interface ExportFormatOption {
  value: ExportFormat
  label: string
  extension: 'png' | 'jpg' | 'webp'
  mime: string
}

const PAGE_NAMES: Record<string, string> = {
  apply: 'apply',
  records: 'records',
  account: 'account',
  bind: 'bind',
}
const FORMATS: ExportFormatOption[] = [
  { value: 'png', label: 'PNG · 无损', extension: 'png', mime: 'image/png' },
  { value: 'jpeg', label: 'JPEG · .jpg · 质量 0.92', extension: 'jpg', mime: 'image/jpeg' },
  { value: 'webp', label: 'WebP · .webp · 质量 0.92', extension: 'webp', mime: 'image/webp' },
]
const QUALITY = 0.92

const preview = useDevicePreview()
const router = useRouter()
const { pushToast, dismissAllToasts } = useToast()

const ratio = ref(2)
const exportMode = ref<'viewport' | 'full'>('viewport')
const format = ref<ExportFormat>('png')
const exporting = ref(false)
const errorMessage = ref('')
const lastExport = ref<{
  fileName: string
  dataUrl: string
  width: number
  height: number
  bytes: number
  mode: 'viewport' | 'full'
  format: ExportFormat
} | null>(null)

const currentRouteName = computed(() => String(router.currentRoute.value.name ?? 'apply'))
const currentPageLabel = computed(() => {
  const name = currentRouteName.value
  if (name === 'apply') return '请假申请'
  if (name === 'records') return '销假记录'
  if (name === 'account') return '账户设置'
  if (name === 'bind') return '账户绑定'
  return '页面'
})
const ratioOptions = [
  { value: 1, label: '1× 标清' },
  { value: 2, label: '2× 高清（推荐）' },
  { value: 3, label: '3× 超清（较慢）' },
]
const outputSize = computed(() => ({
  width: preview.deviceWidth.value * ratio.value,
  height: preview.deviceHeight.value * ratio.value,
}))
const isFullPage = computed(() => exportMode.value === 'full')
const selectedFormat = computed(() => FORMATS.find((item) => item.value === format.value) ?? FORMATS[0])

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}
function timestamp(now: Date = new Date()): string {
  return `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`
}
function estimateBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? ''
  return Math.round((base64.length * 3) / 4)
}
async function nextPaint(): Promise<void> {
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
}
function themeBackground(): string {
  return document.documentElement.dataset.theme === 'light' ? '#fcfcfc' : '#191919'
}
async function convertPngDataUrl(pngDataUrl: string, target: ExportFormatOption, background: string): Promise<string> {
  if (target.value === 'png') return pngDataUrl
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('无法读取已渲染的页面图像'))
    img.src = pngDataUrl
  })
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  if (!context) throw new Error('当前浏览器不支持 Canvas 2D，无法转换导出格式')
  context.fillStyle = background
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0)
  const dataUrl = canvas.toDataURL(target.mime, QUALITY)
  if (!dataUrl.startsWith(`data:${target.mime}`)) {
    throw new Error(`当前浏览器不支持导出 ${target.value === 'jpeg' ? 'JPEG' : 'WebP'} 格式`)
  }
  return dataUrl
}

async function exportCurrent(): Promise<void> {
  if (exporting.value) return
  errorMessage.value = ''
  const node = document.querySelector<HTMLElement>('[data-testid="app-viewport"]')
  const scroller = node?.querySelector<HTMLElement>('.app-main')
  if (!node || !scroller || !node.clientWidth) {
    errorMessage.value = '未找到可导出的预览视口，请确认当前处于桌面端调试外壳中。'
    pushToast(errorMessage.value, 'error')
    return
  }
  exporting.value = true
  // 导出截图必须纯净：清空并临时隐藏 Toast 层，避免离场动画里的上一条提示被截进视口底部。
  dismissAllToasts()
  const toastRegion = node.querySelector<HTMLElement>('.toast-region')
  const previousToastStyle = toastRegion?.getAttribute('style') ?? ''
  if (toastRegion) toastRegion.style.display = 'none'
  const previousNodeStyle = node.getAttribute('style') ?? ''
  const previousScrollerStyle = scroller.getAttribute('style') ?? ''
  const previousScrollTop = scroller.scrollTop
  const viewportWidth = node.clientWidth
  const viewportHeight = node.clientHeight
  const mode = exportMode.value
  const target = selectedFormat.value
  const isFull = mode === 'full'
  let width = viewportWidth
  let height = viewportHeight
  try {
    if (document.fonts?.ready) await document.fonts.ready
    scroller.scrollTop = 0
    if (isFull) {
      // 整页长图：临时展开内部滚动容器，让页面按真实内容高度排版后再截图。
      node.style.height = 'auto'
      node.style.minHeight = `${viewportHeight}px`
      node.style.overflow = 'visible'
      scroller.style.flex = 'none'
      scroller.style.height = 'auto'
      scroller.style.overflow = 'visible'
    }
    await nextPaint()
    width = isFull ? node.offsetWidth : viewportWidth
    height = isFull ? Math.max(node.scrollHeight, node.offsetHeight, viewportHeight) : viewportHeight
    const background = themeBackground()
    const pngDataUrl = await toPng(node, {
      pixelRatio: ratio.value,
      cacheBust: true,
      backgroundColor: background,
      width,
      height,
    })
    const dataUrl = await convertPngDataUrl(pngDataUrl, target, background)
    const modeKey = isFull ? 'full' : 'view'
    const fileName = `henau-leave-${PAGE_NAMES[currentRouteName.value] ?? 'page'}-${modeKey}-${width}x${height}@${ratio.value}x-${timestamp()}.${target.extension}`
    const link = document.createElement('a')
    link.download = fileName
    link.href = dataUrl
    link.rel = 'noopener'
    document.body.appendChild(link)
    link.click()
    link.remove()
    lastExport.value = {
      fileName,
      dataUrl,
      width: width * ratio.value,
      height: height * ratio.value,
      bytes: estimateBytes(dataUrl),
      mode,
      format: target.value,
    }
    pushToast(`${isFull ? '整页长图' : '当前视口截图'}已导出：${fileName}`, 'success')
  } catch (error) {
    errorMessage.value = `截图导出失败：${error instanceof Error ? error.message : '浏览器不支持或图片资源加载失败'}`
    pushToast('截图导出失败，请稍后重试。', 'error')
  } finally {
    if (toastRegion) {
      if (previousToastStyle) toastRegion.setAttribute('style', previousToastStyle)
      else toastRegion.removeAttribute('style')
    }
    if (previousNodeStyle) node.setAttribute('style', previousNodeStyle)
    else node.removeAttribute('style')
    if (previousScrollerStyle) scroller.setAttribute('style', previousScrollerStyle)
    else scroller.removeAttribute('style')
    scroller.scrollTop = previousScrollTop
    exporting.value = false
  }
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}
</script>

<template>
  <div class="wbx-export" data-testid="wb-export-panel">
    <p class="wbx-export-lead">
      <ImageIcon :size="14" />
      导出右侧手机视口内的当前页面为纯净图片：可选当前视口或整页长图，不含调试外壳、侧边栏与任何额外文字。
    </p>

    <div class="wbx-export-card">
      <div class="wbx-export-summary">
        <span class="wbx-export-page">{{ currentPageLabel }}</span>
        <span class="wbx-export-name">{{ preview.currentLabel.value }}</span>
        <span class="wbx-export-dims">{{ preview.deviceWidth.value }} × {{ preview.deviceHeight.value }} CSS px</span>
      </div>

      <div class="wbx-mode" role="radiogroup" aria-label="导出范围">
        <button
          type="button"
          role="radio"
          class="wbx-mode-btn"
          :class="{ 'is-active': exportMode === 'viewport' }"
          :aria-checked="exportMode === 'viewport'"
          data-testid="wb-export-mode-viewport"
          :disabled="exporting"
          @click="exportMode = 'viewport'"
        >当前视口</button>
        <button
          type="button"
          role="radio"
          class="wbx-mode-btn"
          :class="{ 'is-active': exportMode === 'full' }"
          :aria-checked="exportMode === 'full'"
          data-testid="wb-export-mode-full"
          :disabled="exporting"
          @click="exportMode = 'full'"
        >整页长图</button>
      </div>

      <label class="wbx-export-field">
        <span>导出格式</span>
        <select v-model="format" class="wbx-export-select" data-testid="wb-export-format" :disabled="exporting">
          <option v-for="item in FORMATS" :key="item.value" :value="item.value">{{ item.label }}</option>
        </select>
      </label>

      <label class="wbx-export-field">
        <span>导出倍率</span>
        <select v-model.number="ratio" class="wbx-export-select" data-testid="wb-export-ratio" :disabled="exporting">
          <option v-for="item in ratioOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
        </select>
      </label>

      <div class="wbx-export-output">
        <span>{{ isFullPage ? '整页输出（高度随内容，至少视口高）' : '视口输出（手机可视区域）' }}</span>
        <strong v-if="!isFullPage" data-testid="wb-export-output-size">{{ outputSize.width }} × {{ outputSize.height }} px</strong>
        <strong v-else data-testid="wb-export-output-size">{{ outputSize.width }} × ≥{{ outputSize.height }} px</strong>
      </div>

      <button type="button" class="wbx-export-btn" :disabled="exporting" data-testid="wb-export-download" @click="exportCurrent">
        <RefreshCw v-if="exporting" class="wbx-spin" :size="16" />
        <Download v-else :size="16" />
        {{ exporting ? '正在生成图片…' : `导出${isFullPage ? '当前整页' : '当前视口'} ${selectedFormat.extension.toUpperCase()}` }}
      </button>

      <p v-if="errorMessage" class="wbx-export-error" role="alert">{{ errorMessage }}</p>
      <p class="wbx-export-tip">截图在浏览器内生成并直接下载，不上传到任何服务器。PNG 无损；JPEG / WebP 使用质量 0.92 并填充当前主题纯色背景。视口截图固定从页面顶部截取可视区域，整页长图包含全部滚动内容。</p>
    </div>

    <div v-if="lastExport" class="wbx-export-result" data-testid="wb-export-result">
      <p class="wbx-export-result-title"><Check :size="13" />最近一次导出</p>
      <img class="wbx-export-preview" :src="lastExport.dataUrl" alt="最近导出的页面截图预览" />
      <p class="wbx-export-file">{{ lastExport.fileName }}</p>
      <p class="wbx-export-meta">{{ lastExport.mode === 'full' ? '整页长图' : '当前视口' }} · {{ lastExport.width }} × {{ lastExport.height }} px · {{ formatBytes(lastExport.bytes) }}</p>
    </div>

    <p class="wbx-export-foot">文件名格式：henau-leave-页面-范围-宽x高@倍率-时间戳.扩展名</p>
  </div>
</template>

<style scoped>
.wbx-export { display: flex; flex-direction: column; gap: 11px; min-width: 0; }
.wbx-export-lead {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.6;
}
.wbx-export-lead > svg { flex: none; margin-top: 2px; color: var(--primary-strong); }
.wbx-export-card {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 11px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);
}
.wbx-export-summary {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}
.wbx-export-page { color: var(--text); font-size: 13px; font-weight: 600; }
.wbx-export-name { color: var(--text-muted); font-size: 11px; }
.wbx-export-dims { color: var(--text-faint); font-family: var(--font-mono); font-size: 10.5px; }
.wbx-mode {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
}
.wbx-mode-btn {
  min-height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.wbx-mode-btn.is-active { background: var(--primary); color: #ffffff; }
.wbx-export-field,
.wbx-export-output {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--text-muted);
  font-size: 11.5px;
}
.wbx-export-output strong { color: var(--text); font-family: var(--font-mono); font-size: 11px; font-weight: 500; }
.wbx-export-select {
  flex: 1;
  min-width: 0;
  min-height: 30px;
  padding: 4px 7px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 11.5px;
}
.wbx-export-select:focus { outline: none; border-color: var(--primary); }
.wbx-export-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  min-height: 36px;
  padding: 6px 12px;
  border: 1px solid var(--primary);
  border-radius: var(--radius-md);
  background: var(--primary);
  color: #ffffff;
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}
.wbx-export-btn:hover:not(:disabled) { border-color: var(--primary-hover); background: var(--primary-hover); }
.wbx-export-btn:disabled { opacity: 0.6; cursor: wait; }
.wbx-spin { animation: wbx-spin 0.9s linear infinite; }
.wbx-export-error {
  margin: 0;
  padding: 7px 9px;
  border: 1px solid var(--danger-border);
  border-radius: var(--radius-sm);
  background: var(--danger-soft);
  color: var(--danger-strong);
  font-size: 11px;
  line-height: 1.55;
}
.wbx-export-tip,
.wbx-export-foot { margin: 0; color: var(--text-faint); font-size: 10.5px; line-height: 1.6; }
.wbx-export-result {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);
}
.wbx-export-result-title {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  color: var(--primary-strong);
  font-size: 11.5px;
  font-weight: 600;
}
.wbx-export-preview {
  display: block;
  width: 100%;
  max-height: 320px;
  object-fit: contain;
  object-position: top;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
}
.wbx-export-file {
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 10px;
  line-height: 1.5;
}
.wbx-export-meta { margin: 0; color: var(--text-muted); font-size: 10.5px; }
@keyframes wbx-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .wbx-spin { animation: none; }
}
</style>
