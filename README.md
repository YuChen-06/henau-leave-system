# henau-leave-system

> 河南农业大学本科生请假系统（LeaveSystem v1.2.1）的**纯本地可编辑 Web 复刻**，附桌面多机型预览工作台与纯净截屏导出。

本项目仅用于界面复刻、移动端适配研究与前端交互演示，**不连接学校服务器，也不向 `studqj.henau.edu.cn` 发送任何请求**。默认全部数据为虚构示例，页面内不出现“本地 / 演示 / 模拟”等破坏观感的字样；所有辅助功能收在桌面侧栏和 README 中。

> 非官方项目，与学校及系统开发方无关；校名、系统名称与标识仅用于说明复刻对象。

## 功能

- **四个原版页面**：请假申请 `/apply`、销假记录 `/records`、账户设置 `/account`、账户绑定 `/bind`，按上游抓取页面的 DOM 顺序、Layui 类名、色值和排版还原。
- **原版暗色（默认）/ 亮色主题**：逐项对齐 `refs/styles-and-theme.md` 的色值；顶部导航 60px、激活 tab 底部 5px `#7bc5ae` 细条、头像小三角与下拉菜单。
- **请假表单**：姓名可直接在手机预览里修改并实时同步账户与首字头像；开始/截止时间（整 10 分钟，暗色 Laydate 风格弹层）、请假类型（病假联动续假条目）、批假人（可直接选择或输入自定义老师与天数说明）、全宽缘由输入、相关证明上传、立即提交与重置。
- **销假记录**：精简为 4 张原版静态示例卡片，展示编号、状态徽标（蓝 `#0080E0`、橙 `#c09020`、红 `#D00000`）及开始/截止时间；不再包含详情展开、上传证明、撤回申请、立即销假或分页等复杂流程。
- **证明上传全链路**：JPG/JPEG/PNG/GIF/BMP，单张 ≤ 16MB，校验 MIME 与文件头；显示进度、缩略图、删除与重新上传；刷新后仍保留。
- **所见即所得编辑**：头像首字自动取「姓名」第一个字并随姓名实时更新，支持本地图片上传（浏览器端压缩后存入本地）、色相滑块与一键恢复首字头像。侧栏集中管理姓名、学号、专业班级、手机号、角色、各页横幅文案、请假类型、续假条目、批假人列表；手机预览内可直接改姓名、批假人文本、请假时间、类型、缘由与证明。微信号、独立头像首字、当前申请草稿与销假记录 CRUD 已移除。
- **高级选项收拢**：消息推送开关、请假页/销假页/绑定页横幅文案、缘由占位文案、截图倍率（1× / 2× / 3×）、JSON 备份导出/导入与恢复默认数据统一放在默认折叠的「高级选项」中。
- **Toast 归属分离**：截图导出、JSON 导入导出、头像更新、重置等反馈显示在舞台/侧栏浮层，不进入 `.app-viewport`；手机预览内只保留学校系统自身的表单校验、提交与上传提示。
- **多视口工作台**：深色极简舞台搭配 8 组主流 iOS/Android 尺寸、自定义宽高（280–1200 × 480–1600）、窄屏（< 900px）或触屏小窗口自动全屏无壳；内部视口精确等于所选宽高，不因手机框 1px 边框缩水。侧栏顶部与账户页主题双向同步，工作台外壳无需刷新即可跟随当前主题。
- **纯净截屏导出**：一次点击导出手机**整页长图**，默认 2× 高清（可在高级选项中切 1× / 3×），格式仅显示 PNG / JPEG / WebP；JPEG 与 WebP 内部以质量 0.92 并填充当前主题纯色背景，文件只包含手机视口内容，不含外壳、侧栏和任何额外文案。

## 快速开始

要求 Node.js ≥ 20（已验证 v24）与现代浏览器。

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

生产构建、本地预览与离线单文件：

```bash
npm run build            # vue-tsc 类型检查 + vite build → dist/（纯静态 SPA，History 路由）
npm run preview          # http://127.0.0.1:4173，验证任意子路由刷新不 404
npm run build:singlefile # 另出 dist-single/index.html（JS/CSS/字体内联、Hash 路由，供 file:// 离线分发）
npm run test:singlefile  # 构建单文件并用 file:// 烟测直达、#/records 刷新、0 外联、0 报错
```

`dist/` 与 `dist-single/` 均为构建产物并被 `.gitignore` 忽略；不提交 `node_modules/`、`.wrangler/` 或任何浏览器数据。默认 `dist/` 中所有 Layui 字体/样式、Lucide 图标与页面脚本均随包本地分发，运行时不请求 CDN、字体或统计服务。

## 使用说明

### 1. 桌面工作台

- **左栏 · 机型**：点击 8 组预设或输入自定义宽高，预览即时切换；舞台仅保留居中手机框与底部一行尺寸/缩放标注。
- **左栏顶部 · 主题**：暗黑 / 明亮 / 自动分段控件，与手机预览内账户页“系统主题”单选双向同步。
- **左栏 · 内容编辑**：分组折叠面板，修改后立刻反映到预览并自动保存到 `localStorage`；“账户与头像”支持姓名、学号、专业班级、手机号、角色，首字头像自动取姓名首字，可调色相、上传本地头像（压缩后存本地）或一键恢复首字；“请假类型与批假人”可增删选项；“高级选项”默认折叠，收纳推送开关、各页横幅文案、导出倍率、JSON 备份导出/导入与恢复默认数据。
- **左栏 · 截屏导出**：选择 PNG / JPEG / WebP 后一键导出整页手机长图，默认 2× 倍率（780px 宽起），并给出最近一次导出预览；倍率在「内容编辑 › 高级选项」中切换。
- 窄屏（宽度 < 900px）或触屏小窗口访问时自动全屏无壳，侧栏不渲染；需要编辑内容、切换机型或导出时，请使用 ≥ 1024px 的桌面窗口。窄屏下如需恢复默认，可清除本站浏览器数据。

### 2. 手机预览内的操作

- 顶部“请假 / 销假”切换页面；右侧头像点开下拉，进入“账户设置”或“更改绑定”。
- 请假页：姓名可直接改，批假人可直接选择或输入自定义老师与天数；选起止时间 → 选类型（病假需选续假）→ 填缘由 → 上传证明（可选）→ 立即提交。提交成功会生成一条“待批准”记录并进入销假静态示例列表，全部发生在本地。
- 销假页：仅展示原版静态示例卡片与状态徽标；不提供卡片详情、上传证明、撤回申请或立即销假按钮。
- 账户页：查看资料、切换“主动推送”和“系统主题”，底部 `LeaveSystem v1.2.1`。
- 绑定页：输入学号/工号、姓名、身份证号、手机号后提交；**身份证号仅用于本次前端格式校验，不会写入 localStorage、IndexedDB 或导出备份**。

## 纯本地与隐私边界

- 应用自身运行时不发起任何外部请求（字体使用系统字体；Layui 与侧栏图标库 `lucide-vue-next` 均从本地 npm 依赖打包，按需 tree-shake；`dist/` 与离线单文件均不含外链脚本/样式）；工作台没有“代理 / 上游转发”开关，也不保存 Cookie、Token 或 Session。
- 部署到 Cloudflare 后，边缘网络可能按该 Zone 的平台设置自动注入 Cloudflare Web Analytics 信标（`static.cloudflareinsights.com`）；它不来自本仓库代码或构建产物（`dist/index.html` 不含该引用），如需完全禁止外联脚本请在 Cloudflare 控制台关闭对应 Zone 的 Web Analytics/RUM 注入。
- `localStorage` 仅保存 `henau-leave:v1:state`（JSON 状态，可通过侧栏导出）；证明原始 Blob 存于浏览器 IndexedDB `henau-leave-evidence` 的 `files` 对象仓库，元数据/缩略图随状态保存在 `localStorage`。
- 示例数据均为虚构（陈同学、2026000001、13800000000、林老师/周老师等），与任何真实师生无关；抓包得到的真实姓名、学号、证件号、手机号、审批人、Cookie、Token、Session、截图中的真实头像均未进入本仓库。
- 上传证明只做本地上传链路，不发送到任何服务器；绑定页的身份证号校验后即丢弃。
- 导入 JSON 备份或重置时，只清理“被替换且不再被新状态引用”的 IndexedDB 证明原图；本机备份中仍被引用的原图会保留。备份中的缩略图只接受位图 data URL（PNG/JPEG/WebP/GIF/BMP 的 base64），拒绝 SVG/HTML 等可执行类型。
- Wrangler 部署使用本机已登录的 OAuth 凭据（位于仓库外 `~/.config/.wrangler/`）；仓库不保存 Cloudflare API Token、Account ID、Zone ID，`.wrangler/` 已加入 `.gitignore` 与隐私扫描。`wrangler.jsonc` 只包含公开的 Worker 名称、静态目录与自定义域名。
- 如需彻底清除：在侧栏「内容编辑 › 高级选项」点击“恢复默认数据”，或在浏览器站点设置中清除本站数据。

## 项目结构

```text
henau-leave-system/
├── README.md
├── wrangler.jsonc                 # Cloudflare Workers Static Assets（dist/ + SPA fallback + 自定义域名）
├── refs/                          # 脱敏上游参考与本项目实现对照
│   ├── pages-and-routes.md
│   ├── styles-and-theme.md
│   ├── api-and-behaviors.md
│   └── architecture-notes.md
├── scripts/
│   ├── privacy-scan.mjs           # 提交前隐私门禁
│   └── verify-singlefile.mjs      # 离线单文件 file:// 烟测
├── src/
│   ├── App.vue                    # DeviceWorkbench + .app-viewport 页面容器
│   ├── main.ts                    # 按顺序引入 Layui 官方样式与 classic / 工作台样式
│   ├── components/
│   │   ├── DeviceWorkbench.vue    # 桌面外壳、侧栏与预览舞台（图标来自 lucide-vue-next）
│   │   ├── AppHeader.vue          # 60px 原版顶栏与头像下拉
│   │   ├── EvidenceUploader.vue   # 原版上传按钮 + 进度/缩略图
│   │   ├── apply/ApplyConfigPanel.vue
│   │   ├── records/RecordCard.vue # 销假页静态示例卡片
│   │   ├── ui/                    # BaseModal、ConfirmDialog、DateTimePicker、LayuiSelect、ToastHost
│   │   └── workbench/             # 内容编辑与三格式截屏导出面板
│   ├── pages/                     # Apply / Records / Account / Bind / NotFound
│   ├── stores/leave.ts            # Pinia 状态与本地持久化
│   ├── lib/                       # 时间、证据校验、IndexedDB、编号、头像首字、导入导出
│   ├── composables/               # useDevicePreview、useExportRatio、useToast
│   └── styles/
│       ├── base.css               # 仅桌面外壳：中性灰令牌与 Layui 风通用控件（Layui flat tokens）
│       ├── device-workbench.css   # 仅工作台（scoped）
│       ├── classic-upstream.css   # 脱敏上游内联规则（194 行纯规则）
│       ├── classic-overrides.css  # 原版暗色基线补全
│       ├── classic-pages.css      # 账户/绑定/记录/日期弹层等原版对齐
│       └── classic-light.css      # 亮色主题覆盖
├── tests/unit/                    # Vitest：时间、校验、编号、批假人格式、上传规则、Toast
├── tests/e2e/                     # Playwright：原版结构、8 机型、上传、编辑、主题、批假人、三格式导出
└── refs/                          # 见上
```

## 测试与质量门禁

```bash
npm run typecheck      # vue-tsc --noEmit
npm run test:unit      # vitest run
npm run build          # vue-tsc + vite build
npm run test:e2e       # 先构建，再运行 Playwright（优先使用本机 /usr/bin/google-chrome-stable，可用 PLAYWRIGHT_CHROME_PATH 覆盖）
npm run scan:privacy   # 扫描真实 Cookie/Token/学号/手机号/审批人等敏感模式
```

Playwright 测试覆盖：

- 四个路由在 8 组预设和自定义尺寸下无横向溢出、无 console error，且预览文本不含“本地 / 模拟 / 演示”；四页面标题均为 `HENAU LeaveSystem`。
- 四页面（请假/销假/账户/绑定）× 明暗主题 × 桌面壳（1440×960）/真机移动（390×844）共 16 组实机渲染审查：无溢出、壳内 390×844 精确、真机全屏无壳、关键文字/按钮对比度 ≥ 3:1（原版固定 `#999` 版本号作为已知弱化装饰除外），并保存截图到已忽略的 `artifacts/review/`。
- 原版请假表单占位、姓名直接编辑联动账户与首字头像、批假人自定义文本与下拉选择、销假页 4 张静态示例卡片且无按钮/分页、账户页无微信号、绑定字段标签。
- 8 组预设宽度精确、自定义宽高校验、窄屏 390 与 320 全屏无壳。
- 侧栏标题/副标题、无底部备份栏、高级选项默认折叠；姓名联动首字头像、色相调整、头像上传校验/持久化/恢复首字、JSON 备份内容与恢复默认数据。
- 亮暗主题色值与账户页同步、Toast 归属分离（工作台提示不进入手机视口）。
- 整 10 分钟日期弹层、16MB/类型校验、上传/刷新保留/删除/重传、本地提交闭环。
- 默认整页 2× PNG / JPEG / WebP 导出：校验文件头、780px 宽、整页高度 ≥ 1688px、文件名与预览图；切到高级选项 3× 后再导出校验 1170px 宽；导出面板无模式/倍率控件。

### 纯静态分发与离线单文件

- 默认产物 `dist/` 是纯静态 SPA（History 路由），`wrangler.jsonc` 的 `not_found_handling: "single-page-application"` 让 `/records`、`/account`、`/bind` 等子路由直接刷新也返回 `index.html`，不会 404。
- 离线单文件 `npm run build:singlefile` 输出 `dist-single/index.html`：JS、CSS、字体和图标全部内联，路由切换为 Hash 模式，可直接双击或发给他人离线打开。两者互不影响：默认线上部署仍使用性能更好的分包 `dist/`，单文件目录已忽略，不进入 Git 与线上发布。
- `npm run test:singlefile` 会构建单文件并通过 Playwright 以 `file://` 打开，检查首页直达、切到销假页后 4 张静态卡片与刷新恢复、0 外联请求、0 控制台错误。

## 部署到 Cloudflare（Workers Static Assets）

仓库使用当前 Cloudflare 推荐的 Workers Static Assets 静态托管（无 Worker 运行时脚本），`wrangler.jsonc` 已配置：

- `assets.directory: "./dist"` 与 `not_found_handling: "single-page-application"`（SPA 深链回退）；
- `routes: [{ "pattern": "leavehau.ychub.xyz", "custom_domain": true }]`，由 Cloudflare 在首次部署时自动创建对应 DNS 记录并签发证书；
- `name: "henau-leave-system"`（Worker 服务名）。

部署步骤（需要已登录的 Wrangler，OAuth 凭据只保存在仓库外）：

```bash
npm run build
npx wrangler@4 whoami                 # 确认当前 Cloudflare 账号与权限
npx wrangler@4 deploy --dry-run       # 只检查打包、资源目录与绑定，不发布
npx wrangler@4 deploy                 # 发布 dist/ 并绑定 leavehau.ychub.xyz
```

若域名/路由冲突或登录失效，Wrangler 会直接报错；不要在仓库或命令历史中写入 API Token、Account ID、Zone ID。线上复核使用 `https://leavehau.ychub.xyz`。

## 与上游的对应关系

- 上游页面：`/leave/apply/index.html`、`/leave/report/index.html`、`/leave/account/index.html`、`/leave/login/register.html`（域名 `studqj.henau.edu.cn`，仅记录公开页面路径）。
- 详细字段、交互、DOM 与 CSS 对照见 `refs/`；本次 UI 纠偏的现状对照已追加到各参考文档末尾。
- Layui 依赖：`layui@2.6.0`（npm 唯一副本），仅引入 `layui/dist/css/layui.css` 作为基础样式源。

## 已废弃并移除的历史实现

- 不再使用 `src/components/AppTabBar.vue`、`src/styles/pages/apply-page.css`、`src/styles/pages/account-page.css`。
- 不再保留旧版 `classic-base.css`、`classic-apply.css`、`classic-records.css`、`classic-account.css`。
- 预览内不内嵌工作台、不内嵌“本地模式”提示条、不渲染旧版 iframe 代理壳；桌面外壳仅在窗口足够宽时渲染。
- 已移除 `LocalDataModal.vue`、`useLocalDataModal.ts`、`ReportDialog.vue`、`RecordEditorModal.vue`、`lib/records.ts`；JSON 备份/导入/重置并入「高级选项」。销假页不再包含详情/上传/撤回/销假/分页逻辑，相关 store 动作与单测一并清理。
