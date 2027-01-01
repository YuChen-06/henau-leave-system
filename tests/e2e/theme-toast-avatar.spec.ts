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

test('浅色 /bind、下拉、账户开关与弹窗不串暗色', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto('/bind')
  await page.locator('[data-testid="wb-theme-light"]').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await expect(page.locator('#user_name')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(page.locator('#user_name')).toHaveCSS('color', 'rgb(0, 0, 0)')
  await expect(page.locator('#user_name')).toHaveCSS('border-top-color', 'rgb(230, 230, 230)')
  await expect(page.locator('.bind-classic label.layui-form-label').first()).toHaveCSS('background-color', 'rgb(251, 251, 251)')
  await expect(page.locator('.bind-notice')).toHaveCSS('background-color', 'rgb(251, 251, 251)')
  await expect(page.locator('.bind-notice')).toHaveCSS('border-left-color', 'rgb(0, 150, 136)')
  await expect(page.locator('[data-testid="bind-submit"]')).toHaveCSS('background-color', 'rgb(0, 150, 136)')
  await expect(page.locator('[data-testid="bind-submit"]')).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(page.locator('[data-testid="bind-reset"]')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(page.locator('[data-testid="bind-reset"]')).toHaveCSS('color', 'rgb(85, 85, 85)')
  await expect(page.locator('[data-testid="bind-reset"]')).toHaveCSS('border-top-color', 'rgb(201, 201, 201)')

  await page.goto('/apply')
  await page.locator('[data-testid="leave-type"]').click()
  const dropdown = page.locator('.apply-classic .layui-form-select dl').first()
  await expect(dropdown).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(dropdown).toHaveCSS('border-top-color', 'rgb(230, 230, 230)')
  await expect(page.locator('[data-testid="leave-type-option-0"]')).toHaveCSS('background-color', 'rgb(242, 242, 242)')
  await expect(page.locator('[data-testid="leave-type-option-0"]')).toHaveCSS('color', 'rgb(0, 150, 136)')
  const option = page.locator('[data-testid="leave-type-option-1"]')
  await expect(option).toHaveCSS('color', 'rgb(51, 51, 51)')
  await option.hover()
  await expect(option).toHaveCSS('background-color', 'rgb(242, 242, 242)')
  await expect(option).toHaveCSS('color', 'rgb(0, 150, 136)')
  await page.locator('#stu_name').click()

  await page.goto('/account')
  const pushSwitch = page.locator('[data-testid="account-push"]')
  await expect(pushSwitch).not.toHaveClass(/layui-form-onswitch/)
  await expect(pushSwitch).toHaveCSS('border-top-color', 'rgb(153, 153, 153)')
  await pushSwitch.click()
  await expect(pushSwitch).toHaveClass(/layui-form-onswitch/)
  await expect(pushSwitch).toHaveCSS('background-color', 'rgb(37, 144, 67)')
  await expect(pushSwitch).toHaveCSS('border-top-color', 'rgb(37, 144, 67)')
  await expect(pushSwitch.locator('i')).toHaveCSS('background-color', 'rgb(255, 250, 250)')

  await page.goto('/apply')
  await page.locator('[data-testid="reset-apply"]').click()
  await expect(page.locator('.modal-panel')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(page.locator('.modal-head')).toHaveCSS('background-color', 'rgb(248, 248, 248)')
  await expect(page.locator('.modal-title')).toHaveCSS('color', 'rgb(51, 51, 51)')
  await expect(page.locator('.modal-close')).toHaveCSS('color', 'rgb(119, 119, 119)')
  await expect(page.locator('.confirm-message')).toHaveCSS('color', 'rgb(51, 51, 51)')
  await expect(page.locator('.modal-footer .btn-ghost')).toHaveCSS('background-color', 'rgb(242, 242, 242)')
  await expect(page.locator('.modal-footer .btn-danger')).toHaveCSS('background-color', 'rgb(208, 0, 0)')
  await page.locator('.modal-close').click()

  await page.goto('/bind')
  await page.locator('[data-testid="wb-theme-dark"]').click()
  await expect(page.locator('#user_name')).toHaveCSS('background-color', 'rgb(45, 49, 50)')
  await expect(page.locator('[data-testid="bind-submit"]')).toHaveCSS('background-color', 'rgb(0, 96, 87)')
  await expect(page.locator('[data-testid="bind-reset"]')).toHaveCSS('background-color', 'rgb(113, 33, 33)')
  await expect(page.locator('[data-testid="bind-reset"]')).toHaveCSS('color', 'rgb(255, 250, 250)')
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
