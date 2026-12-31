import { mkdirSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { assertNoHorizontalOverflow, onlyInternalText, trackErrors } from './helpers'

type Theme = 'light' | 'dark'
type PageId = 'apply' | 'records' | 'account' | 'bind'
type DeviceId = 'desktop' | 'mobile'

const ROUTES: Array<{ id: PageId; path: string }> = [
  { id: 'apply', path: '/apply' },
  { id: 'records', path: '/records' },
  { id: 'account', path: '/account' },
  { id: 'bind', path: '/bind' },
]
const THEMES: Theme[] = ['light', 'dark']
const DEVICES: Array<{ id: DeviceId; width: number; height: number }> = [
  { id: 'desktop', width: 1440, height: 960 },
  { id: 'mobile', width: 390, height: 844 },
]
const CONTRAST_TARGETS: Record<PageId, string[]> = {
  apply: [
    '.app-classic-nav .layui-this > a',
    '#stu_name',
    '#leave_comment',
    '.leave-form .layui-form-label',
    '#upload_button',
    '#submit',
    '#reset',
  ],
  records: [
    '.app-classic-nav .layui-this > a',
    '[data-testid="record-card"] .card-line',
    '.layui-laypage-count',
    '.layui-laypage-num em',
  ],
  account: [
    '.app-classic-nav .layui-this > a',
    '.account_legend',
    '.account-classic .info_div .note_div',
    '.account-classic .info_div > div:nth-child(2)',
  ],
  // 原版固定弱化的版本号 .releave_div (#999 on #fcfcfc ≈ 2.78:1) 不纳入正文对比度门禁，不为通过测试而擅自改原色。
  bind: ['.bind-notice', '.bind-form .layui-form-label', '#submit', '.bind-form .layui-btn-primary'],
}

interface ContrastResult {
  selector: string
  foreground: string
  background: string
  ratio: number
}

async function contrastOf(page: Page, selector: string): Promise<ContrastResult> {
  return page.locator(selector).first().evaluate((element, target) => {
    interface Rgba {
      r: number
      g: number
      b: number
      a: number
    }
    function parse(value: string): Rgba {
      const match = value.match(/rgba?\(([^)]+)\)/)
      if (!match) return { r: 0, g: 0, b: 0, a: 0 }
      const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number)
      return { r: parts[0] ?? 0, g: parts[1] ?? 0, b: parts[2] ?? 0, a: parts[3] ?? 1 }
    }
    function mix(top: Rgba, bottom: Rgba): Rgba {
      const alpha = top.a + bottom.a * (1 - top.a)
      if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 }
      return {
        r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / alpha,
        g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / alpha,
        b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / alpha,
        a: alpha,
      }
    }
    function luminance(color: Rgba): number {
      const channels = [color.r, color.g, color.b].map((channel) => {
        const value = channel / 255
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
    }
    const layers: Rgba[] = []
    let node: Element | null = element
    while (node) {
      layers.push(parse(getComputedStyle(node).backgroundColor))
      node = node.parentElement
    }
    let background: Rgba = { r: 255, g: 255, b: 255, a: 1 }
    for (let index = layers.length - 1; index >= 0; index -= 1) background = mix(layers[index], background)
    const foreground = mix(parse(getComputedStyle(element).color), background)
    const lighter = Math.max(luminance(foreground), luminance(background))
    const darker = Math.min(luminance(foreground), luminance(background))
    return {
      selector: target,
      foreground: getComputedStyle(element).color,
      background: `rgb(${Math.round(background.r)}, ${Math.round(background.g)}, ${Math.round(background.b)})`,
      ratio: (lighter + 0.05) / (darker + 0.05),
    }
  }, selector)
}

test('四页面 × 明暗主题 × 桌面/移动视口实机渲染审查', async ({ page }) => {
  test.setTimeout(120_000)
  const errors = trackErrors(page)
  mkdirSync('artifacts/review', { recursive: true })

  for (const theme of THEMES) {
    await page.setViewportSize({ width: 1440, height: 960 })
    await page.goto('/apply')
    await page.locator(`[data-testid="wb-theme-${theme}"]`).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)

    for (const device of DEVICES) {
      await page.setViewportSize({ width: device.width, height: device.height })
      for (const route of ROUTES) {
        const label = `${route.id}/${theme}/${device.id}`
        await page.goto(route.path)
        const viewport = page.locator('[data-testid="app-viewport"]')
        await expect(viewport).toBeVisible()
        await expect(viewport).toHaveAttribute('data-testid', 'app-viewport')

        if (device.id === 'desktop') {
          const size = await viewport.evaluate((element) => ({
            width: element.clientWidth,
            height: element.clientHeight,
          }))
          expect(size, `${label}: 桌面机型壳内部视口不应被边框扣减`).toEqual({ width: 390, height: 844 })
        } else {
          const box = await viewport.boundingBox()
          expect(box, `${label}: 真机窄屏应无壳全屏`).toEqual({ x: 0, y: 0, width: 390, height: 844 })
          const docOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
          expect(docOverflow, `${label}: 页面横向溢出`).toBeLessThanOrEqual(1)
        }

        await assertNoHorizontalOverflow(page, label)
        const viewportText = await viewport.innerText()
        expect(onlyInternalText(viewportText), `${label}: 手机视口出现本地/模拟文案`).toBe(true)

        for (const selector of CONTRAST_TARGETS[route.id]) {
          const result = await contrastOf(page, selector)
          expect(result.ratio, `${label} ${selector} 对比度不足：${JSON.stringify(result)}`).toBeGreaterThanOrEqual(3)
        }

        await page.screenshot({
          path: `artifacts/review/${theme}-${route.id}-${device.id}.png`,
          fullPage: false,
          animations: 'disabled',
        })
      }
    }
  }

  expect(errors).toEqual([])
})
