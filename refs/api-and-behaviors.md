# 接口定义与交互行为参考

> **仅作静态研读记录，不是可执行调用指南。** 本项目不会向 `studqj.henau.edu.cn` 发送任何请求；尤其不会提交请假、销假、上传、撤回、主题修改或退出登录等写操作。以下路径来自离线页面内联脚本。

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
- 批假人下拉当前只有一个初版值（`#approver0`），选项 `value` 为编号，展示文本包含姓名与批准范围；本地版用虚构角色名并支持多个候选。
- 请假缘由无 `maxlength`；本地版建议 1–500 字并显示计数，这属于本地增强。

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
3. 本地模式：开关初始关闭；打开只展示本地演示弹窗，不生成/复制任何真实密钥，不展示真实公众号二维码；关闭同样确认并更新本地状态。界面明确标注「本地演示」。

### 4.2 主题

- 单选 `themes` 改变即提交 `0/1/2`，成功后刷新页面让主题样式生效。
- 本地模式：提交到 Pinia store + localStorage，即时切换，无需 reload；`auto` 通过 `matchMedia('(prefers-color-scheme: dark)')` 并监听系统变化。

### 4.3 信息编辑

- 上游账户信息由服务端渲染只读；本地版七个字段均可直接编辑并自动保存。
- 绑定时间使用 `yyyy-MM-dd HH:mm` 格式；本地编辑用文本输入并校验格式。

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

- 工号/学号：只允许 6 位数字（工号）或 10 位数字（学号）。
- 姓名：1–30 个字符（去除首尾空白后非空）。
- 身份证号：18 位，前 17 位数字，末位数字或 `X/x`；本地仅按格式与校验位算法校验，不向任何服务核验，且默认示例为空/脱敏占位。
- 手机号：`1[3-9]\d{9}`。
- 提交后只把校验通过的结果写入本地账户与 `bindings` 历史（身份证号在本地状态中默认仅保留掩码，避免保存完整证件号；如用户编辑需完整输入则界面不回显完整号码）。
- 更正上游文案错别字前保留原文于参考，此处不改写历史事实；本地说明条可以使用更清晰的本地模式表述。

## 6. 日期、提交与弹窗细节汇总

| 项目 | 上游行为 | 本地实现约定 |
| --- | --- | --- |
| 日期时间格式 | `yyyy-MM-dd HH:mm` | 相同；内部为本地时区字符串，不做 UTC 转换 |
| 分钟步进 | 10 分钟 | 10 分钟；快捷「下一整十分钟」 |
| 最小时间 | 服务端当前含秒 | 当前时间向上取整到下一个 10 分钟 |
| 开始/截止关系 | 未见显式校验 | 必填，开始 < 截止 |
| 续假开始时间 | 取续假条目 `end_time` | 同；并阻止手改到与所续条目冲突的非法组合（至少保证 ≤ 截止） |
| 提交冷却 | 3 秒 | 同步按钮禁用 2 秒；本地即时写入，不重复创建 |
| 成功提示 | Layer 图标 1，800ms | 内联 Toast，2 秒后消失，`role=status` |
| 失败提示 | Layer 图标 2，5000ms | 字段级错误 + 顶部错误摘要，持久至修正 |
| 确认框 | Layer 确认，300px | 原生 `<dialog>` 风格自建模态，聚焦管理，Escape 关闭，移动端宽度自适应 |
| XSS 风险 | 列表用字符串拼接 HTML | 模板插值自动转义，绝不使用 `v-html` 渲染用户内容 |
| 本地存储结构 | 无 | 见 `refs/architecture-notes.md` |
