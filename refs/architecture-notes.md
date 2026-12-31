# 架构说明与路线图

## 1. 目标与硬边界

**目标**：把 LeaveSystem v1.2.1 的四个核心页面做成可离线使用、所有内容可编辑、本地持久化、适配主流手机视口的 Web 复刻；桌面端提供专业的设备实验台用于比较不同机型。

**硬边界**

1. **纯本地默认、且本项目只提供本地模式**：没有上游代理、没有 Cookie/Token、没有请求学校后端的代码。
2. 证明上传、请假提交、销假/撤回、账户绑定都只发生于浏览器本地；不申请微信 JS-SDK 定位或真实推送密钥。
3. 任何真实个人数据、凭证、旧代理日志、数据库、内部截图不进入仓库。示例数据全部为虚构/角色化文案。
4. 桌面壳与手机应用解耦：壳只负责设备视口与导航，应用可独立运行于 `?embed=1` 或窄屏直访。
5. 无外部字体、图片、CDN 请求；图标用内联 SVG/CSS，头像通过本地首字母生成。

## 2. 为什么不直接集成到已有项目

| 候选 | 结论 | 理由 |
| --- | --- | --- |
| `microportal-myc` | 不直接集成 | uni-app 微信小程序，`pages/studqj/studqj.vue` 仅用 `web-view` 打开学校微信 OAuth 地址；无法在此运行本地可编辑 Vue Web 页面，也不应把实验功能塞进小程序 |
| `microserviceplusweb` | 不复用 | 虽同为 Vue 3 + Vite + TS + Vant + Pinia，但它是依赖真实后端/K8s 门户的服务平台，引入会混淆部署与网络边界 |
| 独立 `henau-leave-system` | **采用** | 零上游依赖、零凭证、可独立构建与测试；沿用 Vue 3 + Vite + TypeScript + Pinia 技术栈与移动优先、深色模式约定 |

## 3. 分层

```text
┌────────────────────────────────────────────────────────────┐
│ Desktop entry (App.vue)                                     │
│  ├─ window ≥ 768px && !embed → DeviceWorkbench             │
│  └─ embed=1 或窄屏          → MobileApp (full-screen)       │
└────────────────────────────────────────────────────────────┘
          │ iframe: ?embed=1#/leave/...       │ same window on phone
          ▼                                   ▼
┌────────────────────────────────────────────────────────────┐
│ MobileApp (AppFrame.vue)                                   │
│  UtilityBar（本地模式标识 / 编辑模式 / 主题）                │
│  AppNav → 请假 | 销假 | 头像菜单（账户设置、更改绑定）        │
│  RouterView → ApplyPage / ReportPage / AccountPage / ...    │
└────────────────────────────────────────────────────────────┘
          │ reads/writes
          ▼
┌───────────────────────┐      ┌─────────────────────────────┐
│ Pinia leave store     │      │ UI primitives               │
│  persisted state      │      │  BaseModal, DateTimePicker  │
│  actions / validate   │      │  Toast, ConfirmDialog        │
└──────────┬────────────┘      └─────────────────────────────┘
           │ JSON                       │
           ▼                            ▼
 localStorage                  IndexedDB (`henau-leave-evidence`)
 `henau-leave:v1:state`         binary evidence blobs keyed by id
 `henau-leave:v1:shell`         (localStorage keeps metadata + thumbnail)
```

### 3.1 目录规划

```text
henau-leave-system/
├── docs/verification.md        # 各阶段实测记录（脱敏）
├── refs/                       # 脱敏参考库（本目录）
├── src/
│   ├── components/
│   │   ├── DateTimePicker.vue
│   │   ├── ConfirmDialog.vue
│   │   ├── ToastHost.vue
│   │   └── ...
│   ├── pages/
│   │   ├── ApplyPage.vue
│   │   ├── ReportPage.vue
│   │   ├── AccountPage.vue
│   │   ├── RegisterPage.vue
│   │   └── JumpPage.vue
│   ├── shell/
│   │   ├── DeviceWorkbench.vue
│   │   └── device-presets.ts
│   ├── stores/leave.ts
│   ├── lib/                    # 纯函数：时间、上传校验、导入校验、证据存储
│   ├── styles/
│   └── router/
├── tests/                      # Vitest 单测 + Playwright 多视口 E2E
└── ...
```

单文件 ≤ 800 行；复杂页面拆分为子组件。

## 4. 设备实验台设计

### 4.1 设备预设

| 组别 | 名称 | 视口（CSS px） |
| --- | --- | --- |
| 小屏 iOS | iPhone SE | 375 × 667 |
| 主流 iOS | iPhone 14/15/16 | 390 × 844 |
| 主流 iOS | iPhone 15/16 Pro | 393 × 852 |
| 主流 iOS | iPhone 16 Pro | 402 × 874 |
| 大屏 iOS | iPhone Pro Max | 430 × 932 |
| 主流 Android | Android 紧凑 | 360 × 800 |
| 主流 Android | Android 标准 | 384 × 854 |
| 大屏 Android | Pixel / 大屏安卓 | 412 × 915 |
| 自定义 | 用户输入 | 宽 320–480、高 568–1000 |

### 4.2 尺寸与缩放

- iframe 所在 `.device-screen` 使用 `box-sizing: content-box; border: 0`，`width: <w>px; height: <h>px`；装饰边框通过 `box-shadow`/伪元素实现，因此 `iframe.clientWidth === w`、`clientHeight === h` 恒定成立。
- 当舞台可用高度小于设备高度（例如 1440×900 下 430×932），仅对**外层预览容器**应用 `transform: scale(k)` 并同步缩小占位盒；内部 iframe 的 CSS 视口仍为精确 w×h。缩放上限 1，最小留白 24px。
- 捕获 iframe `hashchange` 或通过同源 `contentWindow.location.hash` 同步当前页面；切换设备只改变容器尺寸，不重载 iframe，表单草稿不丢失。
- 窄屏（窗口宽 <768px）或直接访问 `?embed=1`：不渲染设备壳，应用全屏 `100dvh`，遵从安全区 `env(safe-area-inset-*)`。

## 5. 状态模型（v1）

```ts
interface LeaveState {
  schemaVersion: 1
  editMode: boolean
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
    leaveTypes: Array<{ id: string; label: string; special: boolean }>
    renewalOptions: Array<{ id: string; label: string; endTime: string }>
    approvers: Array<{ id: string; name: string; scope: string }>
    commentPlaceholder: string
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
  evidence: {
    id: string
    name: string
    mime: string
    size: number
    uploadedAt: string
    previewDataUrl: string   // 小型缩略图，仅用于展示/导出摘要
    pendingFor?: 'apply' | 'report'
    reportRecordId?: string
  } | null
  records: LeaveRecord[]
}

interface LeaveRecord {
  id: string               // 例如 LV-2026-0001
  createdAt: string
  startTime: string
  endTime: string
  duration: string         // 可编辑展示文本，默认按起止时间计算
  leaveType: string
  reason: string
  status: LeaveStatus      // 0..8 或字符串枚举，界面显示中文标签/颜色
  evidenceStatus: 'none' | 'required' | 'uploaded' | 'reviewed'
  evidenceName: string
  evidenceId?: string
  approvers: Array<{ name: string; comment: string; approved: boolean }>
  student: { name: string; studentNumber: string; gradeMajorClass: string; phone: string }
  overdueCount: number
  reportTime: string
  reportComment: string
}
```

- 所有展示字段都可编辑：账户信息、横幅、类型、续假条目、批假人、头像首字母/色相、草稿所有字段、记录所有字段及其嵌套审批信息。
- 状态/证明状态使用枚举映射，界面用颜色徽标，编辑表单用中文下拉，两者双向同步。

## 6. 持久化、导入导出与证据文件

### 6.1 localStorage

- Key：`henau-leave:v1:state`，保存完整 `LeaveState`（含元数据与小型缩略图，不含原始大文件）。
- 写入策略：状态变更后同步写入（带 `try/catch`，本地配额不足时展示错误并回退到内存状态，不静默丢失）。
- 首次启动写入默认演示状态，使用明确的虚构数据（如「示例同学」「2026000001」与占位审批角色）。
- 「一键重置」：恢复默认演示状态，清空 IndexedDB 中的证据对象，回到请假页；需确认。
- JSON 导入：解析 → 结构校验/迁移 → 枚举/日期合法化 → 写 store/localStorage；拒绝未知版本、巨大文件（>2MB）或非法结构，并给出错误提示。
- JSON 导出：`Blob` 下载，文件名 `henau-leave-backup-YYYYMMDD-HHmm.json`，包含 schema 版本与当前状态，不含原始二进制证据，只保留缩略图与元数据；若当前有证据文件，导出说明中注明不含原图。

### 6.2 为什么原始文件放 IndexedDB

- 浏览器 localStorage 通常只有约 5 MiB 配额/源，而单张证明图片允许到 16 MiB；把 16 MiB 文件转 base64 再塞进 localStorage 必然超出配额。
- 因而原始 Blob 保存在 IndexedDB `henau-leave-evidence`（object store `files`，key 为证据 id）；localStorage 保留证据元数据、展示缩略图和引用 id。这样 16 MiB 上限是真实可用的，且刷新后仍可预览和删除。
- 缩略图：在浏览器用 `createImageBitmap`/Image + canvas 缩小到长边 ≤ 320px，输出 JPEG/WebP data URL；GIF 仅取首帧，BMP 由浏览器解码。若解码失败，仍可保存原文件但缩略图使用占位图并提示。
- 失败原因区分：类型不支持、超过 16 MiB、文件为空/读取失败、图片无法解码（用于预览）、IndexedDB 写入失败（配额）。其中类型/大小错误不读取文件内容。

### 6.3 上传交互状态机

```text
idle → validating → reading → saving → ready
          │            │         │
          └────────────┴─────────┴──→ error(reason) → 可重新选择
ready（可预览/删除/重传；同名不同文件也覆盖当前草稿证据）
```

- 点击上传按钮 → 隐藏 `<input type=file accept=...>`；仅 `change` 事件有效。
- 校验：文件存在、size > 0、size ≤ 16,777,216、扩展名与 MIME 在允许集合。
- `ready` 后展示缩略图、文件名、大小、删除按钮、重新上传；上传中的按钮显示进度/禁用，防重复。
- 删除：移除 IndexedDB 对象 + 清空状态 + 输入框 value 重置，允许再次选择同名文件。
- 请假提交时把当前证据元数据附到新记录；本地新证据归入 `evidence` 草稿并随记录显示。
- 销假页的已上传证明可打开弹层预览（从 IndexedDB 取 Blob → object URL，关闭时 revoke）；历史演示记录没有真实文件时展示示例占位说明，不上网。

## 7. 安全与隐私

- 不复制上游真实头像 URL、姓名、学号、手机号、审批人、Cookie、会话或签名。
- Git 忽略规则覆盖凭证/会话/数据库/日志/截图/构建产物；`scripts/privacy-scan.mjs` 与测试扫描源码/提交前暂存区，阻止敏感值进入版本库。
- JSON 导入的所有字符串都通过 Vue 插值渲染，不拼 HTML；导入大小有上限并做 schema 校验，防止超大文件和结构异常拖垮界面。
- 账户绑定身份证号只在表单校验时使用，写入本地账户/历史时仅存掩码；不预填、不导出完整证件号。
- 没有 `fetch`/`XMLHttpRequest`/WebSocket 业务代码。端到端测试监听全部请求，断言只访问本地 dev server 资源。

## 8. 路线图

### 已完成范围（本轮目标）

- [x] Git + 忽略规则 + 脱敏 `refs/`
- [ ] 设备工作台：8 个预设 + 自定义宽高 + 精确视口 + fit 缩放 + 窄屏无壳
- [ ] 请假页：全字段编辑、续假联动、日期时间选择器（10 分钟）、本地提交到销假
- [ ] 证明上传：类型/16 MiB 校验、缩略图、删除/重传、IndexedDB 持久化
- [ ] 销假页：搜索/状态筛选（本地增强）、折叠详情、CRUD、分页、撤回/销假本地流转、证据预览
- [ ] 账户页：全字段编辑、亮/暗/自动主题、本地推送演示
- [ ] 绑定页/跳转页：校验、本地绑定、错误态
- [ ] 导入/导出/重置、跨刷新持久化
- [ ] 单测 + Playwright 多视口/全链路测试 + 脱敏扫描

### 后续可扩展（不在本轮承诺）

- 截图导出到剪贴板、更多设备旋转与 DPR 模拟。
- 将证明原图导出为可选 zip 备份（当前 JSON 不含原图）。
- 可选、默认关闭的**只读**代理文档；若实现，必须作为独立目录/进程、显式环境开关、只允许 GET、绝不携带或写入仓库凭证。
- 与真实学校后端集成不作为本项目目标。
