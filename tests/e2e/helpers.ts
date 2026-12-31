import { expect, type Page } from '@playwright/test'

export interface LayoutReport {
  viewportWidth: number
  viewportHeight: number
  viewportScrollWidth: number
  viewportScrollHeight: number
  mainWidth: number
  mainScrollWidth: number
  overflow: string[]
}

export function trackErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  return errors
}

export async function assertNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const report = await page.evaluate<LayoutReport>(() => {
    const viewport = document.querySelector<HTMLElement>('[data-testid="app-viewport"]')
    const main = document.querySelector<HTMLElement>('.app-main')
    if (!viewport || !main) throw new Error('app viewport shell missing')
    const box = viewport.getBoundingClientRect()
    const overflow = [...viewport.querySelectorAll<HTMLElement>('*')]
      .filter((element) => {
        if (element.getClientRects().length === 0) return false
        const style = getComputedStyle(element)
        if (style.position === 'fixed' || style.visibility === 'hidden') return false
        const rect = element.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) return false
        return rect.right > box.right + 0.75 || rect.left < box.left - 0.75
      })
      .slice(0, 6)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 42)}`)
    return {
      viewportWidth: viewport.clientWidth,
      viewportHeight: viewport.clientHeight,
      viewportScrollWidth: viewport.scrollWidth,
      viewportScrollHeight: viewport.scrollHeight,
      mainWidth: main.clientWidth,
      mainScrollWidth: main.scrollWidth,
      overflow,
    }
  })
  expect(report.overflow, `${label}: 横向溢出元素`).toEqual([])
  expect(report.mainScrollWidth, `${label}: .app-main 横向滚动宽度`).toBeLessThanOrEqual(report.mainWidth + 1)
  expect(report.viewportScrollWidth, `${label}: .app-viewport 横向滚动宽度`).toBeLessThanOrEqual(report.viewportWidth + 1)
}

export async function openSidebarGroup(page: Page, summaryText: string): Promise<void> {
  const summary = page.locator('.wbx-summary', { hasText: summaryText }).first()
  const details = summary.locator('xpath=ancestor::details[1]')
  if (!(await details.evaluate((element: HTMLDetailsElement) => element.open))) {
    await summary.click()
  }
  await expect(details).toHaveJSProperty('open', true)
}

export function onlyInternalText(viewportText: string): boolean {
  return !/(本地模拟|本地安全模式|本地演示|仅保存在|当前浏览器|不会向学校|不连接学校|纯本地)/.test(viewportText)
}
