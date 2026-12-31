# 接口定义与交互行为参考

> **仅作静态研读记录，不是可执行调用指南。** 本项目不会向 `studqj.henau.edu.cn` 发送任何请求；尤其不会提交请假、销假、上传、撤回、主题修改或退出登录等写操作。以下路径来自离线页面内联脚本。
>
> **当前实现提醒（2026-12-31 产品级精简后）**：销假页已改为 4 张静态示例卡片，不再提供展开详情、上传证明、撤回申请、立即销假或分页，下文对应流程为早期完整版记录；记录 CRUD 编辑面板已从侧栏移除。JSON 备份/导入/重置改在「内容编辑 › 高级选项」中完成，导入经 `validateState` 校验后由确认弹窗触发 `store.importState`，不再有独立的“本地数据与配置”弹窗。截图导出仅保留整页长图（默认 2×，可在高级选项切 1×/3×），文件名为 `henau-leave-<page>-<w>x<h>@<ratio>x-<yyyyMMdd-HHmmss>.<ext>`；账户字段已移除 `wechatId`、备份中旧字段被忽略，头像首字由姓名实时派生。

## 1. 上游请求契约（只读记录）

公共 `Post(url, data, callback, async=true)` 使用 jQuery `$.ajax({ type:'post', … })`，成功响应约定形如：

```json
{ "status": "success", "data": {} }
```

若 `data.status != "success"`，用 `data.data` 作为错误文案；兜底为「未知错误」。`async=false` 仅用于剪贴板写入/取消推送这类需要同步结果的旧实现。通用 `OpenConfirm` 使用 `layer.open`，标题栏关闭，按钮「确定 / 取消」，宽 300px，遮罩透明度 0.6。

| 功能 | 方法与路径 | 参数（来自调用点） | 调用点/后续行为 |
| --- | --- | --- | --- |
| 请假提交 | `POST /leave/apply/submit` | `stu_name`, `start_time`, `end_time`, `leave_type_number`, `leave_renewal_number`, `leave_comment`, `tea_number0` | 成功提示「提交成功」后跳转 `/leave/report/index` |
| 请假证明上传 | Layui upload → `/leave/apply/evidenceupload` | 默认文件字段；`accept:'file'`、`exts:'jpg|jpeg|bmp|gif|png'`、`size:16*1024` KB | 成功 `data.status=success`；`console.log(data.msg)`，界面提示「上传成功」 |
| 销假分页 | `POST /leave/report/loadleavepage` | `page`：零基页码 | 回调 `data` 传给 `show_leave_list(data)`，按数组渲染 |
| 销假证明上传 | Layui upload → `/leave/report/evidenceupload` | 文件 + `leave_number` | 成功后按当前页码重新加载 |
| 证明下载 | `POST /leave/report/evidencedownload` | `leave_number` | 回调 `data` 传 `EvidenceDownload(data)`；后者按图片尺寸开 Layer 显示 |
| 销假上报 | `POST /leave/report/report` | `latitude`, `longitude`, `report_comment`, `leave_number` | 非空返回视作失败原因并通过 `wx.openLocation` 展示位置；为空提示「销假成功」并刷新当前页 |
| 撤回申请 | `POST /leave/report/cancel` | `leave_number` | 成功提示「撤回成功」并刷新当前页 |
| 获取推送绑定密钥 | `POST /leave/wx_template_msg/getbindkey` | 无 | 同步请求；`CopyToClipboard(data)`，提示密钥已复制、10 分钟内关注公众号发送，并显示二维码图 |
| 取消推送 | `POST /leave/wx_template_msg/cancel` | 无 | 同步请求；成功才关闭开关 |
| 修改主题 | `POST /leave/account/ChangeThemes` | `themes`: `0/1/2` | 成功后整页 reload |
| 提交账户绑定 | `POST /leave/login/submit` | `user_number`, `user_name`, `user_idcard`, `user_phone` | 成功提示后跳转 `/leave/login/jump` |

脚本中还有 Click-to-copy 的 `CopyToClipboard`、图片预览 `EvidenceDownload`、`SubmitCooling` 等通用行为。本地版一律不请求上述端点。

## 2. 请假表单行为

### 2.1 字段与初始值

- 姓名：服务端渲染值并 `readonly`。本地示例为明确的虚构占位，且可编辑。
- 开始/截止：空，只通过 `laydate` 选择；格式 `yyyy-MM-dd HH:mm`。
- 类型默认选中第一项「事假」：`0=事假`、`1=病假`、`2=续假`（续假选项有 `special=1`）。
- 续假条目选项来自服务端渲染，属性 `end_time="yyyy-MM-dd HH:mm"`；示例文本模式为 `No.<假务编号> <end_time> 截止`。
- 批假人下拉当前只有一个初版值（`#approver0`），选项 `value` 为编号，展示文本包含姓名与批准范围；本地默认使用脱敏虚构姓名（林老师、王老师），选项文本由 `formatApproverLabel` 统一为 `姓名 (天数说明)`（半角括号，例如 `林老师 (1至7天)`、`王老师 (7天以上)`）；侧栏可增删批假人并分别编辑姓名与天数说明。
- 请假缘由无 `maxlength`；本地校验必填且最多 1000 字符，不在预览内显示字数计数或自创辅助文案。

### 2.2 时间约束

- 两个日期控件均以服务端当前时间 + 秒为 `min`；不能选更早时间。
- 续假自动补全：从 `#leave_renewal` 当前选中项的 `end_time` 取值，重新 `laydate.render({ elem:'#date_start', value:end_time, … })`。清空/切换续假条目会再次执行。
- 上游未发现对 `start_time <= end_time` 的显式客户端检查；本地版必须校验且显示字段级错误。
- 整 10 分钟：分钟列仅保留 `00/10/20/30/40/50`，日期时间列可滚动；本地版沿用并增加快捷选项约束。

### 2.3 提交流程

1. `SubmitCooling('#submit')` 挂了全局点击处理器：点击即 `disabled=true`，3 秒后恢复。
2. 自有 `click` 处理器读取七个字段并调用 `Post('/leave/apply/submit', …)`。
3. 成功 → `AlertSuccess('提交成功')` → 约 800ms 自动关闭后 `window.location.replace('/leave/report/index')`。
4. 上游未发现必填、时间顺序、字数等前置校验；本地模式提供完整校验并仅写入本地销假列表。

### 2.4 上传行为

```js
upload.render({
  elem: '#upload_button',
  url: '/leave/apply/evidenceupload',
  accept: 'file',
  exts: 'jpg|jpeg|bmp|gif|png',
  size: 16 * 1024, // KB
  before() { element.progress('upload_progress', '0%'); },
  progress(t) { $('#progress_div').show(); element.progress('upload_progress', Math.min(t, 99) + '%'); },
  done(data) { /* status=success → 100% + 上传成功；否则 上传失败：msg */ },
  error() { /* 0% + 上传失败 */ }
});
```

- `size:16*1024` KB = 16384 KB = **16 MiB**（16,777,216 字节），不是 16,000,000 字节。本地版以 `16 * 1024 * 1024` 字节为上限。
- 扩展名白名单为 `jpg/jpeg/bmp/gif/png`；上游 `accept:'file'` 会让文件选择器显示所有文件（依赖扩展名校验），本地版同时设置 `accept="image/jpeg,image/png,image/gif,image/bmp"` 并做 MIME + 扩展名双校验。
- 进度到完成前封顶 99%，完成后 100%；上传中禁用/防重复处理。
- 本地版：读取并校验 → 立刻生成缩略图 → 保存到 IndexedDB（二进制）与状态元数据（localStorage）→ 展示可删除/重传的预览；无网络请求。失败时给出具体原因（类型/大小/读取失败/本地存储失败）。

## 3. 销假列表行为

### 3.1 条目结构

`show_leave_list(leave_list)` 先 `empty()` 再循环拼接 HTML。每条数据用到的字段：

```text
leave_number, start_time, end_time, submit_time,
stu_name, grade, major, class, stu_number, stu_phone,
duration, leave_type_name, leave_type_special, renewal_number,
leave_comment, apply_status, overdue_count,
evidence_status, evidence_origin_name,
approval_info_list[{ tea_name, approval_complete, approval_comment }],
report_time, report_comment
```

- 状态只用于查表与操作分支；未识别的状态在原始代码中会产生 `undefined` 类名/文案，本地版将状态定义为封闭枚举并对导入数据校验。
- 折叠详情：事件委托 `$('#leave_list_div').on('click', '.card_header', …)`，点击卡片头 `siblings().toggle()`；详情默认隐藏。
- 操作按钮通过 `data-method="confirm_report|confirm_takeback"`、`data-leave-number`、`data-lid` 绑定；列表容器统一委托点击 `.layui-btn`。
- 证明已上传时展示 `evidence_origin_name` 文本链接，点击触发下载；在本地版中「已上传」证明可点开本地预览。
- 逾期次数 `overdue_count > 0` 时追加红色提示 `近期逾期 N 次`。

### 3.2 操作分支

| 条件 | 按钮/行为 |
| --- | --- |
| `evidence_status != 2` | 生成上传按钮（0、1、3 均生成；3 是上游逻辑上的边界情况，展示「已审核」但仍生成按钮，本地版修正为已审核不可上传） |
| `mask == 1`（待批准） | 暖色「撤回」→ 确认「确定要撤回此请假申请吗」→ `POST /leave/report/cancel` → 成功提示、保留当前页刷新 |
| `mask == 2`（已批准未销假、逾期未销假） | 「立即销假」→ 确认「确定要现在销假吗」→ `wx.getLocation(gcj02)` → `POST /leave/report/report` |
| 销假失败（返回非空字符串） | 用 `wx.openLocation` 展示返回的位置名称/原因；注意 `data != ""` 是失败分支 |
| 销假成功（返回空） | 提示「销假成功」，保留当前页刷新 |
| 状态 5 | 详情内显示 textarea `#comment_input{i}`；回车被阻止换行 |
| 状态 6 | 只读显示 `report_comment` |
| 状态 4/6 | 显示 `report_time` |

- 定位是上游销假的前置条件，强依赖微信 JS-SDK 与授权；失败路径在快照中不完整。
- 本地模式不使用真实定位、不请求微信 SDK。用户确认后直接在本地将对应申请更新为「正常销假」或「逾期已销假」、记录销假时间与原因；仅影响本地演示数据。

### 3.3 分页

- 初始服务端渲染 `count`，limit=6；页码按钮组仅 1 个（`groups:1`），不显示首尾页。
- `layout: ['count','prev','page','next','skip']`，即总数、上一页、页码、下一页、跳页输入框。
- 刷新时读取 `.layui-laypage-skip .layui-input` 当前值作为页码再请求。
- 本地版：记录增删后重新计算总页数并夹取当前页；最后一页删除后自动回退；空列表显示空状态；列表变化即写入 localStorage。

## 4. 账户与主题行为

### 4.1 主动推送

1. 开关 `switch(msg_bind)` 打开时调用 `GetBindKey()`：`Post(..., {}, cb, false)` 同步取回密钥 → 复制到剪贴板 → 弹窗「绑定密钥已复制到粘贴板，10分钟内关注并发送到下方公众号即可开启」并插入二维码 `<img>`。
2. 关闭时先 `OpenConfirm('确定要关闭主动推送吗')`；确定后调用 `CancelBind()` 同步请求，只有成功才把 `checked=false` 并 `form.render()`；请求前临时保持 `checked=true`。
3. 本地模式：开关初始关闭；点击只切换本地 `account.pushEnabled` 并通过简洁 Toast 提示“主动推送已开启/关闭”，不生成/复制任何密钥、不展示二维码、不请求微信接口。预览内不出现“本地演示”等标注。

### 4.2 主题

- 单选 `themes` 改变即提交 `0/1/2`，成功后刷新页面让主题样式生效。
- 本地模式：提交到 Pinia store + localStorage，即时切换，无需 reload；`auto` 通过 `matchMedia('(prefers-color-scheme: dark)')` 并监听系统变化。侧栏顶部的“暗黑 / 明亮 / 自动”分段控件与账户页单选共享同一状态，任一侧切换都会立即同步到另一侧和 `document.documentElement.dataset.theme`。

### 4.3 信息编辑

- 上游账户信息由服务端渲染只读；本地版不在预览页面内放编辑按钮，七个字段、主题、主动推送与全部页面内容都集中在桌面侧栏“内容编辑”分组中修改并自动保存（`localStorage`）。
- 绑定时间使用 `yyyy-MM-dd HH:mm` 格式；侧栏用文本输入编辑并校验格式。

## 5. 账户绑定行为

### 5.1 DOM 级约束

| 字段 | 规则 |
| --- | --- |
| 工号/学号 | 仅数字输入；placeholder 提示 6 位工号或 10 位学号；`oninput` 最长 10 字符 |
| 姓名 | 文本，`maxlength=30`；快照未见进一步字符集限制 |
| 身份证号 | 最长 18；`onkeyup` 将非 `[\dxX]` 清掉；真实后端可能校验校验位，前端快照未体现 |
| 手机号 | 数字，最长 11 |

- 顶部说明条全文：「由于您首次使用本系统或因账号设备变动，现需您输入以下信息进行账户绑定。新设备绑定需间隔 0 天以上，请勿频繁更换绑定设备。」
- 按钮：「立即提交」全宽主按钮、「重置」全宽主按钮（`layui-btn-primary` 在暗色主题中被覆写为红底）。提交受 3 秒冷却。
- 成功后跳转 `/leave/login/jump`；快照中该页出现错误态「身份信息不能为空」倒计时 3 秒，不能据此确定正常跳转结构。

### 5.2 本地增强校验

- 工号/学号：必填，允许 4–24 位字母、数字或连字符（`^[A-Za-z0-9-]{4,24}$`）。
- 姓名：1–30 个字符（去除首尾空白后非空）。
- 身份证号：选填；填写时只检查 15 位数字或 18 位（前 17 位数字，末位数字或 `X/x`）。不向任何服务核验，也不传 store、不写入 `localStorage`/IndexedDB/导出备份，提交成功即清空输入。
- 手机号：必填，`1[3-9]\d{9}`。
- 提交后仅把 `displayName`、`studentNumber`、`phone` 与当前时间写入本地账户并同步申请草稿姓名；不保留 `bindings` 历史或证件号。
- 预览内的提示横幅仍是上游原文（由 `registerNotice` 控制，可在侧栏编辑）；“本地校验/不保存证件号”等说明只放在 README 和本参考库中，不出现在预览页面。

## 6. 日期、提交与弹窗细节汇总

| 项目 | 上游行为 | 本地实现约定 |
| --- | --- | --- |
| 日期时间格式 | `yyyy-MM-dd HH:mm` | 相同；内部为本地时区字符串，不做 UTC 转换 |
| 分钟步进 | 10 分钟 | 10 分钟（分钟列仅 `00/10/20/30/40/50`，无自创快捷按钮） |
| 最小时间 | 服务端当前含秒 | 当前时间向上取整到下一个 10 分钟 |
| 开始/截止关系 | 未见显式校验 | 必填，开始 < 截止 |
| 续假开始时间 | 取续假条目 `end_time` | 同；并阻止手改到与所续条目冲突的非法组合（至少保证 ≤ 截止） |
| 提交冷却 | 3 秒 | 提交进行中禁用提交按钮；本地同步写入后按校验结果反馈，不重复创建 |
| 成功提示 | Layer 图标 1，800ms | 原版 `layer.msg` 风格的深灰半透明 Toast，2 秒后消失，`role=status` |
| 失败提示 | Layer 图标 2，5000ms | 字段级错误 + 顶部错误摘要，持久至修正 |
| 确认框 | Layer 确认，300px | 原生 `<dialog>` 风格自建模态，聚焦管理，Escape 关闭，移动端宽度自适应 |
| XSS 风险 | 列表用字符串拼接 HTML | 模板插值自动转义，绝不使用 `v-html` 渲染用户内容 |
| 本地存储结构 | 无 | 见 `refs/architecture-notes.md` |

## 7. 本地复刻实现对照（2026-12-31 纠偏后）

### 7.1 本地模式与上游边界

- 运行模式只有**纯本地**一种：源码中不存在 `fetch`/XHR/WebSocket 调用，也不代理上游接口。`refs` 中记录的上游路径只用于解释字段和行为来源；任何提交、上传、销假、撤回、主题切换、绑定都只修改浏览器本地状态并持久化。
- **写操作全部在本地闭环**：
  - 提交申请（`submitApplication`）：`validateApplyDraft` 全部通过后生成记录；`leaveNumber` 由 `nextLeaveNumber(records, now)` 随机生成 6 位编号（避开现存编号及抓包观测值 337297，范围 337298–999999；写满时提交报错并拒绝覆盖）；`status=0`（待批准）；时长由起止时间计算；批假人转为一条 `approved: false` 的审批步骤；草稿中的证明元数据迁移到新记录 `evidenceByKey[rec.id]` 并同步 `evidenceStatus='uploaded'` / `evidenceName` / `evidenceId`，随后清空草稿和 `evidenceByKey.apply`；保留表单默认值/类型/批假人。
  - 立即销假（`reportRecord`）：仅 `status=3`（已批准未销假）或 `5`（逾期未销假）可操作；状态 3 → `4` 正常销假，状态 5 → `6` 逾期已销假且**必须填写说明**（空白时返回“逾期销假需要填写原因说明。”）；写入 `reportTime` 与可选 `reportComment`。其他状态返回“当前状态不能销假。”；记录不存在返回“记录不存在或已被删除。”。
  - 撤回申请（`withdrawRecord`）：仅待批准记录可撤回，`status=0` → `1`（已撤回），返回布尔值。
  - 上传证明：可在已批准未销假（3）/逾期未销假（5）等需要证明的卡片上重传，更新 `evidenceStatus/name/id` 与对应 blob；删除证明后同步清理 `evidenceByKey` 和 IndexedDB，不留下孤儿文件。
- **状态标签与徽标色**（`src/lib/leave-meta.ts`，`LEAVE_STATUS_META`）：0 待批准 blue `#0080E0`；1 已撤回 green；2 已驳回 red `#D00000`；3 已批准未销假 orange `#c09020`；4 正常销假 green；5 逾期未销假 red；6 逾期已销假 red；7 已截止 red；8 已续假 green。证明状态：`none` 未上传、`required` 需要但还未上传、`uploaded` 已上传、`reviewed` 已审核。
- **卡片按钮判定**（`src/lib/leave-meta.ts` + `RecordCard.vue`）：`canWithdrawRecord` 仅状态 0 →“撤回申请”；`canReportRecord` 状态 3/5 →“立即销假”；`canUploadRecordEvidence` 为 `evidenceStatus` 是 `none` 或 `required`（对所有记录状态开放补传）→“上传证明”；`evidenceStatus` 为 `uploaded/reviewed` 时只读预览，不显示“上传证明”。撤回、销假等操作均先经弹窗确认再改本地 store。

### 7.2 表单校验（`src/lib/validation.ts`）

- 申请（`validateApplyDraft`）：姓名必填且不超过 40 字符；请假类型必须存在；开始时间必填、格式有效且不早于当前时间，类型 `special=true` 时必须选择续假条目且开始时间需等于该条目的截止时间；截止时间必填、格式有效且晚于开始时间；批假人必填且存在；请假缘由必填且不超过 1000 字符。返回字段级错误并以 `.leave-field-error` 提示显示在对应控件下方（时间与下拉错误由控件内联呈现）。
- 绑定（`BindPage.vue` 内校验）：姓名必填且不超过 30 个字符；学号必填并匹配 `^[A-Za-z0-9-]{4,24}$`；身份证号为选填，填写时只检查 `^(\d{15}|\d{17}[\dXx])$`；手机号必填并匹配 `^1[3-9]\d{9}$`。身份证号**只用于本次前端校验，不传 store、不写入 localStorage/IndexedDB**，提交成功即清空输入。
- 绑定只更新 `account.displayName/studentNumber/phone`、按当前时间写 `bindTime`，保留专业班级/微信号/账户角色等本地示例信息，并同步当前申请草稿的姓名。

### 7.3 上传证明链路（`src/lib/evidence-file.ts`、`src/lib/evidence-db.ts`、`src/components/EvidenceUploader.vue`）

- 常量 `MAX_EVIDENCE_BYTES = 16 * 1024 * 1024`。允许扩展名 `jpg/jpeg/png/gif/bmp`，同时核对 MIME（含 `image/jpg`、`image/pjpeg`、`image/x-ms-bmp` 兼容别名）；既查扩展名又查 MIME，不放行 SVG/HTML/PDF 等伪装文件。
- 错误文案（`EVIDENCE_ERROR_MESSAGES`，`evidence-file.ts`）：空文件 →“请选择需要上传的图片文件。”；格式不符 →“文件格式不支持，仅允许 JPG、JPEG、PNG、GIF、BMP 图片。”；超限 →“图片大小不能超过 16MB，请压缩或更换图片后重试。”；扩展名与 MIME 不一致 →“文件扩展名与图片类型不一致，请选择真实有效的图片文件。”。错误只在 `#progress_div` 内以原版提示样式显示，不弹现代卡片、不写“本地”。
- 通过校验后：读取为本地 Object URL 做即时预览 → `canvas` 生成最长边 960 的 JPEG 缩略图（`previewDataUrl` 用于列表/导出/刷新后回显）；完整二进制写入 IndexedDB `henau-leave-evidence` / store `files`（key 为证据 ID）；元数据（id、name、mime、size、uploadedAt、previewDataUrl、width、height）写入 store 的 `evidenceByKey[contextKey]`（申请草稿 `apply`，记录用 `rec.id`）并持久化；`URL.createObjectURL` 在替换/删除/卸载时释放。
- 界面：默认只有 `#upload_button`；选中并校验通过后 `#progress_div.is-open` 显示缩略图（data-testid=`evidence-thumb`）、文件名、大小（KB/MB 一位小数）、“重新上传”“删除”文本按钮；无效文件不进入 `#progress_div`，只显示 `evidence-error` 并保留先前有效证明或清空文件选择；重新选择可覆盖；删除同步清 IndexedDB 与 store 并复位 input，允许再次上传同一文件。刷新页面后缩略图从 `previewDataUrl` 立即回显。

### 7.4 本地存储、备份与重置

- `localStorage` 键：`henau-leave:v1:state`（`STORAGE_KEY`，`src/lib/storage.ts`）；`indexedDB` 库：`henau-leave-evidence`，store：`files`。存储状态包含 `schemaVersion`、`theme`、`account`、`avatar`、`registerNotice`、`recordsNotice`、`applyConfig`、`applyDraft`、`evidenceByKey`、`records`（旧备份中的 `editMode` 兼容字段会被忽略，不再写入新状态）。`previewDataUrl` 只接受 PNG/JPEG/WebP/GIF/BMP 的 base64 data URL。
- **JSON 导出**由侧栏底部“备份 / 导入 / 重置”打开“本地数据与配置”弹窗触发：`serializeBackup` 输出格式化后的完整状态 JSON（含证据缩略图 `previewDataUrl`，**不含**完整上传原图二进制；原始 Blob 留在 IndexedDB）。过旧的 `schemaVersion`、缺失/类型错误字段、未知枚举、不合法的记录编号、超过 2MB 的导入文件均拒绝并给出具体错误；校验通过后先展示摘要，由用户点击“确认覆盖导入”才调用 `store.importState(next)`，替换状态并只清理“旧状态引用但新状态不再引用”的证据 blob（本机备份仍引用的 IndexedDB 原图会保留），由持久化监听写回 `localStorage` 并提示导入成功，不刷新整页。
- **恢复默认数据**：弹窗内“恢复默认数据”按钮先经 `ConfirmDialog` 二次确认，再调用 `store.resetAll()`：替换状态为默认值后清理全部旧证据 blob，状态恢复为 `createDefaultState()`（暗色、默认示例账户、默认申请草稿与配置、9 条示例记录），持久化监听写回 `localStorage`，关闭弹窗并提示“已恢复默认数据”。
- 主题切换（`setTheme`）写 store 与 `localStorage`；`ResolvedTheme`：`dark` 恒暗、`light` 恒亮、`auto` 按 `matchMedia('(prefers-color-scheme: dark)')` 并监听变化；`App.vue` 同步 `document.documentElement.dataset.theme`，只影响预览内样式，侧栏与弹窗由同一主题令牌驱动。

### 7.5 日期时间选择器

- 输入值统一为 `YYYY-MM-DD HH:mm`（24 小时制、两位月日时分、无秒）；最小粒度 10 分钟：分钟列仅 `00/10/20/30/40/50`，小时 00–23 全部列出；同一天早于当前时刻（或配置最小值）的单元格禁用；`确定` 在未选完整日期或时间无效时禁用；`取消`/点击外部/Escape 关闭且不改值。弹层无独立“此刻”自定义文案，保持原版 Laydate 的标题行、当前值与日历/时间双栏外观。
- 提交/续假选择联动：请假类型切到 `special=true` 时自动选首条续假选项并把草稿开始时间同步为该续假条目的 `endTime`（`syncRenewalStart`），保证续假时间衔接；切回普通类型清空 `renewalId` 并恢复可用日期范围。

### 7.6 分页与记录交互

- 销假页每页 6 条，`totalPages = Math.max(1, Math.ceil(records.length / 6))`；页码下拉不需要，使用“上一页/页码 1..N/下一页/到第 [input] 页 确定”；当前页在跳页输入框中同步显示，输入超出范围自动夹到 `1..totalPages`；切换页码后把 `.app-main` 滚回顶部。新增/删除记录后若当前页越界自动回退。
- 卡片 header（显示开始/截止与状态徽标）可点击或键盘 Enter/Space 展开折叠详情，按钮“上传证明 / 撤回申请 / 立即销假”位于展开后的 `.button_div` 内，显示条件见 7.1；详情含时长/类型/缘由/证明/近期逾期/批假人审批意见/销假时间与说明。“相关证明”点击或 Enter/Space 打开页内 `BaseModal` 预览（优先 `previewDataUrl`，缺失时从 IndexedDB 读取 blob 生成 Object URL，关闭时释放）；折叠状态仅在组件内维护，不持久化。
- 任何页面不请求上游；所有写操作（提交、上传、销假、撤回、绑定、主题、内容编辑）都在本地 store/IndexedDB 内完成，可离线运行。

## 8. 侧栏批假人编辑与多格式导出（2026-12-31 收口）

- **批假人配置**：`state.applyConfig.approvers` 每项为 `{ id, name, scope }`。默认 `林老师/1至7天`、`王老师/7天以上`（纯虚构，半角括号输出）。侧栏“请假类型、批假人与续假条目”分组支持修改姓名与天数说明、增删条目；申请页与记录编辑器读取统一格式化结果 `姓名 (scope)`，修改后立即同步并写入 `localStorage`。
- **侧栏与舞台**：中性灰 Layui 风侧栏（`#191919` / `#1f2122` / `#2d3132`，`1px solid #383d3f`，2–4px 圆角，`#006057` 主操作、`#712121` 危险按钮本体），顶部为品牌 + 暗黑/明亮/自动分段开关 + 三个页签（机型 / 内容编辑 / 截图导出）。舞台是纯黑径向渐变画布，仅居中手机框与底部一行“机型 · 宽 × 高 px · 缩放百分比”标注；无顶部横幅、无重复胶囊标签、无常驻本地卡片。
- **图标**：依赖 `lucide-vue-next`，侧栏/弹窗/导出面板/工具条均用其 Vue 组件，统一 `:stroke-width="1.75"`；`.app-viewport` 内保持 Layui 图标字体不变。
- **导出格式**：`WorkbenchExportPanel.vue` 截图前先调用 `dismissAllToasts()` 并临时隐藏 `.toast-region`（截图结束在 `finally` 中恢复），确保连续导出时上一张的导出提示及其离场动画不会被截入下一张图片；随后以 `toPng` 截取 `.app-viewport`，PNG 直接输出；JPEG（MIME `image/jpeg`、质量 0.92、扩展名 `.jpg`）与 WebP（MIME `image/webp`、质量 0.92、扩展名 `.webp`）在 Canvas 2D 上先填充当前主题纯色背景（暗 `#191919` / 亮 `#fcfcfc`）再编码。文件名 `henau-leave-<page>-<view|full>-<w>x<h>@<ratio>x-<yyyyMMdd-HHmmss>.<ext>`。导出模式（当前视口/整页）× 1×/2×/3× × 三格式均可用；`toDataURL` 返回的 MIME 不匹配时提示浏览器不支持并中止。
- **Toast**：`ToastHost.vue` 改为原版 `layer.msg` 风格：深灰半透明底、无状态彩色圆点、小圆角、居中显示，成功/错误仅由图标与短文案区分。
- **清理**：`src/components/ui/AppIcon.vue` 已删除，旧内联散落 SVG 已替换；未使用的工作台设计令牌（`--tone-*`、未用圆角/阴影等）已从 `base.css` 移除；`LocalDataModal` 的演示化标签改为“示例记录 / 恢复默认数据”。
