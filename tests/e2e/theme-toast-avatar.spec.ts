import { expect, test } from '@playwright/test'
import { openSidebarGroup, trackErrors } from './helpers'

async function styleOf(page: import('@playwright/test').Page, selector: string, property: string): Promise<string> {
  return page.locator(selector).first().evaluate((element, key) => {
    return getComputedStyle(element).getPropertyValue(key)
  }, property)
}

test('浅色与暗色核心色值：按钮不再串色，导航、输入框、日期弹层与账户页同步切换', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto('/apply')
  await page.locator('[data-testid="wb-theme-light"]').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await expect(page.locator('[data-testid="app-viewport"]')).toHaveCSS('background-color', 'rgb(252, 252, 252)')
  await expect(page.locator('.app-classic-nav')).toHaveCSS('background-color', 'rgb(240, 240, 240)')
  await expect(page.locator('#upload_button')).toHaveCSS('background-color', 'rgb(0, 150, 136)')
  await expect(page.locator('#submit')).toHaveCSS('background-color', 'rgb(0, 150, 136)')
  await expect(page.locator('#submit')).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(page.locator('#reset')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(page.locator('#reset')).toHaveCSS('color', 'rgb(85, 85, 85)')
  await expect(page.locator('#leave_comment')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(page.locator('#leave_comment')).toHaveCSS('color', 'rgb(0, 0, 0)')

  await page.locator('[data-testid="start-trigger"]').click()
  await expect(page.locator('[data-testid="laydate-popup"]')).toBeVisible()
  const popup = page.locator('.layui-laydate.laydate-dtp')
  await expect(popup).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(popup.locator('.dtp-option:not(:disabled):not(.is-selected)').first()).toHaveCSS('color', 'rgb(51, 51, 51)')
  await popup.getByRole('button', { name: '下个月' }).click()
  await expect(popup.locator('.dtp-day:not(:disabled):not(.is-selected):not(.is-outside)').first()).toHaveCSS('color', 'rgb(51, 51, 51)')
  await expect(popup.locator('.laydate-dtp-footer')).toHaveCSS('border-top-color', 'rgb(230, 230, 230)')
  await page.keyboard.press('Escape')

  await page.goto('/account')
  await expect(page.locator('.account-classic .bottom_line').first()).toHaveCSS('border-bottom-color', 'rgb(221, 221, 221)')
  await page.locator('[data-testid="wb-theme-dark"]').click()
  await expect(page.locator('[data-testid="app-viewport"]')).toHaveCSS('background-color', 'rgb(25, 25, 25)')
  await expect(page.locator('.app-classic-nav')).toHaveCSS('background-color', 'rgb(48, 48, 48)')
  await expect(page.locator('.account-classic .bottom_line').first()).toHaveCSS('border-bottom-color', 'rgb(142, 142, 142)')

  await page.goto('/apply')
  await expect(page.locator('#upload_button')).toHaveCSS('background-color', 'rgb(0, 96, 87)')
  await expect(page.locator('#submit')).toHaveCSS('background-color', 'rgb(0, 96, 87)')
  await expect(page.locator('#reset')).toHaveCSS('background-color', 'rgb(113, 33, 33)')
  await expect(page.locator('#reset')).toHaveCSS('color', 'rgb(255, 250, 250)')
  expect(await styleOf(page, '#upload_button', 'background-color')).toBe('rgb(0, 96, 87)')
  expect(errors).toEqual([])
})

test('头像本地上传、压缩持久化、恢复首字与 Toast 归属分离', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto('/apply')
  await page.locator('[data-testid="wb-tab-content"]').click()
  await openSidebarGroup(page, '账户与头像')

  await page.locator('[data-testid="wb-avatar-file"]').setInputFiles('tests/e2e/fixtures/proof.png')
  await expect(page.locator('.toast-region--workbench')).toContainText('头像已更新')
  await expect(page.locator('.nav-avatar')).toHaveCSS('background-image', /data:image\/(?:webp|png|jpeg);base64,/)
  await expect(page.locator('[data-testid="app-viewport"] .toast-item')).toHaveCount(0)
  await expect(page.locator('[data-testid="wb-avatar-reset"]')).toBeVisible()

  const saved = await page.evaluate(() => {
    const raw = localStorage.getItem('henau-leave:v1:state')
    return raw ? (JSON.parse(raw) as { avatar?: { dataUrl?: string } }).avatar?.dataUrl ?? '' : ''
  })
  expect(saved).toMatch(/^data:image\/(?:webp|png|jpeg);base64,/)
  expect(saved.length).toBeLessThan(200_000)

  // 学校表单校验提示属于预览内部，不得跑到侧栏/舞台的 Toast 宿主。
  await page.locator('#submit').click()
  await expect(page.locator('[data-testid="app-viewport"] .toast-region--preview')).toContainText('项需要修正')
  await expect(page.locator('.toast-region--workbench')).not.toContainText('项需要修正')
  await expect(page.locator('[data-testid="app-viewport"] .toast-region--workbench')).toHaveCount(0)

  await page.reload()
  await expect(page.locator('.nav-avatar')).toHaveCSS('background-image', /data:image\/(?:webp|png|jpeg);base64,/)
  await page.locator('[data-testid="wb-tab-content"]').click()
  await openSidebarGroup(page, '账户与头像')
  await page.locator('[data-testid="wb-avatar-reset"]').click()
  await expect(page.locator('.nav-avatar')).toHaveCSS('background-image', 'none')
  await expect(page.locator('.nav-avatar')).toContainText('陈')
  await expect(page.locator('.toast-region--workbench')).toContainText('已恢复首字头像')

  await page.locator('[data-testid="wb-avatar-file"]').setInputFiles({
    name: 'not-allowed.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
  })
  await expect(page.locator('[data-testid="wb-avatar-error"]')).toContainText('JPG、PNG 或 WebP')
  await expect(page.locator('.nav-avatar')).toHaveCSS('background-image', 'none')
  expect(errors).toEqual([])
})
