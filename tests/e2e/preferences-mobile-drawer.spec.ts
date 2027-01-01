import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { assertNoHorizontalOverflow, onlyInternalText, openSidebarGroup, trackErrors } from './helpers'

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
  if (chunk === 'VP8X') return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) }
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

async function downloadSize(page: Page, format: 'png' | 'jpeg' | 'webp'): Promise<{ width: number; height: number; name: string }> {
  const downloadPromise = page.waitForEvent('download')
  await page.locator('[data-testid="wb-export-download"]').click()
  const download = await downloadPromise
  const path = await download.path()
  const buffer = await readFile(path as string)
  return { ...imageSize(format, buffer), name: download.suggestedFilename() }
}

async function mobileDownloadSize(
  page: Page,
  format: 'png' | 'jpeg' | 'webp',
): Promise<{ width: number; height: number; name: string }> {
  await page.locator('[data-testid="wb-export-download"]').click()
  await expect(page.locator('[data-testid="mobile-editor-drawer"]')).toHaveCount(0)
  const sheet = page.locator('[data-testid="image-save-sheet"]')
  await expect(sheet).toBeVisible()
  await expect(page.locator('.toast-region--workbench')).toContainText('截图已生成')
  await expect(sheet.locator('img')).toHaveJSProperty('complete', true)
  const downloadPromise = page.waitForEvent('download')
  await page.locator('[data-testid="save-sheet-download"]').click()
  const download = await downloadPromise
  const path = await download.path()
  const buffer = await readFile(path as string)
  await expect(sheet).toContainText('已触发保存')
  await page.locator('[data-testid="save-sheet-close"]').click()
  await expect(sheet).toHaveCount(0)
  return { ...imageSize(format, buffer), name: download.suggestedFilename() }
}

async function evidenceBlobCount(page: Page): Promise<number> {
  return await page.evaluate<number>(
    () =>
      new Promise<number>((resolve, reject) => {
        const request = indexedDB.open('henau-leave-evidence', 1)
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('files')) {
            resolve(0)
            return
          }
          const countRequest = db.transaction('files', 'readonly').objectStore('files').count()
          countRequest.onsuccess = () => resolve(countRequest.result)
          countRequest.onerror = () => reject(countRequest.error)
        }
      }),
  )
}

async function openMobileDrawer(page: Page, viewport: { width: number; height: number } = { width: 390, height: 844 }): Promise<void> {
  await page.setViewportSize(viewport)
  await page.goto('/apply')
  await expect(page.locator('[data-testid="workbench-fullscreen"]')).toBeVisible()
  await expect(page.locator('[data-testid="workbench-desktop"]')).toHaveCount(0)
  await page.locator('[data-testid="header-profile"]').click()
  await expect(page.locator('[data-testid="mobile-editor-drawer"]')).toBeVisible()
}

test.describe('桌面端持久化、Cookie 兜底与彻底清除', () => {
  test('主题/姓名/机型/格式/记录展开跨刷新恢复，Cookie 属性正确，localStorage 清空后 Cookie 兜底', async ({ page, context }) => {
    const errors = trackErrors(page)
    await page.setViewportSize({ width: 1360, height: 960 })
    await page.goto('/apply')

    await page.locator('[data-testid="wb-theme-light"]').click()
    await page.locator('[data-testid="wb-account-name"]').fill('缓存同学')
    await page.locator('#leave_comment').fill('刷新后仍应保留的请假缘由')
    await page.locator('[data-testid="wb-tab-devices"]').click()
    await page.locator('[data-testid="preset-iphone-402"]').click()
    await page.locator('[data-testid="wb-tab-export"]').click()
    await page.locator('[data-testid="wb-export-format"]').selectOption('webp')
    await page.goto('/records')
    await page.locator('[data-testid="record-card"] [data-testid="record-header"]').first().click()
    await expect(page.locator('[data-testid="record-detail"]').first()).toBeVisible()

    const cookies = await context.cookies()
    const expected = { henau_pref_theme: 'light', henau_pref_device: 'iphone-402', henau_pref_export: 'webp' }
    const now = Date.now() / 1000
    for (const [name, value] of Object.entries(expected)) {
      const cookie = cookies.find((item) => item.name === name)
      expect(cookie, name).toBeDefined()
      expect(cookie?.value, name).toBe(value)
      expect(cookie?.path, name).toBe('/')
      expect(cookie?.sameSite, name).toBe('Lax')
      expect(cookie?.httpOnly, name).toBe(false)
      expect(cookie?.expires ?? 0, name).toBeGreaterThan(now + 31_000_000)
    }

    const state = await page.evaluate(() => JSON.parse(localStorage.getItem('henau-leave:v1:state') ?? 'null'))
    expect(state.theme).toBe('light')
    expect(state.account.displayName).toBe('缓存同学')
    expect(state.applyDraft.name).toBe('缓存同学')
    expect(state.applyDraft.reason).toBe('刷新后仍应保留的请假缘由')
    const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('henau-leave:v1:preferences') ?? 'null'))
    expect(prefs).toMatchObject({ devicePresetId: 'iphone-402', exportFormat: 'webp', exportRatio: 2, exportFullPage: false })
    expect(prefs.expandedRecordIds).toHaveLength(1)

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.locator('[data-testid="current-size"]')).toContainText('402 × 874 px')
    await expect(page.locator('[data-testid="record-detail"]').first()).toBeVisible()

    await page.goto('/apply')
    await expect(page.locator('#stu_name')).toHaveValue('缓存同学')
    await expect(page.locator('#leave_comment')).toHaveValue('刷新后仍应保留的请假缘由')
    await expect(page.locator('[data-testid="current-size"]')).toContainText('402 × 874 px')
    await page.locator('[data-testid="wb-tab-export"]').click()
    await expect(page.locator('[data-testid="wb-export-format"]')).toHaveValue('webp')

    // 模拟浏览器只清理 localStorage：三个非敏感偏好 Cookie 仍可用，并在启动时回填偏好 localStorage。
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await expect(page.locator('[data-testid="current-size"]')).toContainText('402 × 874 px')
    await expect(page.locator('[data-testid="wb-theme-light"]')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('[data-testid="wb-tab-export"]').click()
    await expect(page.locator('[data-testid="wb-export-format"]')).toHaveValue('webp')
    const backfilled = await page.evaluate(() => JSON.parse(localStorage.getItem('henau-leave:v1:preferences') ?? 'null'))
    expect(backfilled).toMatchObject({ devicePresetId: 'iphone-402', exportFormat: 'webp' })
    const restoredTheme = await page.evaluate(() => document.documentElement.dataset.theme)
    expect(restoredTheme).toBe('light')
    expect(errors).toEqual([])
  })

  test('高级选项“恢复默认并清除本机缓存”同步清空 localStorage、IndexedDB 证明原图与偏好 Cookie', async ({ page, context }) => {
    const errors = trackErrors(page)
    await page.setViewportSize({ width: 1360, height: 960 })
    await page.goto('/apply')
    await page.locator('[data-testid="evidence-input"]').setInputFiles('tests/e2e/fixtures/proof.png')
    await expect(page.locator('[data-testid="evidence-file"]')).toBeVisible()
    await expect.poll(() => evidenceBlobCount(page)).toBeGreaterThan(0)
    await page.locator('[data-testid="wb-theme-light"]').click()
    await page.locator('[data-testid="wb-account-name"]').fill('待清理同学')
    await page.locator('[data-testid="wb-tab-devices"]').click()
    await page.locator('[data-testid="preset-iphone-393"]').click()
    await page.locator('[data-testid="wb-tab-export"]').click()
    await page.locator('[data-testid="wb-export-format"]').selectOption('jpeg')
    await page.locator('[data-testid="wb-tab-content"]').click()
    await openSidebarGroup(page, '高级选项')
    await page.locator('[data-testid="wb-reset-data"]').click()
    await page.getByRole('button', { name: '恢复默认', exact: true }).click()
    await expect(page.locator('.toast-region--workbench')).toContainText('已恢复默认并清除本机缓存')

    await expect(page.locator('#stu_name')).toHaveValue('陈同学')
    await expect(page.locator('#upload_button')).toBeVisible()
    await expect(page.locator('[data-testid="evidence-input"]')).toHaveCount(1)
    await expect(page.locator('[data-testid="evidence-file"]')).toHaveCount(0)
    await expect.poll(() => evidenceBlobCount(page)).toBe(0)
    const leftovers = await page.evaluate(() => ({
      state: localStorage.getItem('henau-leave:v1:state'),
      prefs: localStorage.getItem('henau-leave:v1:preferences'),
      cookies: document.cookie,
    }))
    expect(leftovers).toEqual({ state: null, prefs: null, cookies: '' })
    expect((await context.cookies()).map((item) => item.name)).not.toEqual(
      expect.arrayContaining(['henau_pref_theme', 'henau_pref_device', 'henau_pref_export']),
    )
    await page.locator('[data-testid="wb-tab-devices"]').click()
    await expect(page.locator('[data-testid="current-size"]')).toContainText('390 × 844 px')
    await page.locator('[data-testid="wb-tab-export"]').click()
    await expect(page.locator('[data-testid="wb-export-format"]')).toHaveValue('png')

    // 清理后继续编辑必须恢复持久化能力，而不是被重置标记卡死。
    await page.locator('[data-testid="wb-tab-content"]').click()
    await page.locator('[data-testid="wb-account-name"]').fill('新同学')
    await page.reload()
    await expect(page.locator('#stu_name')).toHaveValue('新同学')
    expect(errors).toEqual([])
  })
})

test.describe('手机全屏模式：右上角头像打开编辑抽屉', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('无壳全屏、无多余悬浮按钮，头像打开抽屉并实时双向编辑、关闭后同步且刷新保留', async ({ page }) => {
    const errors = trackErrors(page)
    await openMobileDrawer(page)
    await expect(page.locator('[data-testid="evidences"]')).toHaveCount(0)
    await expect(page.locator('body > button')).toHaveCount(0)
    await expect(page.locator('.med-close')).toBeFocused()
    const before = await page.locator('[data-testid="app-viewport"]').boundingBox()
    expect(before?.width).toBe(390)
    expect(before?.height).toBe(844)

    await page.locator('[data-testid="wb-account-name"]').fill('移动同学')
    await expect(page.locator('#stu_name')).toHaveValue('移动同学')
    await expect(page.locator('.nav-avatar')).toContainText('移')
    await page.locator('[data-testid="mobile-theme-light"]').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.locator('[data-testid="mobile-editor-pane-export"]')).toBeHidden()
    await expect(page.locator('[data-testid="wb-export-format"]')).toBeHidden()

    // 抽屉内切到“截图导出”同样共用同一份偏好与面板。
    await page.locator('[data-testid="mobile-editor-tab-export"]').click()
    await expect(page.locator('[data-testid="wb-export-panel"]')).toBeVisible()
    await page.locator('[data-testid="mobile-editor-tab-content"]').click()
    const editor = page.locator('[data-testid="wb-record-editor"] summary')
    await editor.click()
    await page.locator('[data-testid="wb-active-reason"]').fill('手机抽屉里改好的请假缘由')

    await page.keyboard.press('Escape')
    await expect(page.locator('[data-testid="mobile-editor-drawer"]')).toHaveCount(0)
    await expect(page.locator('#stu_name')).toHaveValue('移动同学')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    expect(onlyInternalText(await page.locator('[data-testid="app-viewport"]').innerText())).toBe(true)

    // 手机预览直接改名也在再次打开抽屉时同步。
    await page.locator('#stu_name').fill('手机同学')
    await expect(page.locator('.nav-avatar')).toContainText('手')
    await page.locator('[data-testid="header-profile"]').click()
    await expect(page.locator('[data-testid="wb-account-name"]')).toHaveValue('手机同学')
    await page.locator('[data-testid="mobile-editor-close"]').click()
    await expect(page.locator('[data-testid="mobile-editor-drawer"]')).toHaveCount(0)

    await page.goto('/records')
    await page.locator('[data-testid="record-card"] [data-testid="record-header"]').first().click()
    await expect(page.locator('[data-testid="record-detail"]').first()).toBeVisible()
    await expect(page.locator('[data-testid="record-detail"]').first()).toContainText('手机抽屉里改好的请假缘由')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.locator('[data-testid="record-detail"]').first()).toBeVisible()
    await expect(page.locator('[data-testid="record-detail"]').first()).toContainText('手机抽屉里改好的请假缘由')
    expect(errors).toEqual([])
  })

  test('320 / 360 / 390 / 430 宽抽屉与内容不横向溢出，遮罩关闭正常', async ({ page }) => {
    const errors = trackErrors(page)
    for (const viewport of [
      { width: 320, height: 568 },
      { width: 360, height: 800 },
      { width: 390, height: 844 },
      { width: 430, height: 932 },
    ]) {
      await openMobileDrawer(page, viewport)
      await page.locator('[data-testid="wb-record-editor"] summary').click()
      await expect(page.locator('[data-testid="wb-record-editor"]')).toHaveAttribute('open', '')
      const fields = await page.evaluate(() => {
        const panel = document.querySelector<HTMLElement>('[data-testid="mobile-editor-drawer"]')!
        const body = panel.querySelector<HTMLElement>('.med-body')!
        const panelRect = panel.getBoundingClientRect()
        const visible = (el: Element): boolean => {
          const rect = el.getBoundingClientRect()
          return rect.width > 0 && rect.height > 0
        }
        const grids = Array.from(body.querySelectorAll<HTMLElement>('.wbx-grid-2')).filter(visible)
        const overlaps: string[] = []
        const outside: string[] = []
        const boxes: Array<{ name: string; left: number; right: number; top: number; bottom: number }> = []
        let contentBox = true
        for (const grid of grids) {
          const gridRect = grid.getBoundingClientRect()
          const items = Array.from(grid.children).filter(visible).map((field) => ({
            name: field.querySelector<HTMLElement>('input, select, textarea, .datetime-input')?.dataset.testid ?? field.textContent?.trim().slice(0, 12) ?? '',
            fieldRect: field.getBoundingClientRect(),
          }))
          for (const item of items) {
            boxes.push({ name: item.name, ...item.fieldRect.toJSON() })
            const control = body.querySelector<HTMLElement>(`[data-testid="${CSS.escape(item.name)}"]`)
            if (control) {
              const rect = control.getBoundingClientRect()
              if (getComputedStyle(control).boxSizing !== 'border-box') contentBox = false
              if (rect.left < gridRect.left - 0.5 || rect.right > gridRect.right + 0.5 || rect.right > panelRect.right + 0.5 || rect.left < panelRect.left - 0.5) {
                outside.push(`${item.name}:${rect.left.toFixed(1)}-${rect.right.toFixed(1)}`)
              }
            }
          }
        }
        for (let i = 0; i < boxes.length; i += 1) {
          for (let j = i + 1; j < boxes.length; j += 1) {
            const a = boxes[i]
            const b = boxes[j]
            if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) {
              overlaps.push(`${a.name}×${b.name}`)
            }
          }
        }
        return {
          overlaps,
          outside,
          contentBox,
          columns: [...new Set(grids.map((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length))],
          checked: boxes.length,
        }
      })
      expect(fields.overlaps, `${viewport.width}px 字段重叠`).toEqual([])
      expect(fields.outside, `${viewport.width}px 控件超出网格/抽屉`).toEqual([])
      expect(fields.contentBox, `${viewport.width}px 控件应为 border-box`).toBe(true)
      expect(fields.checked, `${viewport.width}px 应检查到字段`).toBeGreaterThan(10)
      expect(fields.columns, `${viewport.width}px 网格列数`).toEqual([viewport.width === 320 ? 1 : 2])
      const metrics = await page.evaluate(() => {
        const panel = document.querySelector<HTMLElement>('[data-testid="mobile-editor-drawer"]')
        const body = panel?.querySelector<HTMLElement>('.med-body')
        const tools = panel?.querySelector<HTMLElement>('.med-tools')
        return {
          panelClient: panel?.clientWidth ?? 0,
          panelScroll: panel?.scrollWidth ?? 0,
          bodyClient: body?.clientWidth ?? 0,
          bodyScroll: body?.scrollWidth ?? 0,
          toolsClient: tools?.clientWidth ?? 0,
          toolsScroll: tools?.scrollWidth ?? 0,
        }
      })
      expect(metrics.panelScroll, `${viewport.width}px panel`).toBeLessThanOrEqual(metrics.panelClient)
      expect(metrics.bodyScroll, `${viewport.width}px body`).toBeLessThanOrEqual(metrics.bodyClient)
      expect(metrics.toolsScroll, `${viewport.width}px tools`).toBeLessThanOrEqual(metrics.toolsClient)

      await page.locator('[data-testid="mobile-editor-tab-export"]').click()
      const exportMetrics = await page.locator('.med-body').evaluate((el) => ({ client: el.clientWidth, scroll: el.scrollWidth }))
      expect(exportMetrics.scroll, `${viewport.width}px export`).toBeLessThanOrEqual(exportMetrics.client)
      await page.locator('[data-testid="mobile-editor-tab-content"]').click()
      await assertNoHorizontalOverflow(page, `${viewport.width}x${viewport.height}`)
      if (viewport.width >= 430) {
        await page.locator('[data-testid="mobile-editor-backdrop"]').click({ position: { x: 4, y: 4 } })
      } else {
        // 窄于抽屉最小宽度时抽屉全屏铺满，没有可误触的遮罩区域，由关闭按钮退出。
        await page.locator('[data-testid="mobile-editor-close"]').click()
      }
      await expect(page.locator('[data-testid="mobile-editor-drawer"]')).toHaveCount(0)
    }
    expect(errors).toEqual([])
  })

  test('抽屉内导出 PNG / JPEG / WebP：无 Web Share 时走图片保存面板，2× 像素正确、滚动位置保留', async ({ page }) => {
    const errors = trackErrors(page)
    // 模拟微信/旧版 WebView 等没有 Web Share 的移动浏览器。
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true })
    })
    await openMobileDrawer(page, { width: 390, height: 844 })
    await page.locator('[data-testid="mobile-editor-close"]').click()
    await page.goto('/records')
    await page.locator('[data-testid="record-card"] [data-testid="record-header"]').first().click()
    await expect(page.locator('[data-testid="record-detail"]').first()).toBeVisible()
    await page.locator('.app-main').evaluate((el) => {
      el.scrollTop = 180
    })
    const scrollBefore = await page.locator('.app-main').evaluate((el) => el.scrollTop)
    expect(scrollBefore).toBeGreaterThan(100)

    await page.locator('[data-testid="header-profile"]').click()
    await expect(page.locator('[data-testid="mobile-editor-drawer"]')).toBeVisible()
    await page.locator('[data-testid="mobile-editor-tab-export"]').click()
    await page.locator('[data-testid="wb-export-format"]').selectOption('png')
    const png = await mobileDownloadSize(page, 'png')
    expect(png.name).toMatch(/^henau-leave-records-390x844@2x-.*\.png$/)
    expect(png).toMatchObject({ width: 780, height: 1688 })
    await expect(page.locator('.app-main')).toHaveJSProperty('scrollTop', scrollBefore)
    // 保存面板关闭后，不应有调试文字进入手机预览内容。
    await expect(page.locator('[data-testid="app-viewport"]')).not.toContainText('保存截图')

    for (const format of ['jpeg', 'webp'] as const) {
      await page.locator('[data-testid="header-profile"]').click()
      await page.locator('[data-testid="mobile-editor-tab-export"]').click()
      await page.locator('[data-testid="wb-export-format"]').selectOption(format)
      const shot = await mobileDownloadSize(page, format)
      expect(shot.width, format).toBe(780)
      expect(shot.height, format).toBe(1688)
      expect(shot.name).toMatch(new RegExp(`^henau-leave-records-390x844@2x-.*\\.${format === 'jpeg' ? 'jpg' : format}$`))
    }
    expect(errors).toEqual([])
  })

  test('销假红点默认隐藏，抽屉高级选项开启后跨刷新保留并可再次关闭', async ({ page }) => {
    const errors = trackErrors(page)
    await openMobileDrawer(page, { width: 390, height: 844 })
    await expect(page.locator('[data-testid="nav-records-dot"]')).toHaveCount(0)
    await page.locator('[data-testid="wb-advanced"] summary').click()
    const toggle = page.locator('[data-testid="wb-show-records-dot-advanced"]')
    await expect(toggle).not.toBeChecked()
    await toggle.check()
    await expect(page.locator('[data-testid="nav-records-dot"]')).toHaveCount(1)
    await page.locator('[data-testid="mobile-editor-close"]').click()
    await expect(page.locator('[data-testid="nav-records-dot"]')).toBeVisible()
    await page.reload()
    await expect(page.locator('[data-testid="nav-records-dot"]')).toBeVisible()
    await page.locator('[data-testid="header-profile"]').click()
    await page.locator('[data-testid="wb-advanced"] summary').click()
    await expect(page.locator('[data-testid="wb-show-records-dot-advanced"]')).toBeChecked()
    await page.locator('[data-testid="wb-show-records-dot-advanced"]').uncheck()
    await expect(page.locator('[data-testid="nav-records-dot"]')).toHaveCount(0)
    await page.locator('[data-testid="mobile-editor-close"]').click()
    await page.reload()
    await expect(page.locator('[data-testid="nav-records-dot"]')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('支持 Web Share Level 2 的移动浏览器：调用 navigator.share 发送当前截图文件并提示系统保存', async ({ page }) => {
    const errors = trackErrors(page)
    await page.addInitScript(() => {
      ;(window as unknown as { __sharedFiles: Array<{ name: string; type: string; size: number }> }).__sharedFiles = []
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })
      Object.defineProperty(navigator, 'share', {
        value: async (data: ShareData) => {
          ;(window as unknown as { __sharedFiles: Array<{ name: string; type: string; size: number }> }).__sharedFiles = (data.files ?? []).map((file) => ({
            name: file.name,
            type: file.type,
            size: file.size,
          }))
        },
        configurable: true,
      })
    })
    await openMobileDrawer(page, { width: 390, height: 844 })
    await page.locator('[data-testid="mobile-editor-tab-export"]').click()
    await page.locator('[data-testid="wb-export-format"]').selectOption('png')
    await page.locator('[data-testid="wb-export-download"]').click()
    await expect(page.locator('[data-testid="mobile-editor-drawer"]')).toHaveCount(0)
    await expect(page.locator('.toast-region--workbench')).toContainText('请在系统面板选择保存或分享')
    await expect(page.locator('[data-testid="image-save-sheet"]')).toHaveCount(0)
    const shared = await page.evaluate(
      () => (window as unknown as { __sharedFiles: Array<{ name: string; type: string; size: number }> }).__sharedFiles,
    )
    expect(shared).toHaveLength(1)
    expect(shared[0].name).toMatch(/^henau-leave-apply-390x844@2x-.*\.png$/)
    expect(shared[0].type).toBe('image/png')
    expect(shared[0].size).toBeGreaterThan(10_000)
    expect(errors).toEqual([])
  })
})

test.describe('默认示例数据与销假红点偏好', () => {
  test('默认审批意见统一、脱敏班级与红点开关在侧栏持久化', async ({ page }) => {
    const errors = trackErrors(page)
    await page.setViewportSize({ width: 1360, height: 960 })
    await page.goto('/apply')
    await expect(page.locator('[data-testid="nav-records-dot"]')).toHaveCount(0)
    await page.locator('[data-testid="wb-record-editor"] summary').click()
    const status = page.locator('[data-testid="wb-active-status"]')
    const comment = page.locator('[data-testid="wb-active-comment"]')
    const approved = page.locator('[data-testid="wb-active-approved"]')
    await expect(comment).toHaveValue('已同意')
    await expect(approved).toBeChecked()

    await status.selectOption('0')
    await expect(comment).toHaveValue('待审批')
    await expect(approved).not.toBeChecked()
    await status.selectOption('8')
    await expect(comment).toHaveValue('已同意')
    await expect(approved).toBeChecked()
    await status.selectOption('7')
    await expect(comment).toHaveValue('待审批')
    await expect(approved).not.toBeChecked()
    await status.selectOption('5')
    await expect(comment).toHaveValue('已同意')
    await expect(approved).toBeChecked()
    await comment.fill('自定义审批意见')
    await expect(comment).toHaveValue('自定义审批意见')
    await status.selectOption('4')
    await expect(comment).toHaveValue('已同意')

    await page.locator('[data-testid="wb-advanced"] summary').click()
    const toggle = page.locator('[data-testid="wb-show-records-dot-advanced"]')
    await expect(toggle).not.toBeChecked()
    await toggle.check()
    await expect(page.locator('[data-testid="nav-records-dot"]')).toBeVisible()
    await page.reload()
    await expect(page.locator('[data-testid="nav-records-dot"]')).toBeVisible()
    await page.locator('[data-testid="wb-advanced"] summary').click()
    await expect(page.locator('[data-testid="wb-show-records-dot-advanced"]')).toBeChecked()
    await page.goto('/records')
    await expect(page.locator('[data-testid="app-viewport"]')).toContainText('2026级示例专业1班')
    await expect(page.locator('[data-testid="record-detail"]').first()).toContainText('已同意')
    expect(errors).toEqual([])
  })
})
