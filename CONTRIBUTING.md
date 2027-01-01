# 参与贡献

感谢关注 HENAU LeaveSystem。本项目是纯本地的前端复刻，欢迎提交问题反馈、交互改进与文档修订。参与前请先阅读 [README](README.md) 与本指南。

## 分支与 PR 流程

1. 从最新 `main` 新建分支，名称使用 `feat/…`、`fix/…`、`docs/…` 或 `refactor/…` 等前缀，例如 `feat/warm-light-sidebar`。
2. 一个分支只解决一个主题；在本地完成小步提交，保持每次提交都可以独立说明和回退。
3. 提交前检查 `git status` 与 `git diff`，确认只包含预期修改且通过隐私门禁。
4. 推送分支并通过 Pull Request 说明「改了什么 / 为什么改 / 如何验证」；维护者确认检查通过后合并到 `main`。本地可直接使用 `--no-ff` 合并，保留清晰的合并记录。
5. 合并到 `main` 后再进行线上发布；发布前确认 Pages 工作流与静态部署使用同一份构建结果。

## 本地开发与验证

需要 Node.js 20+（CI 使用 Node 24）。首次运行先安装依赖：

```bash
npm install
npm run dev
```

提交前按顺序运行以下检查，确保全部通过：

```bash
npm run typecheck
npm run test:unit
npm run build
npm run build:singlefile && npm run test:singlefile
npm run test:e2e
npm run scan:privacy
```

- 涉及界面样式时，请同时检查亮色、暗色主题与 375 / 390 / 412 等手机视口，确认无横向溢出或遮挡；手机预览区 `.app-viewport` 内的原版样式不要被桌面编辑区配色污染。
- 涉及交互逻辑时，请补充或更新对应单元测试 / Playwright E2E；涉及截图时，仅替换 `docs/screenshots/` 中已登记的合成预览图。
- 涉及存储、导入导出或重置行为时，请确认刷新后状态、隐私清理与降级路径仍然正确。

## 提交规范

提交信息使用 [Conventional Commits](https://www.conventionalcommits.org/)，格式为 `type(scope): summary`：

- `feat`：新功能；`fix`：缺陷修复；`docs`：文档与资源；`style`：仅配色、样式调整；`refactor`：不改变行为的重构；`test`：测试；`chore`：构建、脚本与维护。
- `scope` 可选，用简短小写英文描述受影响模块，例如 `feat(preferences): persist device selection`、`style(light-theme): warm the sidebar palette`、`docs(oss): add MIT license and contributing guide`。
- 标题使用祈使句、保持简洁；正文必要时说明动机、取舍与验证方式。避免把无关改动塞进同一提交。

## 隐私与脱敏要求

- **严禁**提交真实个人信息：姓名、学号、身份证号、手机号、真实审批人、个人头像或聊天截图等；示例数据一律使用虚构占位内容。
- **严禁**提交任何凭据或会话数据：Cookie、PHPSESSID、Token、密码、私钥、数据库、抓包文件、日志、`.env` 文件与本地临时脚本。
- **严禁**提交未获授权的图片、截图或上游私有页面原件；`docs/screenshots/` 仅保留已登记且经过脱敏的合成预览图，新增图片需同步评估隐私检查脚本。
- 不要向学校线上系统提交真实的请假、销假、上传、退出登录或其他写操作；本项目默认且只应运行在纯本地模式。
- 提交前必须运行 `npm run scan:privacy`，任何敏感文件名、凭证、真实手机号 / 身份证号或源码外联请求都会阻断提交。

## 开源协议

提交贡献即表示同意你的贡献按本仓库的 [MIT License](LICENSE) 授权。
