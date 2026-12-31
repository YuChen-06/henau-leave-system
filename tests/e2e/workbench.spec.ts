import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { assertNoHorizontalOverflow, onlyInternalText, openSidebarGroup, trackErrors } from './helpers'

const PRESETS = [
  { id: 'iphone-se', width: 375, height: 667 },
  { id: 'iphone-390', width: 390, height: 844 },
  { id: 'iphone-393', width: 393, height: 852 },
  { id: 'iphone-402', width: 402, height: 874 },
  { id: 'iphone-430', width: 430, height: 932 },
  { id: 'android-360', width: 360, height: 800 },
  { id: 'android-384', width: 384, height: 854 },
  { id: 'android-412', width: 412, height: 915 },
]

function pngSize(buffer: Buffer): { width: number; height: number } {
  expect(buffer.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

function jpegSize(buffer: Buffer): { width: number; height: number } {
  expect(buffer.subarray(0, 2).toString('hex')).toBe('ffd8')
  let offset = 2
  while (offset < buffer.length - 9) {
    if (buffer[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = buffer[offset + 1]
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) }
    }
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    offset += 2 + buffer.readUInt16BE(offset + 2)
  }
  throw new Error('JPEG SOF marker not found')
}

function webpSize(buffer: Buffer): { width: number; height: number } {
  expect(buffer.subarray(0, 4).toString('ascii')).toBe('RIFF')
  expect(buffer.subarray(8, 12).toString('ascii')).toBe('WEBP')
  const chunk = buffer.subarray(12, 16).toString('ascii')
  if (chunk === 'VP8X') {
    return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) }
  }
  if (chunk === 'VP8 ') {
    expect(buffer.subarray(23, 26).toString('hex')).toBe('9d012a')
    return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff }
  }
  throw new Error(`Unsupported WebP chunk: ${chunk}`)
}

function imageSize(format: 'png' | 'jpeg' | 'webp', buffer: Buffer): { width: number; height: number } {
  if (format === 'png') return pngSize(buffer)
  if (format === 'jpeg') return jpegSize(buffer)
  return webpSize(buffer)
}

test('8 组机型预设、自定义宽高与窄屏自动无壳逐一切换无溢出', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1360, height: 960 })
  await page.goto('/apply')
  await expect(page.locator('[data-testid="workbench-desktop"]')).toBeVisible()

  for (const preset of PRESETS) {
    await page.locator(`[data-testid="preset-${preset.id}"]`).click()
    await expect(page.locator('[data-testid="current-size"]')).toContainText(`${preset.width} × ${preset.height} px`)
    const dims = await page.locator('.app-viewport').evaluate((el) => ({
      clientWidth: el.clientWidth,
      clientHeight: el.clientHeight,
      scrollWidth: el.scrollWidth,
    }))
    expect(dims.clientWidth, preset.id).toBe(preset.width)
    expect(dims.clientHeight, preset.id).toBe(preset.height)
    expect(dims.scrollWidth, preset.id).toBeLessThanOrEqual(preset.width)
    await assertNoHorizontalOverflow(page, preset.id)
    await expect(page.locator('#submit')).toBeVisible()
    await expect(page.locator('.app-viewport .layui-elem-quote')).toBeVisible()
  }

  await page.locator('[data-testid="custom-width"]').fill('360')
  await page.locator('[data-testid="custom-height"]').fill('780')
  await page.locator('[data-testid="apply-custom"]').click()
  await expect(page.locator('[data-testid="current-size"]')).toContainText('360 × 780 px')
  expect(
    await page.locator('.app-viewport').evaluate((el) => ({ w: el.clientWidth, h: el.clientHeight })),
  ).toEqual({ w: 360, h: 780 })
  await assertNoHorizontalOverflow(page, 'custom 360x780')

  await page.locator('[data-testid="custom-width"]').fill('100')
  await expect(page.locator('[data-testid="apply-custom"]')).toBeDisabled()
  await expect(page.locator('.wb-custom [role="alert"]')).toBeVisible()

  for (const route of ['/apply', '/records', '/account', '/bind']) {
    await page.goto(route)
    for (const preset of PRESETS) {
      await page.locator(`[data-testid="preset-${preset.id}"]`).click()
      await assertNoHorizontalOverflow(page, `${route}@${preset.id}`)
    }
  }
  expect(errors).toEqual([])
})

test('侧栏编辑全部关键信息并持久化，预览内不出现本地字样，主题可切换', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1360, height: 960 })
  await page.goto('/apply')
  await page.locator('[data-testid="wb-tab-content"]').click()
  await expect(page.locator('[data-testid="wb-content-panel"]')).toBeVisible()

  await page.locator('[data-testid="wb-account-name"]').fill('李同学')
  await expect(page.locator('#stu_name')).toHaveValue('李同学')
  await openSidebarGroup(page, '横幅与提示文案')
  await page.locator('[data-testid="wb-apply-notice"]').fill('这是测试提示横幅。')
  await expect(page.locator('.app-viewport .layui-quote-nm')).toHaveText('这是测试提示横幅。')
  await openSidebarGroup(page, '当前申请草稿')
  await page.locator('[data-testid="wb-draft-reason"]').fill('家里有事需要请假一天。')
  await expect(page.locator('#leave_comment')).toHaveValue('家里有事需要请假一天。')

  await page.locator('[data-testid="wb-theme-light"]').click()
  await expect(page.locator('[data-testid="wb-theme-light"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.app-main')).toHaveCSS('background-color', 'rgb(252, 252, 252)')
  await expect(page.locator('.app-viewport .app-classic-nav')).toHaveCSS('background-color', 'rgb(240, 240, 240)')
  await page.locator('[data-testid="wb-theme-dark"]').click()
  await expect(page.locator('[data-testid="wb-theme-dark"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.app-main')).toHaveCSS('background-color', 'rgb(25, 25, 25)')
  await expect(page.locator('.app-viewport .app-classic-nav')).toHaveCSS('background-color', 'rgb(48, 48, 48)')
  await expect(page.locator('[data-testid="wb-theme-auto"]')).toBeVisible()

  await page.reload()
  await page.locator('[data-testid="wb-tab-content"]').click()
  await openSidebarGroup(page, '横幅与提示文案')
  await openSidebarGroup(page, '当前申请草稿')
  await expect(page.locator('#stu_name')).toHaveValue('李同学')
  await expect(page.locator('.app-viewport .layui-quote-nm')).toHaveText('这是测试提示横幅。')
  await expect(page.locator('#leave_comment')).toHaveValue('家里有事需要请假一天。')

  await page.goto('/records')
  await expect(page.locator('.app-viewport .layui-quote-nm')).toHaveCount(0)
  let text = (await page.locator('.app-viewport').innerText()).trim()
  expect(onlyInternalText(text)).toBe(true)
  await expect(page.locator('.records-classic')).not.toContainText(/本地|演示|模拟/)

  await page.goto('/account')
  await expect(page.locator('[data-testid="account-name-value"]')).toHaveText('李同学')
  await expect(page.locator('.account-classic .releave_div')).toHaveText('LeaveSystem v1.2.1')
  text = (await page.locator('.app-viewport').innerText()).trim()
  expect(onlyInternalText(text)).toBe(true)

  await page.goto('/bind')
  await expect(page.locator('[data-testid="bind-name"]')).toHaveValue('李同学')
  await expect(page.locator('.bind-classic .releave_div')).toHaveText('LeaveSystem v1.2.1')
  text = (await page.locator('.app-viewport').innerText()).trim()
  expect(onlyInternalText(text)).toBe(true)

  await page.locator('[data-testid="open-local-data"]').click()
  await expect(page.locator('[data-testid="export-json"]')).toHaveValue(/"theme": "dark"/)
  await page.locator('[data-testid="request-reset"]').click()
  await page.getByRole('button', { name: '清空并恢复' }).click()
  await page.goto('/apply')
  await expect(page.locator('#stu_name')).toHaveValue('陈同学')
  expect(errors).toEqual([])
})

test('日期弹层整十分钟与原版结构、证明上传校验、删除重传和刷新持久化', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1360, height: 960 })
  await page.goto('/apply')

  await page.locator('[data-testid="start-trigger"]').click()
  const popup = page.locator('[data-testid="laydate-popup"]')
  await expect(popup).toBeVisible()
  await expect(popup.locator('.dtp-options--hours .dtp-option')).toHaveCount(24)
  await expect(popup.locator('.dtp-options--minutes .dtp-option')).toHaveText(['00', '10', '20', '30', '40', '50'])
  await popup.locator('[aria-label="下个月"]').click()
  await popup.locator('.dtp-day:not(.is-outside):not(:disabled)').first().click()
  await popup.locator('.dtp-options--hours .dtp-option', { hasText: /^10$/ }).click()
  await popup.locator('.dtp-options--minutes .dtp-option', { hasText: /^50$/ }).click()
  await page.locator('[data-testid="laydate-confirm"]').click()
  await expect(page.locator('[data-testid="start-trigger"]')).toHaveValue(/ 10:50$/)

  await page.locator('[data-testid="end-trigger"]').click()
  await expect(popup).toBeVisible()
  await popup.locator('[aria-label="下个月"]').click()
  await popup.locator('.dtp-day:not(.is-outside):not(:disabled)').nth(1).click()
  await popup.locator('.dtp-options--hours .dtp-option', { hasText: /^12$/ }).click()
  await popup.locator('.dtp-options--minutes .dtp-option', { hasText: /^00$/ }).click()
  await page.locator('[data-testid="laydate-confirm"]').click()
  await expect(page.locator('[data-testid="end-trigger"]')).toHaveValue(/ 12:00$/)

  const input = page.locator('[data-testid="evidence-input"]')
  await input.setInputFiles('tests/e2e/fixtures/proof.png')
  await expect(page.locator('[data-testid="evidence-thumb"]')).toBeVisible()
  await expect(page.locator('[data-testid="evidence-delete"]')).toBeVisible()
  await page.reload()
  await expect(page.locator('[data-testid="evidence-thumb"]')).toBeVisible()
  await page.locator('[data-testid="evidence-delete"]').click()
  await expect(page.locator('[data-testid="evidence-thumb"]')).toHaveCount(0)

  await input.setInputFiles({ name: 'too-big.png', mimeType: 'image/png', buffer: Buffer.alloc(17 * 1024 * 1024) })
  await expect(page.locator('[data-testid="evidence-error"]')).toContainText('16MB')
  await input.setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') })
  await expect(page.locator('[data-testid="evidence-error"]')).toContainText('仅允许')

  await input.setInputFiles('tests/e2e/fixtures/proof.png')
  await expect(page.locator('[data-testid="evidence-thumb"]')).toBeVisible()
  await page.locator('#leave_comment').fill('参加学科竞赛。')
  await page.locator('#submit').click()
  await expect(page.locator('.app-viewport')).toContainText(/申请已提交.*No\.\d{6}/)
  expect(errors).toEqual([])
})

test('纯净视口/整页 × 1×/2×/3× × PNG/JPEG/WebP 全矩阵导出，尺寸与文件头正确', async ({ page }) => {
  test.setTimeout(240_000)
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1360, height: 960 })
  await page.goto('/apply')
  await page.locator('[data-testid="wb-tab-export"]').click()
  await expect(page.locator('[data-testid="wb-export-panel"]')).toBeVisible()

  await page.locator('[data-testid="wb-export-mode-viewport"]').click()
  await page.locator('[data-testid="wb-export-ratio"]').selectOption('1')
  await expect(page.locator('[data-testid="wb-export-output-size"]').first()).toHaveText('390 × 844 px')
  await expect(page.locator('[data-testid="wb-export-result"]')).toBeHidden()

  const formats = [
    { value: 'png', ext: 'png', header: '89504e47' },
    { value: 'jpeg', ext: 'jpg', header: 'ffd8ff' },
    { value: 'webp', ext: 'webp', header: '52494646' },
  ] as const
  for (const item of formats) {
    await page.locator('[data-testid="wb-export-format"]').selectOption(item.value)
    for (const mode of ['viewport', 'full'] as const) {
      await page.locator(`[data-testid="wb-export-mode-${mode}"]`).click()
      for (const ratio of [1, 2, 3] as const) {
        await page.locator('[data-testid="wb-export-ratio"]').selectOption(String(ratio))
        const width = 390 * ratio
        const height = 844 * ratio
        await expect(page.locator('[data-testid="wb-export-output-size"]').first()).toHaveText(
          mode === 'viewport' ? `${width} × ${height} px` : `${width} × ≥${height} px`,
        )
        const downloadPromise = page.waitForEvent('download', { timeout: 45_000 })
        await page.locator('[data-testid="wb-export-download"]').click()
        const download = await downloadPromise
        expect(download.suggestedFilename()).toMatch(
          new RegExp(`^henau-leave-apply-${mode === 'viewport' ? 'view' : 'full'}-390x\\d+@${ratio}x-\\d{8}-\\d{6}\\.${item.ext}$`),
        )
        const buffer = await readFile(await download.path() as string)
        expect(buffer.subarray(0, item.header.length / 2).toString('hex')).toBe(item.header)
        const size = imageSize(item.value, buffer)
        expect(size.width, `${item.value}/${mode}@${ratio}x width`).toBe(width)
        if (mode === 'viewport') expect(size.height, `${item.value}@${ratio}x height`).toBe(height)
        else expect(size.height, `${item.value} full@${ratio}x height`).toBeGreaterThanOrEqual(height)
        await expect(page.locator('[data-testid="wb-export-result"] img')).toBeVisible()
      }
    }
  }
  expect(errors).toEqual([])
})

test('批假人姓名与天数说明编辑后实时同步到请假页并在刷新后保留', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1360, height: 960 })
  await page.goto('/apply')
  await page.locator('[data-testid="wb-tab-content"]').click()
  await openSidebarGroup(page, '请假类型、批假人与续假条目')
  await page.locator('[data-testid="approver-name-0"]').fill('赵老师')
  await page.locator('[data-testid="approver-scope-0"]').fill('1至3天')
  await expect(page.locator('[data-testid="approver"]')).toHaveValue('赵老师 (1至3天)')
  await page.locator('[data-testid="add-approver"]').click()
  await page.locator('[data-testid="approver-name-2"]').fill('周老师')
  await page.locator('[data-testid="approver-scope-2"]').fill('3天以上')

  await page.reload()
  await page.locator('[data-testid="wb-tab-content"]').click()
  await openSidebarGroup(page, '请假类型、批假人与续假条目')
  await expect(page.locator('[data-testid="approver-name-0"]')).toHaveValue('赵老师')
  await expect(page.locator('[data-testid="approver-scope-0"]')).toHaveValue('1至3天')
  await expect(page.locator('[data-testid="approver-name-2"]')).toHaveValue('周老师')
  await expect(page.locator('[data-testid="approver-scope-2"]')).toHaveValue('3天以上')
  await expect(page.locator('[data-testid="approver"]')).toHaveValue('赵老师 (1至3天)')
  await page.locator('[data-testid="approver"]').click()
  await expect(page.locator('[data-testid="approver-option-0"]')).toHaveText('赵老师 (1至3天)')
  await expect(page.locator('[data-testid="approver-option-1"]')).toHaveText('王老师 (7天以上)')
  await expect(page.locator('[data-testid="approver-option-2"]')).toHaveText('周老师 (3天以上)')
  expect(errors).toEqual([])
})
