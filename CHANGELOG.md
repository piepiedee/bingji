# CHANGELOG.md — 主要文件变更史（仅供参考）

> ⚠️ 本文件**仅供备份和未来回顾查阅，默认不在会话开始时加载**（省上下文）。
> 完整逐 commit 历史用 `git log --oneline -- <文件>` 查；这里只记主题式摘要，按文件分节。

## js/app.js（主脚本，~2800 行）

- 12-12：M1 骨架 → M2 记一笔（localStorage v1）→ M2.5 分类自定义（v2 迁移）→ M3 流水列表
- 12-13 M4：图表页（环形图/柱状图/空状态）；M4.5 游戏化一期（小鱼干/streak/称号/语录/动画）+ 预算条 + 备份导出导入 + 智能预选
- 12-13 上线前优化：称号流光、左滑删除二次确认、翻历日历重设计、分类丰富（catPack 一次性迁移）
- 12-13 四功能轮：预算独立 tab（BUDGET_CAT_KEY）/ 流水月历 / 图表升级（范围选择器+下钻+年份趋势）/ 账户可选（数据迁移兼容）
- 12-13 第二批：z-index 遮挡修复、多账户资产总览、小鱼干商店装扮、音效震动、随机彩蛋、下拉刷新
- 12-13 第三批：右上角日历一排、计算器式键盘、＋号 tabbar 居中、大类预算超总预算软提醒
- 12-13 第四批：分类 3 行横滑、紧凑键盘、Demo 移关于页、彩蛋 36 条 55%、图表内联展开、夜间黑字修复、toast 层级、猫耳按钮
- 12-13 第五批：`evalExpr()` 加减表达式（保存自动结算）、分类页码圆点、图表明细逐条记录、删提示文字、tabs6 定宽居中、去猫耳
- 12-14 第六批：流水页滚动泄漏修复（`.sheet` visibility）、记一笔/分类编辑全屏表单、我的页三件套（昵称✏️/sticky 资料卡/头像选择）、Safari 双击缩放禁用（touch-action）、翻历中缝删除、图标式 tab 栏（去文字+激活圆点）、账户行内添加按钮、5tab 加号居中修正（spacer 120px）
- 12-14 第七批：版本检查自动刷新（`versionCheck` IIFE，no-store fetch 对比 meta 版本号，防死循环 flag，下拉刷新也触发检查）；我的页精简：移除「音效震动」行（全应用唯一开关，音效默认开）与「每月预算」行（预算设置归预算 tab 的「去设置」）
- 12-14 第八批：外卖彩蛋按钮（我的页「关于饼饼记」行右侧，一次性 +100 小鱼干；`CHEAT_KEY='bingji_cheat_waimai'` 每台设备限领一次，`stopPropagation` 防误开关于页，领过后按钮变「已领过喵」禁用态）
- 12-14 第九批：移除底部「账户」tab 及我的页「账户功能」开关行（账户数据与记一笔挂钩账户功能保留；`syncAccountTab` 变为无害空操作，测试钩子仍兼容）
- 12-14 第十批：三件套——①「饼饼的今日来信」每天首次打开弹窗（30 条哲理俏皮短句，按日期取模选句，称呼=昵称+铅笔编辑，`LETTER_KEY` 按天去重）；②图标管理（我的页新行 → 半屏面板选位置+挑图标，`TAB_ICONS_KEY` 存底栏五个图标）；③左滑删除区快速滚动露边修复（删除区 `visibility:hidden`，仅 dragging/open 时可见，移除 `will-change`）
- 12-14 第十一批：图标管理支持键盘自定义——面板底部新增输入行（`#tabIconCustomInput` + 「使用」按钮，Enter 同效），`firstGrapheme()` 用 `Intl.Segmenter` 取首个字素簇（ZWJ 家庭 emoji/肤色修饰符不切坏，老浏览器回退 `Array.from`），聚焦后延迟 `scrollIntoView` 防手机键盘遮挡；空输入 toast 提示
- 12-14 第十二批：①修预算页「去设置」无反应（`openBudgetSheet` 引用未定义变量 `hint` 抛 ReferenceError，删该行）；②修键盘数字键吃运算符 bug（旧代码用新段长度算前缀，`5＋3` 变 `53`、`125` 变 `1125`；改为 `oldSeg`/`prefix` 分开计算）；③「不挂钩」改「无账户」（账户选择面板首行、金额旁按钮、选择提示）；④移除记一笔表单内「删除这笔账目」按钮及其死代码（删除仍走流水页左滑）

- 12-14 第十四批：预算设置表单重构——总预算 + 全部大类分项预算统一在一个表单改（`renderBudgetSetList`），`openBudgetSheet()` 不再收 catId 参数；预算页大类行改纯展示（删点击监听）；「⚙️ 去设置」入口
- 12-14 第十五批：①日历点日期改只滚内层 `.pages`（scrollIntoView 在 iPhone 上把整个应用框顶起、底部留白）；②图表下钻排序按钮再点已激活者翻转方向（`donutSortDir`，▼大→小/▲小→大）；③预算页总预算未设时总额环/统计自动取已填大类预算合计（提示行 + 新 `#budgetauto` 钩子）；④外卖彩蛋改不限次（删 `CHEAT_KEY` 与「已领过喵」禁用态）
- 12-15 第十六批（iOS 手机问题修复）：①头像弹层 iOS 点不动/取消无效——`bindTap()` touchend 先执行 + 700ms 内 click 去重，新增 `#avatar` 诊断钩子（`AVATARDIAG` 输出 hitOpt/hitCancel 命中元素）；②文档级滚动重构——`.app` 不再固定高度内滚，弹层/遮罩/底栏改 `position:fixed` 覆盖层，弹层改从底部滑入（不用 transform），iOS Safari 底部地址栏随滚动自动隐藏；③`gesturestart` preventDefault 防捏合缩放
- 12-15 热修 `20261215.3`：头像弹层线上仍点不动——真因是 `initAvatarSheet` 的 IIFE 结尾漏了 `()`（写成 `});`），函数定义了但从未执行，监听器一个都没绑上；补上调用后真实点击全链路验证通过（选头像/取消/遮罩三路径 + 零报错）
- 12-15 热修后续 `20261215.4`：新增 `#avatartap` 行为回归测试钩子——真实点击头像弹层全链路（打开→选头像→取消），断言状态变化并自动恢复现场，`--dump-dom` 一条命令即可抓「监听器没绑上」类回归
- 12-16 导入三件套：① `transfer` 转账记录类型（from/to 账户、不计入收支统计、余额=期初−转出+转入、编辑只读金额/日期/备注/币种）；② 币种选择器（9 币种 chips、非 CNY 存 `r.currency`、合计按面值不换算）；③ 流水增量渲染（初始 90 天窗口 +「加载更多」每次 +90 天，窗口跨渲染保持）；另补「我的 → 我的账户」入口（启用账户功能 + 子页面返回键），导入备份含账户时自动启用
- 12-29 账户余额原地编辑：账户页余额数字可点击 → 原地输入框（Enter/失焦保存、Esc 取消、无效格式提示）；校正记为独立「余额校正」事件（balLog）进流水账，初始余额不动；验证脚本 `tests/verify_balEdit.js` 全过零报错
- 12-29 账户三件套：① 铅笔改 📜 流水账（audit trail）——半屏弹层按日期顺序列出期初/收支/转账/余额校正，逐行累计余额，100 条增量 + 加载更多，弹层内「✏️ 编辑」保留改名字/图标/类型；② 账户顺序拖拽——图标手柄 pointer 事件拖拽（鼠标/触屏通用），虚线槽位 + 抬起行视觉，落位后按 DOM 顺序重排账户；③ 资产/负债区分——账户类型 chip（资产/负债），负债行挂红色「负债」标签，顶部总览有负债时改「净资产 = 资产 − 负债」；验证脚本 `tests/verify_accBatch.js` 全过零报错
- 12-29 账户币种 + 拖拽改造：① 账户编辑弹层新增币种 chip 行（9 币种，同记一笔币种选择器样式），账户数据存 `currency` 字段（默认 CNY），账户行余额、流水账金额/余额均按账户币种符号显示（外币带 `HK$`/`US$` 等前缀）；② 资产总览卡片按币种分组——人民币为主数字（净资产/总资产），外币账户单列「外币账户」区（每种币种一行 + 账户数），不静默混合不同币种；③ 拖拽改造——鼠标/笔可拖整行（10px 位移阈值防误触，按钮区/余额输入框不起拖），触屏仍走图标手柄（保住页面滚动），新增 `.acc-hint` 提示文字「按住账户图标拖动可调整顺序；电脑上也能直接拖整行」；④ JS/CSS 链接加版本号（`?v=20261229.3`）防 GitHub Pages 缓存，`bingji-version` bump 至 `20261229.3`；验证脚本改用真实 CDP 鼠标输入 + 新增币种断言，`verify_balEdit.js` 回归全过零报错
- 12-29 负债账户余额强制负数：负债账户的初始余额/余额校正值，用户填正数（欠款金额）→ 系统自动取负存储；填负数 → 保留原值。placeholder 改为「0，负债账户填欠款金额（自动记负）」；测试新增两个断言验证负债账户余额确实为负数（初始余额 5000 → -5000，余额校正 3000 → -3000），`verify_accBatch.js` + `verify_balEdit.js` 全过零报错
- 01-02 记一笔新增「转账」类型：弹层类型切换加第三个按钮 🔄 转账（账户功能开启时可见），选中后显示转出/转入账户选择条（两行账户 chip），分类区/账户按钮自动隐藏；保存校验（未选账户 / 转出=转入同一账户 → 提示），保存后记为 transfer 记录、两账户余额即时挪账、流水页显示 🔄 行（⇄ 前缀、不算收支）；编辑已有转账时类型切换隐藏、显示「转账只挪账户余额」信息条，可改金额/日期/备注；新增验证脚本 `tests/verify_transfer.js` 全过零报错，`bingji-version` bump 至 `20261229.4`
- 01-02 转账账户选择改可检索下拉（combobox）：两行账户 chip 换成下拉——触发按钮显示已选账户（图标+名字）+ ▾，点开面板 = 搜索框 + 账户列表实时过滤（就地显隐不重建、保留输入焦点），点选项即选中并自动收起，展开一侧自动收起另一侧；`tests/verify_transfer.js` 改用下拉选择器 + 新增搜索过滤断言（搜「微信」只剩微信 / 清空恢复全部），全过零报错；`bingji-version` bump 至 `20261229.5`

## css/style.css（~2100 行）

- 12-12：橘猫主题（#F5A623 + 奶油白）、手机优先 390px、大按钮导航
- 12-13：翻历卡片、昼夜模式 CSS 变量、游戏化卡片、预算条、月历、图表图例/明细、商店装扮、下拉刷新指示器、确认弹窗、左滑删除
- 12-13 第四批：分类 3 行横滑、紧凑键盘、`button { color: inherit }` 修夜间黑字、toast z-index 50
- 12-13 第五批：去猫耳、＋号绝对定位居中 + `.tab-spacer`、`.tabs6` 定宽居中、`.type-btn` inline-flex 横排、`.cat-dots` 页码圆点、`.dd-main/.dd-note/.dd-date` 逐条明细行
- 12-14 第六批：`.sheet` visibility 修滚动泄漏、`#sheet` 全屏 flex + `.sheet-scroll`、`.me-card` sticky、`.me-avatar` 角标、`.nick-edit`、`.mini-btn` 账户行内按钮、`.avatar-grid`、`.tab-icon` 27px + `.tab.active::after` 圆点、`:has()` 5tab spacer 120px
- 12-14 第七批：底部导航毛玻璃——`--tabbar-bg` 半透变量（日/夜各一）+ `backdrop-filter: blur(14px)`（含 `-webkit-` 前缀）
- 12-14 第十批：`.tab-add` 改平铺居中（flex:1 普通 tab 宽度，40px 圆不凸起）、删 `.tab-spacer`；新增来信弹窗样式（`.letter-*`）与图标管理面板样式（`.tab-slot*`）；`.rec-del-zone` 默认 `visibility:hidden` + `.rec-row` 去 `will-change`
- 12-14 第十一批：图标管理键盘输入行样式（`.tab-icon-custom` flex 行、`.tab-icon-input` 聚焦橙边、`.tab-icon-use` 橙色主按钮）
- 12-14 第十二批：分类网格紧凑化（`.cat` padding 10/8→7/6、gap 4→2、图标 22→20px、`.cat-grid` gap 10→8）；删 `.rec-delete` 样式及 `#sheet .rec-delete` 规则
- 12-14 第十三批：记一笔整页紧凑化——金额区 padding 18→12、标题行 margin 14/8→10/6、`.cat-grid` gap 8→6、`.cat` padding 7/6→5/5、圆点 padding 收紧、`.sheet-row` margin 12→8、输入框 padding 12→10/12、`.subcat-row` gap/margin 收紧、键盘 gap 7→6（键高 40px 不变，保拇指手感）
- 12-14 第十四批：①预算设置表单重构：总预算 + 全部大类分项预算统一在一个表单里改（`renderBudgetSetList`），预算页大类行不再可点（删 `.cb-row` 点击监听与 cursor），卡片标题加「⚙️ 去设置」入口；②图标管理去掉预设 emoji 网格，只留位置选择 + 键盘自定义输入；修复自定义输入聚焦时 `scrollIntoView` 连带滚动背后页面导致我的页停在半截的 bug（改为只滚表单自身 `scrollTop`）；③所有铅笔 ✏️ 水平镜像统一朝左（`.nick-edit/.acc-edit/.letter-pen/.cat-op[data-act=edit]/.me-avatar::after` 加 `scaleX(-1)`）
- 12-14 第九批：删除 `.tabbar:has(#tabAccount)` 占位格加宽规则及孤立注释（4 tab 自然对称）
- 12-14 第八批（高级感打磨）：动效 token（`--ease-out`/`--ease-spring`/`--dur-fast`/`--dur-med`）、卡片阴影 `--shadow-card`（日/夜变体，rec-card/chart-card/budget-card/me-card 统一）、橙色光晕 `--glow` 统一 5 类主按钮、页面切换 `pageIn` 动画（0.22s 淡入+上滑）、tab 激活圆点 `dotIn` 弹跳、toast 弹簧缓动、全局 `:focus-visible` 焦点环（无障碍）、`.pages` 滚动条隐藏（App 感）、全局 `prefers-reduced-motion` 兜底

- 12-14 第十五批：①底栏全透明（删 `--tabbar-bg` 变量与 backdrop-filter，留顶部细线）；②`.tab-icon` 27→32px + 橘光晕 drop-shadow；③表单输入/下拉统一 ≥16px（`.sheet-row input/select`、`.bs-input`、`.tab-icon-input`）防 iOS 聚焦自动放大；④`* { touch-action: manipulation }` 全禁双击缩放
- 12-15 第十六批：①底栏顶部细线删除（全透明无边界）；②文档级滚动配套——`.app` 高度改 auto、覆盖层 fixed、弹层底部滑入动画
- 01-02 ①转账可检索下拉新样式（`.tf-select/.tf-trigger/.tf-panel/.tf-search/.tf-options/.tf-option/.tf-nohit`）：触发按钮走字段框手感（奶油底 + 边框 + 16px 防 iOS 放大），面板卡片样式（白底 + 边框 + `--shadow-card`），选项选中高亮同 `.cur-chip.selected` 橘边，列表 max-height 216px 可滚；②弹层头部元素高度全局统一——`.sheet-cancel`/`.sheet-save` 固定 `line-height:20px` 锁 40px（不随字体加载漂移），`.type-toggle` padding 4→3px + `.type-btn` `line-height:18px` 锁 34px，头部取消/类型切换/保存三元素严格 40px 同高（记一笔与分类管理弹层同效）
- 01-02 窄屏弹层头部热修：康宝 iPhone（390px）截图里取消/保存被三按钮类型切换挤成竖排（中文可任意断行 + flex 压缩所致）→ 两按钮加 `white-space: nowrap; flex: none` 根治竖排；类型按钮收紧（字号 14→13px、内边距 18→10px、图标文字 gap 4→3px、图标 13→12px）、保存内边距 22→16px，360px 屏三元素放得下且富余；更窄屏 `.type-toggle` 走横向滚动兜底（`min-width:0; overflow-x:auto` + 隐藏滚动条）；实测 390/360/320 三屏宽：取消/切换/保存全 40px 无竖排无溢出，账户/预算/流水账/分类管理弹层头部一并检查无异常

## index.html（~360 行）

- 12-12：四 tab 骨架 → 记一笔表单 → 流水 → 图表 → 我的
- 12-13：预算 tab、月历容器、图表范围选择器/趋势容器、账户页、商店、关于页（Demo 开关）、翻历卡片、记一笔内分类管理入口
- 12-13 第五批：键盘 4×4（右列 今天/＋/－/＝）、金额输入 `type="text"`、`#catDots` 圆点、`.tab-spacer`、类型按钮 💸/💰 图标、删预算提示文字
- 12-14 第十二批：版本号 `20261214.8`；账户按钮与提示文案「不挂钩」→「无账户」；移除 `#btnRecDelete` 按钮
- 12-14 第六批：tab 栏去文字标签、记一笔表单加 `.sheet-scroll` 包裹、新增 `avatarSheet` 头像选择面板
- 12-14 第七批：favicon（🐾 SVG + PNG 兜底，`assets/favicon.*`）、`<meta name="bingji-version">` 版本戳（发布时手动 +1）
- 12-14 第八批：版本号 bump 至 `20261214.4`
- 12-14 第十批：tab 栏加号改内嵌 span 结构、新增来信弹窗与图标管理面板 markup、版本号 bump 至 `20261214.6`
- 12-14 第十一批：图标管理面板新增 `.tab-icon-custom` 输入行（输入框+使用按钮，hint 文案更新）、版本号 bump 至 `20261214.7`
- 12-14 第十三批：版本号 bump 至 `20261214.9`
- 12-14 第十四批：版本号 bump 至 `20261214.10`

- 12-14 第十五批：版本号 bump 至 `20261214.11`
- 12-15 第十六批：viewport 加 `maximum-scale=1.0, user-scalable=no` 防双击缩放；版本号 bump 至 `20261215.2`
- 12-15 热修：版本号 bump 至 `20261215.3`（头像弹层 IIFE 漏调用修复）
- 12-15 热修后续：版本号 bump 至 `20261215.4`（新增 `#avatartap` 回归钩子）

## AGENT.md（项目规则）

- 12-12：初始化（规则 1–9 + 隐私/Pages 兼容/数据安全/本地化/设计基调）
- 12-13：截图命令实测更新（f17c364）、superpowers skill 使用规则（5be2314/ed0c953）、上下文守护（规则 17）
- 12-13 晚：用户规则块适配收尾、测试钩子清单单一来源（规则 18）、移除过时里程碑参考（移交 handoff）
- 12-13 深夜：全文改写为精简英文（省 ~60% token），规则编号 1–18 不变，handoff 引用不受影响
- 12-13 深夜二轮：用户手动精简至规则 1–17；新增规则 17 housekeeping（常驻文档去历史化、历史入 CHANGELOG）与规则 18 用户命令 `handoff`（触发交接刷新），Test Hooks 顺延为 19
- 12-14：截图命名规则（倒计时前缀）加了又删——用户认为不值得折腾，改为描述性命名，规则 7 只留「截图放 screenshots/、留 2 天」

- 12-14 第十五批：测试钩子清单补 `#budgetauto`（只设大类预算、不设总预算）
- 12-15 热修后续：新增「Verification Protocol」节（验证行为而非结构／「存在≠执行」／浏览器结果矛盾先疑缓存／相信用户报告／行为回归钩子清单）；钩子清单补 `#avatar` 与 `#avatartap`

## tests/ & tools/（测试与转换脚本）

- 12-16：新建 `tests/sweep.js`（零依赖 CDP 扫测器：全新 profile、Google Fonts 拦截、page target 过滤、行为探针、不变量断言、弹层递归扫测）与 `tests/diag.js`（快速诊断）；新建 `tools/csv2bingji.js`（旧账本 CSV → 饼饼记备份 JSON 转换器，UTF-8 BOM、两级分类映射、转账关联Id 配对、外币保留）。第一轮全量扫测 0 bug，报告 `tests/reports/round1_summary.md`。
- 12-16：新增 `tests/verify_import3.js`（三件套 CDP 验证）与 `tests/verify_accentry.js`（账户入口验证），均全过零报错；仓库隐私审计——历史提交邮箱全部换为 GitHub 隐私邮箱、历史死文件清除、文档中真实账本统计改通用表述（真实账本 CSV/JSON 全程未入 git）。

## PROJECT_HANDOFF.md（交接文档）

- 12-12：初始化 → UI 待拍板 → 改名饼饼记
- 12-13：多次更新（审计轮/装饰三件套/四功能/第二批/第三批/第四批/第五批）
- 12-13 晚：瘦身重构——批次历史移入本文件；当前状态压缩为几行；截图方法/测试钩子改为指向 AGENT.md（单一来源）
- 12-13 深夜：全文改写为精简英文（与 AGENT.md 同步），内容与结构不变
- 12-13 深夜二轮瘦身：规则引用改为按节名（防编号变动断链）、删 commit hash/重复项、「M6 等待」合并为一处、Phase-2 候选独立成节
- 12-14：M6 上线后刷新——状态改为「已上线 + 批次 1–6 完成」、补 tab 栏/全屏表单决策、补 `bingji_nick`/`bingji_avatar` 字段
- 12-14：handoff 刷新——批次 7–15 明细移入本文件，正文只留当前状态 + 待办 + 常驻决策；tab 栏决策更新为透明底栏 + 32px 发光图标
- 12-14：handoff 刷新——批次 15 上线确认（live `20261214.11`），旧待拍板问题全部结清；新增第十六批 4 个手机实测问题（头像面板点不动/取消无效、底栏顶部细线要删、双击缩放仍现、Safari 底部地址栏不随滚动隐藏）及排查线索
- 12-16：handoff 刷新——测试轮收尾（第一轮全量扫测 0 bug / 7 探针全过 / 弹层 10/13），测试基建与 CSV 转换器入库；当前状态改为「导入三件套待实施」；Data Schema 补 transfer/currency 计划字段；Key Decisions 补录 CSV 导入决策（全量年份 / 转账类型 / 外币选择器 / 全账户挂钩 / 备份 JSON 手动导入 / 增量渲染）与隐私铁律；💡 建议补汇率换算方案
- 12-16 二轮：handoff 刷新——导入三件套 + 账户入口标记完成（含验证脚本与用户导入成功）；隐私审计完成（历史换隐私邮箱 / 死文件清除 / 文档去敏感数字）；Data Schema transfer/currency 从「计划」改「已实现」；待办收敛为 sweep.js 补钩子 + 大数据性能轮