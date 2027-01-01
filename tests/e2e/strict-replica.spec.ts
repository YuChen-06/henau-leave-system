import { expect, test } from '@playwright/test'
import { assertNoHorizontalOverflow, onlyInternalText, trackErrors } from './helpers'

const ROUTES = [
  { path: '/apply', title: 'HENAU LeaveSystem', ready: '#stu_name' },
  { path: '/records', title: 'HENAU LeaveSystem', ready: '[data-testid="record-card"]' },
  { path: '/account', title: 'HENAU LeaveSystem', ready: '[data-testid="account-name-value"]' },
  { path: '/bind', title: 'HENAU LeaveSystem', ready: '[data-testid="bind-submit"]' },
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

test('原版请假表单可编辑，销假页为静态示例列表，账户与绑定字段精简一致', async ({ page }) => {
  const errors = trackErrors(page)
  // 默认示例记录相对“今天”生成；固定时钟避免跨日/跨年运行时日期断言漂移。
  await page.clock.install({ time: new Date(2026, 11, 31, 12, 0, 0) })
  await page.goto('/apply')
  await expect(page.locator('#stu_name')).toHaveValue('陈同学')
  await expect(page.locator('#stu_name')).not.toHaveAttribute('readonly', '')
  await expect(page.locator('#leave_comment')).toHaveAttribute('placeholder', '请输入内容')
  await expect(page.locator('.apply-classic .layui-elem-quote')).toHaveText('系统将使用当前账户的信息进行请假申请。')
  await expect(page.locator('#upload_button')).toContainText('相关证明上传 (只允许16M以内的图片)')
  await expect(page.locator('#progress_div')).not.toHaveClass(/is-open/)
  await expect(page.locator('[data-testid="start-trigger"]')).toHaveAttribute('placeholder', '选择请假开始时间')
  await expect(page.locator('[data-testid="start-trigger"]')).toHaveValue('')
  await expect(page.locator('[data-testid="start-trigger"] .layui-icon-date')).toHaveCount(0)
  await expect(page.locator('.app-viewport .leave-edit-toggle, .app-viewport [data-testid="apply-config-panel"]')).toHaveCount(0)

  // 右侧直接修改姓名：账户姓名与首字头像实时联动。
  await expect(page.locator('.nav-avatar')).toContainText('陈')
  await page.locator('#stu_name').fill('李同学')
  await expect(page.locator('.nav-avatar')).toContainText('李')
  await expect(page.locator('[data-testid="approver"]')).toHaveValue('林老师 (1至7天)')

  // 批假人可直接编辑为自定义文本，下拉仍为原版 Layui 外观。
  await page.locator('[data-testid="approver"]').fill('刘老师 (1至5天)')
  await page.locator('[data-testid="approver"]').press('Enter')
  await expect(page.locator('[data-testid="approver"]')).toHaveValue('刘老师 (1至5天)')
  await page.reload()
  await expect(page.locator('[data-testid="approver"]')).toHaveValue('刘老师 (1至5天)')
  await page.locator('[data-testid="approver"]').click()
  await expect(page.locator('[data-testid="approver-option-1"]')).toBeVisible()
  await page.locator('[data-testid="approver-option-1"]').click()
  await expect(page.locator('#stu_name')).toHaveValue('李同学')
  await expect(page.locator('[data-testid="approver"]')).not.toHaveValue('刘老师 (1至5天)')

  await page.goto('/records')
  await expect(page.locator('[data-testid="record-card"]')).toHaveCount(4)
  await expect(page.locator('[data-testid="records-pagination"]')).toHaveCount(0)
  await expect(page.locator('.app-viewport .record-card button, .app-viewport .record-card [data-testid="record-card-detail"]')).toHaveCount(0)
  const first = page.locator('[data-testid="record-card"]').first()
  await expect(first.locator('.layui-badge')).toContainText('已批准未销假')
  await expect(first).toContainText('No.337296')
  await expect(first).toContainText('开始：2027-01-01 08:00')
  await expect(first).toContainText('截止：2027-01-01 18:00')
  await expect(page.locator('[data-testid="record-card"]').last()).toContainText('No.337293')
  await expect(page.locator('.app-viewport .layui-laypage')).toHaveCount(0)

  await page.goto('/account')
  await expect(page.locator('[data-testid="account-name-value"]')).toHaveText('李同学')
  await expect(page.locator('[data-testid="account-number-value"]')).toHaveText('2026000001')
  await expect(page.locator('.account-classic')).not.toContainText('微信号')
  await expect(page.locator('[data-testid="account-push"]')).toBeVisible()
  await expect(page.locator('label:has([data-testid="theme-dark"])')).toBeVisible()

  await page.goto('/bind')
  await expect(page.locator('label[for="user_number"]')).toHaveText('工号/学号')
  await expect(page.locator('label[for="user_name"]')).toHaveText('姓名')
  await expect(page.locator('label[for="user_idcard"]')).toHaveText('身份证号')
  await expect(page.locator('label[for="user_phone"]')).toHaveText('手机号')
  await expect(page.locator('[data-testid="bind-name"]')).toHaveValue('李同学')
  await expect(page.locator('[data-testid="bind-idcard"]')).toHaveValue('')
  expect(errors).toEqual([])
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
  await page.locator('[data-testid="records-page"]').waitFor()
  await expect(page.locator('[data-testid="record-card"]')).toHaveCount(4)
  await assertNoHorizontalOverflow(page, 'fullscreen 320')
  expect(errors).toEqual([])
})
