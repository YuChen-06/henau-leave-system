# 参考库索引

本目录是 LeaveSystem v1.2.1 本地复刻的脱敏参考库，记录 2026-12-31 对离线页面快照与旧代理源码的静态研读结论。它不是上游镜像，也不含上游凭证或真实用户数据。

- [pages-and-routes.md](./pages-and-routes.md)：路由、顶栏、四个核心页面的 DOM/组件结构、本地 Hash 路由映射。
- [styles-and-theme.md](./styles-and-theme.md)：Layui 依赖、Layui 内联样式精确色值、主题切换、时间选择器 10 分钟规则、响应式与旧手机壳修正。
- [api-and-behaviors.md](./api-and-behaviors.md)：只读接口契约、请假/续假/上传/销假/分页/弹窗/绑定校验行为、本地模式对照。
- [architecture-notes.md](./architecture-notes.md)：本地模式与旧代理的边界、模块分层、状态模型、IndexedDB 证据存储、安全与路线图。

> 所有接口路径仅用于理解历史行为，禁止把本项目的任何操作发往学校真实服务。
