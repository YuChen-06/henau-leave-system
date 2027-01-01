# HENAU LeaveSystem

河南农业大学本科生请假系统（LeaveSystem v1.2.1）的**纯本地、可编辑、响应式 Web 复刻**：还原请假、销假、账户设置、账户绑定四个页面与暗/浅双主题，附多机型预览工作台、所见即所得编辑和整页截图导出。不连接学校服务器，所有交互只在浏览器内完成。

> 非官方项目，与学校及系统开发方无关；校名与系统名称仅用于说明复刻对象。

## 在线访问

- **主站（Cloudflare）**：<https://leavehau.ychub.xyz>
- **镜像（GitHub Pages）**：<https://yuchen-06.github.io/henau-leave-system/>

## 预览

| 暗色工作台 · 请假 `/apply` | 浅色工作台 · 销假 `/records` | 浅色手机 · 绑定 `/bind` |
| --- | --- | --- |
| <img src="docs/screenshots/workbench-dark-apply.png" width="460" alt="暗色桌面工作台：请假页"> | <img src="docs/screenshots/workbench-light-records.png" width="460" alt="浅色桌面工作台：销假页"> | <img src="docs/screenshots/mobile-light-bind.png" width="150" alt="浅色手机视口：账户绑定页"> |

截图均来自当前仓库默认虚构数据，不含任何真实个人信息。

## 核心能力

- **四页原版界面**：Layui 2.6.0 本地样式，暗色（默认）/ 明亮 / 自动主题；60px 导航、底部 5px 激活条、Laydate 风格整 10 分钟选择器、原版状态徽标与账户页开关。
- **所见即所得**：手机预览内可直接修改姓名（同步账户与首字头像）、时间、请假类型、续假条目、批假人名称/天数说明、请假缘由与证明图片；侧栏同步编辑账户、头像（色相 / 本地上传 / 恢复首字）、横幅文案与选项列表。JSON 备份/导入、恢复默认与导出倍率收在「高级选项」。
- **证明上传**：JPG / PNG / GIF / BMP，单张 ≤ 16MB，校验 MIME 与文件头；支持进度、缩略图、删除、重传与刷新后保留，仅在本地保存。
- **销假页**：静态示例卡片展示原版外观与状态徽标，不包含真实销假业务流程。
- **多机型与截屏**：内置 8 组 iOS / Android 视口与自定义宽高；窄屏或触屏访问自动全屏无壳。一键导出纯净手机整页长图，默认 2× 高清，可选 PNG / JPEG / WebP。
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

### GitHub Pages（镜像）

`.github/workflows/deploy-pages.yml` 在推送到 `main` 时自动以 `VITE_BASE=/henau-leave-system/` 构建，为 `apply` / `records` / `account` / `bind` 生成可直接以 200 状态打开的路由入口，并复制 `index.html` 为 `404.html` 兜底；随后通过官方 Pages Actions 发布。子路径配置只影响 Pages 构建，不改变默认 `dist/` 与 Cloudflare 部署。

```bash
VITE_BASE=/henau-leave-system/ npm run build
cp dist/index.html dist/404.html
for route in apply records account bind; do mkdir -p "dist/$route" && cp dist/index.html "dist/$route/index.html"; done
VITE_BASE=/henau-leave-system/ npm run preview
```

## 纯本地与隐私边界

- **零后端、零外联**：Layui、图标与全部样式脚本随包本地分发；不保存 Cookie、Token、Session，不向学校系统或任何第三方发送数据。部署在 Cloudflare 时，边缘网络可能按 Zone 设置自动注入 Web Analytics 信标，它不来自本仓库代码或构建产物。
- **本地存储**：应用状态保存在 `localStorage['henau-leave:v1:state']`，证明原图 Blob 保存在 IndexedDB `henau-leave-evidence`，头像压缩后存入本地状态；可在「高级选项」或浏览器站点设置中清除。
- **虚构数据**：默认姓名、学号、手机号、教师与记录均为合成示例，与真实师生无关。绑定页的身份证号只做当次格式校验后即丢弃，不写入存储或导出文件。
- **脱敏门禁**：`npm run scan:privacy` 检查已跟踪及暂存文件；展示图片仅逐文件放行 `docs/screenshots/` 下三张 README 截图与合成测试 PNG。更细的页面、样式与交互对照见 `refs/`。
