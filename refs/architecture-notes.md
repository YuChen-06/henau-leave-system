# 架构说明与路线图（纠偏后现状）

> 更新：2026-12-31，与 `feat/workbench-ui-and-export-polish` 上的 UI 收口实现一致（已合并回 `main`）。
>
> **2026-12-31 产品级精简后现状（与下文早期章节冲突时以本节为准）**：
> - 品牌：侧栏标题与页面 `<title>`、Hash 路由均为 `HENAU LeaveSystem`，副标题 `v1.2.1`；侧栏底部 `Layui · 纯本地运行` 与 `备份 / 导入 / 重置` 栏已移除。
> - 侧栏三项：`机型`（8 预设 + 自定义宽高 + 窄屏/触屏全屏）、`内容编辑`（账户与头像、请假类型与批假人、默认折叠的「高级选项」）、`截图导出`（单一整页长图、默认 2×、PNG/JPEG/WebP）。
> - 账户字段：`displayName/studentNumber/majorClass/phone/role/bindTime/pushEnabled`；`wechatId` 与独立 `avatar.initials` 已删，头像首字由 `avatarInitial(state.account.displayName)` 实时派生；旧 JSON 备份中的多余字段会被忽略并由 `validateState` 重建。
> - 编辑：`ApplyPage` 姓名可直接输入并触发 store 的 `account.displayName ↔ applyDraft.name` 同步；批假人 `LayuiSelect allowCustom` 支持直接输入「姓名 (天数范围)」，由 `onApproverCustom` 更新当前批假人或新增条目。`applyDraft.reason`、请假类型、时间、证明继续在预览内编辑。
> - 销假页：静态示例，`RecordsPage` 只渲染前 4 条 `store.state.records.slice(0, 4)`，`RecordCard` 只显示编号、状态徽标、开始/截止时间两行；无展开详情、上传、撤回、销假、分页。`ReportDialog.vue`、`RecordEditorModal.vue`、`lib/records.ts`、`LocalDataModal.vue`、`useLocalDataModal.ts` 及 store 的销假/记录 CRUD 动作均已删除。
> - 高级选项（`WorkbenchContentPanel.vue` 的 `details[data-testid="wb-advanced"]`，默认折叠）：消息推送、三页横幅、缘由占位、导出倍率（共享 `useExportRatio`）、JSON 备份导出/导入、恢复默认数据；提示与确认沿用 `useToast()` 工作台浮层。
> - 导出：`WorkbenchExportPanel.vue` 无「当前视口/整页」和倍率控件，始终整页长图；倍率从 `useExportRatio` 读取（默认 2×），格式仅显示 PNG / JPEG / WebP，文件名 `henau-leave-<page>-<w>x<h>@<ratio>x-<yyyyMMdd-HHmmss>.<ext>`。
> - 测试：`tests/unit` 6 个文件 56 条；Playwright 10 条（`workbench`、`strict-replica`、`theme-toast-avatar`、`render-review`）；离线单文件烟测检查 `HENAU LeaveSystem` 与 4 张静态卡片。
>
> 下文第 2 节起的组件树、侧栏分工与销假流程保留了同日早些时候完整交互版的记录，已被上述精简方案取代。

## 1. 目标与硬边界

- **视觉目标**：手机预览内 100% 对齐上游 LeaveSystem v1.2.1 的真实 DOM 与暗色/亮色样式，不做自创卡片、工具条、提示条或现代风装饰。
- **辅助功能外置**：机型切换、全内容编辑、JSON 备份、截屏导出只存在于桌面侧栏；预览 `.app-viewport` 内看不到工作台文字。
- **纯本地闭环**：不提交请假/销假/上传/绑定/退出登录等任何写请求，也不请求学校服务器；无代理开关、无保存的 Cookie/Token/Session。
- **隐私**：仓库与默认状态只含虚构示例数据；真实抓包 HTML 仅作为 `/tmp/opencode/` 本地只读参考，不入库；绑定页身份证号校验后丢弃，不进入持久化或备份。
- **独立仓库**：项目涉及整套 Layui 主题、状态模型、截屏导出与多视口工作台，与已有业务仓库耦合低，因此在 `/home/yuchen/Projects/henau-leave-system` 独立维护。

## 2. 运行形态

桌面宽度 ≥ 900px 且不是“粗指针触屏设备且宽度 ≤ 1100px”时：

```text
App.vue
└─ DeviceWorkbench.vue（中性灰 Layui 风侧栏 + 深色极简舞台）
   ├─ aside.wb-side（品牌标题 + 暗黑/明亮/自动分段开关 + 机型 / 内容编辑 / 截屏导出页签 + 底部备份入口）
   ├─ main.wb-main → 缩放舞台 → .device-frame → .device-viewport
   │   └─ slot: .app-viewport（width/height 精确等于所选机型）
   │       ├─ AppHeader.vue（60px 顶栏 + 头像下拉）
   │       ├─ main.app-main（唯一滚动容器）
   │       │   └─ RouterView → ApplyPage | RecordsPage | AccountPage | BindPage
   │       └─ ToastHost.vue
   └─ LocalDataModal.vue（“本地数据与配置”弹窗：备份 / 导入 / 恢复默认数据）
```

窄屏或触屏小窗口下 `DeviceWorkbench` 只渲染 `.workbench-fullscreen > .app-viewport`，无外壳、无侧栏，视口铺满窗口。侧栏、弹窗、导出面板和通用控件图标统一使用本地打包的 `lucide-vue-next`（`stroke-width: 1.75`）；预览 `.app-viewport` 内部仍只用 Layui 图标字体。

页面不是 iframe，而是同一 Vue 应用内的普通 DOM；路由切换、主题切换、侧栏编辑无需跨 frame 通信。

## 3. 目录结构

```text
henau-leave-system/
├── index.html
├── package.json / package-lock.json
├── playwright.config.ts / vite.config.ts / vitest.config.ts / tsconfig.json
├── scripts/privacy-scan.mjs
├── refs/
│   ├── pages-and-routes.md
│   ├── styles-and-theme.md
│   ├── api-and-behaviors.md
│   └── architecture-notes.md
├── src/
│   ├── App.vue / main.ts
│   ├── components/
│   │   ├── DeviceWorkbench.vue        # 外壳、侧栏页签、舞台、全屏分支
│   │   ├── AppHeader.vue              # 原版导航、未销假红点、头像下拉
│   │   ├── EvidenceUploader.vue       # 原版上传按钮 + 进度/缩略图/删除重传
│   │   ├── LocalDataModal.vue         # 备份、校验导入、恢复默认数据
│   │   ├── apply/ApplyConfigPanel.vue # 侧栏“请假配置”编辑
│   │   ├── records/RecordCard.vue     # 原版卡片、徽标、折叠、状态操作
│   │   ├── records/ReportDialog.vue   # 立即销假弹窗
│   │   ├── records/RecordEditorModal.vue # 侧栏编辑/新增销假记录
│   │   ├── ui/                        # BaseModal、ConfirmDialog、DateTimePicker、
│   │   │                              # LayuiSelect、ToastHost
│   │   └── workbench/
│   │       ├── WorkbenchContentPanel.vue  # 全部内容编辑（分组折叠）
│   │       └── WorkbenchExportPanel.vue   # 视口/整页 × PNG/JPEG/WebP 导出
│   ├── pages/                         # ApplyPage / RecordsPage / AccountPage / BindPage
│   ├── stores/leave.ts                # Pinia 状态与动作
│   ├── composables/                   # useDevicePreview、useLocalDataModal、useToast
│   ├── router/index.ts
│   ├── lib/                           # 日期、证据校验、IndexedDB、导入校验、编号、导出
│   ├── types/leave.ts
│   └── styles/
│       ├── base.css                   # 桌面工作台基础样式，全部限定在侧栏/舞台
│       ├── device-workbench.css       # 工作台 scoped 样式
│       ├── classic-upstream.css       # 脱敏上游内联规则（194 行纯规则）
│       ├── classic-overrides.css      # 原版暗色基线补全（导航/表单/按钮等）
│       ├── classic-pages.css          # 弹窗、上传、账户、绑定、记录与亮色补充
│       └── classic-light.css          # 亮色主题覆盖
└── tests/
    ├── unit/                          # datetime / evidence / ids / leave-meta / toast / validation
    └── e2e/                           # strict-replica.spec.ts / workbench.spec.ts / fixtures / helpers
```

单文件均 ≤ 800 行。旧文件 `AppTabBar.vue`、`styles/pages/*`、旧 `classic-base/apply/records/account.css` 已删除。全仓仅 `node_modules/layui@2.6.0` 一份 Layui。

## 4. 样式隔离与主题

`src/main.ts` 的样式顺序：

1. `layui/dist/css/layui.css`（Layui 官方样式，唯一基础样式源）
2. `./styles/base.css`（只允许 `.wb-*` / `.device-*` / 桌面外壳类；通过 `@scope (.workbench) to (.app-viewport)` 隔离基础重置与 Lucide 线宽，避免污染预览）
3. `./styles/classic-upstream.css`（所有选择器以 `.app-viewport` 开头）
4. `./styles/classic-overrides.css`（暗色基线补全）
5. `./styles/classic-pages.css`（账户/绑定/记录/日期弹层等）
6. `./styles/classic-light.css`（亮色覆盖，`html[data-theme='light'] .app-viewport ...`）

主题由 `document.documentElement.dataset.theme` 驱动：

- 默认 `dark`；`auto` 根据 `prefers-color-scheme` 解析为 `dark` / `light`。
- 暗色基线直接写在 `classic-upstream.css` 与 `classic-overrides.css` 的 `.app-viewport ...` 规则中。
- 亮色统一用 `html[data-theme='light'] .app-viewport ...` 覆盖，保证不影响侧栏。

关键原版色值：

| 部位 | 暗色 | 亮色 |
| --- | --- | --- |
| 预览背景 / `.app-main` | `#191919` | `#fcfcfc` |
| 容器/卡片区 | `#151617` | `#fff` |
| 顶部导航 | `#303030` | `#f0f0f0` |
| 通用文字 | `rgb(191,191,191)` | `#000` |
| 激活下划线 | `#7bc5ae`（高 5px，贴底） | `#7bc5ae` |
| 表单 label | `#383d3f` | `#fbfbfb` |
| input / textarea / 卡片 | `#2d3132` | `#fff` |
| 上传 / 提交按钮 | `#006057` | `#006057` |
| 重置按钮 | `#712121` 白字 | `#712121` 白字 |
| 账户标签 / 分隔线 | `#4195b7` / `#8e8e8e` | 同色系 / `#ddd` |

工作台所有类以 `wb-` / `device-` 为前缀，`device-workbench.css` 为 scoped；`base.css` 中对手机预览的样式只负责 `.device-viewport`、`.app-viewport`、`.app-main` 的容器结构（精确尺寸、滚动、背景），不设置按钮、表单、卡片等业务外观。

## 5. 状态与持久化

`src/stores/leave.ts` 使用 Pinia setup store，状态经 `src/lib/storage.ts` 写入 `localStorage['henau-leave:v1:state']`（版本 `schemaVersion: 1`），监听深度变化并容错解析。

```ts
interface LeaveState {
  schemaVersion: 1
  theme: 'auto' | 'light' | 'dark'
  account: {
    displayName: string
    studentNumber: string
    majorClass: string
    phone: string
    wechatId: string
    role: string
    bindTime: string
    pushEnabled: boolean
  }
  avatar: { initials: string; hue: number }
  applyConfig: {
    notice: string
    commentPlaceholder: string
    leaveTypes: Array<{ id: string; label: string; special: boolean }>
    renewalOptions: Array<{ id: string; label: string; endTime: string }>
    approvers: Array<{ id: string; name: string; scope: string }>
  }
  applyDraft: {
    name: string
    startTime: string
    endTime: string
    leaveTypeId: string
    renewalId: string
    approverId: string
    reason: string
  }
  recordsNotice: string
  registerNotice: string
  records: LeaveRecord[]        // 含 id、假务编号、时间、状态、审批人、证明引用等
  evidenceByKey: Record<string, EvidenceMeta> // 申请草稿与各记录证明的元数据/缩略图
}
```

- 证明 Blob 存于 IndexedDB `henau-leave-evidence` / object store `files`，key 为状态中的证据 id；元数据与缩略图（data URL）保存在 `localStorage` 状态里，刷新后无需重新选图。
- 导入导出经 `validateState` 严格校验结构、大小与枚举；JSON 备份不含二进制原文件（只含元数据，导入后原图需重新上传），此行为在备份弹窗中说明。
- 编号生成见 `src/lib/ids.ts`：默认示例编号 `337296…337291` 为六位数字；新提交从现存与观测最大值之上随机生成未使用的六位数字。

## 6. 请假、销假与上传链路

- **ApplyPage**：`store.submitApplication()` 校验姓名、起止时间、类型、类型联动、批假人、缘由等；成功后写入一条“待批准”记录、将草稿证据转挂到该记录并清空草稿，toast 提示“申请已提交，编号 No.xxxxxx（待批准）”。
- **提交门禁**：批假人字段在选中后续假选项中对应审批人后，需在审批人下拉中可见；病假必须选择续假条目。默认批假人使用脱敏虚构姓名，展示格式由 `src/lib/leave-meta.ts` 的 `formatApproverLabel(name, scope)` 统一为 `姓名 (天数说明)`（半角括号，例如 `林老师 (1至7天)`、`王老师 (7天以上)`）；侧栏“内容编辑”可增删批假人并分别修改姓名与天数说明，实时同步请假页下拉与销假记录。
- **RecordsPage**：每页 6 条；卡片默认折叠，点击头部展开完整详情；状态操作按状态映射（立即销假、上传证明、撤回申请）；`ReportDialog` 内填写实际销假时间与说明，成功后更新记录状态并显示徽标。
- **EvidenceUploader**：隐藏 file input + 原版 `#upload_button`；选中后 `validateEvidenceFile` 校验扩展名/MIME/文件头/≤16MB，`image.ts` 生成缩略图与预览；写入 IndexedDB 并更新 store；`#progress_div` 展示缩略图、文件名/大小、重新上传与删除。错误以原位提示和 toast 呈现，不弹出浏览器 alert。
- **DateTimePicker**：原生 readonly input + 自绘 Laydate 风格弹层，复用 Layui 视觉；小时 24 项、分钟仅 `00/10/20/30/40/50` 六项；按所选日期与当前/最早时间禁用非法档位；位置以 `.leave-page` 为坐标原点并在打开后滚动选中项入视野。

## 7. 设备实验台

- 8 组预设（`src/composables/useDevicePreview.ts`）：375×667、390×844、393×852、402×874、430×932、360×800、384×854、412×915。
- 自定义范围 280–1200 × 480–1600，合法整数即时生效；非法值显示行内提示并禁用应用按钮。
- 设备外框用 `box-shadow` / padding 绘制，内部 `.device-viewport` 宽度精确等于预设值（无 border 扣减）；390 预设 `clientWidth === 390`。
- 舞台按比例缩放（`transform: scale`）适配可用区域；缩放只影响视觉，不改变内部布局视口。切换机型不重建页面，草稿与滚动状态保留。
- 窄屏（宽度 < 900px）或“粗指针触屏设备且宽度 ≤ 1100px”自动进入全屏无壳模式；此分支下不渲染侧栏与本地数据弹窗。

## 8. 截屏导出与备份

`WorkbenchExportPanel.vue` 使用 `html-to-image` 的 `toPng` 只抓取 `.app-viewport`（而非整页外壳），再按需转换格式：

- **当前视口**：截取可见区域，输出宽高 = 当前视口 × 倍率，390×844@1× 精确为 390×844。
- **整页长图**：临时展开 `.app-main` 与 `.app-viewport` 的可视高度到内容高度后截图，再恢复样式；输出宽度不变、高度 ≥ 视口高度。
- **导出格式**：PNG 无损；JPEG（`.jpg`）与 WebP（`.webp`）经 Canvas 2D 以质量 `0.92` 转换，并在转换前显式填充当前主题纯色背景（暗色 `#191919` / 亮色 `#fcfcfc`），避免透明区域发黑。浏览器不支持编码时给出错误提示。
- 倍率支持 1× / 2× / 3×；文件名 `henau-leave-<page>-<view|full>-<w>x<h>@<ratio>x-<yyyyMMdd-HHmmss>.<png|jpg|webp>`（视口模式的文件名关键字是 `view`）。
- 截图前先调用 `dismissAllToasts()` 清空上一次操作/导出留下的 Toast，并临时隐藏 `.toast-region`（避免离场动画残留到截图里），截图结束在 `finally` 中恢复；导出成功提示在截图完成后才弹出，预览内不残留提示条、工作台文字或外壳。
- `LocalDataModal.vue` 提供 JSON 导出/复制、文件或文本导入校验预览与“恢复默认数据”；恢复默认会清空本地状态与证明缓存并写入默认数据，不刷新页面。

## 8.1 工作台视觉约束

- 侧栏、表单控件、弹窗统一为原版请假系统的克制中性色与 Layui 扁平风：暗色用 `#191919` / `#1f2122` / `#2d3132`、`1px solid #383d3f` 细边框、2–4px 小圆角，强调色只用 `#006057` / `#009688` / 高亮线 `#7bc5ae`，危险按钮本体用 `#712121`；亮色用 `#fcfcfc` / `#f5f5f5` / `#ffffff` 与 `#e6e6e6` 边框。
- 不使用大面积绿色渐变、发光、常驻“纯本地安全模式”大卡片或演示化措辞；舞台只保留纯黑径向画布、居中手机框与底部一行尺寸/缩放标注。
- 侧栏顶部有“暗黑 / 明亮 / 自动”紧凑分段控件，和账户页主题单选共享 store 状态；预览内不出现任何工作台控件。
- 侧栏与弹窗图标来自 `lucide-vue-next`，统一 `stroke-width: 1.75`；预览内继续使用 Layui 图标字体。

## 9. 验证与质量门禁

| 命令 | 覆盖内容 |
| --- | --- |
| `npm run typecheck` | `vue-tsc --noEmit` 全量类型检查 |
| `npm run test:unit` | 59 项（6 个文件）：整 10 分钟/时间校验 24、证据文件规则 9、编号 3、批假人格式 2、Toast 队列与清空 1、请假字段校验 20 |
| `npm run build` | 类型检查 + Vite 生产构建 |
| `npm run test:e2e` | 8 项 Playwright：`strict-replica.spec.ts` 3 项（四页面原版结构/无本地文案/无溢出/console 0；请假/销假/账户/绑定细节；全屏精确铺满）；`workbench.spec.ts` 5 项（8 组预设+自定义宽高；侧栏编辑/主题切换与重置；整十分钟日期弹层/上传校验与刷新保留；视口/整页 × 1×/2×/3× × PNG/JPEG/WebP 全 18 组合的尺寸、文件头、文件名与连续导出纯净性；批假人姓名与天数说明编辑联动与持久化） |
| `npm run scan:privacy` | 提交前扫描真实 Cookie、Token、学号、身份证号、手机号、审批人等模式 |

隐私门禁与 Git 规范：分支 `main` + 功能分支；Conventional Commits（`feat(ui)`、`fix(upload)`、`refactor(css)`、`test(e2e)`、`docs(refs)` 等）小步提交；`.gitignore` 忽略 `*cookie*`、`*token*`、`*session*`、`*.db`、`*.sqlite*`、`.env*`、日志、截图、临时脚本、`node_modules/`、`dist/`、`__pycache__/` 等。

## 10. 路线图

已完成：

- [x] 四页面原版结构/主题纠偏与样式隔离
- [x] 8 组预设 + 自定义宽高 + 窄屏无壳全屏
- [x] 侧栏全内容编辑、主题切换、JSON 备份/导入/重置
- [x] 证明上传 16MB/类型校验、缩略图、删除重传、本地持久化
- [x] 当前视口/整页长图与 1×/2×/3× 纯净 PNG / JPEG / WebP 导出
- [x] 侧栏/舞台/弹窗统一为中性灰 Layui 风，舞台去冗余顶栏与胶囊，主题切换收进侧栏并与账户页双向同步
- [x] 侧栏/弹窗/工具图标统一替换为 `lucide-vue-next`
- [x] 批假人展示格式统一为 `姓名 (天数范围)`，侧栏支持姓名与范围编辑并实时同步
- [x] 全仓冗余令牌/样式清理、单元测试、Playwright E2E、README 与 refs 同步

后续可选（不在本轮范围）：

- 为导出增加离屏渲染降级（当 `html-to-image` 受个别浏览器字体栅格化限制时）。
- 将 UTF-8 导出文件名兼容性/浏览器对 WebP 编码的差异做成更细的提示（当前已检测 `toDataURL` MIME 并报错）。
- 按月分组记录或真实“分页每页条数”配置（仅当上游提供对应 UI 时）。
- 导出备份时附带压缩后的证明原图（需先设计隐私确认与大小上限）。
