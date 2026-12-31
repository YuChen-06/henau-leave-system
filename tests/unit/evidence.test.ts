import { describe, expect, it } from 'vitest'
import {
  EVIDENCE_ACCEPT,
  EVIDENCE_ERROR_MESSAGES,
  MAX_EVIDENCE_BYTES,
  getExtension,
  validateEvidenceFile,
} from '../../src/lib/evidence-file'

function file(name: string, type: string, size: number) {
  return { name, type, size }
}

describe('isValid 证明图片校验：类型与扩展名', () => {
  it('接受 JPG / JPEG / PNG / GIF / BMP 的常见 MIME', () => {
    const cases = [
      ['receipt.jpg', 'image/jpeg'],
      ['receipt.JPEG', 'image/jpg'],
      ['proof.png', 'image/png'],
      ['animated.gif', 'image/gif'],
      ['scan.bmp', 'image/bmp'],
      ['scan.bmp', 'image/x-ms-bmp'],
    ]
    for (const [name, type] of cases) {
      expect(validateEvidenceFile(file(name, type, 1024)), `${name} ${type}`).toMatchObject({ ok: true })
    }
  })

  it('MIME 为空时回退扩展名判断；大写扩展名可用', () => {
    expect(validateEvidenceFile(file('PROOF.PNG', '', 10)).ok).toBe(true)
    expect(validateEvidenceFile(file('proof.jpeg', '', 10)).ok).toBe(true)
  })

  it('拒绝文本、PDF、SVG、WebP 与伪装扩展名', () => {
    expect(validateEvidenceFile(file('notes.txt', 'text/plain', 10))).toMatchObject({ ok: false, code: 'type' })
    expect(validateEvidenceFile(file('receipt.pdf', 'application/pdf', 10))).toMatchObject({ ok: false, code: 'type' })
    // SVG 等不在允许清单中的图片格式统一按“格式不支持”拒绝（不进入位图解码与预览流程）
    expect(validateEvidenceFile(file('vector.svg', 'image/svg+xml', 10))).toMatchObject({ ok: false, code: 'type' })
    expect(validateEvidenceFile(file('photo.webp', 'image/webp', 10))).toMatchObject({ ok: false, code: 'type' })
    expect(validateEvidenceFile(file('fake.png', 'text/plain', 10))).toMatchObject({ ok: false, code: 'mismatch' })
  })

  it('空文件、空名称与缺失对象返回 empty', () => {
    expect(validateEvidenceFile(file('a.png', 'image/png', 0)).code).toBe('empty')
    expect(validateEvidenceFile(file('', 'image/png', 10)).code).toBe('empty')
    expect(validateEvidenceFile(null as never).code).toBe('empty')
  })

  it('提示文案明确包含格式与 16MB 上限', () => {
    expect(EVIDENCE_ERROR_MESSAGES.size).toContain('16MB')
    expect(EVIDENCE_ERROR_MESSAGES.type).toContain('PNG')
    expect(validateEvidenceFile(file('notes.txt', 'text/plain', 10)).message).toContain('仅允许')
  })
})

describe('isValid 证明图片校验：大小边界', () => {
  it('恰好 16MB 允许，16MB + 1 字节拒绝', () => {
    expect(MAX_EVIDENCE_BYTES).toBe(16 * 1024 * 1024)
    expect(validateEvidenceFile(file('exact.png', 'image/png', MAX_EVIDENCE_BYTES)).ok).toBe(true)
    const tooLarge = validateEvidenceFile(file('big.png', 'image/png', MAX_EVIDENCE_BYTES + 1))
    expect(tooLarge).toMatchObject({ ok: false, code: 'size' })
    expect(tooLarge.message).toContain('16MB')
  })

  it('超大且格式错误的文件优先报告格式错误', () => {
    expect(validateEvidenceFile(file('big.zip', 'application/zip', MAX_EVIDENCE_BYTES + 10)).code).toBe('type')
  })
})

describe('扩展名与 accept 列表', () => {
  it('getExtension 处理路径式名称、多点与尾部点', () => {
    expect(getExtension('a.b.PNG')).toBe('png')
    expect(getExtension('noext')).toBe('')
    expect(getExtension('.hidden')).toBe('')
    expect(getExtension('trailing.')).toBe('')
    expect(getExtension('  ')).toBe('')
  })

  it('accept 列表只包含允许的图片扩展名', () => {
    expect(EVIDENCE_ACCEPT).toBe('.jpg,.jpeg,.png,.gif,.bmp')
  })
})
