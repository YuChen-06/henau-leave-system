# HENAU LeaveSystem

河南农业大学本科生请假系统（LeaveSystem v1.2.1）的纯本地、可编辑、响应式 Web 复刻：还原请假、销假两页与暗 / 浅双主题，内置多机型预览、内容编辑和截屏导出。

> 非官方项目，与学校及系统开发方无关；校名与系统名称仅用于说明复刻对象。

## 在线访问

- 主站：<https://leavehau.ychub.xyz>
- GitHub Pages：<https://yuchen-06.github.io/henau-leave-system/>

## 预览

### 电脑端

| 暗色模式 · 请假 | 浅色模式 · 销假 |
| --- | --- |
| <img src="docs/screenshots/workbench-dark-apply.png" width="600" alt="暗色模式桌面端：请假页"> | <img src="docs/screenshots/workbench-light-records.png" width="600" alt="浅色模式桌面端：销假页（暖浅黄侧栏）"> |

### 手机端

| 全屏页面 · 销假记录 | 编辑抽屉 · 表单编辑 |
| --- | --- |
| <img src="docs/screenshots/mobile-fullscreen-records.png" width="260" alt="手机全屏销假记录及展开详情"> | <img src="docs/screenshots/mobile-editor-drawer.png" width="260" alt="手机编辑抽屉中的两列表单"> |

截图均使用合成示例数据，不含任何真实个人信息。

## 核心功能

- **原版页面与主题**：请假、销假双页面，支持暗色、明亮与跟随系统主题，交互与视觉细节贴近原系统；浅色桌面侧栏与手机编辑抽屉使用柔和暖纸色，手机页面内部保持原版浅色不变。
- **内容自由编辑**：在桌面侧栏或手机编辑抽屉中修改账户、请假信息、批假人、审批意见、提示文案与销假记录；头像、时间、类型与续假选项均可调整。
- **销假记录管理**：按状态展示卡片与完整详情，支持展开、上传证明、撤回申请、立即销假与分页。
- **证明图片上传**：在本机选择图片并校验格式与大小（单张不超过 16MB），支持预览、删除、重传与刷新后保留。
- **多机型实时预览**：内置主流 iOS / Android 手机视口与自定义宽高，窄屏或手机访问自动全屏显示。
- **清爽截屏导出**：按所选机型的真实分辨率输出 PNG / JPEG / WebP；桌面端直接下载，手机端优先调起系统分享，不支持时提供图片保存面板。
- **本地备份**：支持导出与导入示例数据、一键恢复默认值；销假导航红点等显示选项可在「高级选项」中调整。

## 本地启动

```bash
npm install
npm run dev
npm run build
```

所有数据与图片只保存在当前浏览器，本页面不连接学校系统，也不会上传任何个人信息。

## 参与贡献

欢迎提交问题与改进。分支流程、本地验证命令和提交规范见 [CONTRIBUTING.md](CONTRIBUTING.md)；提交前请运行 `npm run scan:privacy`，确保不含真实个人信息、凭据或未授权图片。

## 开源协议

本项目采用 [MIT License](LICENSE) 开源。
