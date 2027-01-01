# 样式、主题与响应式参考

> 依据：2026-12-31 上游页面快照的内联 `<style>` 与旧 `leave_proxy.py` 的手机壳模板。下列色值和选择器来自静态源码，不含任何用户数据或凭证。

## 1. 上游依赖

| 依赖 | 引入位置 | 用途 |
| --- | --- | --- |
| `/layui/dist/css/layui.css` | 四个核心页 `<head>`，`media="all"` | 栅格、导航、表单、按钮、卡片、徽标、分页基础样式 |
| `/js/jquery.min.js` | 页面底部 | DOM 操作与 `$.ajax` |
| `/layui/dist/layui.js` | 页面底部 | `element`、`layer`、`form`、`laydate`、`upload`、`laypage` |
| `/js/jweixin-1.6.0.js` | 销假页底部 | 仅销假定位：`wx.config`、`wx.getLocation`、`wx.openLocation` |

- 页面为服务端渲染的独立 HTML，每页重复内联样式与公共脚本。
- 公共脚本定义 `LayUse`、`AlertSuccess`、`AlertFailed`、`Msg`、`OpenConfirm`、`Post`、`SubmitCooling` 等辅助函数；头像、弹窗和提示文案由 Layui 驱动。
- 本地复刻**不引入** jQuery、Layui、微信 JS-SDK 或外部 CDN，使用 Vue 3 组件 + 设计令牌重建，因此不存在上游脚本加载依赖；视觉和交互仍以本文件为参照。

## 2. 上游内联样式结构

每个页面的 `<head>` 至少有三段样式：

1. **主样式**：通用规则 + 主题相关覆盖（快照中配有暗色覆盖规则）。
2. **页面/模块专用样式**：如请假页的 `.date` 与时间选择器规则、账户页的 `.info_div` 等、销假页的 `.card_header` 等。
3. **导航样式**：`<head>` 结束处或 `<body>` 内导航之后出现，显式写 `.layui-nav` 亮色导航规则。

由于大量 `!important`、重复选择器和未分层覆盖并存，快照里同一选择器可能出现多次不同值，最终效果依赖顺序与优先级。

### 2.1 基础排版与工具类（原值）

| 选择器 | 值 |
| --- | --- |
| `body` 浅色基线 | `background: #fcfcfc` |
| `.float_right` / `.float_left` | `float: right` / `left` |
| `.clearfix:after` | `content:""; display:block; height:0; clear:both; visibility:hidden` |
| `.layui-card-body` | `line-height: 30px` |
| `.layui-quote-nm` | `border-left: 5px solid #e1dcd9`（后又被主题块覆盖） |
| `.overdue_count_font` | `color: #d00000` |
| `.evidence_link_font` | `color: #2060d0` |
| `.releave_div` | `text-align:center; margin-top:20px; margin-bottom:10px; color:#999999` |

### 2.2 暗色块色值（快照主样式内）

| 元素/选择器 | 背景或边框 | 文字 |
| --- | --- | --- |
| `body` | `#191919` | — |
| `.layui-container` | `#151617` | — |
| `a` / 通用文字 | — | `rgb(191,191,191)` |
| `ul.layui-nav` | `#191919`，稍后又覆盖为 `#303030`（导航加亮） | — |
| 表单标签 `label.layui-form-label` | `#383d3f` | 先 `#a9a9a9`，后 `rgb(191,191,191)` |
| `input`、`textarea#leave_comment` | `#2d3132` | 输入框 `#fffafa` / `rgb(191,191,191)` |
| 下拉列表 `dl.layui-anim.layui-anim-upbit` | `#2d3132` | `#fffafa` |
| 选中下拉项 `.layui-form-select dl dd.layui-this` | `#3d72ee` | — |
| Layui 卡片 `.layui-card` | `#2d3132` | — |
| 详情行文字 `.layui-row` | — | `rgb(191,191,191)` |
| 引文条 `.layui-quote-nm` | 左边框 `#baafa8`，另一处 `#009688` | `rgb(191,191,191)` |
| 主按钮 `#submit`、`#upload_button`、`button_body` | `#006057` | 按钮通用 `rgb(191,191,191)` |
| 重置按钮 | `#712121` | `#fffafa`（主按钮样式） |
| 提交按钮（暖色操作） | `.layui-btn-warm: #967110` | — |
| Layer 弹窗内容 `.layui-layer-content` | `rgb(34,34,37)`（源码写 `rgb(34 34 37)`） | `#ded8d8` / `rgb(191,191,191)` |
| Layer 标题 `.layui-layer-title` | `rgb(43,43,44)` | `#ded8d8`，下边框 `#655d5d` |
| Layer 按钮栏 | `rgb(34,34,37)` | — |
| Layer 主按钮 `.layui-layer-btn0` | 边框/背景 `#1571b5` | — |
| Layer 次按钮 | 边框/背景 `#7d7d7d` | — |
| 进度、开关等激活态 | `.layui-form-onswitch: #259043` | — |
| 主题/表单 `note_div`（账户页） | — | `#005577`；暗色块中为 `#4195b7` |
| 暗色字段说明 | — | `.note_div: #4195b7` |
| 日期选择器 `.layui-laydate` | `#2d3132` | `#fffafa` |
| 日期选择器日期格 | — | `#d2d2d2`；非本月 `#666`；禁用 `#666` |
| 日期时间列表容器 `.layui-laydate-list` | `rgb(56,61,63)` | — |
| 分页 `.layui-laypage a/span` | `#383d3f` | `rgb(191,191,191)` |
| 分页输入/按钮 | `#383d3f`，后覆盖 `#576f7b` | `rgb(191,191,191)` / `#fffafa` |
| 分页当前页 `.layui-laypage-em` | `#191919` | `rgb(191,191,191)` |
| 遮罩/浮层按钮 `.layui-layer-btn a` | `#6d6464` | — |
| 离屏 `.leave_item_bg` | `#151617` | — |

### 2.3 状态徽标与语义色

| 语义 | 最终内联值 | 备注 |
| --- | --- | --- |
| 蓝 `.layui-bg-blue` | `#0080E0` | 待批准 |
| 绿 `.layui-bg-green` | 沿用 `layui.css` 的绿色（页面内联未重写） | 已撤回、正常销假、已续假 |
| 红 `.layui-bg-red` | `#D00000` | 已驳回、逾期类、已截止；暗色块前部还出现过 `#FF0000` |
| 橙 `.layui-bg-orange` | `#c09020` | 已批准未销假；前部覆盖值为 `#af7e00` |
| 徽标文字 | `#ffffff` | — |
| 逾期次数辅助色 | `#d00000` | `.overdue_count_font` |
| 证明文件链接 | `#2060d0` | `.evidence_link_font` |
| 版本号灰 | `#999999` | `.releave_div` |

### 2.4 下划线与分隔线

| 选择器 | 值 |
| --- | --- |
| `.bottom_line` | `border-bottom: 1.2px solid #dddddd`；暗色块最终覆盖为 `#8e8e8e` |
| `.layui-card-body`（销假页） | `border-top: 1.2px solid #9f9f9f`，但卡片头部 `.card_header { border-top: 0 }` |
| `.info_div` | `padding: 15px` |
| `.account_legend` | 继承 `legend` 字重；账户页 `margin-left: 5px; padding: 0 10px; font-size: 14px; font-weight: bold` |
| `.layui-field-title` | `margin-top: 15px !important; margin-bottom: 5px` |

### 2.5 亮色导航（块 3）

```css
.layui-nav { background-color:#f0f0f0; padding:0 3.8%; }
.layui-nav .layui-nav-more { border-top-color:#535353; }
.layui-nav .layui-nav-mored { border-color:transparent transparent #535353; }
.layui-nav .layui-nav-item a,
.layui-nav .layui-nav-item a:link,
.layui-nav .layui-nav-item a:visited,
.layui-nav .layui-nav-item a:active { color:#000000; padding:0 17px; }
.layui-nav .layui-this:after,
.layui-nav-tree .layui-nav-itemed:after { background-color:#7bc5ae; }
.layui-nav-bar { background-color:#50a080; }
```

冲突说明：快照中主样式里的暗色 `ul.layui-nav { background-color:#303030 !important; }` 优先级高于块 3 的 `.layui-nav { background-color:#f0f0f0; }`，因此暗色模式导航实际保持深灰；亮色模式应去除该 `!important`。本地版用语义令牌统一管理，不再用相互打架的 `!important` 片段。

## 3. 主题切换机制

### 3.1 上游机制

- 入口：账户设置页 `input[name=themes][lay-filter=themes]`，`0=自动`、`1=明亮`、`2=暗黑`。
- 行为：`form.on('radio(themes)')` 触发 `POST /leave/account/ChangeThemes`，参数 `themes`；成功后 `window.location.reload()`。
- 服务端保存偏好并在下一次 HTML 渲染时输出对应主题覆盖 CSS；页面没有 `prefers-color-scheme` 媒体查询，除 `自动` 选项语义外，快照本身不足以确认服务端「自动」的判定实现。
- 没有发现 `localStorage` 或 `document.documentElement` 主题类切换；上游是服务端渲染/会话驱动的主题。

### 3.2 本地复刻规则

- 主题偏好存入本地状态：`auto`（默认）跟随 `prefers-color-scheme`；`light` 强制亮色；`dark` 强制暗色。
- 由根节点 `data-theme="light|dark"` + CSS 自定义属性切换，颜色、弹窗、日期选择器、滚动条、输入框均有完整令牌。
- 本地版保留 `#006057` 墨绿、`#712121` 暗红、`#191919/#151617/#2d3132` 暗色层次等辨识度，同时提高对比度与触控尺寸。
- 不使用 `!important` 互相覆盖；组件只消费令牌。

## 4. 日期时间选择器规则（laydate）

### 4.1 配置

```js
laydate.render({
  elem: '#date_start',
  type: 'datetime',
  format: 'yyyy-MM-dd HH:mm',
  trigger: 'click',
  min: '2026-12-31 12:59:00' // 服务端当前时间，含秒
});
```

- `#date_end` 使用同样配置；`min` 是快照抓取时服务端时间，仅作格式示例。
- `type=datetime` 输出 `yyyy-MM-dd HH:mm`，只到分钟。
- `trigger=click` 防止移动端输入法打断弹层。
- `min` 带秒，避免选择当前分钟内已过去的时刻；本地版采用「当前时刻 + 1 分钟」为最小可选分钟并校验开始 ≤ 截止。

### 4.2 「只显示整 10 分钟」

```css
.laydate-time-list ol { overflow-x:hidden !important; overflow-y:auto !important; }
.laydate-time-list ol:hover { } /* 空规则 */
.layui-laydate-content > .layui-laydate-list { padding-bottom:0; overflow:hidden; }
.layui-laydate-content > .layui-laydate-list > li { width:50%; }
.layui-laydate-content > .layui-laydate-list > li:nth-child(2) > ol > li:nth-child(-n+10):nth-child(n+2),
.layui-laydate-content > .layui-laydate-list > li:nth-child(2) > ol > li:nth-child(-n+20):nth-child(n+12),
/* …每 10 个一组重复，直到 (-n+60):nth-child(n+52) */ {
  display:none;
}
```

- 第二个时间列是分钟列。每组选择器隐藏 2–10、12–20、…、52–60，仅保留第 1、11、21、31、41、51 项，即分钟 `00/10/20/30/40/50`。
- 时间列可纵向滚动、不可横向溢出；`.layui-laydate-content` 内日期单元格可点选。
- 本地版自建的时间选择器沿用 10 分钟步进，同时支持「此刻」快捷选择、遵守最小时间、起点/终点联动并限制在视口内。

## 5. 账户与销假页面专属样式

### 5.1 账户设置

```css
.bottom_line { border-bottom: 1.2px solid #dddddd; }
.note_div { color: #005577; }
.info_div { padding: 15px; }
.layui-elem-field legend { margin-left:5px; padding:0 10px; font-size:14px; font-weight:bold; }
.layui-field-title { margin-top:15px !important; margin-bottom:5px; }
.layui-form-switch { margin:0; vertical-align:baseline; }
.layui-input-block { margin-left:0; min-height:0; }
.layui-form-radio { line-height:0; margin:0; padding-right:5px; }
```

### 5.2 销假

```css
#pagebar { text-align:center; }
.layui-card-body { border-top:1.2px solid #9f9f9f; }
.card_header { border-top:0; }
.bottom_line { border-bottom:1.2px solid #dddddd; }
.auto_break { text-indent:2em; word-wrap:break-word; word-break:break-all; }
.button_div { margin:10px 0 5px 0; text-align:center; }
.button_body { margin:0 20px; float:none; }
.comment_input { border-color:#ffffff; min-height:60px; margin:0 0 6px 0; }
```

### 5.3 请假

- 内联脚本额外注册了日期时间字段 `.date`，没有独立样式块；选择器外观沿用 `laydate` 主题与 Layui 输入框。
- 续假相关元素复用标准 `layui-form-item`，仅 `#renewal_div` 控制显隐。

## 6. 响应式与移动视口

- 上游 `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">`，属于禁止缩放的旧式移动配置；本地版改为允许缩放以符合可访问性。
- 上游内联 CSS 没有自定义 `@media` 断点；布局主要依赖：
  - `.layui-container` 居中，宽度由 Layui 断点控制；
  - `.layui-col-md12` 占满 12 列；
  - 动态按钮 `layui-col-xs4` / `layui-col-xs10` 按 12 栅格分配；
  - 固定 `.layui-form-label` 宽度 + `.layui-input-block` 左外边距。
- 这些固定标签宽度、浮动和 `!important` 在 360px 及更窄视口容易拥挤，且 Layer/Laydate 的固定面积可能超出视口。本地版当前的处理原则：
  - `.app-viewport` 内保留上游 DOM 结构与 `layui-form-pane` 栅格规则（`classic-upstream.css` 原样提取），不改成自定义语义化布局；
  - 仅通过 `.app-viewport` 作用域内的 `max-width`、`min-width: 0`、`overflow-wrap:anywhere` 与少量断点修正防止长文本撑破视口；
  - 弹层限制 `max-width` 与 `max-height` 并可内部滚动，坐标相对 `.app-viewport` 计算；
  - 页面动作按钮采用 `.button_div` + `.button_body` 居中单行布局，保证 360–430px 下不溢出。
- 本地版目标视口（CSS 像素）：
  - 小屏 iOS：`375×667`
  - 主流 iOS：`390×844`、`393×852`、`402×874`、`430×932`
  - 主流 Android：`360×800`、`384×854`、`412×915`
  - 自定义宽高：建议范围宽 `320–480`、高 `568–1000`
- 应用布局断点由容器宽度决定（360 以下用紧凑间距；700 以上不再出现，因为移动壳最宽 480），壳子与外层工作台另行适配。

## 7. 旧手机壳（历史实现，已被第 8 节工作台替代）

旧 `leave_proxy.py` 的 `SHELL_HTML` 关键值：

```css
body { min-height:100dvh; padding:12px; display:flex; align-items:center; justify-content:center;
  background: radial-gradient(900px 520px at 50% 0%, #1d2324 0%, #111414 58%, #0c0e0e 100%); }
.phone { width:390px; height:min(844px, calc(100dvh - 54px)); position:relative; overflow:hidden;
  background:#191919; border:1px solid rgba(255,255,255,.10); border-radius:28px;
  box-shadow: 0 0 0 6px #202324, 0 0 0 7px rgba(255,255,255,.055), 0 30px 80px rgba(0,0,0,.55); }
.phone iframe { width:100%; height:100%; border:0; background:#191919; }
@media (max-width:430px) { body{padding:0} .phone{width:100vw;height:100dvh;border:0;border-radius:0;box-shadow:none} .caption{display:none} }
@media (max-height:620px) { .phone{height:calc(100dvh - 24px)} .caption{display:none} }
```

问题与本地版修正：

| 旧实现 | 本地版 |
| --- | --- |
| `.phone` 固定 `width:390px`，`box-sizing:border-box`（壳内 `* { box-sizing:border-box }`）叠加 `1px` 边框，内容区只有 388px | 设备视口节点显式 `box-sizing:content-box; border:0`，`width/height` 就是 iframe 的布局视口；装饰环用伪元素/外阴影绘制，不参与盒模型 |
| 仅 390×844 一档 | iOS/Android 共 8 个预设 + 自定义宽高 |
| 低于 430px 或高度紧张时丢失壳信息、修改高度但宽度仍固定 | 桌面工作台按可用区域等比缩放**预览**，内部 iframe 的 CSS 视口不变；窄屏（<768px）或应用自身嵌入模式自动无壳全屏 |
| 高设备在矮屏幕直接截断 | fit-to-stage 缩放 + 可滚动工作台；实际布局像素始终等于所选设备尺寸 |
| 健康检查暴露上游与实际壳版本，代理保存真实 Cookie 并可转发任意方法 | 本地版无上游代理、无凭证、无跨域请求；仅浏览器本地数据 |

## 8. 本地复刻实现对照（2026-12-31 纠偏后）

### 8.1 样式源与隔离

- 唯一 Layui 依赖为 `node_modules/layui`（npm 锁定 **2.6.0**，不是 2.5.6）；`src/main.ts` 仅引入 `layui/dist/css/layui.css`。仓库无 `public/vendor/layui` 副本。
- 层叠顺序（`src/main.ts`）：`layui.css` → `base.css`（桌面侧栏/外壳与 `.app-viewport` 容器结构）→ `classic-upstream.css`（脱敏提取的 194 行纯规则，全部以 `.app-viewport` 开头）→ `classic-overrides.css`（暗色基线补全）→ `classic-pages.css`（销假详情、操作按钮、分页、弹窗等限定在 `.app-viewport` 的暗色补充）→ `classic-light.css`（亮色覆盖）。工作台组件样式 scoped。
- 工作台组件样式 scoped（`device-workbench.css`），所有类以 `wb-` / `device-` 为前缀；预览内业务外观（导航、表单、卡片、徽标、弹窗）全部来自 `classic-*`。

### 8.2 导航修正

- `.classic-header` 60px；`ul.layui-nav.app-classic-nav` 背景暗 `#303030` / 亮 `#f0f0f0`，文字暗 `rgb(191,191,191)` / 亮 `#000`。
- `.app-classic-nav > .layui-nav-item.layui-this::after` 固定为 `left: 0; top: auto; bottom: 0; width: 100%; height: 5px; background: #7bc5ae`；不再出现 `top: 0; height: 50px` 的整块绿色。当前本地导航仅保留「请假」「销假」两项与右侧头像标记，不再渲染上游的账户设置/更改绑定下拉菜单。
- 头像为本地生成的圆形首字/色相，或侧栏上传并压缩后的本地头像（`avatar.hue`、可选 `avatar.dataUrl`）；首字自动取当前姓名第一个字，不再单独持久化首字。右侧保留原版 `.layui-nav-more` 三角；下拉 `.nav-account-menu` 暗色用 `#2d3132`/浅边框，亮色白底。

### 8.3 关键色值（与 refs 第 2 节的落地对应）

| 元素 | 暗色实现 | 亮色实现 |
| --- | --- | --- |
| 预览底 / `.app-main` | `#191919` | `#fcfcfc`（`classic-light.css` 已将旧 `#f2f2f2` 修正为 `#fcfcfc`） |
| `.layui-container` | `#151617` | `#fff` |
| 顶栏 | `#303030` | `#f0f0f0` |
| 通用文字 | `rgb(191,191,191)` | `#000` |
| `label.layui-form-label` | `#383d3f` | `#fbfbfb` |
| `input.layui-input` / `textarea` / `.layui-card` | `#2d3132` | `#fff` |
| `blockquote.layui-quote-nm` | 透明底，`border-left: 5px solid #009688` | 浅底，同左条 |
| `#upload_button`、`#submit` | `#006057`，`rgb(191,191,191)` | `#009688`，`#fff` |
| `#reset` / 绑定页重置 | `#712121`，`#fffafa` | `#fff`，`#555`，边框 `#c9c9c9` |
| 徽标蓝 / 橙 / 红 | `#0080E0` / `#c09020` / `#D00000`，白字 | 同色 |
| 账户标签 / 行分隔线 | `#4195b7` / `#8e8e8e` | `#4195b7` / `#ddd` |
| 底部版本号 `.releave_div` | `#999` 居中 | 同色 |

### 8.4 响应式与溢出

- 预览布局断点由**容器宽度**（不是浏览器窗口）决定：375、390、393、402、430、360、384、412 与自定义 280–1200 下 `.app-viewport` 自身宽度恒等于目标宽度；`assertNoHorizontalOverflow` 检查 `.app-main.scrollWidth <= clientWidth` 及可见元素不越过视口左右边界。
- 销假页（`/records`）保留完整原版交互：卡片摘要与状态徽标、展开详情、整十分钟销假时间选择、逾期原因必填、分页条；样式在 280–1200 宽及 8 个预设视口下均无横向溢出。账户页与绑定页已从本地路由移除，其样式记录仅作历史参考。
- 上传按钮在宽 390 时保持全宽；证明缩略图最大宽不超过 `#progress_div` 的 100%。

### 8.5 日期弹层（DateTimePicker）样式

- 触发 input 使用标准 `.layui-input`（暗 `#2d3132` / 亮 `#fff`），无图标、无多余辅助字；与普通输入同高、同圆角（Layui 默认 2px）。
- 弹层 `.laydate-dtp` 参考原版 Laydate 布局：暗色背景 `#2d3132`，标题/快速选项/时间列背景 `rgb(56,61,63)`，选中日 `#009688`，格内文字 `#d2d2d2` / 禁用 `#666`；亮色对应 `#fff` 与 `#009688`。小时 24 项、分钟固定 6 项（00/10/20/30/40/50），弹层宽度 318px，在 280 宽视口内自适应不溢出。
- 弹层坐标以 `.leave-page`（无则 `.app-main`、`.app-viewport`）为原点，避免头部 60px 造成下移；打开后下一次 tick 滚动选中项入视野。

### 8.6 原版弹窗 / 上传区域

- 预览内仍保留 `BaseModal` / `ConfirmDialog`（用于申请重置确认等），样式由 `classic-pages.css` 的暗色规则与 `classic-light.css` 的浅色规则共同覆盖，且全部限定 `.app-viewport`。浅色：遮罩 `rgba(0,0,0,.38)`、面板 `#fff`、标题栏 `#f8f8f8`、关闭 `#777`、取消 `#f2f2f2/#333`、主按钮 `#009688/#fff`、危险按钮 `#d00000/#fff`。旧的 `ReportDialog`、记录 CRUD 与销假业务按钮已删除。
- 浅色 `/bind` 提交按钮 `#submit` 为 `#009688/#fff`，重置为 `#fff/#555` 边框 `#c9c9c9`；不得再写会压过 `classic-light.css` 的暗色 `!important`。浅色下拉、开关开启态与弹窗的回归断言见 `tests/e2e/theme-toast-avatar.spec.ts`。
- `#progress_div` 仅在选定证明后显示，样式沿用 Layui 文本链接（`.proof-link`）与 36px 高缩略图，无现代卡片阴影、无“本地/演示”标签。

### 8.7 销假展开详情、分页与导出（2027-01-01 修正）

- **展开详情键值行**：`.record_detail .layui-row::before/::after { display:none!important }` 消除 Layui clearfix 伪元素在 flex/grid 行中占据额外单元格造成的居中挤压；`.record-line` 为 `display:flex; justify-content:space-between`，`padding:3px 0; line-height:30px; min-height:30px; gap:12px`，标签 `.record-label` 贴左（14px/30px），值 `.record-value` 贴右（`margin-left:auto; text-align:right; max-width:66%; text-indent:0`）。`.record_detail` 内边距 10px 15px，字号 14px、行高 30px，恢复舒展比例。
- **分隔线**：卡片头部与详情之间由 `.layui-card-body` 的 `border-top:1.2px solid #9f9f9f`（亮色按 `classic-light.css`）贯通整卡宽；详情每行下方 `.bottom_line` 在 `.record_detail` 内边距内与文字齐平（暗 `#8e8e8e` / 亮 `#ddd`）；`请假缘由` 所在 `.record-block-row.reason-row` 自身 `border-bottom:0!important`，仅 `.record-reason` 正文容器 `border-bottom:1.2px solid`（亮色 `#ddd`），因此标题与正文之间没有多余横线，正文末行下方有线且宽度等于内容宽度。
- **操作按钮**：`RecordCard` 的动作按钮统一带 `.button_body`（原版浮动/外边距），并在 `.button_div` 内用 `display:flex; justify-content:center; gap:10px; width:calc(100% - 10px); margin:14px auto 4px` 居中单行排列；按钮 `flex:1 1 0; height:38px; margin:0!important; border-radius:2px`。单按钮实测宽 320px / 卡片 360px = 88.9%，中心与卡片中心重合；暗色背景统一 `#006057`（`.layui-btn-warm` 保持 `#967110`），亮色 `#009688`；文字暗色 `rgb(191,191,191)` / 亮色 `#fff`。默认首条 `已批准未销假` 示例为单级审批 + `evidenceStatus:'reviewed'`（相关证明显示「已审核」），仅呈现单个居中的「立即销假」按钮；需要多级审批时可编辑记录。
- **徽标与分页**：暗/亮色 `layui-bg-red` 均 `#D00000`、`layui-bg-orange` `#c09020`、`layui-bg-blue` `#0080E0`；分页 `#pagebar` 使用 `display:flex; flex-wrap:nowrap; justify-content:center; gap:3px; white-space:nowrap`，`font-size:12px; line-height:28px`，在 360–430px 全部 8 个预设下保持单行居中且不产生横向溢出；暗色页码/输入框/确定按钮为中性灰（背景 `#2d3132` / 文字 `rgb(191,191,191)`），亮色 `#f2f2f2/#333`，当前页绿底白字。
- **截图导出尺寸**：`WorkbenchExportPanel` 默认按所选机型屏幕尺寸导出当前所见（`宽×高×倍率`，不取 `scrollHeight`），并遵循 `.app-main.scrollTop`：临时隐藏滚动溢出并将 `.app-viewport` 内页面根节点 `translateY(-scrollTop)`，`toPng` 传入 `width: viewportWidth, height: viewportHeight`，结束后在 `finally` 还原所有 inline style 与滚动位置。整页长图改为 `useExportRatio.ts` 的 `exportFullPage`（默认 `false`），与倍率一起收进「高级选项」。
