export interface ThumbnailResult {
  dataUrl: string
  width: number
  height: number
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'))
    image.src = url
  })
}

/**
 * 首帧缩略图：白底 JPEG，限制最长边 maxSize，避免把原图写入 localStorage。
 * 无法按图片解码的文件会抛错，由上传组件提示并拒绝。
 */
export async function createThumbnail(file: Blob, maxSize = 360): Promise<ThumbnailResult> {
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const naturalWidth = image.naturalWidth || image.width
    const naturalHeight = image.naturalHeight || image.height
    if (!naturalWidth || !naturalHeight) throw new Error('IMAGE_DECODE_FAILED')
    const ratio = Math.min(1, maxSize / Math.max(naturalWidth, naturalHeight))
    const width = Math.max(1, Math.round(naturalWidth * ratio))
    const height = Math.max(1, Math.round(naturalHeight * ratio))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('CANVAS_UNAVAILABLE')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.drawImage(image, 0, 0, width, height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
    return { dataUrl, width: naturalWidth, height: naturalHeight }
  } finally {
    URL.revokeObjectURL(url)
  }
}
