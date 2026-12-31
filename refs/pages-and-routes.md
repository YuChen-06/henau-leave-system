# 页面与路由参考

> 依据：2026-12-31 只读留存的 LeaveSystem v1.2.1 上游页面快照与旧课本机代理源码。所有真实姓名、学号、电话、头像地址、凭证与审批人姓名均已剔除；本文只保留结构与行为。快照只用于研究，不是运行时依赖。
>
> **当前实现提醒（2026-12-31 产品级精简后）**：请假页姓名与批假人已可直接在手机预览中编辑（`#stu_name` 不再只读；批假人 `LayuiSelect` 支持输入自定义「姓名 (天数范围)」）。销假页 `/records` 只保留 4 张静态示例卡片（编号、状态徽标、开始/截止两行，无展开/按钮/分页）；账户页移除「微信号」行，剩姓名、学号、专业班级、手机号、账户角色、绑定时间六行；侧栏底部备份栏移除，JSON 备份/导入/重置与导出倍率收进「高级选项」。下文描述的上游完整交互与本项目早期完整实现作为背景保留。

## 1. 上游路由

| 上游入口 | 别名 | 页面标题 | 旧代理手机壳入口 |
| --- | --- | --- | --- |
| `/leave/apply/index.html` | `/apply.html` | 请假 | `/m/apply` |
| `/leave/report/index.html` | `/report.html` | 销假 | `/m/report` |
| `/leave/account/index.html` | `/account.html` | 账户设置 | `/m/account` |
| `/leave/login/register.html` | — | 账户绑定 | `/m/register` |
| `/leave/login/jump` | — | 跳转提示 | 无 |

补充观察：

- 旧代理把 `/`、`/m`、`/m/` 重定向到 `/m/apply`，再以固定 `390×844` 壳子内嵌 `/leave/apply/index.html?__embed=1`。
- `/leave/login/jump` 快照显示「跳转提示」、错误态文案「身份信息不能为空」和 3 秒自动跳转提示；绑定后的快照抓取为空文件，不能据此推断绑定成功页面内容。
- 根快照 `studqj_root.html` 没有可见正文，只是一个页面骨架，未作为页面结构依据。

## 2. 公共顶栏（四个主页面共用）

```html
<ul class="layui-nav">
  <li class="layui-nav-item [layui-this]"><a href="/apply.html">请假</a></li>
  <li class="layui-nav-item [layui-this]">
    <a href="/report.html">销假<span class="layui-badge-dot"></span></a>
  </li>
  <li class="layui-nav-item float_right [layui-this]" lay-unselect>
    <a href="javascript:;"><img class="layui-nav-img" …></a>
    <dl class="layui-nav-child">
      <dd><a href="/account.html">账户设置</a></dd>
      <dd><a href="/leave/login/register.html">更改绑定</a></dd>
    </dl>
  </li>
</ul>
```

- 左侧两项是「请假」「销假」，当前页加 `layui-this`，对应下划线指示条。
- 「销假」文字后跟 `.layui-badge-dot` 红点；它是静态标记，不表示未读数量。
- 右侧为头像下拉，挂载到 `body`（`lay-unselect`），菜单含「账户设置」与「更改绑定」。账户设置页给右侧项也加 `layui-this`。
- 旧页面直接使用外部微信头像 URL；本地复刻改用本地生成的 SVG/首字母头像，不请求微信 CDN。
- 顶栏不是固定定位；页面滚动时随内容滚走。本地复刻保留该信息架构，但改为移动优先的响应式顶栏。

## 3. 请假页 `/leave/apply/index.html`

标题 `请假`，主体是 `.layui-container` 内的提示条 + `.layui-form.layui-form-pane` 表单。

### 3.1 提示横幅

- `.layui-elem-quote.layui-quote-nm`，左侧 5px 竖线。
- 初始文案：`系统将使用当前账户的信息进行请假申请。`
- 本地复刻将该文案视为可编辑配置，修改后写入本地状态。

### 3.2 表单字段（按 DOM 顺序）

| 顺序 | 标签 | 控件 | 关键属性 | 说明 |
| --- | --- | --- | --- | --- |
| 1 | 姓名 | `input#stu_name[name=stu_name].layui-input` | `type=text`、`readonly`、`placeholder=您的姓名` | 上游由服务端填充并只读；本地允许编辑 |
| 2 | 开始时间 | `input#date_start.layui-input.date` | `readonly`、`placeholder=选择请假开始时间` | `laydate` 绑定 |
| 3 | 截止时间 | `input#date_end.layui-input.date` | `readonly`、`placeholder=选择请假截止时间` | `laydate` 绑定 |
| 4 | 请假类型 | `select#leave_type[lay-filter=leave_type]` | 事假 `0`、病假 `1`、续假 `2 special=1` | 选「续假」显示续假条目 |
| 5 | 所续条目 | `select#leave_renewal[lay-filter=leave_renewal]` | 所在行 `#renewal_div` 初始 `display:none`；选项带 `value` 与 `end_time` 属性 | 只在续假时显示；选项展示 `No.<编号> <截止时间> 截止` |
| 6 | 批假人 | `select#approver0` | `value` 为工号/编号，文本含姓名与可批天数 | 上游单选；本地支持增删改选项 |
| 7 | 请假缘由 | `textarea#leave_comment.layui-textarea` | `placeholder=请输入内容` | 多行文本 |
| 8 | 上传进度 | `#progress_div > .layui-progress[lay-filter=upload_progress]` | 初始 `display:none` | `.layui-progress-bar[lay-percent]` |
| 9 | 操作区 | `.layui-btn-container` | `#upload_button`、`#submit`、`#reset` | 三个纵向通栏按钮 |

按钮细节：

- 上传：`<i class="layui-icon">…</i>相关证明上传 (只允许16M以内的图片)`，`type=button`。
- 提交：`立即提交`，`type=button`、`lay-submit`。
- 重置：`重置`，`type=reset`，主色为暗红 `#712121`。
- 上游表单结束标签误写为 `</from>`，且出现 `button button` 重复属性；本地实现不复刻这些无效标记。
- 表单 `onkeydown` 在回车时主动点击 `#submit`，提交按钮再经过 3 秒冷却。

### 3.3 交互

- 初始化时检查一次续假显隐；`select(leave_type)` 改变时再次检查。
- 选中续假后，将当前所续条目的 `end_time` 写入开始时间控件（`RenewalAutoComplete`）。
- 切换所续条目时也会重新补全开始时间。
- 重置按钮的清理由全局重置与手动 `RenewalToggle()` 共同完成，属于历史时序补丁；本地版用单一响应式状态源，避免事件顺序问题。

## 4. 销假页 `/leave/report/index.html`

标题 `销假`。静态 DOM 很薄，列表完全由脚本生成。

```text
body
├── ul.layui-nav（顶栏）
├── div.leave_item_bg#leave_list_div.layui-row.layui-col-space10
└── div#pagebar（laypage 分页）
```

- `#leave_list_div` 为空节点，由 `show_leave_list(items)` 清空后逐条 `append`。
- 每条外层：`.layui-col-md12 > .layui-card`。
- 卡片头部 `.layui-card-body.card_header.clearfix` 默认可见，两行：
  - `开始：{start_time}` + 右浮动 `.layui-badge.layui-bg-{color}` 状态；
  - `截止：{end_time}`。
- 点击 `.card_header` 切换其兄弟节点显隐；详情 `.layui-card-body` 初始 `style=display:none`。
- 详情行采用 `.layui-row.bottom_line`，标签在左、值在 `.float_right.auto_break` 在右。字段顺序：

| 分组 | 字段 |
| --- | --- |
| 编号与身份 | 假务编号（`No.{leave_number}`）、提交时间、请假人、专业班级（`{grade}级{major}{class}班`）、学号、手机号 |
| 时间与类型 | 开始时间、截止时间、请假时长、请假类型（续假附 `(No.{renewal_number})`） |
| 内容与证明 | 请假缘由、相关证明 |
| 风险提示 | 近期逾期（仅 `overdue_count > 0` 时） |
| 审批 | 每组：`批假人[N]` / `审批意见[N]`；`N` 从第 2 组起显示 2、3…；未完成审批的意见显示「待审批」 |
| 销假信息 | 已销假状态显示「销假时间」；逾期未销假显示可编辑「逾期原因」textarea；逾期已销假显示只读「逾期原因」 |
| 操作区 | `.button_div` 内动态按钮，见下表 |

### 4.1 申请状态

| 值 | 含义 | 徽标颜色类 | `special_mask` | 可用操作 |
| --- | --- | --- | --- | --- |
| 0 | 待批准 | blue | 1 | 上传证明（如允许）、撤回 |
| 1 | 已撤回 | green | 0 | — |
| 2 | 已驳回 | red | 0 | — |
| 3 | 已批准未销假 | orange | 2 | 上传证明、立即销假 |
| 4 | 正常销假 | green | 3 | 已完成 |
| 5 | 逾期未销假 | red | 2 | 上传证明、立即销假（填写逾期原因） |
| 6 | 逾期已销假 | red | 3 | 已完成 |
| 7 | 已截止 | red | 0 | — |
| 8 | 已续假 | green | 0 | — |

### 4.2 证明状态

| 值 | 文案 | 行为 |
| --- | --- | --- |
| 0 | 未上传 | 未满 3/已审核时可上传 |
| 1 | 需要但还未上传 | 可上传 |
| 2 | 已上传 | 文案替换为蓝色可点击文件名 `.download_link.evidence_link_font`，不再显示上传按钮 |
| 3 | 已审核 | 不可再上传 |

按钮宽度：可上传且需要操作按钮（mask 1/2）时上传按钮用 `layui-col-xs4`，否则用 `layui-col-xs10`；撤回按钮为暖色 `layui-btn-warm`，销假为默认蓝绿主色。动态上传按钮带 `lay-data={const_i:i}`，绑定后重新 `element.init()`。

### 4.3 分页

- `laypage.render({ elem: '#pagebar', limit: 6, count: 29, layout: ['count','prev','page','next','skip'], groups: 1, first: false, last: false })`。
- 快照中 `count: 29` 是当时的服务端渲染数量，不是固定常量；每次翻页/跳页触发 `jump` → `LoadLeavePage(curr)`，请求参数 `page = curr - 1`（零基）。
- 翻页或上传/撤回/销假成功后，会保留当前 skip 输入框中的页码重新加载。
- 本地复刻保留每页 6 条、上一页/页码/下一页/跳页的交互，并允许增删记录后动态更新总数。

## 5. 账户设置页 `/leave/account/index.html`

标题 `账户设置`，主体 `.layui-container`，分「账户信息」「系统设置」两组。

```text
fieldset.layui-elem-field.layui-field-title > legend.account_legend
  「账户信息」
div.layui-row.bottom_line.info_div
  div.note_div（标签） + div（值）
...
fieldset ... > legend「系统设置」
div.layui-form.bottom_line.info_div
  label.note_div「主动推送」 + .layui-input-block.float_right
    input[type=checkbox][lay-skin=switch][lay-filter=msg_bind][lay-text=已开启|未开启]
div.layui-form.info_div
  label.note_div「系统主题」 + .layui-input-block.float_right
    three radio[name=themes][lay-filter=themes][value=0/1/2]
.releave_div「 LeaveSystem v1.2.1 」
```

- 账户信息固定六行：姓名、学号、专业班级、手机号、微信号、账户角色（学生）；第七行「绑定时间」无下边框。
- 主题单选项：自动 `0`（快照默认选中）、明亮 `1`、暗黑 `2`。
- 页脚 `.releave_div` 显示 ` LeaveSystem v1.2.1 `，在账户设置页和绑定页可见，请假/销假页未见。
- 本地版七个信息字段全部可编辑；角色保留「学生」默认值也可改。推送开关保留确认交互，但只改变本地开关并给出「本地演示」说明，不申请真实绑定密钥。

## 6. 账户绑定页 `/leave/login/register.html`

标题 `账户绑定`，无顶栏、无头像，直接 `.layui-container`。

```text
blockquote.layui-elem-quote
  「由于您首次使用本系统或因账号设备变动，现需您输入以下信息进行账户绑定。
    新设备绑定需间隔 0 天以上，请勿频繁更换绑定设备。」
form.layui-form.layui-form-pane
  .layui-form-item × 4（label + .layui-input-block > input.layui-input）
  .layui-form-item > .layui-btn-container
    button#submit.layui-btn.layui-btn-fluid「立即提交」
    button[type=reset].layui-btn.layui-btn-primary.layui-btn-fluid「重置」
.releave_div「 LeaveSystem v1.2.1 」
```

| 字段 | id / name | 约束（DOM 属性） |
| --- | --- | --- |
| 工号/学号 | `user_number` | `type=number`、`placeholder=您的6位工号或10位学号`、`oninput` 截断 10 位 |
| 姓名 | `user_name` | `type=text`、`maxlength=30`、placeholder「您的姓名」 |
| 身份证号 | `user_idcard` | `type=text`、`maxlength=18`、`onkeyup` 过滤为 `[\dxX]`、placeholder「您的身份证号」 |
| 手机号 | `user_phone` | `type=number`、`placeholder=您的手机号`、`oninput` 截断 11 位、`onkeyup` 过滤非数字 |

- 回车触发 `#submit` 点击；提交按钮受 3 秒冷却保护。
- 同样存在 `</from>` 闭合错误，本地版修正。
- 本地版不向任何学校服务提交身份证号等信息；表单仅做本地校验并把脱敏示意值保存在本地。默认示例数据不会预填真实证件号。

## 7. 本地复刻路由映射

本地单页应用使用 Hash 路由，既支持静态托管也保留上游可辨识路径：

| 本地 Hash 路径 | 组件 |
| --- | --- |
| `#/leave/apply/index.html`（默认） | `ApplyPage.vue` |
| `#/leave/report/index.html` | `ReportPage.vue` |
| `#/leave/account/index.html` | `AccountPage.vue` |
| `#/leave/login/register.html` | `RegisterPage.vue` |
| `#/leave/login/jump` | `JumpPage.vue` |
| `#/apply.html`、`#/report.html`、`#/account.html` | 重定向到规范路径 |

- 直接访问 `/` 时，宽屏显示桌面设备实验台（iframe 内加载 `?embed=1#/…`）；窄屏/真机自动无壳全屏进入应用。
- iframe 内带 `?embed=1`，应用本身不再嵌套壳子。

## 8. 本地复刻实现对照（2026-12-31 纠偏后）

- **路由**：`/apply`（默认重定向）、`/records`、`/account`、`/bind`、`/:pathMatch(.*)*`（404）。路由切换只替换 `.app-main` 内页面并滚回顶部，保留 `.app-viewport` 作为所有页面的共同容器。
- **外壳**：`App.vue` 将 `.app-viewport` 交给 `DeviceWorkbench` 的 slot；桌面时位于 `.device-frame > .device-viewport` 内，窄屏时位于全屏分支。路由切换不重建 `.app-viewport`，因此导航栏保持常驻。
- **AppHeader**：`header.classic-header > ul.layui-nav.app-classic-nav`；左起“请假”“销假”（`layui-this` 仅当前页）、右侧 `.float_right.nav-account`（头像 `span.layui-nav-img.nav-avatar` 为纯色首字 + `span.layui-nav-more` 小三角）。`dl.layui-nav-child.nav-account-menu` 含“账户设置”“更改绑定”（`RouterLink` `/account`、`/bind`）。在 `/account` 时头像项同样有 `layui-this` 及 `#7bc5ae` 底部 5px 细条；激活条不再涂满整个 tab。点击外部、Tab 失焦与 Escape 关闭下拉。
- **ApplyPage**（`src/pages/ApplyPage.vue`，根 `.layui-container.leave-page.apply-classic`）顺序：提示横幅 `blockquote.layui-elem-quote.layui-quote-nm` → 表单 `form.layui-form.layui-form-pane.leave-form`：姓名（`#stu_name` readonly，值来自账户）→ 开始时间 → 截止时间 → 请假类型（LayuiSelect）→ 病假续假条目（`#renewal_div`，仅特殊类型显示）→ 批假人 → 请假缘由（`.layui-form-item.layui-form-text`，label 占顶行全宽，`textarea#leave_comment` 在下方全宽）→ 上传按钮 + `#progress_div` → `#submit` 立即提交 / `#reset.layui-btn-primary` 重置。无 `releave_div`，无页内配置面板或编辑入口。时间字段是普通 `layui-input` 外观（无图标、无辅助字），点击弹出 Laydate 风格面板。
- **EvidenceUploader**：默认仅渲染原版按钮 `#upload_button.layui-btn.layui-btn-fluid`（文案“相关证明上传 (只允许16M以内的图片)”）；未选文件时 `#progress_div` 不可见。选中并校验通过后，`#progress_div.is-open` 只展示缩略图、文件名与大小、以及文本按钮“重新上传”“删除”，无虚线卡片和本地说辞。
- **RecordsPage**（`src/pages/RecordsPage.vue`，根 `.records-classic`）：可选提示横幅（默认 `recordsNotice` 为空，不渲染）→ `#pagebar` 之前为记录列表 → 分页。`RecordCard` 使用 `article.record-col > .layui-card.record-card`，header 显示“开始/截止”与右上角 `.layui-badge` 状态，body 默认隐藏，点击 header 展开（含假务编号、提交时间、请假人、专业班级、学号、手机号、时长、类型、缘由、证明、批假人及审批意见）；底部按状态显示“上传证明”“立即销假”“撤回申请”。每页 6 条（默认 9 条 → 2 页），分页为 `#pagebar.layui-laypage`：共 N 条、上一页、页码链接、下一页、到第输入框（显示当前页）、确定。默认 390 宽单行显示不溢出。
- **AccountPage**（`src/pages/AccountPage.vue`，根 `.account-classic`，`.app-viewport.is-account`）：`fieldset.layui-elem-field.layui-field-title.account-title > legend`“账户信息”，随后 7 个 `.layui-row.bottom_line.info_div`（`.note_div` 标签 + 值），字段为姓名、学号、专业班级、手机号、微信号、账户角色、绑定时间，每项标签在上（蓝色 `#4195b7`）、值在下，行高 30px、padding 15px、底部 1px 分隔线，最后一项无分隔线；“系统设置” legend 下两行：主动推送（左标签，右侧原版 Layui 开关 + 未开启/已开启）、系统主题（三个原生外观 radio：自动/明亮/暗黑，选中绿点）；底部 `.releave_div`“LeaveSystem v1.2.1”。预览内没有编辑按钮与本地存储说明。
- **BindPage**（`src/pages/BindPage.vue`，根 `.bind-classic`）：提示横幅只读显示 `store.state.registerNotice` 文本；`form.layui-form.layui-form-pane` 四行：工号/学号（`#user_number`）、姓名（`#user_name`，初始为账户姓名）、身份证号（`#user_idcard`，空，仅前端校验后丢弃）、手机号（`#user_phone`）；按钮“立即提交”（`data-testid="bind-submit"`）与“重置”（`data-testid="bind-reset"`）；底部 `.releave_div`“LeaveSystem v1.2.1”。无“本地校验/仅本地”等辅助文案。
- **侧栏编辑入口**：所有页面文案与数据通过 `WorkbenchContentPanel.vue` 分组编辑，不再挂在预览 DOM 中。
