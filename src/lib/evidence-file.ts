import type { EvidenceFileLike } from '../types/leave'

export const MAX_EVIDENCE_BYTES = 16 * 1024 * 1024

interface FormatRule {
  extensions: string[]
  mimes: string[]
}

/** 仅图片，规则与上游 upload.exts + 16M 限制对齐；MIME 为空时回退扩展名判断。 */
export const EVIDENCE_FORMATS: FormatRule[] = [
  { extensions: ['jpg', 'jpeg'], mimes: ['image/jpeg', 'image/jpg', 'image/pjpeg'] },
  { extensions: ['png'], mimes: ['image/png'] },
  { extensions: ['gif'], mimes: ['image/gif'] },
  { extensions: ['bmp'], mimes: ['image/bmp', 'image/x-ms-bmp'] },
]

export const EVIDENCE_EXTENSIONS = EVIDENCE_FORMATS.flatMap((rule) => rule.extensions)
export const EVIDENCE_ACCEPT = EVIDENCE_EXTENSIONS.map((ext) => `.${ext}`).join(',')

export type EvidenceErrorCode = 'empty' | 'type' | 'size' | 'mismatch'

export interface EvidenceValidation {
  ok: boolean
  code?: EvidenceErrorCode
  message: string
}

export const EVIDENCE_ERROR_MESSAGES: Record<EvidenceErrorCode, string> = {
  empty: '请选择需要上传的图片文件。',
  type: '文件格式不支持，仅允许 JPG、JPEG、PNG、GIF、BMP 图片。',
  size: '图片大小不能超过 16MB，请压缩或更换图片后重试。',
  mismatch: '文件扩展名与图片类型不一致，请选择真实有效的图片文件。',
}

export function getExtension(name: string): string {
  const clean = name.trim().toLowerCase()
  const index = clean.lastIndexOf('.')
  if (index <= 0 || index === clean.length - 1) return ''
  return clean.slice(index + 1)
}

export function validateEvidenceFile(file: EvidenceFileLike): EvidenceValidation {
  if (!file || !file.name || file.size <= 0) {
    return { ok: false, code: 'empty', message: EVIDENCE_ERROR_MESSAGES.empty }
  }
  const ext = getExtension(file.name)
  const rule = EVIDENCE_FORMATS.find((item) => item.extensions.includes(ext))
  if (!rule) {
    return { ok: false, code: 'type', message: EVIDENCE_ERROR_MESSAGES.type }
  }
  if (file.size > MAX_EVIDENCE_BYTES) {
    return { ok: false, code: 'size', message: EVIDENCE_ERROR_MESSAGES.size }
  }
  const mime = (file.type || '').toLowerCase()
  if (mime && !rule.mimes.includes(mime)) {
    return { ok: false, code: 'mismatch', message: EVIDENCE_ERROR_MESSAGES.mismatch }
  }
  return { ok: true, message: '' }
}
