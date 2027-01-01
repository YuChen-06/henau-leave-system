#!/usr/bin/env node
/**
 * 提交前隐私门禁（零依赖）。
 * 扫描所有已跟踪、未跟踪但未忽略，以及已暂存的文件：
 *  1. 不得出现 Cookie / Token / Session / 数据库 / 日志 / 临时脚本等敏感文件名；
 *  2. 媒体文件默认禁止入库，仅放行合成测试夹具；
 *  3. 源码与配置不得包含真实凭证、身份证号、手机号或外联请求。
 * 用法：npm run scan:privacy
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname } from 'node:path'

const TEXT_EXT = new Set([
  '', '.md', '.txt', '.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.jsonc', '.vue', '.css',
  '.html', '.yml', '.yaml', '.toml', '.sh', '.py', '.xml', '.svg',
])
const DOC_EXT = new Set(['.md', '.txt'])
const ALLOWED_MEDIA = new Set([
  'tests/e2e/fixtures/proof.png',
  'docs/screenshots/workbench-dark-apply.png',
  'docs/screenshots/workbench-light-records.png',
  'docs/screenshots/mobile-fullscreen-records.png',
  'docs/screenshots/mobile-editor-drawer.png',
])
const DUMMY_PHONES = new Set(['13800000000', '13900000000', '13800138000'])
const SKIP_CONTENT = new Set(['package-lock.json'])

const SENSITIVE_PATH = [
  /(^|\/)\.env(\.|$)/i,
  /(^|\/)\.dev\.vars/i,
  /(^|\/)\.wrangler(\/|$)/i,
  /(^|\/)[^/]*(cookie|token|session|phpsessid|secret|credential)[^/]*$/i,
  /\.(db|sqlite3?|db-wal|db-shm|log|har|pcap|pcapng|tmp|bak|orig|rej|swp)$/i,
  /(^|\/)\.tmp-/i,
]
const MEDIA_EXT = /\.(png|jpe?g|gif|bmp|webp|ico|pdf|zip|tar|gz|tgz|docx|xlsx)$/i
const SECRET_PATTERNS = [
  ['Cookie/PHPSESSID 赋值', /(?:PHPSESSID|JSESSIONID|SESSIONID)\s*[=:]\s*["']?[A-Za-z0-9]{8,}/i],
  ['Set-Cookie 响应头', /Set-Cookie\s*:/i],
  ['Bearer 令牌', /Authorization["']?\s*[:=]\s*["']?Bearer\s+[A-Za-z0-9._-]{12,}/i],
  ['私钥块', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['云厂商 AccessKey', /AKIA[0-9A-Z]{16}/],
  ['Cloudflare API Token 赋值', /\bCLOUDFLARE_(?:API_)?TOKEN\s*[:=]\s*["']?[A-Za-z0-9_-]{20,}/i],
  ['Cloudflare 账户/区域 ID', /\b(?:account_id|zone_id|ACCOUNT_ID|ZONE_ID)\s*[:=]\s*["'][0-9a-f]{32}["']/i],
  ['硬编码长凭证', /(?:cookie|token|session|secret|password|passwd)\s*[:=]\s*["'][A-Za-z0-9_\-.]{24,}["']/i],
]
const ID_CARD = /(?<![0-9A-Za-z])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[0-9Xx](?![0-9A-Za-z])/g
const MOBILE = /(?<!\d)1[3-9]\d{9}(?!\d)/g
const OUTBOUND = [
  ['fetch 请求', /\bfetch\s*\(/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['sendBeacon', /\bsendBeacon\s*\(/],
  ['WebSocket', /\bnew\s+WebSocket\s*\(/],
  ['外部链接', /https?:\/\/(?!localhost\b|127\.0\.0\.1\b|www\.w3\.org\b)[^\s"')]+/i],
]

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    .split('\0')
    .filter(Boolean)
}

const issues = []
const fail = (file, reason, line) => issues.push(`${file}${line ? `:${line}` : ''} — ${reason}`)

let candidates = []
try {
  candidates = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard'])
} catch {
  console.error('privacy-scan: 无法执行 git ls-files，请在仓库根目录运行。')
  process.exit(2)
}
const staged = new Set(
  git(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR']),
)
const all = [...new Set([...candidates, ...staged])].filter((f) => existsSync(f) && !statSync(f).isDirectory())

for (const file of all) {
  if (SENSITIVE_PATH.some((re) => re.test(file))) {
    fail(file, '敏感文件名（Cookie/Token/Session/数据库/日志/临时文件）不得入库')
    continue
  }
  if (MEDIA_EXT.test(file) && !ALLOWED_MEDIA.has(file)) {
    fail(file, '二进制/图片/压缩包默认禁止入库')
    continue
  }
  const ext = extname(file).toLowerCase()
  if (!TEXT_EXT.has(ext) || SKIP_CONTENT.has(file)) continue
  let content
  try {
    content = readFileSync(file, 'utf8')
  } catch {
    fail(file, '无法读取，疑似二进制文件')
    continue
  }
  const lines = content.split(/\r?\n/)
  const isDoc = DOC_EXT.has(ext)
  for (let i = 0; i < lines.length; i += 1) {
    const text = lines[i]
    if (!isDoc) {
      for (const [label, re] of SECRET_PATTERNS) {
        if (re.test(text)) fail(file, `疑似真实凭证：${label}`, i + 1)
      }
    }
    for (const match of text.matchAll(ID_CARD)) {
      if (!/^0+$/.test(match[0].slice(-4))) fail(file, '疑似身份证号', i + 1)
    }
    for (const match of text.matchAll(MOBILE)) {
      if (!DUMMY_PHONES.has(match[0])) fail(file, '疑似真实手机号（仅允许 README 中声明的虚构占位号码）', i + 1)
    }
  }
  if (file.startsWith('src/') && !file.endsWith('.css')) {
    for (let i = 0; i < lines.length; i += 1) {
      for (const [label, re] of OUTBOUND) {
        if (re.test(lines[i])) fail(file, `纯本地模式禁止外联：${label}`, i + 1)
      }
    }
  }
}

if (issues.length > 0) {
  console.error(`privacy-scan: 发现 ${issues.length} 项问题（拒绝入库）：`)
  for (const issue of issues) console.error(`  - ${issue}`)
  console.error('请移除敏感文件或替换为虚构数据后重试。')
  process.exit(1)
}
console.log(`privacy-scan: 通过（检查 ${all.length} 个文件：禁止敏感文件名/媒体/凭证/身份证/真实手机号；src 无外联）。`)
