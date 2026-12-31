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
- 这些固定标签宽度、浮动和 `!important` 在 360px 及更窄视口容易拥挤，且 Layer/Laydate 的固定面积可能超出视口。因此本地版不复刻栅格实现，改用：
  - 语义化 `app-shell`、纵向表单、`label` 上置/栏式自适配；
  - `min-width: 0`、`overflow-wrap:anywhere` 防长文本撑破；
  - 弹层用 `position: fixed` + `max-width: calc(100vw - 24px)` + `max-height` 滚动 + 动态定位；
  - 触控目标 ≥ 44px。
- 本地版目标视口（CSS 像素）：
  - 小屏 iOS：`375×667`
  - 主流 iOS：`390×844`、`393×852`、`402×874`、`430×932`
  - 主流 Android：`360×800`、`384×854`、`412×915`
  - 自定义宽高：建议范围宽 `320–480`、高 `568–1000`
- 应用布局断点由容器宽度决定（360 以下用紧凑间距；700 以上不再出现，因为移动壳最宽 480），壳子与外层工作台另行适配。

## 7. 旧手机壳（待替换实现）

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
