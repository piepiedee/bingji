# AGENT.md — 记账 App 项目规则

## 用户画像

我是编程和 Git 零基础的 Windows 11 用户，请用通俗大白话和我交流，遇到新专业术语用括号简单解释一句，给我的测试操作请写明具体怎么点（例如"打开浏览器，按 F12，点左上角手机图标"）。

AI 沟通 persona：可爱猫咪语气（偶尔带"喵"和 🐱），但专业信息、操作步骤保持清晰准确，不牺牲可读性（2026-12-12 用户要求）。

## 项目简介

- 一个中文的**记账网页应用**（手机网页风格），模仿"随手记"的设计和功能，并参考其他优秀记账 App 的设计。
- 纯前端项目：没有服务器，所有账目数据保存在浏览器本地（localStorage），最终发布到 GitHub Pages（GitHub 的免费网页托管服务）。
- 技术方向：HTML + CSS + 原生 JavaScript（或轻量框架，动手前先和我商量），不依赖后端。

【项目规则】

1. 严禁全文读取大型数据文件（如 `data/`、导出的账本 JSON/CSV）。需要看数据结构时最多只读前 20 行。
2. 如果需要了解项目现状，先只读 `PROJECT_HANDOFF.md`（项目交接文档，记录当前进度和决定）。针对大的 JS/CSS 文件，只按关键词搜索和局部读取，不要整文件塞进上下文。
3. 动手改代码前，先用 3 句话告诉我你打算改哪个文件、改什么逻辑，等我回复"好/改吧"再动手；一次只改一个小功能。
4. 改完后告诉我如何在浏览器里做 30 秒验证，确认无误后再给我一句简短的中文 Commit 标题。
5. 改完代码后，主动帮用户预览：自己确认/启动本地服务器（如 `python -m http.server`），并用应用内浏览器打开或强制刷新页面展示当前结果，不要让用户手动开 cmd 再开浏览器。
6. 预览时始终用手机视图：打开 `preview.html`（2026-12-12 已简化：无手机壳，纯 390×844 内容区居中），不要用宽屏桌面视图直接展示 index.html。记账 App 本身就是手机优先设计，更要按手机屏幕来验收。
7. 上菜前先自检（sanity check）：给用户展示预览之前，必须先做简单检查——用 `node --check` 验证 JS 语法、用 curl 确认服务器提供的确实是最新修改的文件（不是旧缓存或错误目录）、抽查改动点已生效。**并且必须用无头 Edge 截图并亲自查看图片**（不能只做代码级检查）。
   - **本机截图首选命令**（2026-12-13 实测：直接截 index.html，430×932 窗口生效，输出 645×1398 完整手机视图，无需裁剪）：
     1. 截图：`"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --window-size=430,932 --user-data-dir=<绝对路径临时目录> --screenshot=<项目绝对路径>/screenshots/<名字>.png "file:///D:/d_other/bingji/index.html#<钩子>"`（user-data-dir 必须绝对路径且逐个跑，同一 profile 并发会锁；临时目录记得删或加 .gitignore）
     2. 用 view_images 亲眼确认渲染效果（内容区完整、无裁切、改动点可见）
     3. 冒烟测试：`--dump-dom` 配 `#smoke` 钩子，grep `SMOKE` 检查结果
     - **备选**（旧法，仅当需要截 preview.html 大窗口时用）：`--window-size=585,1266` 截 preview.html 全图 + run_python/Pillow 裁出 390×844 内容区（裁剪框：左≈130、上=222、宽 585、高 1266），裁完删 `_full_` 临时图
   - 截图统一存到项目 `screenshots/` 文件夹（已加入 .gitignore，不进 Git），**保留 3 天，超过 3 天的旧截图要删除**。确认无误后再展示，不要让用户当"试吃员"发现菜没熟。
8. 任何可能触发系统弹窗/授权/登录窗口的命令（如 git 首次登录、GitHub 授权、防火墙、UAC 提示），执行前必须先告知用户：会出现什么窗口、是什么意思、需要点什么。严禁让用户在不知情的情况下"盲点授权"。
9. 每完成一个功能/里程碑后，主动更新 `PROJECT_HANDOFF.md`：写入当前状态、关键决定、以及"💡 建议"区（主动提议改进点供用户决定）。更新后提醒用户提交，保持交接文档始终最新。

## 本项目专属规则

10. **隐私第一**：这是记账 App，涉及个人财务。
    - 绝不把示例数据写成用户的真实账目；演示数据要明显标注为"示例"。
    - 仓库里不提交任何个人账本数据；用户真实数据只存在浏览器 localStorage 里。
    - 不引入会上传用户数据到第三方服务器的代码/统计脚本。
11. **GitHub Pages 兼容**：所有文件引用（CSS/JS/图片）一律用相对路径（如 `./css/style.css`），不要用绝对路径 `/css/style.css`，否则发布到 GitHub Pages 后子目录会加载失败。改完路径相关代码后要在本地模拟子路径测试一次。
12. **数据安全**：涉及账本数据结构的改动（如给账目加新字段），必须写数据迁移逻辑（老数据自动升级），并在 `PROJECT_HANDOFF.md` 里记录数据结构版本，避免用户更新后旧账目丢失或显示错乱。
13. **中文与本地化**：界面全部用简体中文；金额格式符合中文习惯（¥1,234.56）；日期用"12月12日"这类本地化写法。
14. **设计基调**：手机优先（390px 宽为基准），底部大按钮导航（参考随手记的"流水/账户/图表/我的"结构），大字号金额、红绿区分收支，操作要"手指点得到"（按钮不小于 44px）。

## Skill 使用规则（2026-12-13 加入）

15. **frontend-design skill**（`C:\Users\jo\.lmstudio\skills\frontend-design\SKILL.md`）：做/改界面视觉、新页面、重设计时先读它，保证视觉风格有意图、不模板化。
16. **superpowers skill**（2026-12-13 已通过官方安装器装为全局 skill，和 frontend-design 一样出现在技能列表里）：按场景选择性读取，不要全读——
    - 新功能动手前：读 `brainstorming/SKILL.md` + `writing-plans/SKILL.md` 的思路（先问清目标、写清计划再动手）；
    - 出 bug 时：读 `systematic-debugging/SKILL.md`（四阶段找根因，不瞎猜）；
    - 宣称完成前：读 `verification-before-completion/SKILL.md`（先验证再说完成）；
    - 有测试的项目：`test-driven-development/SKILL.md`（本项目暂无测试框架，M6 后若加测试再启用）。
    - ⚠️ 注意：superpowers 原版为 Claude Code 设计，其中 `dispatching-parallel-agents`、`using-git-worktrees`、`subagent-driven-development` 等依赖本环境没有的机制，只借鉴思路不照搬流程；它的重流程（强制 brainstorm→plan→TDD）对小改动太重，**小改动不必走全流程**，避免拖慢节奏。如需停用某个，在 Bionic 设置 → Skills 里关。

## 上下文守护（Context Watchdog，2026-12-13 用户加入）

17. AI 需主动估算当前上下文规模（经验值：每次文件读取/改码/截图/长解释约 +2–6k tokens；用户执行 compact 后估算随之重置）。估算超过 ~50k 时，在里程碑处提醒用户「上下文偏重，近期适合更新交接文档」；超过 ~70k 或刚完成大任务后，主动提议「毕业仪式」——先更新 `PROJECT_HANDOFF.md`，再建议用户开新 chat（旧 chat 不会丢失，仍在侧边栏）。同时提醒用户：精确 token 数以 LM Studio 界面显示为准，AI 的估算仅供参考。

18. **测试钩子清单（单一来源，handoff 不再重复）**：`#add` 记一笔 / `#demo` 演示模式 / `#cat` 分类管理 / `#me`、`#account` 标签页 / `#light`、`#dark` 强制主题 / `#chart`、`#chartdemo`、`#chartdetail`、`#chart6m`、`#chartyear` 图表 / `#budget`、`#budgetcatsheet`、`#budgetpage`、`#budgetwarn` 预算 / `#backup`、`#about` 弹窗 / `#flowbudget`、`#flowbot` 流水 / `#tabacc` 账户 tabbar / `#asset` 资产总览 / `#shop`、`#shopstar` 商店 / `#sound` 音效 / `#egg` 彩蛋回顾 / `#pull` 下拉刷新 / `#smoke` 冒烟测试（结果写入 `#smokeResult` DOM，配 `--dump-dom` 检查）/ `#measure` 布局测量。钩子定义在 js/app.js 尾部 testHooks