export type ImageSaveStrategy = 'download' | 'native-share' | 'sheet'

export interface ImageSaveEnvironment {
  touch?: boolean
  share?: unknown
  canShare?: ((data?: ShareData) => boolean) | undefined
}

/** 触屏/粗指针设备才走移动端保存链路；桌面端保持直接下载。 */
export function detectTouchInput(): boolean {
  if (typeof window === 'undefined') return false
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  const touchPoints = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0
  return coarse || touchPoints
}

/**
 * 移动端优先用 Web Share Level 2（可把文件交给系统“存储图像/分享”面板），
 * 不支持或被浏览器拒绝时回退到带真实下载链接与长按保存的图片面板。
 */
export function getImageSaveStrategy(file: File, env: ImageSaveEnvironment = {}): ImageSaveStrategy {
  const touch = env.touch ?? detectTouchInput()
  if (!touch) return 'download'
  const share = env.share ?? (typeof navigator !== 'undefined' ? navigator.share : undefined)
  const canShare = env.canShare ?? (typeof navigator !== 'undefined' ? navigator.canShare : undefined)
  if (typeof share === 'function' && typeof canShare === 'function') {
    try {
      if (canShare.call(typeof navigator !== 'undefined' ? navigator : undefined, { files: [file] })) return 'native-share'
    } catch {
      // 某些内嵌浏览器（微信/QQ 等）实现不完整，按不支持处理。
    }
  }
  return 'sheet'
}

export async function tryNativeImageShare(file: File): Promise<'shared' | 'cancelled' | 'unavailable'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return 'unavailable'
  try {
    await navigator.share({ files: [file], title: file.name })
    return 'shared'
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    return 'unavailable'
  }
}

/** 将 canvas data URL / toDataURL 结果还原为二进制 Blob，避免移动端下载超长 data URL 失败。 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',')
  if (!dataUrl.startsWith('data:') || comma < 0) throw new Error('无效的图片数据')
  const header = dataUrl.slice(5, comma)
  const isBase64 = header.endsWith(';base64')
  const mime = header.split(';')[0] || 'application/octet-stream'
  const payload = dataUrl.slice(comma + 1)
  let binary: string
  if (isBase64) {
    binary = atob(payload)
  } else {
    const bytes = new TextEncoder().encode(decodeURIComponent(payload))
    return new Blob([bytes], { type: mime })
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

/** 桌面端直接下载；延迟回收 Blob URL，避免个别浏览器在下载启动前失效。 */
export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = fileName
  link.href = url
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
