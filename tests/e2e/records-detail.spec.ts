import { expect, test, type Page } from '@playwright/test'
import { trackErrors } from './helpers'

async function openRecords(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto('/records')
  await expect(page.locator('[data-testid="record-card"]')).toHaveCount(6)
}

test('续假自动回填开始时间且仍可手动改选，切换类型即时显隐续假条目', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto('/apply')
  const start = page.locator('[data-testid="start-trigger"]')
  await expect(start).toHaveValue('')
  await expect(page.locator('#renewal_div')).toHaveCount(0)

  await page.locator('[data-testid="leave-type"]').click()
  await page.locator('[data-testid="leave-type-option-2"]').click()
  await expect(page.locator('#renewal_div')).toBeVisible()
  const autoFilled = await start.inputValue()
  expect(autoFilled).toMatch(/^\d{4}-\d{2}-\d{2} 18:00$/)
  await expect(start).not.toBeDisabled()

  // 原站只回填，不锁死开始时间：仍可打开整十分钟日期弹层并改选其他日期。
  await start.click()
  const popup = page.locator('[data-testid="laydate-popup"]')
  await expect(popup).toBeVisible()
  await expect(popup.locator('.dtp-options--minutes .dtp-option')).toHaveText(['00', '10', '20', '30', '40', '50'])
  await popup.locator('.dtp-day:not(.is-outside):not(:disabled):not(.is-selected)').first().click()
  await popup.locator('[data-testid="laydate-confirm"]').click()
  await expect(popup).toHaveCount(0)
  await expect(start).not.toHaveValue(autoFilled)

  // 自定义批假人：可直接输入原版下拉之外的老师与天数说明。
  await page.locator('[data-testid="approver"]').click()
  await page.locator('[data-testid="approver"]').fill('赵老师（3天以内）')
  await page.locator('[data-testid="approver"]').press('Enter')
  await page.locator('#leave_comment').click()
  await expect(page.locator('[data-testid="approver"]')).toHaveValue('赵老师 (3天以内)')

  await page.locator('[data-testid="leave-type"]').click()
  await page.locator('[data-testid="leave-type-option-0"]').click()
  await expect(page.locator('#renewal_div')).toHaveCount(0)
  await expect(page.locator('#leave_comment')).toBeVisible()
  expect(errors).toEqual([])
})

test('记录页展开详情：证明上传/预览闭环与立即销假二次确认', async ({ page }) => {
  const errors = trackErrors(page)
  await openRecords(page)
  await expect(page.locator('[data-testid="records-pagination"]')).toContainText('共 9 条')
  const first = page.locator('[data-testid="record-card"]').nth(0)
  const header = first.locator('[data-testid="record-header"]')
  await expect(first.locator('[data-testid="record-detail"]')).toBeHidden()
  await header.click()
  await expect(first.locator('[data-testid="record-detail"]')).toBeVisible()
  await expect(first.locator('[data-testid="record-leave-number"]')).toHaveText(/^No\.\d{6}$/)
  await expect(first.locator('[data-testid="record-proof-status"]')).toHaveText('需要但还未上传')
  await expect(first.locator('.overdue_count_font')).toHaveCount(0)
  await expect(first.locator('[data-testid="record-overdue-count"]')).toHaveCount(0)

  // 请假缘由：独立标题行，正文在下一行并首行缩进 2em。
  const reasonRow = first.locator('.record-block-row').filter({ hasText: '请假缘由' })
  const reasonLabelBox = await reasonRow.locator('.record-label').boundingBox()
  const reasonBox = await reasonRow.locator('.record-reason').boundingBox()
  expect(reasonLabelBox).not.toBeNull()
  expect(reasonBox).not.toBeNull()
  expect(reasonBox!.y).toBeGreaterThanOrEqual(reasonLabelBox!.y + reasonLabelBox!.height - 1)
  await expect(reasonRow).toHaveCSS('flex-direction', 'column')
  await expect(reasonRow.locator('.record-reason')).toHaveCSS('text-indent', '28px')

  // 取消确认不改变状态。
  await first.locator('[data-testid="record-action-report"]').click()
  await expect(page.locator('[data-testid="confirm-message"]')).toContainText('确定要现在销假吗')
  await page.locator('[data-testid="confirm-dialog-cancel"]').click()
  await expect(first.locator('[data-testid="record-status-badge"]')).toHaveText('已批准未销假')

  // 点击上传证明 → 本地选择图片 → 卡片内证明变为可预览链接。
  const chooserPromise = page.waitForEvent('filechooser')
  await first.locator('[data-testid="record-upload-proof"]').click()
  const chooser = await chooserPromise
  await chooser.setFiles('tests/e2e/fixtures/proof.png')
  await expect(page.locator('[data-testid="app-viewport"] .toast-region--preview')).toContainText('证明图片上传成功')
  await expect(page.locator('.toast-region--workbench')).not.toContainText('证明图片上传成功')
  await expect(first.locator('[data-testid="record-proof-link"]')).toHaveText('proof.png')
  await expect(first.locator('[data-testid="record-upload-proof"]')).toHaveCount(0)

  await first.locator('[data-testid="record-proof-link"]').click()
  await expect(page.locator('[data-testid="record-proof-preview-image"]')).toBeVisible()
  await page.locator('[data-testid="record-proof-close"]').click()
  await expect(page.locator('[data-testid="record-proof-preview-image"]')).toHaveCount(0)

  // 立即销假：确认后状态 3 → 4，显示销假时间并收起操作区。
  await first.locator('[data-testid="record-action-report"]').click()
  await page.locator('[data-testid="confirm-dialog-confirm"]').click()
  await expect(page.locator('[data-testid="app-viewport"] .toast-region--preview')).toContainText('销假成功')
  await expect(first.locator('[data-testid="record-status-badge"]')).toHaveText('正常销假')
  await expect(first.locator('[data-testid="record-report-time"]')).toBeVisible()
  await expect(first.locator('[data-testid="record-actions"]')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('逾期未销假：无原因不弹确认、回车不换行，提交后转为逾期已销假', async ({ page }) => {
  const errors = trackErrors(page)
  await openRecords(page)
  const second = page.locator('[data-testid="record-card"]').nth(1)
  await second.locator('[data-testid="record-header"]').click()
  await expect(second.locator('[data-testid="record-status-badge"]')).toHaveText('逾期未销假')
  await expect(second.locator('[data-testid="record-overdue-count"]')).toHaveText('近期逾期 1 次')
  await expect(second.locator('[data-testid="record-overdue-count"]')).toHaveCSS('color', 'rgb(208, 0, 0)')
  await expect(second.locator('[data-testid="record-proof-link"]')).toHaveText('门诊证明.jpg')
  const overdue = second.locator('[data-testid="overdue-reason-input"]')
  await expect(overdue).toBeVisible()
  await expect(overdue).toHaveValue('')
  await expect(second.locator('.comment_input')).toHaveCSS('background-color', 'rgb(45, 49, 50)')

  await second.locator('[data-testid="record-action-report"]').click()
  await expect(page.locator('[data-testid="confirm-dialog-confirm"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="app-viewport"] .toast-region--preview')).toContainText('逾期未销假须先填写逾期原因')
  await expect(second.locator('[data-testid="record-status-badge"]')).toHaveText('逾期未销假')

  await overdue.fill('已在医院复查并按时返校')
  await overdue.press('Enter')
  await expect(overdue).toHaveValue('已在医院复查并按时返校')
  await second.locator('[data-testid="record-action-report"]').click()
  await expect(page.locator('[data-testid="confirm-message"]')).toContainText('确定要现在销假吗')
  await page.locator('[data-testid="confirm-dialog-confirm"]').click()
  await expect(second.locator('[data-testid="record-status-badge"]')).toHaveText('逾期已销假')
  await expect(second.locator('[data-testid="overdue-reason-input"]')).toHaveCount(0)
  await expect(second.locator('[data-testid="record-overdue-reason"]')).toHaveText('已在医院复查并按时返校')
  await expect(second.locator('[data-testid="record-report-time"]')).toBeVisible()
  await expect(second.locator('[data-testid="record-actions"]')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('待批准记录可撤回，已销假记录只读展示销假时间与只读逾期原因', async ({ page }) => {
  const errors = trackErrors(page)
  await openRecords(page)
  const third = page.locator('[data-testid="record-card"]').nth(2)
  await third.locator('[data-testid="record-header"]').click()
  await expect(third.locator('[data-testid="record-status-badge"]')).toHaveText('正常销假')
  await expect(third.locator('[data-testid="record-report-time"]')).toBeVisible()
  await expect(third.locator('[data-testid="record-actions"]')).toHaveCount(0)

  const fourth = page.locator('[data-testid="record-card"]').nth(3)
  await fourth.locator('[data-testid="record-header"]').click()
  await expect(fourth.locator('[data-testid="record-status-badge"]')).toHaveText('待批准')
  await expect(fourth.locator('[data-testid="record-status-badge"]')).toHaveClass(/layui-bg-blue/)
  await expect(fourth.locator('[data-testid="record-upload-proof"]')).toBeVisible()
  await expect(fourth.locator('[data-testid="record-action-withdraw"]')).toHaveText('撤回申请')
  await expect(fourth.locator('[data-testid="record-action-report"]')).toHaveCount(0)

  await fourth.locator('[data-testid="record-action-withdraw"]').click()
  await expect(page.locator('[data-testid="confirm-message"]')).toContainText('确定要撤回此请假申请吗')
  await page.locator('[data-testid="confirm-dialog-cancel"]').click()
  await expect(fourth.locator('[data-testid="record-status-badge"]')).toHaveText('待批准')
  await fourth.locator('[data-testid="record-action-withdraw"]').click()
  await page.locator('[data-testid="confirm-dialog-confirm"]').click()
  await expect(page.locator('[data-testid="app-viewport"] .toast-region--preview')).toContainText('已撤回该请假申请')
  await expect(fourth.locator('[data-testid="record-status-badge"]')).toHaveText('已撤回')
  await expect(fourth.locator('[data-testid="record-actions"]')).toHaveCount(0)

  // 分页：越界跳转有提示；第 2 页剩余 3 条记录均为只读终态。
  await page.locator('[data-testid="records-jump-input"]').fill('3')
  await page.locator('[data-testid="records-jump"]').click()
  await expect(page.locator('[data-testid="app-viewport"] .toast-region--preview')).toContainText('请输入 1–2 之间的页码')
  await page.locator('[data-testid="records-page-2"]').click()
  await expect(page.locator('[data-testid="record-card"]')).toHaveCount(3)
  await expect(page.locator('[data-testid="record-status-badge"]')).toHaveText(['已撤回', '已续假', '已截止'])
  await expect(page.locator('[data-testid="record-actions"]')).toHaveCount(0)
  await page.locator('[data-testid="records-page-1"]').click()
  await expect(page.locator('[data-testid="record-card"]')).toHaveCount(6)
  expect(errors).toEqual([])
})
