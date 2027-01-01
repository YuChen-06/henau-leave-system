<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toPng } from 'html-to-image'
import { Check, Download, Image as ImageIcon, RefreshCw } from 'lucide-vue-next'
import { useDevicePreview } from '../../composables/useDevicePreview'
import { usePreferencesStore } from '../../stores/preferences'
import { useToast } from '../../composables/useToast'
import { openImageSaveSheet } from '../../composables/useImageSaveSheet'
import type { ExportFormat } from '../../lib/browser-preferences'
import { dataUrlToBlob, getImageSaveStrategy, triggerBlobDownload, tryNativeImageShare } from '../../lib/save-image'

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
  { value: 'png', label: 'PNG', extension: 'png', mime: 'image/png' },
  { value: 'jpeg', label: 'JPEG', extension: 'jpg', mime: 'image/jpeg' },
  { value: 'webp', label: 'WebP', extension: 'webp', mime: 'image/webp' },
]
const QUALITY = 0.92

const props = withDefaults(defineProps<{ beforeExport?: () => void }>(), { beforeExport: undefined })

const preview = useDevicePreview()
const preferences = usePreferencesStore()
const router = useRouter()
const { pushToast, dismissAllToasts } = useToast()

const format = computed<ExportFormat>({
  get: () => preferences.exportFormat,
  set: (value) => preferences.setExportFormat(value),
})
const exporting = ref(false)
const errorMessage = ref('')
const lastExport = ref<{
  fileName: string
  dataUrl: string
  width: number
  height: number
  bytes: number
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
const outputSize = computed(() => ({
  width: preview.deviceWidth.value * preferences.exportRatio,
  height: preview.deviceHeight.value * preferences.exportRatio,
}))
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
    throw new Error(`当前浏览器不支持导出 ${target.label} 格式`)
  }
  return dataUrl
}

async function exportCurrent(): Promise<void> {
  if (exporting.value) return
  errorMessage.value = ''
  props.beforeExport?.()
  await nextTick()
  const node = document.querySelector<HTMLElement>('[data-testid="app-viewport"]')
  const scroller = node?.querySelector<HTMLElement>('.app-main')
  if (!node || !scroller || !node.clientWidth) {
    errorMessage.value = '未找到可导出的预览视口，请确认当前处于桌面端外壳中。'
    pushToast(errorMessage.value, 'error')
    return
  }
  exporting.value = true
  // 导出截图必须纯净：清空并临时隐藏 Toast 层，避免离场动画里的上一条提示被截进整页长图。
  dismissAllToasts()
  const toastRegion = node.querySelector<HTMLElement>('.toast-region')
  const previousToastStyle = toastRegion?.getAttribute('style') ?? ''
  if (toastRegion) toastRegion.style.display = 'none'
  const previousNodeStyle = node.getAttribute('style') ?? ''
  const previousScrollerStyle = scroller.getAttribute('style') ?? ''
  const pageRoot = Array.from(scroller.children).find((child): child is HTMLElement => child instanceof HTMLElement) ?? null
  const previousPageStyle = pageRoot?.getAttribute('style') ?? ''
  const previousScrollTop = scroller.scrollTop
  const viewportWidth = node.clientWidth
  const viewportHeight = node.clientHeight
  const ratio = preferences.exportRatio
  const target = selectedFormat.value
  const fullPage = preferences.exportFullPage
  let capturedWidth = viewportWidth
  let capturedHeight = viewportHeight
  try {
    if (document.fonts?.ready) await document.fonts.ready
    if (fullPage) {
      // 可选的整页长图：临时展开内部滚动容器，按真实内容高度排版后再截图。
      scroller.scrollTop = 0
      node.style.height = 'auto'
      node.style.minHeight = `${viewportHeight}px`
      node.style.overflow = 'visible'
      scroller.style.flex = 'none'
      scroller.style.height = 'auto'
      scroller.style.overflow = 'visible'
    } else {
      // 默认所见即所得：保持手机视口尺寸与当前滚动位置，只平移页面内容后再截取。
      scroller.style.overflow = 'hidden'
      if (pageRoot && previousScrollTop > 0) pageRoot.style.transform = `translateY(-${previousScrollTop}px)`
    }
    await nextPaint()
    if (fullPage) {
      capturedWidth = node.offsetWidth
      capturedHeight = Math.max(node.scrollHeight, node.offsetHeight, viewportHeight)
    }
    const background = themeBackground()
    const pngDataUrl = await toPng(node, {
      pixelRatio: ratio,
      cacheBust: true,
      backgroundColor: background,
      width: capturedWidth,
      height: capturedHeight,
    })
    const dataUrl = await convertPngDataUrl(pngDataUrl, target, background)
    const fileName = `henau-leave-${PAGE_NAMES[currentRouteName.value] ?? 'page'}-${capturedWidth}x${capturedHeight}@${ratio}x-${timestamp()}.${target.extension}`
    const blob = dataUrlToBlob(dataUrl)
    const file = new File([blob], fileName, { type: target.mime })
    lastExport.value = {
      fileName,
      dataUrl,
      width: capturedWidth * ratio,
      height: capturedHeight * ratio,
      bytes: estimateBytes(dataUrl),
      format: target.value,
    }

    // 桌面端直接触发下载；触屏设备优先调起系统分享面板（可“存储图像”），
    // 不支持 Web Share Level 2 时改为真实链接 + 长按保存的图片面板，避免异步生成后的下载被移动浏览器拦截。
    const strategy = getImageSaveStrategy(file)
    if (strategy === 'native-share') {
      const shared = await tryNativeImageShare(file)
      if (shared === 'cancelled') return
      if (shared === 'shared') {
        pushToast('截图已就绪，请在系统面板选择保存或分享。', 'success')
        return
      }
      openImageSaveSheet({ url: URL.createObjectURL(blob), fileName, mime: target.mime })
      pushToast('截图已生成，请点击“保存图片”或长按图片保存。', 'info', 5000)
      return
    }
    if (strategy === 'sheet') {
      openImageSaveSheet({ url: URL.createObjectURL(blob), fileName, mime: target.mime })
      pushToast('截图已生成，请点击“保存图片”或长按图片保存。', 'info', 5000)
      return
    }
    triggerBlobDownload(blob, fileName)
    pushToast(`截图已导出：${fileName}`, 'success')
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
    if (pageRoot) {
      if (previousPageStyle) pageRoot.setAttribute('style', previousPageStyle)
      else pageRoot.removeAttribute('style')
    }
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
      按当前手机屏幕尺寸导出，并保留预览区的滚动位置；不含外壳、侧边栏与任何额外文字。
    </p>

    <div class="wbx-export-card">
      <div class="wbx-export-summary">
        <span class="wbx-export-page">{{ currentPageLabel }}</span>
        <span class="wbx-export-name">{{ preview.currentLabel.value }}</span>
        <span class="wbx-export-dims">{{ preview.deviceWidth.value }} × {{ preview.deviceHeight.value }} CSS px</span>
      </div>

      <label class="wbx-export-field">
        <span>导出格式</span>
        <select v-model="format" class="wbx-export-select" data-testid="wb-export-format" :disabled="exporting">
          <option v-for="item in FORMATS" :key="item.value" :value="item.value">{{ item.label }}</option>
        </select>
      </label>

      <div class="wbx-export-output">
        <span>{{ preferences.exportFullPage ? '整页长图（高度随内容）' : '当前屏幕所见' }} · {{ preferences.exportRatio }}× 倍率</span>
        <strong data-testid="wb-export-output-size">{{ preferences.exportFullPage ? `${outputSize.width} × ≥${outputSize.height} px` : `${outputSize.width} × ${outputSize.height} px` }}</strong>
      </div>

      <button type="button" class="wbx-export-btn" :disabled="exporting" data-testid="wb-export-download" @click="exportCurrent">
        <RefreshCw v-if="exporting" class="wbx-spin" :size="16" />
        <Download v-else :size="16" />
        {{ exporting ? '正在生成图片…' : `导出截图 ${selectedFormat.label}` }}
      </button>

      <p v-if="errorMessage" class="wbx-export-error" role="alert">{{ errorMessage }}</p>
      <p class="wbx-export-tip">截图在浏览器内生成并直接下载，不上传到任何服务器。桌面端点击后直接下载；手机端优先调起系统分享面板，不支持时展示图片保存面板，可点击「保存图片」或长按保存。默认 2× 高清，倍率与整页长图可在「内容编辑 › 高级选项」中切换。</p>
    </div>

    <div v-if="lastExport" class="wbx-export-result" data-testid="wb-export-result">
      <p class="wbx-export-result-title"><Check :size="13" />最近一次导出</p>
      <img class="wbx-export-preview" :src="lastExport.dataUrl" alt="最近导出的手机截图预览" />
      <p class="wbx-export-file">{{ lastExport.fileName }}</p>
      <p class="wbx-export-meta">{{ lastExport.width }} × {{ lastExport.height }} px · {{ formatBytes(lastExport.bytes) }}</p>
    </div>
  </div>
</template>

<style scoped>
.wbx-export { display: flex; flex-direction: column; gap: 11px; min-width: 0; }
.wbx-export-lead { display: flex; align-items: flex-start; gap: 6px; margin: 0; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface-2); color: var(--text-muted); font-size: 11px; line-height: 1.6; }
.wbx-export-lead > svg { flex: none; margin-top: 2px; color: var(--primary-strong); }
.wbx-export-card { display: flex; flex-direction: column; gap: 9px; padding: 11px; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface-2); }
.wbx-export-summary { display: flex; flex-direction: column; gap: 2px; padding-bottom: 8px; border-bottom: 1px solid var(--border); }
.wbx-export-page { color: var(--text); font-size: 13px; font-weight: 600; }
.wbx-export-name { color: var(--text-muted); font-size: 11px; }
.wbx-export-dims { color: var(--text-faint); font-family: var(--font-mono); font-size: 10.5px; }
.wbx-export-field, .wbx-export-output { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--text-muted); font-size: 11.5px; }
.wbx-export-output strong { color: var(--text); font-family: var(--font-mono); font-size: 11px; font-weight: 500; }
.wbx-export-select { flex: 1; min-width: 0; min-height: 30px; padding: 4px 7px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); background: var(--surface); color: var(--text); font: inherit; font-size: 11.5px; }
.wbx-export-select:focus { outline: none; border-color: var(--primary); }
.wbx-export-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; width: 100%; min-height: 36px; padding: 6px 12px; border: 1px solid var(--primary); border-radius: var(--radius-md); background: var(--primary); color: #ffffff; font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer; }
.wbx-export-btn:hover:not(:disabled) { border-color: var(--primary-hover); background: var(--primary-hover); }
.wbx-export-btn:disabled { opacity: 0.6; cursor: wait; }
.wbx-spin { animation: wbx-spin 0.9s linear infinite; }
.wbx-export-error { margin: 0; padding: 7px 9px; border: 1px solid var(--danger-border); border-radius: var(--radius-sm); background: var(--danger-soft); color: var(--danger-strong); font-size: 11px; line-height: 1.55; }
.wbx-export-tip { margin: 0; color: var(--text-faint); font-size: 10.5px; line-height: 1.6; }
.wbx-export-result { display: flex; flex-direction: column; gap: 6px; padding: 10px; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface-2); }
.wbx-export-result-title { display: inline-flex; align-items: center; gap: 4px; margin: 0; color: var(--primary-strong); font-size: 11.5px; font-weight: 600; }
.wbx-export-preview { display: block; width: 100%; max-height: 320px; object-fit: contain; object-position: top; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); }
.wbx-export-file { margin: 0; overflow-wrap: anywhere; color: var(--text); font-family: var(--font-mono); font-size: 10px; line-height: 1.5; }
.wbx-export-meta { margin: 0; color: var(--text-muted); font-size: 10.5px; }
@keyframes wbx-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .wbx-spin { animation: none; } }
</style>
