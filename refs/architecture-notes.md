# 架构说明与路线图

## 1. 目标与边界

- **纯本地复刻**：界面按上游抓取页面的 DOM、Layui 类名与色值还原；没有任何后端、代理或上游请求，也不保存 Cookie / Token / Session。
- **隐私**：默认状态与文档只使用虚构示例（陈同学、2026000001、13800000000、林老师 / 周老师等）；`refs/` 与 `docs/screenshots/` 不含真实个人信息。绑定页身份证号仅做当次格式校验，立即丢弃，不写入任何存储或导出文件。
- **辅助功能外置**：机型切换、内容编辑、主题与高频/低频设置只在桌面侧栏；手机预览 `.app-viewport` 内不出现工作台文案或调试控件。
- **独立仓库**：状态模型、Layui 样式、多视口舞台与截图导出耦合紧密，独立于其他业务仓库维护。

## 2. 运行形态

桌面宽度 ≥ 900px 且不是“粗指针触屏设备且宽度 ≤ 1100px”时：

```text
App.vue
├─ ToastHost.vue（工作台级提示，位于 .app-viewport 外）
└─ DeviceWorkbench.vue（深色舞台 + 中性色侧栏）
   ├─ aside.wb-side（品牌 HENAU LeaveSystem + 暗黑/明亮/自动 + 机型 / 内容编辑 / 截图导出）
   ├─ main.wb-main → 缩放舞台 → .device-frame → .device-viewport
   │   └─ .app-viewport（width / height 精确等于所选机型）
   │       ├─ AppHeader.vue（60px 顶栏、激活细条、头像与红点；无账户下拉）
   │       ├─ main.app-main（唯一滚动容器）
   │       │   └─ RouterView → ApplyPage | RecordsPage
   │       └─ ToastHost.vue（scope="preview"，学校系统提示）
   └─ 视口 / 内容 / 导出页签（无底部备份栏，无 LocalDataModal）
```

窄屏（< 900px）或触屏小窗口下 `DeviceWorkbench` 只渲染全屏 `.app-viewport`，无外壳、无侧栏；侧栏图标统一用本地 `lucide-vue-next`，预览内仍只用 Layui 图标字体。页面是同一 Vue 应用内的普通 DOM，不使用 iframe。

## 3. 目录结构

```text
henau-leave-system/
├── index.html / package.json / package-lock.json
├── vite.config.ts / vitest.config.ts / playwright.config.ts / tsconfig.json
├── wrangler.jsonc                         # Cloudflare Workers Static Assets（./dist → leavehau.ychub.xyz）
├── .github/workflows/deploy-pages.yml     # GitHub Pages 子路径构建与发布
├── docs/screenshots/                      # README 两张脱敏预览图（隐私扫描逐文件白名单）
├── scripts/                               # privacy-scan.mjs / verify-singlefile.mjs
├── refs/                                  # pages-and-routes / styles-and-theme / api-and-behaviors / 本文件
├── src/
│   ├── App.vue / main.ts
│   ├── components/
│   │   ├── DeviceWorkbench.vue / AppHeader.vue / EvidenceUploader.vue
│   │   ├── apply/ApplyConfigPanel.vue     # 侧栏请假类型、续假、批假人与横幅编辑
│   │   ├── records/RecordCard.vue         # 原版记录卡片：摘要、展开详情与状态操作区
│   │   ├── ui/                            # BaseModal、ConfirmDialog、DateTimePicker、LayuiSelect、ToastHost
│   │   └── workbench/                     # WorkbenchContentPanel、WorkbenchExportPanel
│   ├── pages/                             # ApplyPage / RecordsPage / NotFoundPage
│   ├── stores/leave.ts                    # Pinia 状态与动作
│   ├── composables/                       # useDevicePreview、useExportRatio、useToast
│   ├── router/index.ts
│   ├── lib/                               # avatar、datetime、evidence-db、evidence-file、export、ids、image、leave-meta、state、storage、validation
│   ├── types/leave.ts
│   └── styles/
│       ├── base.css                       # 仅工作台/舞台，@scope (.workbench) to (.app-viewport)
│       ├── device-workbench.css           # 工作台自身样式
│       ├── classic-upstream.css           # 从上游内联样式提取的脱敏规则
│       ├── classic-overrides.css          # 暗色预览基线补全
│       ├── classic-pages.css              # 页面级公共与暗色修正
│       └── classic-light.css              # 亮色主题覆盖
└── tests/
    ├── unit/                              # datetime / evidence / ids / leave-meta / toast / validation
    └── e2e/                               # records-detail / workbench / theme-toast-avatar / render-review
```

单文件 ≤ 800 行；仓库内只有 `node_modules/layui@2.6.0` 一份 Layui，无 `public/vendor/layui`。本地路由仅保留 `/apply` 与 `/records`；旧 `AccountPage`、`BindPage` 与旧 `AppTabBar`、`styles/pages/*`、`classic-base/apply/records/account.css`、`LocalDataModal`、`ReportDialog`、`RecordEditorModal`、`useLocalDataModal`、`lib/records.ts` 均已删除。上游账户设置/绑定页仅作为 `refs/` 中的历史参考，不参与当前构建。

## 4. 样式隔离与主题

`src/main.ts` 的样式顺序：

1. `layui/dist/css/layui.css`（唯一 Layui 基础样式）
2. `./styles/base.css`（只允许 `.wb-*` / `.device-*` / 工作台与舞台，并通过 `@scope (.workbench) to (.app-viewport)` 隔离重置与图标线宽）
3. `./styles/classic-upstream.css`（限定 `.app-viewport`）
4. `./styles/classic-overrides.css`（暗色基线补全）
5. `./styles/classic-pages.css`（页面级公共/暗色修正与弹窗）
6. `./styles/classic-light.css`（亮色覆盖，`html[data-theme='light'] .app-viewport ...`）

主题由 `document.documentElement.dataset.theme` 驱动：默认/回退暗色；`auto` 按 `prefers-color-scheme` 解析并在变化时更新。组件自身 scoped 样式只负责布局，不引入第二套颜色体系。

| 部位 | 暗色 | 亮色 |
| --- | --- | --- |
| 预览背景 / `.app-main` | `#191919` | `#fcfcfc` |
| `.layui-container` / 卡片 | `#151617` / `#2d3132` | `#fff` |
| 顶部导航 / 文字 | `#303030` / `rgb(191,191,191)` | `#f0f0f0` / `#000` |
| 激活下划线 | `#7bc5ae`，高 5px，贴底 | 同左 |
| 表单 label / input / textarea | `#383d3f` / `#2d3132` | `#fbfbfb` / `#fff`，边框 `#e6e6e6` |
| 引文条 | 透明底，左条 `5px solid #009688` | 淡底 `#fbfbfb`，同左条 |
| `#upload_button` / `#submit` | `#006057`，`rgb(191,191,191)` | `#009688`，`#fff` |
| `#reset` / 绑定页重置 | `#712121`，`#fffafa` | `#fff`，`#555`，边框 `#c9c9c9` |
| 账户标签 / 分隔线 | `#4195b7` / `#8e8e8e` | `#005577` / `#ddd` |
| 浅色下拉 / 开关开启 | — | 面板 `#fff`、hover/选中 `#f2f2f2/#009688`；开关 `#259043` |

弹窗（`BaseModal` / `ConfirmDialog`）位于 `.app-viewport` 内，明暗规则统一由 `classic-light.css` 与 `classic-pages.css` 覆盖；不要再写未限定作用域的 `.modal-* !important`。Layui 控件自带 `transition: all .3s`，主题切换或 E2E 断言前应等待过渡结束。

## 5. 状态与持久化

- `src/stores/leave.ts` 使用 Pinia setup store；`src/lib/storage.ts` 持久化到 `localStorage['henau-leave:v1:state']`（`schemaVersion: 1`）。
- 状态：`theme`、`account`（`displayName / studentNumber / majorClass / phone / role / bindTime / pushEnabled`，无 `wechatId`）、`avatar`（`hue`、可选 `dataUrl`；首字由姓名首字实时派生，不再持久化独立首字）、`registerNotice`、`recordsNotice`、`applyConfig`、`applyDraft`、`evidenceByKey`、`records`。
- 证明 Blob 存于 IndexedDB `henau-leave-evidence` / `files`，缩略图 data URL 随状态写入 `localStorage`。
- 「高级选项」负责：消息推送开关、各页横幅文案、导出倍率 1×/2×/3×、是否导出整页长图（默认关闭）、JSON 备份导出/导入、恢复默认数据。JSON 备份不含证明原图二进制；导入经 `validateState` 校验；恢复默认经确认后重置状态并清理旧证据。
- 编号见 `src/lib/ids.ts`：默认示例编号六位数字，新提交从现存与观测最大值之上随机生成未使用编号。

## 6. 页面与交互

- **ApplyPage**：姓名可在预览内直接编辑并同步账户/首字头像；开始/截止用 `DateTimePicker`（整 10 分钟、下限为当前时间）；类型、续假、批假人用 `LayuiSelect`；选择续假类型时展示 `#renewal_div` 并把所续条目的截止时间回填到开始时间，开始时间仍可手动改选；批假人支持选择或直接编辑自定义名称/天数说明；缘由、证明上传、提交、重置均在本地闭环。提交校验通过后生成“待批准”记录并转到销假页。
- **RecordsPage / RecordCard**：每页 6 条；卡片头部展示开始/截止两行与状态徽标，点击展开详情（编号、提交时间、身份、时间、类型、缘由、证明、逾期次数、审批步骤、销假时间/逾期原因）。按状态提供上传证明（≤16MB 图片，写入 IndexedDB 并可预览）、撤回申请（待批准 → 已撤回）、立即销假（已批准未销假/逾期未销假 → 对应已销假，逾期须填原因），操作均经原版风格确认弹窗并在本地完成。展开详情键值两端对齐（标签贴左内边距、值贴右内边距），行高 30px、字号 14px；`请假缘由` 标题行无下分隔线，仅正文末行下方有线；底部操作按钮使用 `.button_body`，居中排布且约卡片宽 85%–92%。默认首条示例为单级审批的「已批准未销假」+「已审核」证明，仅显示单个「立即销假」按钮；多级审批通过记录编辑配置。分页条在 360–430px 保持单行，保持当前页。
- **已下线页面**：当前应用只有 `/apply`、`/records` 与 404；上游账户设置与账户绑定页面的结构保存在 `refs/`，不再提供对应路由或侧栏入口。
- **EvidenceUploader**：默认只有 `#upload_button`，选择后在校验扩展名/MIME/文件头/≤16MB，于 `#progress_div` 展示缩略图、文件信息、重新上传与删除；错误原位显示，不出现“本地/演示/模拟”。

## 7. 设备舞台与截图导出

- 8 组预设（`useDevicePreview`）：375×667、390×844、393×852、402×874、430×932、360×800、384×854、412×915；自定义范围 280–1200 × 480–1600，合法整数即时生效。
- 外壳用 `box-shadow` / padding 绘制，内部 `.device-viewport` 宽度精确等于目标值（390 预设 `clientWidth === 390`）；舞台只做视觉缩放，不改变布局视口。
- `WorkbenchExportPanel` 只抓取 `.app-viewport`，默认导出「当前屏幕所见」：尺寸严格为所选机型的 `宽×高`（2× 输出 `宽×2 × 高×2`），遵循 `.app-main` 当前 `scrollTop`，通过临时 `overflow:hidden` + 内容 `translateY(-scrollTop)` 截取当前可见视口，不修改用户滚动位置。截图前清空并临时隐藏 Toast，结束后在 `finally` 恢复全部 inline style 与原 `scrollTop`；JPEG / WebP 先填充当前主题底色。整页长图仅作为高级选项（`exportFullPage`，默认关闭）保留；倍率（1×/2×/3×）也在高级选项中切换。格式仅 PNG / JPEG / WebP。
- 工作台级 Toast（导出、导入、重置等）位于预览外部；预览内 `ToastHost` 只承担学校系统提示。

## 8. 构建、部署与门禁

- 默认 `npm run build` → 根路径 `dist/`，供 `wrangler deploy` 发布到 `https://leavehau.ychub.xyz`（`wrangler.jsonc`：`assets.directory = ./dist`、SPA fallback、custom domain）。
- GitHub Pages：`VITE_BASE=/henau-leave-system/ npm run build` 生成子路径产物，`cp dist/index.html dist/404.html` 作为 History 路由回退；`.github/workflows/deploy-pages.yml` 在 `main` 推送时自动执行。做过 Pages 构建后需重新执行默认 `npm run build` 再 `wrangler deploy`。
- 离线单文件：`npm run build:singlefile` → `dist-single/index.html`（Hash 路由、全部内联）；`npm run test:singlefile` 做 `file://` 烟测。
- 门禁：`typecheck` → `test:unit` → `build` → `build:singlefile && test:singlefile` → `test:e2e` → `scan:privacy`。隐私扫描只逐文件放行 `tests/e2e/fixtures/proof.png` 与 `docs/screenshots/` 两张 README 截图。

## 9. 后续可选

- 导出在个别浏览器字体栅格化受限时增加降级渲染提示。
- 为 WebP 编码能力差异提供更细的浏览器提示（当前检测 `toDataURL` MIME）。
- 备份可选附带压缩证明原图（需先设计隐私确认与大小上限）。
