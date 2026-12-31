import { expect, test } from '@playwright/test'
import { assertNoHorizontalOverflow, onlyInternalText, trackErrors } from './helpers'

const ROUTES = [
  { path: '/apply', title: '请假', ready: '#stu_name' },
  { path: '/records', title: '销假', ready: '[data-testid="record-card"]' },
  { path: '/account', title: '账户设置', ready: '[data-testid="account-name-value"]' },
  { path: '/bind', title: '账户绑定', ready: '[data-testid="bind-submit"]' },
]

test('四个页面为学校原版结构：无本地调试文案、无横向溢出、控制台零报错', async ({ page }) => {
  const errors = trackErrors(page)
  for (const route of ROUTES) {
    await page.goto(route.path)
    await page.locator(route.ready).first().waitFor()
    await expect(page).toHaveTitle(route.title)

    const viewport = page.locator('[data-testid="app-viewport"]')
    await expect(viewport).toHaveCSS('width', '390px')
    const dimensions = await page.evaluate(() => {
      const shell = document.querySelector<HTMLElement>('[data-testid="app-viewport"]')!
      return { width: shell.clientWidth, height: shell.clientHeight, text: shell.innerText }
    })
    expect(dimensions.width, `${route.path} 内部视口宽度`).toBe(390)
    expect(dimensions.height, `${route.path} 内部视口高度`).toBe(844)
    expect(onlyInternalText(dimensions.text), `${route.path} 出现了本地/模拟文案`).toBe(true)
    await assertNoHorizontalOverflow(page, route.path)
  }
  expect(errors).toEqual([])
})

test('原版请假表单、销假列表折叠/分页、账户与绑定字段保持一致', async ({ page }) => {
  await page.goto('/apply')
  await expect(page.locator('#stu_name')).toHaveValue('陈同学')
  await expect(page.locator('#leave_comment')).toHaveAttribute('placeholder', '请输入内容')
  await expect(page.locator('.apply-classic .layui-elem-quote')).toHaveText('系统将使用当前账户的信息进行请假申请。')
  await expect(page.locator('#upload_button')).toContainText('相关证明上传 (只允许16M以内的图片)')
  await expect(page.locator('#progress_div')).not.toHaveClass(/is-open/)
  await expect(page.locator('[data-testid="start-trigger"]')).toHaveAttribute('placeholder', '选择请假开始时间')
  await expect(page.locator('[data-testid="start-trigger"]')).toHaveValue('')
  await expect(page.locator('[data-testid="start-trigger"] .layui-icon-date')).toHaveCount(0)
  await expect(page.locator('.app-viewport .leave-edit-toggle, .app-viewport [data-testid="apply-config-panel"]')).toHaveCount(0)

  await page.goto('/records')
  await expect(page.locator('[data-testid="record-card"]')).toHaveCount(6)
  await expect(page.locator('[data-testid="records-pagination"]')).toContainText('共 9 条')
  const first = page.locator('[data-testid="record-card"]').first()
  await expect(first.locator('.record-badge, .layui-badge')).toContainText('已批准未销假')
  await expect(first.locator('[data-testid="record-card-detail"]')).toBeHidden()
  await first.locator('[data-testid="record-card-header"]').click()
  await expect(first.locator('[data-testid="record-card-detail"]')).toBeVisible()
  await expect(first.locator('[data-testid="record-card-detail"]')).toContainText('假务编号')
  await expect(first.locator('[data-testid="record-card-detail"]')).toContainText('No.337296')
  await first.locator('[data-testid="record-card-header"]').click()
  await expect(first.locator('[data-testid="record-card-detail"]')).toBeHidden()

  await page.locator('[data-testid="records-page-2"]').click()
  await expect(page.locator('[data-testid="record-card"]')).toHaveCount(3)
  await expect(page.locator('[data-testid="records-pagination"]')).toContainText('共 9 条')
  await page.locator('[data-testid="records-page-prev"]').click()
  await expect(page.locator('[data-testid="records-page-1"]')).toHaveClass(/is-active/)

  await page.goto('/account')
  await expect(page.locator('[data-testid="account-name-value"]')).toHaveText('陈同学')
  await expect(page.locator('[data-testid="account-number-value"]')).toHaveText('2026000001')
  await expect(page.locator('label:has([data-testid="theme-dark"])')).toBeVisible()

  await page.goto('/bind')
  await expect(page.locator('label[for="user_number"]')).toHaveText('工号/学号')
  await expect(page.locator('label[for="user_name"]')).toHaveText('姓名')
  await expect(page.locator('label[for="user_idcard"]')).toHaveText('身份证号')
  await expect(page.locator('label[for="user_phone"]')).toHaveText('手机号')
  await expect(page.locator('[data-testid="bind-name"]')).toHaveValue('陈同学')
  await expect(page.locator('[data-testid="bind-idcard"]')).toHaveValue('')
})

test('真机/窄屏访问自动全屏无外壳并精确铺满视口', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/apply')
  await page.locator('#stu_name').waitFor()
  await expect(page.locator('[data-testid="workbench-fullscreen"]')).toBeVisible()
  await expect(page.locator('[data-testid="workbench-desktop"]')).toHaveCount(0)
  const dims = await page.evaluate(() => {
    const shell = document.querySelector<HTMLElement>('[data-testid="app-viewport"]')!
    const rect = shell.getBoundingClientRect()
    return { clientWidth: shell.clientWidth, clientHeight: shell.clientHeight, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
  })
  expect(dims.clientWidth).toBe(390)
  expect(dims.clientHeight).toBeGreaterThanOrEqual(840)
  expect(Math.round(dims.left)).toBe(0)
  expect(Math.abs(dims.right - 390)).toBeLessThanOrEqual(1)
  await assertNoHorizontalOverflow(page, 'fullscreen 390')
  await expect(page.locator('body')).not.toContainText(/本地安全模式|本地模拟/)

  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/records')
  await expect(page.locator('[data-testid="record-card"]')).toHaveCount(6)
  await assertNoHorizontalOverflow(page, 'fullscreen 320')
  expect(errors).toEqual([])
})
