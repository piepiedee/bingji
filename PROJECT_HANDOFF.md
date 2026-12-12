# PROJECT_HANDOFF.md — 项目交接文档

> 每次对话开始，AI 先读这份文档了解现状。（AGENT.md 规则 2）

## 项目一句话

中文记账网页应用（模仿随手记），纯前端，数据存浏览器 localStorage，最终发布到 GitHub Pages。

## 当前状态

- **阶段**：项目初始化完成，尚未开始 M1
- **Git**：已初始化，分支 `main`，尚无提交
- **文件夹结构**：
  - `css/` — 样式文件
  - `js/` — 脚本文件
  - `screenshots/` — 自检截图（不进 Git）
  - `AGENT.md` — 项目规则
  - `PROJECT_HANDOFF.md` — 本文档
  - `a.txt` — 用户原有文件，与项目无关

## 关键决定

- 技术栈：HTML + CSS + 原生 JavaScript，无后端（2026-12-12）
- 数据只存 localStorage，真实账目绝不进 Git（AGENT.md 规则 10）
- 所有文件引用用相对路径，兼容 GitHub Pages 子目录（AGENT.md 规则 11）
- 手机优先设计，390px 基准，预览一律用 preview.html 手机外框（AGENT.md 规则 6）

## 里程碑进度

- [ ] M1：静态骨架 + 手机外框预览（preview.html）
- [ ] M2：记一笔（收入/支出表单 + 分类选择）
- [ ] M3：流水列表（按日分组、删除、编辑）
- [ ] M4：统计图表（月度收支、分类占比）
- [ ] M5：多账本/账户管理 + 数据导出导入
- [ ] M6：GitHub Pages 发布上线

## 💡 建议（AI 主动提议，用户决定）

- （暂无，等 M1 开工后补充）