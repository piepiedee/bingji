#!/usr/bin/env node
/**
 * 饼饼记 · 随手记 CSV → 饼饼记备份 JSON 转换脚本
 * 零依赖。用法：
 *   node tools/csv2bingji.js --analyze   只分析，输出结构报告（不生成备份）
 *   node tools/csv2bingji.js             分析 + 生成 饼饼记备份_<date>.json
 *
 * 输入：assets/账本20261215.csv（GBK 编码，随手记导出 v5）
 * 输出：饼饼记备份_<date>.json（{ledger:{...}} 格式，app「导入备份」直接用）
 *       tests/reports/csv_structure.md（分析报告）
 *
 * 隐私：输入输出都不进 git（.gitignore 已屏蔽）。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CSV_PATH = process.argv[2] && !process.argv[2].startsWith('--')
  ? process.argv[2]
  : path.join(ROOT, 'assets', '账本20261215.csv');
const ANALYZE_ONLY = process.argv.includes('--analyze');
const DATE = new Date().toISOString().slice(0, 10).replace(/-/g, '');
const OUT_JSON = path.join(ROOT, '饼饼记备份_' + DATE + '.json');
const OUT_MD = path.join(ROOT, 'tests', 'reports', 'csv_structure.md');

// ============ 读取 CSV（UTF-8 带 BOM） ============
function readCsv(p) {
  const buf = fs.readFileSync(p);
  const text = new TextDecoder('utf-8').decode(buf); // TextDecoder 自动去 BOM
  return text;
}

// ============ CSV 解析（支持引号内逗号/换行/双引号转义） ============
function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (ch !== '\r') field += ch;
    }
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

// ============ 主流程 ============
const text = readCsv(CSV_PATH);
const rows = parseCSV(text);

// 找表头行（第一格 = 交易类型）
let headerIdx = -1;
for (let i = 0; i < Math.min(rows.length, 10); i++) {
  if (rows[i][0] && rows[i][0].trim() === '交易类型') { headerIdx = i; break; }
}
if (headerIdx === -1) { console.error('未找到表头行（交易类型）'); process.exit(1); }

const header = rows[headerIdx].map((h) => h.trim());
const col = {};
header.forEach((h, i) => { col[h] = i; });
// 实际列：交易类型,日期,类别,子类别,项目,账户,账户币种,金额,成员,商家,备注,关联Id
const REQUIRED = ['交易类型', '日期', '类别', '子类别', '账户', '账户币种', '金额', '备注', '关联Id'];
for (const r of REQUIRED) {
  if (col[r] === undefined) { console.error('缺少列: ' + r + '，实际表头: ' + header.join(',')); process.exit(1); }
}

const dataRows = rows.slice(headerIdx + 1).filter((r) => r.length > 1 && r[col['交易类型']] && r[col['交易类型']].trim());

// ============ 统计 ============
const stats = {
  total: dataRows.length,
  byType: {},
  byCurrency: {},
  categories: {},   // 大类 -> Set(子分类)
  incomeCategories: new Set(),
  accounts: new Map(), // 账户名 -> {count, currencies:Set}
  transferGroups: new Map(), // 关联Id -> rows
  balanceAdjust: 0, // 余额/负债/债权变更
  skipped: [],      // 异常行
  dateMin: null, dateMax: null,
  negativeAmounts: 0,
  noteMaxLen: 0,
  multiLineNotes: 0
};

for (const r of dataRows) {
  const type = r[col['交易类型']].trim();
  const date = (r[col['日期']] || '').trim();
  const cat = (r[col['类别']] || '').trim();
  const subcat = (r[col['子类别']] || '').trim();
  const acc = (r[col['账户']] || '').trim();
  const cur = (r[col['账户币种']] || '').trim() || 'CNY';
  const amountStr = (r[col['金额']] || '').trim();
  const note = r[col['备注']] || '';
  const linkId = (r[col['关联Id']] || '').trim();

  stats.byType[type] = (stats.byType[type] || 0) + 1;
  stats.byCurrency[cur] = (stats.byCurrency[cur] || 0) + 1;

  if (date) {
    const d = date.slice(0, 10);
    if (!stats.dateMin || d < stats.dateMin) stats.dateMin = d;
    if (!stats.dateMax || d > stats.dateMax) stats.dateMax = d;
  }

  const amount = parseFloat(amountStr);
  if (isNaN(amount)) {
    stats.skipped.push({ type, date, reason: '金额无法解析: "' + amountStr + '"' });
    continue;
  }
  if (amount < 0) stats.negativeAmounts++;

  if (note.length > stats.noteMaxLen) stats.noteMaxLen = note.length;
  if (note.includes('\n')) stats.multiLineNotes++;

  if (acc) {
    if (!stats.accounts.has(acc)) stats.accounts.set(acc, { count: 0, currencies: new Set() });
    const a = stats.accounts.get(acc);
    a.count++;
    a.currencies.add(cur);
  }

  if (type === '支出' || type === '收入') {
    if (cat) {
      if (type === '支出') {
        if (!stats.categories[cat]) stats.categories[cat] = new Set();
        if (subcat) stats.categories[cat].add(subcat);
      } else {
        stats.incomeCategories.add(cat);
      }
    } else {
      stats.skipped.push({ type, date, reason: '分类为空' });
    }
  } else if (type === '转入' || type === '转出') {
    if (linkId) {
      if (!stats.transferGroups.has(linkId)) stats.transferGroups.set(linkId, []);
      stats.transferGroups.get(linkId).push({ type, date, acc, amount, cur, note });
    } else {
      stats.skipped.push({ type, date, reason: '转账无关联Id' });
    }
  } else {
    // 余额变更/负债变更/债权变更
    stats.balanceAdjust++;
  }
}

// 转账组完整性检查
let transferPairCount = 0;
const transferIssues = [];
for (const [gid, gRows] of stats.transferGroups) {
  const outs = gRows.filter((x) => x.type === '转出');
  const ins = gRows.filter((x) => x.type === '转入');
  if (outs.length !== ins.length) {
    transferIssues.push({ gid, outs: outs.length, ins: ins.length });
  } else {
    transferPairCount += outs.length;
  }
}

// ============ 输出分析报告 ============
fs.mkdirSync(path.dirname(OUT_MD), { recursive: true });
let md = '# 随手记 CSV 结构分析报告\n\n';
md += '> 生成：tools/csv2bingji.js --analyze · ' + new Date().toLocaleString('zh-CN') + '\n';
md += '> 输入：' + path.relative(ROOT, CSV_PATH) + '\n\n';
md += '## 总览\n\n';
md += '- 有效数据行: ' + stats.total + '\n';
md += '- 日期范围: ' + stats.dateMin + ' ~ ' + stats.dateMax + '\n';
md += '- 负数金额行: ' + stats.negativeAmounts + '\n';
md += '- 备注最长: ' + stats.noteMaxLen + ' 字；含换行备注: ' + stats.multiLineNotes + ' 条\n\n';

md += '## 按类型\n\n| 类型 | 行数 |\n|---|---|\n';
for (const [t, n] of Object.entries(stats.byType).sort((a, b) => b[1] - a[1])) {
  md += '| ' + t + ' | ' + n + ' |\n';
}
md += '\n';

md += '## 按币种\n\n| 币种 | 行数 |\n|---|---|\n';
for (const [c, n] of Object.entries(stats.byCurrency).sort((a, b) => b[1] - a[1])) {
  md += '| ' + c + ' | ' + n + ' |\n';
}
md += '\n';

md += '## 支出大类（' + Object.keys(stats.categories).length + ' 个）\n\n';
for (const [cat, subs] of Object.entries(stats.categories)) {
  md += '- **' + cat + '**（' + subs.size + ' 个子分类）: ' + ([...subs].join('、') || '（无子分类）') + '\n';
}
md += '\n## 收入分类\n\n';
for (const c of stats.incomeCategories) md += '- ' + c + '\n';
md += '\n## 账户（' + stats.accounts.size + ' 个）\n\n';
md += '| 账户 | 记录数 | 币种 |\n|---|---|---|\n';
for (const [name, a] of [...stats.accounts.entries()].sort((x, y) => y[1].count - x[1].count)) {
  md += '| ' + name + ' | ' + a.count + ' | ' + [...a.currencies].join('/') + ' |\n';
}
md += '\n## 转账组\n\n';
md += '- 有「关联Id」的转账组: ' + stats.transferGroups.size + ' 组\n';
md += '- 可配对转账: ' + transferPairCount + ' 对\n';
if (transferIssues.length) {
  md += '- ⚠️ 转出/转入数量不等的组: ' + transferIssues.length + '\n';
  for (const t of transferIssues.slice(0, 10)) md += '  - ' + t.gid + '（转出' + t.outs + '/转入' + t.ins + '）\n';
}
md += '\n## 余额/负债/债权变更（跳过）\n\n- 共 ' + stats.balanceAdjust + ' 行，无分类无账户流水意义，本次导入跳过（账户初始余额需用户手动设置）\n\n';
if (stats.skipped.length) {
  md += '## ⚠️ 异常行（' + stats.skipped.length + '）\n\n';
  for (const s of stats.skipped.slice(0, 20)) {
    md += '- [' + s.type + ' ' + s.date + '] ' + s.reason + '\n';
  }
  if (stats.skipped.length > 20) md += '- ...还有 ' + (stats.skipped.length - 20) + ' 条\n';
}

fs.writeFileSync(OUT_MD, md, 'utf8');
console.log('分析报告: ' + OUT_MD);

// ============ 生成备份 JSON ============
if (ANALYZE_ONLY) {
  console.log('--analyze 模式，不生成备份 JSON');
  process.exit(0);
}

// --- 图标映射 ---
const CAT_ICON = [
  [/食|餐|吃/, '🍜'], [/衣|服|装/, '👕'], [/住|房|租/, '🏠'], [/行|交通|车/, '🚇'],
  [/医|药|病/, '💊'], [/教|学|育|考试/, '📚'], [/乐|休闲|娱乐|玩/, '🎮'], [/购|购物|百货/, '🛍️'],
  [/通|信|网络|话费/, '📱'], [/美|容|妆|护理/, '💄'], [/酒|旅|旅游|度假/, '✈️'], [/礼|人情|社交/, '🎁'],
  [/数码|电子|电器/, '💻'], [/运动|健身|体育/, '⚽'], [/宠物/, '🐱'], [/母婴|孩子|儿童/, '🍼'],
  [/车|汽车/, '🚗'], [/日用|家居|生活/, '🧺'], [/保险/, '🛡️'], [/税|政务/, '🏛️'],
  [/学习|提升/, '📖'], [/人际|社交/, '🤝'], [/其他/, '📌']
];
function catIcon(name) {
  for (const [re, icon] of CAT_ICON) if (re.test(name)) return icon;
  return '📌';
}
const ACC_ICON = [
  [/银行|储蓄|卡/, '🏦'], [/微信/, '📱'], [/支付宝/, '💰'], [/现金|钱包/, '💵'],
  [/信用卡/, '💳'], [/花呗|白条|借呗/, '🧾'], [/基金|理财|投资/, '📈'], [/股票/, '📊']
];
function accIcon(name) {
  for (const [re, icon] of ACC_ICON) if (re.test(name)) return icon;
  return '💳';
}

// --- 建分类 ---
const categories = [];
const catIdByName = new Map(); // "大类/子分类" -> id
let catOrder = 0;
function addCat(name, parentId, type) {
  const id = 'ic-' + (categories.length + 1);
  categories.push({ id, name, icon: parentId ? '🏷️' : catIcon(name), parentId: parentId || null, type, order: catOrder++ });
  return id;
}

// 支出：大类 + 子分类
for (const [cat, subs] of Object.entries(stats.categories)) {
  const parentId = addCat(cat, null, 'expense');
  catIdByName.set(cat, parentId);
  for (const sub of subs) {
    const sid = addCat(sub, parentId, 'expense');
    catIdByName.set(cat + '/' + sub, sid);
  }
}
// 收入分类
for (const c of stats.incomeCategories) {
  const id = addCat(c, null, 'income');
  catIdByName.set(c, id);
}

// --- 建账户 ---
const accounts = [];
const accIdByName = new Map();
let accIdx = 0;
for (const [name] of stats.accounts) {
  accIdx++;
  const id = 'iacc-' + accIdx;
  accounts.push({ id, name, icon: accIcon(name), opening: 0 });
  accIdByName.set(name, id);
}

// --- 建记录 ---
const records = [];
let recIdx = 0;
function addRec(type, amount, dateStr, note, accName, cur, categoryId) {
  recIdx++;
  const rec = {
    id: 'irec-' + recIdx,
    type,
    amount,
    date: dateStr.slice(0, 10),
    note: note.trim(),
    categoryId: categoryId || null
  };
  if (accName && accIdByName.has(accName)) rec.accountId = accIdByName.get(accName);
  if (cur && cur !== 'CNY') rec.currency = cur;
  records.push(rec);
}

// 第一遍：支出/收入
for (const r of dataRows) {
  const type = r[col['交易类型']].trim();
  if (type !== '支出' && type !== '收入') continue;
  const cat = (r[col['类别']] || '').trim();
  const subcat = (r[col['子类别']] || '').trim();
  const date = (r[col['日期']] || '').trim();
  const amount = parseFloat((r[col['金额']] || '').trim());
  if (isNaN(amount) || !date) continue;
  let categoryId = null;
  if (subcat && catIdByName.has(cat + '/' + subcat)) categoryId = catIdByName.get(cat + '/' + subcat);
  else if (catIdByName.has(cat)) categoryId = catIdByName.get(cat);
  addRec(type === '支出' ? 'expense' : 'income', amount, date, r[col['备注']] || '', (r[col['账户']] || '').trim(), (r[col['账户币种']] || '').trim(), categoryId);
}

// 第二遍：转账（按关联Id分组，组内金额优先配对，兜底 FIFO）
// 注意：随手记文件里 4 行组是「两对相同转账」，且转入行可能排在转出行前面，
// 所以不能假设文件行序，必须按组收集后配对。
let transferIdx = 0;
const tGroups = new Map(); // 关联Id -> { outs: [], ins: [] }
for (const r of dataRows) {
  const type = r[col['交易类型']].trim();
  if (type !== '转出' && type !== '转入') continue;
  const linkId = (r[col['关联Id']] || '').trim();
  const date = (r[col['日期']] || '').trim();
  const amount = parseFloat((r[col['金额']] || '').trim());
  if (isNaN(amount) || !date) continue;
  const entry = {
    accName: (r[col['账户']] || '').trim(),
    date,
    amount,
    cur: (r[col['账户币种']] || '').trim(),
    note: r[col['备注']] || ''
  };
  if (!linkId) { stats.skipped.push({ type, date, reason: '转账无关联Id' }); continue; }
  if (!tGroups.has(linkId)) tGroups.set(linkId, { outs: [], ins: [] });
  tGroups.get(linkId)[type === '转出' ? 'outs' : 'ins'].push(entry);
}
for (const [gid, g] of tGroups) {
  const ins = g.ins.slice(); // 可消耗的转入队列
  for (const out of g.outs) {
    // 金额精确匹配优先（4 行组里两对金额相同，怎么配都对）
    let idx = ins.findIndex((x) => x.amount === out.amount);
    if (idx === -1) idx = 0; // 兜底：拿第一个未配对的转入
    if (!ins.length) { stats.skipped.push({ type: '转出', date: out.date, reason: '转出无对应转入（关联Id ' + gid + '）' }); continue; }
    const inr = ins.splice(idx, 1)[0];
    transferIdx++;
    records.push({
      id: 'itr-' + transferIdx,
      type: 'transfer',
      amount: out.amount,
      date: out.date.slice(0, 10),
      note: out.note.trim(),
      fromAccountId: accIdByName.get(out.accName) || null,
      toAccountId: accIdByName.get(inr.accName) || null,
      ...(out.cur !== 'CNY' ? { currency: out.cur } : {})
    });
  }
  for (const inr of ins) {
    stats.skipped.push({ type: '转入', date: inr.date, reason: '转入无对应转出（关联Id ' + gid + '）' });
  }
}

records.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

const ledger = { version: 2, catPack: 1, categories, records, accounts };
const out = { ledger };
fs.writeFileSync(OUT_JSON, JSON.stringify(out), 'utf8');

// --- 转换总结追加到报告 ---
md += '\n---\n\n## ✅ 转换结果\n\n';
md += '- 输出文件: ' + path.basename(OUT_JSON) + '（' + (fs.statSync(OUT_JSON).size / 1024 / 1024).toFixed(2) + ' MB）\n';
md += '- 分类: ' + categories.length + ' 个（支出大类 ' + Object.keys(stats.categories).length + ' + 子分类 ' + categories.filter((c) => c.parentId).length + ' + 收入 ' + stats.incomeCategories.size + '）\n';
md += '- 账户: ' + accounts.length + ' 个（初始余额均为 0，余额变更行已跳过，需要的话导入后手动改）\n';
md += '- 记录: ' + records.length + ' 条 = 支出/收入 ' + records.filter((r) => r.type !== 'transfer').length + ' + 转账 ' + records.filter((r) => r.type === 'transfer').length + '\n';
md += '- 外币记录: ' + records.filter((r) => r.currency).length + ' 条（带 currency 字段，待 app 支持币种选择器）\n';
md += '- 跳过/异常: ' + stats.skipped.length + ' 行\n';
fs.writeFileSync(OUT_MD, md, 'utf8');

console.log('备份 JSON: ' + OUT_JSON);
console.log('记录 ' + records.length + ' 条 / 分类 ' + categories.length + ' / 账户 ' + accounts.length + ' / 跳过 ' + stats.skipped.length);