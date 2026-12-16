# 饼饼记 · 第一轮全量扫测总结（Round 1）

> 2026-12-16 · 由 tests/sweep.js 自动扫测 + AI 分诊产出

## 执行概况

| 项 | Pass 1（演示+账户） | Pass 2（演示·无账户） |
|---|---|---|
| 总步数 | 538 | 304 |
| 截图数 | 230 | 145 |
| 未捕获 JS 错误 | 0 | 0 |
| console.error | 0 | 0 |
| 网络错误 | 1（原生 prompt，预期行为） | 1（同左） |

- 环境：Edge headless（`--headless=new`），全新临时 profile，视口 430×932，Node 22 内置 CDP（零依赖）。
- Google Fonts 请求经 `Network.setBlockedURLs` 拦截（该网络下样式表挂起会阻塞 app.js 执行），模拟字体回退路径。

## 行为探针（7/7 通过）

| 探针 | 结果 |
|---|---|
| fabAdd_opens_sheet | ✅ 记一笔弹层打开 |
| goto_page-cat / goto_page-account | ✅ 页面跳转正常 |
| keypad_5plus3 | ✅ 金额输入正确（含 8） |
| record_save | ✅ 记录数 44→45，弹层关闭 |
| swipe_delete_zone | ✅ 二次确认弹窗出现，取消后记录数不变 |
| theme_toggle | ✅ light↔dark 切换 + toast |

## 不变量断言（全部通过）

- 零未捕获错误 ✅ · 页面不白屏 ✅ · 弹层全关闭 ✅ · 最终页面 page-flow ✅

## 覆盖情况

- **页面 6/6**：流水 / 图表 / 预算 / 我的 / 分类管理 / 账户（两 pass 均覆盖）。
- **弹层 10/13**：sheet(记一笔)、budgetSheet、avatarSheet、eggSheet、backupSheet、tabIconSheet、aboutSheet、catSheet、accSheet、confirmDialog。
- **未覆盖 3 个（原因与对策）**：
  - `shopSheet`：入口 `#itemShop` 在扫测重定位守卫处被静默跳过（sweep.js 329–332 行，元素 key 变化即跳过且不记录）。应用侧 `#shop` 钩子已存在，下轮直接用作入口 URL。
  - `accPickSheet`：入口按钮 `#btnSheetAcc` 默认 hidden，需先在记一笔里选账户才出现；扫测未走到该分支。需补「选账户→开弹层」行为钩子。
  - `letter`：hash URL 下 `maybeShowLetter()` 按设计不自动弹（测试不打扰原则）；`#letter` 钩子已存在，下轮用作入口。

## Bug 结论

**0 个真实 bug。** 所有页面跳转均为合理导航（tab 切换 / 分类管理入口 / 返回按钮）；0 次强制关闭弹层；唯一「错误」是昵称编辑触发的原生 prompt（应用对空输入有 `trim()` 保护，无副作用）。

## 扫测工具待改进（非应用 bug）

1. 重定位失败静默跳过 → 应记录为 SKIPPED 步骤，避免覆盖盲区（本轮 itemShop 即漏网）。
2. 入口 URL 仅 `#account`/`#demo` → 增加 `#shop`、`#letter`、`#tabicons` 等已有钩子作为入口，补齐弹层覆盖。
3. 原生 prompt 自动接受后应断言空值保护（本轮已人工确认）。

## 同期完成：真实账本导入准备（CSV → 备份 JSON）

- `tools/csv2bingji.js` 完成：UTF-8 BOM 读取、表头自适应、13 支出大类 + 60 子分类两级映射、转账按关联Id 分组配对（金额优先 + FIFO 兜底）、外币记录保留 currency 字段、46 账户映射。
- 转换结果：**13,603 条记录**（支出 11,489 + 收入 763 + 转账 1,351）、78 分类、44 账户、0 跳过行。
- 产物 `饼饼记备份_20261216.json` 已受 .gitignore 保护，待用户在浏览器「导入备份」手动导入。
- **应用侧改造未开始**（下一轮）：① 新增 `transfer` 记录类型（fromAccountId/toAccountId）；② 记录级 `currency` 字段与单位选择；③ `renderFlow` 增量渲染（15k 条全量渲染会卡，先渲染近 90 天 + 「加载更多」）。

## 下轮建议

1. sweep.js 补 SKIPPED 记录 + 多入口钩子扫测（#shop/#letter/#tabicons），补齐 3 个弹层。
2. 实施账本导入三件套（transfer 类型 / currency / 增量渲染），用转换好的备份 JSON 真机验证。
3. 导入后跑一轮「大数据量」专项：15k 记录下的流水滚动、图表聚合、备份导出耗时。
