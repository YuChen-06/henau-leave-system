#!/usr/bin/env node
/**
 * 离线单文件烟测：以 file:// 打开 dist-single/index.html，
 * 验证无外联请求、无控制台错误、hash 路由切换与刷新后子页面仍可直达。
 */
import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'

const entry = resolve('dist-single/index.html')
if (!existsSync(entry)) {
  console.error('未找到 dist-single/index.html，请先运行 npm run build:singlefile')
  process.exit(2)
}

const chrome = process.env.PLAYWRIGHT_CHROME_PATH || (existsSync('/usr/bin/google-chrome-stable') ? '/usr/bin/google-chrome-stable' : undefined)
const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
const external = []
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
page.on('pageerror', (error) => errors.push(error.message))
page.on('request', (request) => {
  const url = request.url()
  if (!/^(file|data|blob):/.test(url)) external.push(url)
})

try {
  await page.goto(pathToFileURL(entry).href)
  await page.locator('#submit').waitFor()
  const title = await page.title()
  await page.locator('.app-classic-nav a').filter({ hasText: '销假' }).click()
  await page.locator('[data-testid="records-page"]').waitFor()
  const cards = await page.locator('[data-testid="record-card"]').count()
  await page.reload()
  await page.locator('[data-testid="records-page"]').waitFor()
  const hash = new URL(page.url()).hash
  if (title !== 'HENAU LeaveSystem' || hash !== '#/records' || cards !== 4) {
    throw new Error(`断言失败：title=${title} hash=${hash} cards=${cards}`)
  }
  if (errors.length > 0) throw new Error(`控制台报错：${errors.join(' | ')}`)
  if (external.length > 0) throw new Error(`离线单文件出现外联请求：${external.join(' | ')}`)
  console.log(`verify-singlefile: 通过（${(statSync(entry).size / 1024).toFixed(1)} KiB，file:// 直达、#/records 刷新可恢复、0 外联、0 报错）`)
} finally {
  await browser.close()
}
