# PROJECT_HANDOFF.md — 项目交接文档

> 每次对话开始，AI 先读这份文档了解现状。（AGENT.md 规则 2）
> 历史细节见 `CHANGELOG.md`（仅供参考，默认不加载）。

## 项目一句话

**饼饼记**（原名"简记"，2026-12-12 改名）——中文记账网页应用，主题：三花小猫和她的伙伴们，游戏化设计，纯前端，数据存浏览器 localStorage，最终发布到 GitHub Pages。

**项目位置**：`D:\d_other\bingji`（2026-12-12 从 Bionic 默认工作区搬来，Git 历史完整保留）

## 当前状态

- **阶段**：M6 前全部优化完成（5 轮调研审计 + 上线前优化轮 + 五批需求，全部截图验证过），**等用户明确确认后才进 M6 上线**。最新 commit `ccbf764`（第五批）。
- **AGENT.md 已改写为精简英文**（12-13 深夜，省 token），规则编号 1–18 不变，本文档中「AGENT.md 规则 X」引用仍有效。
- **截图/预览注意**：端口 8000 被用户另一个项目（德语单词 App）占用，别用！bingji 用 8123（`python -m http.server 8123`），启动前先 curl 确认内容真的是饼饼记。截图方法见 AGENT.md 规则 7；测试钩子清单见 AGENT.md 规则 18。
- **截图教训**：连续截图复用同一浏览器 profile 会 localStorage 污染，验证默认状态必须用全新 profile。

## 关键决定

- 技术栈：HTML + CSS + 原生 JavaScript，无后端；数据只存 localStorage，真实账目绝不进 Git
- 所有文件引用用相对路径，兼容 GitHub Pages 子目录
- 手机优先 390px 基准；preview.html 已简化为无手机壳纯内容区（用户反馈手机壳奇怪）
- 人设：饼饼 = 傲娇猫型（嘴上嫌弃、手上诚实）+ 狸花猫伙伴；配色温暖橘猫系 #F5A623 + 奶油白
- 游戏化全都要，分期落地（一期小鱼干/streak/称号已做；二期猫窝装扮/徽章/商店已做一期内容）
- 删除操作一律二次确认（自定义弹窗）；保留左滑删除手势
- 分类丰富版参考国内主流记账 App；老账本 catPack 标记一次性补齐，不复活用户删过的分类
- 称号流光：CSS 渐变微光 4.5s 周期，低调；prefers-reduced-motion 关闭
- 美术素材工作流：AI 出规格/提示词（`assets/ASSET_SPECS.md`），用户拿外部 AI 绘图工具生成；LOGO 版 A 定稿，耳朵错位待外部重绘

## 里程碑进度

- [x] M1 骨架 / M2 记一笔 / M2.5 分类自定义 / M3 流水 / M4 图表 / M4.5 游戏化一期 / M4.6 上线前优化 / M5 账户可选 —— 2026-12-12~13 全部完成
- [x] 四功能轮 + 第二批 5 新功能 + 第三/四/五批需求 —— 全部完成并验证（历史见 CHANGELOG.md）
- [ ] M6：GitHub Pages 发布上线 —— **等用户明确确认**

## ✅ 已拍板（2026-12-12 用户回答）

1. 人设：C 傲娇猫型；2. 伙伴：狸花猫，先做 2 只；3. 配色：A 温暖橘猫系；4. 游戏化多多益善分期落地；5. LOGO 先出两版供挑（后 A 定稿）；6. 仓库名 `bingji`

## 数据结构版本（AGENT.md 规则 12）

**v2**（当前版本）：
```json
{ "version": 2,
  "categories": [ { "id", "name", "icon", "parentId(null=大类)", "type", "order" } ],
  "records": [ { "id", "type", "amount", "categoryId", "date", "note", "accountId(可选)" } ] }
```
- 分类两级：大类 → 小类；账目存 `categoryId`；v1→v2 迁移在 `parseLedger()` 自动按名字匹配（v1 结构见 CHANGELOG/git 历史）
- 「其他」分类锁定不可删；删分类时账目自动挪到同类型「其他」
- 演示数据独立存放（`bingji_demo_ledger` / `bingji_demo`），与真实账本完全隔离
- 预算：总预算 `BUDGET_KEY` + 大类预算 `BUDGET_CAT_KEY`（老数据兼容迁移）
- 昼夜模式：`bingji_theme`（'light'/'dark'，无记录=自动 19点–7点夜间）

## 🚧 进行中

- **只剩一件事：等用户明确确认 M6 上线**。确认后：建 GitHub 仓库 `bingji` → 推送 → 开 GitHub Pages → 给链接
- 二期候选（见 `AUDIT_REPORT_20261213.md` 第三节）：音效/震动已做；剩随机彩蛋文案扩充、emoji 换猫系素材、更多手势细节

## 💡 建议（AI 主动提议，用户决定）

- 分类图标目前是 emoji，后续可换自定义素材（规格见 `assets/ASSET_SPECS.md`）
- 用户计划开新会话并关联项目，新会话读完本文档即可无缝衔接