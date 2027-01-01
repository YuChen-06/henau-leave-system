import { describe, expect, it } from 'vitest'
import { dataUrlToBlob, getImageSaveStrategy } from '../../src/lib/save-image'

const sampleFile = new File(['png'], 'shot.png', { type: 'image/png' })

describe('dataUrlToBlob', () => {
  it('还原 base64 data URL 的 MIME 与字节内容', async () => {
    const blob = dataUrlToBlob('data:image/png;base64,iVBORw0KGgo=')
    expect(blob.type).toBe('image/png')
    expect(Array.from(new Uint8Array(await blob.arrayBuffer()))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  })

  it('读取 MIME 参数（如 charset）并支持非 base64 的百分号编码', async () => {
    const blob = dataUrlToBlob('data:image/svg+xml;charset=utf-8,%3Csvg%3E%E4%BD%A0%3C%2Fsvg%3E')
    expect(blob.type).toBe('image/svg+xml')
    expect(await blob.text()).toBe('<svg>你</svg>')
  })

  it('空载荷与格式异常时给出确定结果', () => {
    expect(dataUrlToBlob('data:image/png;base64,').size).toBe(0)
    expect(() => dataUrlToBlob('not-a-data-url')).toThrow('无效的图片数据')
    expect(() => dataUrlToBlob('data:image/png;base64')).toThrow('无效的图片数据')
  })
})

describe('getImageSaveStrategy', () => {
  it('桌面端（非触屏）直接下载', () => {
    expect(getImageSaveStrategy(sampleFile, { touch: false })).toBe('download')
    expect(getImageSaveStrategy(sampleFile, { touch: false, share: () => Promise.resolve(), canShare: () => true })).toBe('download')
  })

  it('触屏且 Web Share 支持文件时走系统分享面板', () => {
    expect(getImageSaveStrategy(sampleFile, { touch: true, share: () => Promise.resolve(), canShare: () => true })).toBe('native-share')
    expect(getImageSaveStrategy(sampleFile, { touch: true, share: () => Promise.resolve(), canShare: () => false })).toBe('sheet')
  })

  it('触屏缺少 share/canShare（或 canShare 抛错）时回退到图片保存面板，不盲目触发下载', () => {
    expect(getImageSaveStrategy(sampleFile, { touch: true })).toBe('sheet')
    expect(getImageSaveStrategy(sampleFile, { touch: true, share: () => Promise.resolve() })).toBe('sheet')
    expect(getImageSaveStrategy(sampleFile, { touch: true, canShare: () => true })).toBe('sheet')
    expect(
      getImageSaveStrategy(sampleFile, {
        touch: true,
        share: () => Promise.resolve(),
        canShare: () => {
          throw new Error('unsupported')
        },
      }),
    ).toBe('sheet')
  })
})
