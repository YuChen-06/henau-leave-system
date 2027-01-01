# HENAU LeaveSystem

河南农业大学本科生请假系统（LeaveSystem v1.2.1）的**纯本地、可编辑、响应式 Web 复刻**：还原请假、销假两页与暗/浅双主题，附多机型预览工作台、内容编辑（默认打开）和所见即所得截屏导出。不连接学校服务器，所有交互只在浏览器内完成。

> 非官方项目，与学校及系统开发方无关；校名与系统名称仅用于说明复刻对象。

## 在线访问

- **主站（Cloudflare）**：<https://leavehau.ychub.xyz>
- **GitHub Pages**：<https://yuchen-06.github.io/henau-leave-system/>

## 预览

| 暗色工作台 · 请假 `/apply` | 浅色工作台 · 销假 `/records` |
| --- | --- |
| <img src="docs/screenshots/workbench-dark-apply.png" width="620" alt="暗色桌面工作台：请假页"> | <img src="docs/screenshots/workbench-light-records.png" width="620" alt="浅色桌面工作台：销假页"> |

截图均来自当前仓库默认虚构数据，不含任何真实个人信息。

## 核心能力

- **两页原版界面**：Layui 2.6.0 本地样式，暗色（默认）/ 明亮 / 自动主题；60px 导航、底部 5px 激活条、Laydate 风格整 10 分钟选择器与原版状态徽标。
- **所见即所得**：打开侧栏默认进入「内容编辑」；手机预览内可直接修改姓名（同步账户与首字头像）、时间、请假类型、续假条目、批假人名称/天数说明、请假缘由与证明图片；侧栏同步编辑账户、头像（色相 / 本地上传 / 恢复首字）、横幅文案与选项列表。JSON 备份/导入、恢复默认与导出倍率收在「高级选项」。
- **证明上传**：JPG / PNG / GIF / BMP，单张 ≤ 16MB，校验 MIME 与文件头；支持进度、缩略图、删除、重传与刷新后保留，仅在本地保存。
- **销假页与编号**：按原版卡片展示记录，点击卡片展开完整详情，按状态提供上传证明、撤回申请、立即销假与分页；逾期未销假必须先填写原因，销假时间使用整 10 分钟选择器。新建假务编号在 `No.337300–No.339999` 内随机生成且不与现有记录重复，侧栏可手动修改；所有操作仅在本地闭环。
- **多机型与截屏**：内置 24 组主流 iOS / Android 机型预设，支持搜索、收藏、自定义宽高；窄屏或触屏访问自动全屏无壳。桌面端一键导出纯净手机截图，默认严格按所选机型的屏幕尺寸（如 `390×844`，2× 输出 `780×1688`）并保留当前滚动位置；输出 PNG / JPEG / WebP，点击后直接下载。整页长图与倍率切换收在「高级选项」，默认关闭。
- **手机端编辑与保存图像**：全屏模式下点击右上角头像打开底部编辑抽屉，可切换内容编辑、机型与截图导出；抽屉不遮挡也不进入截图。导出时优先使用 Web Share Level 2 调起系统分享面板；不支持文件分享的移动浏览器会展示带真实下载链接的图片保存面板，可点击「保存图片」或长按图片保存，避开异步生成后被拦截的程序化下载。
- **偏好持久化与清理**：主题、姓名、机型、导出格式、记录展开状态与分页保存在本机，并写入非敏感偏好 Cookie 作为 localStorage 不可用时的回退；「恢复默认并清除本机缓存」会同时清空 `localStorage`、偏好 Cookie 与 IndexedDB 证明原图并恢复默认数据。
- **纯静态分发**：默认 `dist/` 零外联、可部署到任意静态托管；`npm run build:singlefile` 另出可离线双击打开的 `dist-single/index.html`。

## 本地运行

要求 Node.js ≥ 20（已验证 v24）。

```bash
npm install
npm run dev              # http://127.0.0.1:5173
npm run build            # 根路径构建到 dist/
npm run preview          # http://127.0.0.1:4173
npm run build:singlefile # 离线单文件 dist-single/index.html
npm run test:singlefile  # 单文件构建与 file:// 烟测
```

## 验证

```bash
npm run typecheck
npm run test:unit
npm run build:singlefile && npm run test:singlefile
npm run test:e2e         # 先构建，再跑 Playwright（默认使用 /usr/bin/google-chrome-stable）
npm run scan:privacy     # 拦截凭据、真实手机号/身份证与未授权图片
```

## 部署

### Cloudflare（主站）

`wrangler.jsonc` 使用 Workers Static Assets 托管 `./dist`，SPA 回退与自定义域名 `leavehau.ychub.xyz` 均在其中声明。Wrangler 使用仓库外的本机 OAuth 登录，仓库不保存 Token、Account ID 或 Zone ID。

```bash
npm run build            # 必须是默认根路径构建
npx wrangler@4 deploy    # 发布到 https://leavehau.ychub.xyz
```

### GitHub Pages

`.github/workflows/deploy-pages.yml` 在推送到 `main` 时自动以 `VITE_BASE=/henau-leave-system/` 构建，为 `apply` / `records` 生成可直接以 200 状态打开的路由入口，并复制 `index.html` 为 `404.html` 兜底；随后通过官方 Pages Actions 发布。子路径配置只影响 Pages 构建，不改变默认 `dist/` 与 Cloudflare 部署。

```bash
VITE_BASE=/henau-leave-system/ npm run build
cp dist/index.html dist/404.html
for route in apply records; do cp dist/index.html "dist/$route.html"; done
VITE_BASE=/henau-leave-system/ npm run preview
```

## 纯本地与隐私边界

- **零后端、零外联**：Layui、图标与全部样式脚本随包本地分发；不保存学校 Cookie、Token 或 Session，不向学校系统或任何第三方发送数据。部署在 Cloudflare 时，边缘网络可能按 Zone 设置自动注入 Web Analytics 信标，它不来自本仓库代码或构建产物。
- **本地存储**：应用状态保存在 `localStorage['henau-leave:v1:state']`，工作台偏好保存在 `localStorage['henau-leave:v1:preferences']`，证明原图 Blob 保存在 IndexedDB `henau-leave-evidence`，头像压缩后存入本地状态。偏好另外写入 3 个不含账号、姓名或凭证的 Cookie（`henau_pref_theme` / `henau_pref_device` / `henau_pref_export`，`SameSite=Lax`，有效期 1 年）作为 localStorage 不可用或清空后的回退；可在「高级选项 › 恢复默认并清除本机缓存」中一并清除。
- **虚构数据**：默认姓名、学号、手机号、教师与记录均为合成示例，与真实师生无关。
- **脱敏门禁**：`npm run scan:privacy` 检查已跟踪及暂存文件；展示图片仅逐文件放行 `docs/screenshots/` 下两张 README 截图与合成测试 PNG。
