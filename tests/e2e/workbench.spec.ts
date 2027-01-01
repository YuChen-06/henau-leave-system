import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { DEVICE_PRESETS } from '../../src/lib/device-presets'
import { assertNoHorizontalOverflow, openSidebarGroup, trackErrors } from './helpers'

const PRESETS = DEVICE_PRESETS.map(({ id, width, height }) => ({ id, width, height }))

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

async function openAdvanced(page: Page): Promise<void> {
  await page.locator('[data-testid="wb-tab-content"]').click()
  await openSidebarGroup(page, '高级选项')
}

test('24 组 iOS / Android 机型预设、搜索、自定义宽高与窄屏自动无壳逐一切换无溢出', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1360, height: 960 })
  await page.goto('/apply')
  await expect(page.locator('[data-testid="workbench-desktop"]')).toBeVisible()
  await page.locator('[data-testid="wb-tab-devices"]').click()
  await expect(page.locator('.preset-btn')).toHaveCount(24)
  await expect(page.locator('.preset-group-label')).toHaveText(['iOS 10', 'Android 14'])
  await expect(page.locator('[data-testid="device-count"]')).toHaveText('24 / 24 组标称尺寸')

  await page.locator('[data-testid="device-search"]').fill('pixel')
  await expect(page.locator('.preset-btn')).toHaveCount(5)
  await expect(page.locator('[data-testid="device-count"]')).toHaveText('5 / 24 组标称尺寸')
  await page.locator('[data-testid="device-search"]').fill('360')
  await expect(page.locator('.preset-btn')).toHaveCount(6)
  await page.locator('[data-testid="device-search"]').fill('Nokia')
  await expect(page.locator('.preset-btn')).toHaveCount(0)
  await expect(page.locator('[data-testid="device-search-empty"]')).toBeVisible()
  await page.locator('[data-testid="device-search"]').fill('')
  await expect(page.locator('.preset-btn')).toHaveCount(24)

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

  for (const route of ['/apply', '/records']) {
    await page.goto(route)
    await page.locator('[data-testid="wb-tab-devices"]').click()
    if (route === '/records') {
      const headers = page.locator('[data-testid="record-card"] [data-testid="record-header"]')
      for (let index = 0; index < await headers.count(); index += 1) await headers.nth(index).click()
      await expect(page.locator('[data-testid="record-detail"]')).toHaveCount(6)
    }
    for (const preset of PRESETS) {
      await page.locator(`[data-testid="preset-${preset.id}"]`).click()
      await assertNoHorizontalOverflow(page, `${route}@${preset.id}`)
    }
  }
  expect(errors).toEqual([])
})

test('极简侧栏：品牌与高级选项、姓名联动首字头像、账户字段瘦身与备份重置', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1360, height: 960 })
  await page.goto('/apply')
  await expect(page).toHaveTitle('HENAU LeaveSystem')
  await expect(page.locator('.wb-title')).toHaveText('HENAU LeaveSystem')
  await expect(page.locator('.wb-eyebrow')).toHaveText('v1.2.1')
  await expect(page.locator('.wb-foot')).toHaveCount(0)
  await expect(page.locator('.wb-tabs .wb-tab')).toHaveText(['内容编辑', '机型', '截图导出'])
  await expect(page.locator('[data-testid="wb-tab-content"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-testid="wb-pane-content"]')).toBeVisible()
  await expect(page.locator('[data-testid="wb-pane-devices"]')).toBeHidden()
  await expect(page.locator('[data-testid="wb-content-panel"]')).toBeVisible()
  await expect(page.locator('[data-testid="wb-avatar-initials"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="wb-account-wechat"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="wb-draft-reason"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="wb-add-record"]')).toHaveCount(0)
  const advanced = page.locator('[data-testid="wb-advanced"]')
  await expect(advanced).not.toHaveAttribute('open', '')
  await expect(advanced.locator('[data-testid="wb-download-backup"]')).toBeHidden()

  // 手机预览内直接改名：账户并同步到侧栏，首字头像实时跟随。
  await page.locator('#stu_name').fill('周同学')
  await expect(page.locator('.nav-avatar')).toContainText('周')
  await page.locator('[data-testid="wb-tab-content"]').click()
  await expect(page.locator('[data-testid="wb-account-name"]')).toHaveValue('周同学')

  await page.locator('[data-testid="wb-account-name"]').fill('李同学')
  await expect(page.locator('#stu_name')).toHaveValue('李同学')
  await expect(page.locator('.nav-avatar')).toContainText('李')
  const avatarColor = page.locator('.nav-avatar')
  const avatarColorBefore = await avatarColor.evaluate((el) => getComputedStyle(el).backgroundColor)
  await page.locator('[data-testid="wb-avatar-hue"]').fill('200')
  await expect.poll(() => avatarColor.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(avatarColorBefore)
  await expect(page.locator('#stu_name')).toHaveValue('李同学')

  // 侧栏头像上传、压缩、持久化与恢复首字头像。
  await page.locator('[data-testid="wb-avatar-file"]').setInputFiles('tests/e2e/fixtures/proof.png')
  await expect(page.locator('.toast-region--workbench')).toContainText('头像已更新')
  await expect(page.locator('.nav-avatar')).toHaveCSS('background-image', /data:image\/(?:webp|png|jpeg);base64,/)
  await expect(page.locator('[data-testid="app-viewport"] .toast-item')).toHaveCount(0)
  await page.locator('[data-testid="wb-avatar-file"]').setInputFiles({
    name: 'not-allowed.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
  })
  await expect(page.locator('[data-testid="wb-avatar-error"]')).toContainText('JPG、PNG 或 WebP')
  await page.reload()
  await page.locator('[data-testid="wb-tab-content"]').click()
  await expect(page.locator('.nav-avatar')).toHaveCSS('background-image', /data:image\/(?:webp|png|jpeg);base64,/)
  await page.locator('[data-testid="wb-avatar-reset"]').click()
  await expect(page.locator('.nav-avatar')).toHaveCSS('background-image', 'none')
  await expect(page.locator('.nav-avatar')).toContainText('李')

  await openSidebarGroup(page, '高级选项')
  const downloadPromise = page.waitForEvent('download')
  await page.locator('[data-testid="wb-download-backup"]').click()
  const backup = JSON.parse(await readFile(await (await downloadPromise).path() as string, 'utf8')) as {
    account: { displayName: string; wechatId?: string }
    avatar: { initials?: string; hue: number }
  }
  expect(backup.account.displayName).toBe('李同学')
  expect(backup.account.wechatId).toBeUndefined()
  expect(backup.avatar.initials).toBeUndefined()

  backup.account.displayName = '备份同学'
  await page.locator('[data-testid="wb-import-file"]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await expect(page.locator('[data-testid="wb-backup-message"]')).toContainText('已导入备份')
  await expect(page.locator('#stu_name')).toHaveValue('备份同学')
  await expect(page.locator('.nav-avatar')).toContainText('备')
  await page.locator('[data-testid="wb-import-file"]').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{broken'),
  })
  await expect(page.locator('[data-testid="wb-backup-error"]')).toContainText('JSON 解析失败')

  await page.locator('[data-testid="wb-reset-data"]').click()
  await page.getByRole('button', { name: '恢复默认', exact: true }).click()
  await expect(page.locator('.toast-region--workbench')).toContainText('已恢复默认并清除本机缓存')
  await expect(page.locator('#stu_name')).toHaveValue('陈同学')
  await expect(page.locator('.nav-avatar')).toContainText('陈')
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
  await expect(page.locator('.app-viewport')).toContainText(/申请已提交，编号 No\.33\d{4}/)
  expect(errors).toEqual([])
})

test('截图导出：默认当前屏幕 2×，三格式可用，整页与倍率收拢到高级选项', async ({ page }) => {
  test.setTimeout(180_000)
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1360, height: 960 })
  await page.goto('/apply')
  await page.locator('[data-testid="wb-tab-export"]').click()
  await expect(page.locator('[data-testid="wb-export-panel"]')).toBeVisible()
  await expect(page.locator('[data-testid="wb-export-mode-viewport"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="wb-export-mode-full"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="wb-export-ratio"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="wb-export-output-size"]')).toHaveCount(1)
  await expect(page.locator('.wbx-export-output')).toContainText('当前屏幕所见')
  await expect(page.locator('.wbx-export-output')).not.toContainText('整页长图')
  await expect(page.locator('[data-testid="wb-export-format"] option')).toHaveText(['PNG', 'JPEG', 'WebP'])
  await expect(page.locator('[data-testid="wb-export-panel"]')).toContainText('2×')
  await expect(page.locator('[data-testid="wb-export-output-size"]')).toHaveText('780 × 1688 px')

  const formats = [
    { value: 'png', ext: 'png', header: '89504e47' },
    { value: 'jpeg', ext: 'jpg', header: 'ffd8ff' },
    { value: 'webp', ext: 'webp', header: '52494646' },
  ] as const
  for (const item of formats) {
    await page.locator('[data-testid="wb-export-format"]').selectOption(item.value)
    const downloadPromise = page.waitForEvent('download', { timeout: 45_000 })
    await page.locator('[data-testid="wb-export-download"]').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(
      new RegExp(`^henau-leave-apply-390x844@2x-\\d{8}-\\d{6}\\.${item.ext}$`),
    )
    const buffer = await readFile(await download.path() as string)
    expect(buffer.subarray(0, item.header.length / 2).toString('hex')).toBe(item.header)
    const size = imageSize(item.value, buffer)
    expect(size.width, `${item.value} default 2x width`).toBe(780)
    expect(size.height, `${item.value} default screen height`).toBe(1688)
    await expect(page.locator('[data-testid="wb-export-result"] img')).toBeVisible()
  }

  // 高级选项中可切 1× / 3× 与整页长图；导出面板不暴露这些低频控件。
  await openAdvanced(page)
  await expect(page.locator('[data-testid="wb-export-fullpage-advanced"]')).not.toBeChecked()
  await page.locator('[data-testid="wb-export-ratio-advanced"]').selectOption('3')
  await page.locator('[data-testid="wb-tab-export"]').click()
  await expect(page.locator('[data-testid="wb-export-panel"]')).toContainText('3×')
  await expect(page.locator('[data-testid="wb-export-output-size"]')).toHaveText('1170 × 2532 px')
  await page.locator('[data-testid="wb-export-format"]').selectOption('png')
  let downloadPromise = page.waitForEvent('download', { timeout: 45_000 })
  await page.locator('[data-testid="wb-export-download"]').click()
  let download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^henau-leave-apply-390x844@3x-\d{8}-\d{6}\.png$/)
  let size = pngSize(await readFile(await download.path() as string))
  expect(size.width).toBe(1170)
  expect(size.height).toBe(2532)

  await page.locator('[data-testid="wb-tab-content"]').click()
  await page.locator('[data-testid="wb-export-fullpage-advanced"]').check()
  await page.locator('[data-testid="wb-tab-export"]').click()
  await expect(page.locator('[data-testid="wb-export-output-size"]')).toContainText('≥2532 px')
  downloadPromise = page.waitForEvent('download', { timeout: 45_000 })
  await page.locator('[data-testid="wb-export-download"]').click()
  download = await downloadPromise
  size = pngSize(await readFile(await download.path() as string))
  expect(size.width).toBe(1170)
  expect(size.height).toBeGreaterThanOrEqual(2532)
  expect(errors).toEqual([])
})

test('截图导出遵循当前手机预览滚动位置并保持滚动条不变', async ({ page }) => {
  test.setTimeout(120_000)
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1360, height: 960 })
  await page.goto('/records')
  await page.locator('[data-testid="record-header"]').first().click()
  await expect(page.locator('[data-testid="record-detail"]').first()).toBeVisible()
  await page.locator('[data-testid="wb-tab-export"]').click()
  await page.locator('[data-testid="wb-export-format"]').selectOption('png')

  const scroller = page.locator('.app-viewport .app-main')
  const scrollHeight = await scroller.evaluate((el) => el.scrollHeight)
  expect(scrollHeight).toBeGreaterThan(844)

  const exportPng = async (): Promise<Buffer> => {
    const downloadPromise = page.waitForEvent('download', { timeout: 45_000 })
    await page.locator('[data-testid="wb-export-download"]').click()
    const download = await downloadPromise
    return readFile(await download.path() as string)
  }

  await scroller.evaluate((el) => { el.scrollTop = 0 })
  const topPng = await exportPng()
  expect(pngSize(topPng)).toMatchObject({ width: 780, height: 1688 })

  await scroller.evaluate((el) => { el.scrollTop = 360 })
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBe(360)
  const scrolledPng = await exportPng()
  expect(pngSize(scrolledPng)).toMatchObject({ width: 780, height: 1688 })
  expect(scrolledPng.equals(topPng), '滚动后的截图内容应与顶部截图不同').toBe(false)
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBe(360)
  expect(errors).toEqual([])
})

test('侧栏“当前销假记录”可编辑并复用原版整十分钟日期弹层', async ({ page }) => {
  const errors = trackErrors(page)
  await page.setViewportSize({ width: 1360, height: 960 })
  await page.goto('/records')
  await page.locator('[data-testid="wb-tab-content"]').click()
  await openSidebarGroup(page, '当前销假记录')

  await expect(page.locator('[data-testid="wb-record-editor"]')).toHaveAttribute('open', '')
  const card = page.locator('[data-testid="record-card"]').nth(1)
  await card.locator('[data-testid="record-header"]').click()
  await expect(card.locator('[data-testid="record-detail"]')).toBeVisible()
  await page.locator('[data-testid="wb-record-select"]').selectOption('demo-2')
  await expect(page.locator('[data-testid="wb-active-student-name"]')).toHaveValue('陈同学')

  const editor = page.locator('[data-testid="wb-record-editor"]')
  await editor.locator('[data-testid="wb-active-leave-number"]').fill('337299')
  await editor.locator('[data-testid="wb-active-student-name"]').fill('编辑同学')
  await editor.locator('[data-testid="wb-active-class"]').fill('2024级软件工程1班')
  await editor.locator('[data-testid="wb-active-number"]').fill('20260001')
  await editor.locator('[data-testid="wb-active-phone"]').fill('13800000000')
  await editor.locator('[data-testid="wb-active-leave-type"]').fill('病假')
  await editor.locator('[data-testid="wb-active-reason"]').fill('侧栏修改后的销假记录缘由')
  await editor.locator('[data-testid="wb-active-approver"]').fill('编辑老师')
  await editor.locator('[data-testid="wb-active-comment"]').fill('编辑后的审批意见')

  // 提交时间也可改：打开原版整十分钟弹层，选中本月另一天并确认。
  const createdInput = editor.locator('[data-testid="wb-active-created"]')
  const createdBefore = await createdInput.inputValue()
  await createdInput.click()
  let popup = page.locator('[data-testid="laydate-popup"]')
  await expect(popup).toBeVisible()
  await popup.locator('.dtp-day:not(.is-outside):not(.is-selected):not(:disabled)').first().click()
  await popup.locator('[data-testid="laydate-confirm"]').click()
  await expect(popup).toHaveCount(0)
  await expect(createdInput).not.toHaveValue(createdBefore)

  // 暗色侧栏日期框不得被 Layui 全局白底样式串色；弹层 fixed 且限制在侧栏宽度内。
  const startInput = editor.locator('[data-testid="wb-active-start"]')
  const startBefore = await startInput.inputValue()
  await startInput.click()
  popup = page.locator('[data-testid="laydate-popup"]')
  await expect(popup).toBeVisible()
  const overlayPosition = await popup.evaluate((element) => getComputedStyle(element).position)
  const style = await popup.locator('.layui-laydate.laydate-dtp').evaluate((element) => {
    const style = getComputedStyle(element)
    const rect = element.getBoundingClientRect()
    return { background: style.backgroundColor, left: rect.left, right: rect.right }
  })
  expect(overlayPosition).toBe('fixed')
  expect(style.background).toBe('rgb(45, 49, 50)')
  expect(style.left).toBeGreaterThanOrEqual(0)
  expect(style.right).toBeLessThanOrEqual(380)
  await expect(popup.locator('.dtp-options--minutes .dtp-option')).toHaveText(['00', '10', '20', '30', '40', '50'])
  await popup.locator('.dtp-day:not(.is-outside):not(.is-selected):not(:disabled)').first().click()
  await popup.locator('[data-testid="laydate-confirm"]').click()
  await expect(startInput).not.toHaveValue(startBefore)
  await expect(startInput).not.toHaveCSS('background-color', 'rgb(255, 255, 255)')

  // 证明：可切换上传/未上传状态并填写文件名，卡片随编辑即时更新。
  await editor.locator('[data-testid="wb-active-evidence-status"]').selectOption('required')
  await expect(page.locator('[data-testid="record-card"]').nth(1).locator('[data-testid="record-proof-status"]')).toHaveText('需要但还未上传')
  await editor.locator('[data-testid="wb-active-evidence-status"]').selectOption('uploaded')
  await editor.locator('[data-testid="wb-active-evidence-name"]').fill('侧栏证明.png')
  await expect(page.locator('[data-testid="record-card"]').nth(1).locator('[data-testid="record-proof-link"]')).toHaveText('侧栏证明.png')

  // 状态徽标改为逾期已销假，并补上销假时间。
  await editor.locator('[data-testid="wb-active-status"]').selectOption('6')
  await expect(page.locator('[data-testid="record-card"]').nth(1).locator('[data-testid="record-status-badge"]')).toHaveText('逾期已销假')
  const reportInput = editor.locator('[data-testid="wb-active-report-time"]')
  await reportInput.click()
  popup = page.locator('[data-testid="laydate-popup"]')
  await popup.locator('.dtp-day:not(.is-outside):not(.is-selected):not(:disabled)').first().click()
  await popup.locator('.dtp-options--hours .dtp-option:not(:disabled):not(.is-selected)').first().click()
  await popup.locator('.dtp-options--minutes .dtp-option:not(:disabled):not(.is-selected)').first().click()
  await popup.locator('[data-testid="laydate-confirm"]').click()
  await expect(page.locator('[data-testid="record-card"]').nth(1).locator('[data-testid="record-report-time"]')).toBeVisible()

  await expect(card.locator('[data-testid="record-leave-number"]')).toHaveText('No.337299')
  await expect(card.locator('[data-testid="record-student-class"]')).toHaveText('2024级软件工程1班')
  await expect(card.locator('[data-testid="record-student-number"]')).toHaveText('20260001')
  await expect(card.locator('[data-testid="record-student-phone"]')).toHaveText('13800000000')
  await expect(card.locator('[data-testid="record-reason"]')).toHaveText('侧栏修改后的销假记录缘由')
  await expect(card.locator('[data-testid="record-approver-name"]')).toHaveText('编辑老师')
  await expect(card.locator('[data-testid="record-approval-comment"]')).toHaveText('编辑后的审批意见')
  await expect(card.locator('[data-testid="record-actions"]')).toHaveCount(0)
  expect(errors).toEqual([])
})
