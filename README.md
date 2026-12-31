# henau-leave-system

> 河南农业大学本科生请假系统（LeaveSystem v1.2.1）的**纯本地可编辑 Web 复刻**，附桌面多机型预览工作台与纯净截屏导出。

本项目仅用于界面复刻、移动端适配研究与前端交互演示，**不连接学校服务器，也不向 `studqj.henau.edu.cn` 发送任何请求**。默认全部数据为虚构示例，页面内不出现“本地 / 演示 / 模拟”等破坏观感的字样；所有辅助功能收在桌面侧栏和 README 中。

> 非官方项目，与学校及系统开发方无关；校名、系统名称与标识仅用于说明复刻对象。

## 功能

- **四个原版页面**：请假申请 `/apply`、销假记录 `/records`、账户设置 `/account`、账户绑定 `/bind`，按上游抓取页面的 DOM 顺序、Layui 类名、色值和排版还原。
- **原版暗色（默认）/ 亮色主题**：逐项对齐 `refs/styles-and-theme.md` 的色值；顶部导航 60px、激活 tab 底部 5px `#7bc5ae` 细条、头像小三角与下拉菜单。
- **请假表单**：只读姓名、开始/截止时间（整 10 分钟，暗色 Laydate 风格弹层）、请假类型（病假联动续假条目）、批假人、全宽缘由输入、相关证明上传、立即提交与重置。
- **销假记录**：状态徽标（蓝 `#0080E0`、橙 `#c09020`、红 `#D00000`）、点击卡片头展开详情、逾期提示、证明上传/预览、立即销假、撤回申请、Layui 风格分页与页码跳转。
- **证明上传全链路**：JPG/JPEG/PNG/GIF/BMP，单张 ≤ 16MB，校验 MIME 与文件头；显示进度、缩略图、删除与重新上传；刷新后仍保留。
- **所有内容可编辑**：姓名、头像色相与首字、学号/专业/手机/微信/角色、说明横幅、请假草稿、请假类型、续假条目、批假人姓名与天数说明（展示为 `姓名 (天数范围)`）、销假记录（增删改查、状态、缘由、证明）、主动推送开关等，全部在侧栏“内容编辑”中完成。
- **多视口工作台**：中性灰 Layui 风侧栏与纯黑极简舞台；8 组主流 iOS/Android 尺寸、自定义宽高（280–1200 × 480–1600）、窄屏（< 900px）或触屏小窗口自动全屏无壳；内部视口精确等于所选宽高，不因手机框 1px 边框缩水。侧栏顶部与账户页主题双向同步。
- **纯净截屏导出**：截取当前视口或整页长图，支持 1× / 2× / 3× 倍率与 PNG / JPEG（`.jpg`）/ WebP（`.webp`）格式；JPEG 与 WebP 使用质量 0.92 并填充当前主题纯色背景，文件只包含手机视口内容，不含外壳和任何调试文字。
- **备份与重置**：侧栏底部“备份 / 导入 / 重置”打开“本地数据与配置”弹窗，可导出/导入 JSON 备份，或将全部本地数据恢复为默认示例。

## 快速开始

要求 Node.js ≥ 20（已验证 v24）与现代浏览器。

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

生产构建与本地预览：

```bash
npm run build      # vue-tsc 类型检查 + vite build
npm run preview    # http://127.0.0.1:4173
```

## 使用说明

### 1. 桌面工作台

- **左栏 · 机型**：点击 8 组预设或输入自定义宽高，预览即时切换；舞台仅保留居中手机框与底部一行尺寸/缩放标注。
- **左栏顶部 · 主题**：暗黑 / 明亮 / 自动分段控件，与手机预览内账户页“系统主题”单选双向同步。
- **左栏 · 内容编辑**：分组折叠面板，修改后立刻反映到预览并自动保存到 `localStorage`。
- **左栏 · 截屏导出**：选择“当前视口”或“整页长图”、导出格式（PNG / JPEG / WebP）与 1× / 2× / 3× 倍率后导出；界面同时给出预计输出尺寸与最近一次导出预览。
- **左栏底部 · 备份 / 导入 / 重置**：打开“本地数据与配置”弹窗，导出或复制 JSON；粘贴/选择 JSON 校验后导入；“恢复默认数据”一键重置且不可撤销（会再次确认）。
- 窄屏（宽度 < 900px）或触屏小窗口访问时自动全屏无壳，侧栏不渲染；需要编辑内容、切换机型或导出时，请使用 ≥ 1024px 的桌面窗口。窄屏下如需恢复默认，可清除本站浏览器数据。

### 2. 手机预览内的操作

- 顶部“请假 / 销假”切换页面；右侧头像点开下拉，进入“账户设置”或“更改绑定”。
- 请假页：选起止时间 → 选类型（病假需选续假）→ 选批假人 → 填缘由 → 上传证明（可选）→ 立即提交；提交成功会生成“待批准”记录并可继续上传证明，全部发生在本地。
- 销假页：点击卡片头部展开详情；可按状态“立即销假”“上传证明”“撤回申请”；分页支持页码、上一页/下一页与输入页码跳转。
- 账户页：查看资料、切换“主动推送”和“系统主题”，底部 `LeaveSystem v1.2.1`。
- 绑定页：输入学号/工号、姓名、身份证号、手机号后提交；**身份证号仅用于本次前端格式校验，不会写入 localStorage、IndexedDB 或导出备份**。

## 纯本地与隐私边界

- 运行时不发起任何外部请求（字体均使用系统字体；Layui 与侧栏图标库 `lucide-vue-next` 均从本地 npm 依赖打包，按需 tree-shake）；工作台没有“代理 / 上游转发”开关，也不保存 Cookie、Token 或 Session。
- `localStorage` 仅保存 `henau-leave:v1:state`（JSON 状态，可通过侧栏导出）；证明原始 Blob 存于浏览器 IndexedDB `henau-leave-evidence` 的 `files` 对象仓库，元数据/缩略图随状态保存在 `localStorage`。
- 示例数据均为虚构（陈同学、2026000001、13800000000、林老师/周老师等），与任何真实师生无关；抓包得到的真实姓名、学号、证件号、手机号、审批人、Cookie、Token、Session、截图中的真实头像均未进入本仓库。
- 上传证明只做本地上传链路，不发送到任何服务器；绑定页的身份证号校验后即丢弃。
- 如需彻底清除：点击侧栏底部“备份 / 导入 / 重置 → 恢复默认数据”，或在浏览器站点设置中清除本站数据。

## 项目结构

```text
henau-leave-system/
├── README.md
├── refs/                          # 脱敏上游参考与本项目实现对照
│   ├── pages-and-routes.md
│   ├── styles-and-theme.md
│   ├── api-and-behaviors.md
│   └── architecture-notes.md
├── scripts/privacy-scan.mjs       # 提交前隐私门禁
├── src/
│   ├── App.vue                    # DeviceWorkbench + .app-viewport 页面容器
│   ├── main.ts                    # 按顺序引入 Layui 官方样式与 classic / 工作台样式
│   ├── components/
│   │   ├── DeviceWorkbench.vue    # 桌面外壳、侧栏与预览舞台（图标来自 lucide-vue-next）
│   │   ├── AppHeader.vue          # 60px 原版顶栏与头像下拉
│   │   ├── EvidenceUploader.vue   # 原版上传按钮 + 进度/缩略图
│   │   ├── LocalDataModal.vue     # 备份 / 导入 / 恢复默认数据
│   │   ├── apply/ApplyConfigPanel.vue
│   │   ├── records/               # RecordCard / ReportDialog / RecordEditorModal
│   │   ├── ui/                    # BaseModal、ConfirmDialog、DateTimePicker、LayuiSelect、ToastHost
│   │   └── workbench/             # 内容编辑与三格式截屏导出面板
│   ├── pages/                     # Apply / Records / Account / Bind / NotFound
│   ├── stores/leave.ts            # Pinia 状态与全部本地动作
│   ├── lib/                       # 时间、证据校验、IndexedDB、编号、批假人格式、导入导出
│   ├── composables/               # useDevicePreview、useLocalDataModal、useToast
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

- 四个路由在 8 组预设和自定义尺寸下无横向溢出、无 console error，且预览文本不含“本地 / 模拟 / 演示”。
- 原版请假表单占位、销假卡片折叠与分页、账户/绑定字段标签。
- 8 组预设宽度精确、自定义宽高校验、窄屏 390 与 320 全屏无壳。
- 侧栏顶部主题切换（暗黑/明亮/自动）与账户页同步、亮暗主题色值、重置恢复默认。
- 侧栏编辑姓名/横幅/缘由并刷新持久化；批假人姓名与天数说明增删改后即时同步请假页下拉并持久化，展示为 `姓名 (天数范围)`。
- 整 10 分钟日期弹层、16MB/类型校验、上传/刷新保留/删除/重传、本地提交闭环。
- 当前视口与整页长图在 PNG / JPEG / WebP × 1× / 2× / 3× 的全部 18 种组合下校验尺寸、文件头与文件名后缀，并验证连续导出不把上一条 Toast 截入图片。

## 与上游的对应关系

- 上游页面：`/leave/apply/index.html`、`/leave/report/index.html`、`/leave/account/index.html`、`/leave/login/register.html`（域名 `studqj.henau.edu.cn`，仅记录公开页面路径）。
- 详细字段、交互、DOM 与 CSS 对照见 `refs/`；本次 UI 纠偏的现状对照已追加到各参考文档末尾。
- Layui 依赖：`layui@2.6.0`（npm 唯一副本），仅引入 `layui/dist/css/layui.css` 作为基础样式源。

## 已废弃并移除的历史实现

- 不再使用 `src/components/AppTabBar.vue`、`src/styles/pages/apply-page.css`、`src/styles/pages/account-page.css`。
- 不再保留旧版 `classic-base.css`、`classic-apply.css`、`classic-records.css`、`classic-account.css`。
- 预览内不内嵌工作台、不内嵌“本地模式”提示条、不渲染旧版 iframe 代理壳；桌面外壳仅在窗口足够宽时渲染。
