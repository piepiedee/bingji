// 饼饼记 · 主脚本（M2.5 + M3：分类自定义 + 流水列表 + 演示数据）

// iOS 双指捏合缩放拦截：Safari 私有 gesture 事件，preventDefault 后 pinch 不再放大页面
// （双击缩放靠 CSS touch-action:manipulation，这里补上捏合，双保险）
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
document.addEventListener('gesturechange', function (e) { e.preventDefault(); });

// 吸顶 topbar 实测高度写入 --topbar-h：「我的」页资料卡 sticky 钉在它正下方，不被顶栏盖住
(function syncTopbarH() {
  var sync = function () {
    var tb = document.querySelector('.topbar');
    if (tb) document.documentElement.style.setProperty('--topbar-h', tb.offsetHeight + 'px');
  };
  sync();
  window.addEventListener('resize', sync);
  window.addEventListener('orientationchange', sync);
})();

// ---------- 账本数据结构 v2 ----------
// localStorage key:
//   bingji_ledger      用户真实账本
//   bingji_demo_ledger 演示账本（独立存放，互不干扰）
//   bingji_demo        演示模式开关（'1' = 开）
// 结构：{ version: 2, categories: [...], records: [...] }
//   category: { id, name, icon, parentId(null=大类), type('expense'|'income'), order }
//   record:   { id, type, amount, categoryId, date('YYYY-MM-DD'), note }

var LEDGER_KEY = 'bingji_ledger';
var DEMO_KEY = 'bingji_demo';
var DEMO_LEDGER_KEY = 'bingji_demo_ledger';

// ---------- 默认分类表 ----------
// 参考国内主流记账 App（随手记/Timi/鲨鱼记账）的常用大类小类，做了丰富版。
// 老账本靠 parseLedger 里的 catPack 一次性补齐（只补缺的，不会复活用户删过的分类）。
function defaultCategories() {
  var list = [
    // 支出
    { id: 'c_food', name: '餐饮', icon: '🍜', parentId: null, type: 'expense', order: 10 },
    { id: 'c_food_takeout', name: '外卖', icon: '🛵', parentId: 'c_food', type: 'expense', order: 11 },
    { id: 'c_food_group', name: '聚餐', icon: '🍲', parentId: 'c_food', type: 'expense', order: 12 },
    { id: 'c_food_coffee', name: '零食咖啡', icon: '☕', parentId: 'c_food', type: 'expense', order: 13 },
    { id: 'c_transport', name: '交通', icon: '🚌', parentId: null, type: 'expense', order: 20 },
    { id: 'c_transport_subway', name: '地铁公交', icon: '🚇', parentId: 'c_transport', type: 'expense', order: 21 },
    { id: 'c_transport_taxi', name: '打车', icon: '🚕', parentId: 'c_transport', type: 'expense', order: 22 },
    { id: 'c_transport_fuel', name: '加油充电', icon: '⛽', parentId: 'c_transport', type: 'expense', order: 23 },
    { id: 'c_shopping', name: '购物', icon: '🛍️', parentId: null, type: 'expense', order: 30 },
    { id: 'c_shopping_clothes', name: '服饰', icon: '👕', parentId: 'c_shopping', type: 'expense', order: 31 },
    { id: 'c_shopping_beauty', name: '美妆', icon: '💄', parentId: 'c_shopping', type: 'expense', order: 32 },
    { id: 'c_shopping_daily', name: '日用', icon: '🧴', parentId: 'c_shopping', type: 'expense', order: 33 },
    { id: 'c_shopping_digital', name: '数码', icon: '💻', parentId: 'c_shopping', type: 'expense', order: 34 },
    { id: 'c_housing', name: '居住', icon: '🏠', parentId: null, type: 'expense', order: 40 },
    { id: 'c_housing_util', name: '水电燃气', icon: '💡', parentId: 'c_housing', type: 'expense', order: 41 },
    { id: 'c_housing_rent', name: '房租物业', icon: '🏘️', parentId: 'c_housing', type: 'expense', order: 42 },
    { id: 'c_fun', name: '娱乐', icon: '🎮', parentId: null, type: 'expense', order: 50 },
    { id: 'c_fun_movie', name: '影视', icon: '🎬', parentId: 'c_fun', type: 'expense', order: 51 },
    { id: 'c_fun_game', name: '游戏', icon: '🕹️', parentId: 'c_fun', type: 'expense', order: 52 },
    { id: 'c_fun_sport', name: '运动健身', icon: '🏋️', parentId: 'c_fun', type: 'expense', order: 53 },
    { id: 'c_study', name: '学习', icon: '📚', parentId: null, type: 'expense', order: 55 },
    { id: 'c_comm', name: '通讯', icon: '📱', parentId: null, type: 'expense', order: 56 },
    { id: 'c_social', name: '人情', icon: '🧧', parentId: null, type: 'expense', order: 57 },
    { id: 'c_medical', name: '医疗', icon: '💊', parentId: null, type: 'expense', order: 60 },
    { id: 'c_pet', name: '宠物', icon: '🐱', parentId: null, type: 'expense', order: 62 },
    { id: 'c_travel', name: '旅行', icon: '✈️', parentId: null, type: 'expense', order: 64 },
    { id: 'c_drink', name: '烟酒', icon: '🍺', parentId: null, type: 'expense', order: 66 },
    { id: 'c_other_e', name: '其他', icon: '🧸', parentId: null, type: 'expense', order: 90 },
    // 收入
    { id: 'c_salary', name: '工资', icon: '💰', parentId: null, type: 'income', order: 10 },
    { id: 'c_bonus', name: '奖金', icon: '🎁', parentId: null, type: 'income', order: 20 },
    { id: 'c_parttime', name: '兼职', icon: '💼', parentId: null, type: 'income', order: 30 },
    { id: 'c_invest', name: '投资理财', icon: '📈', parentId: null, type: 'income', order: 40 },
    { id: 'c_redpack', name: '红包礼金', icon: '🧧', parentId: null, type: 'income', order: 50 },
    { id: 'c_refund', name: '报销退款', icon: '🧾', parentId: null, type: 'income', order: 60 },
    { id: 'c_other_i', name: '其他', icon: '🧧', parentId: null, type: 'income', order: 90 }
  ];
  return list;
}

function emptyLedger() {
  return { version: 2, catPack: 1, categories: defaultCategories(), records: [] };
}

// v1 → v2 迁移：老账目存的是分类英文名 key，按名字匹配到新分类表
var V1_NAME_MAP = {
  food: '餐饮', transport: '交通', shopping: '购物', housing: '居住',
  fun: '娱乐', medical: '医疗', other: '其他', salary: '工资', bonus: '奖金'
};

function migrateV1toV2(data) {
  if (!Array.isArray(data.categories) || data.categories.length === 0) {
    data.categories = defaultCategories();
  }
  data.version = 2;
  (data.records || []).forEach(function (r) {
    if (r.categoryId) return; // 已经是 v2
    var name = V1_NAME_MAP[r.category] || r.category || '其他';
    var match = null;
    data.categories.forEach(function (c) {
      if (c.type === r.type && c.name === name && !match) match = c;
    });
    if (!match) {
      data.categories.forEach(function (c) {
        if (c.type === r.type && c.name === '其他' && !c.parentId && !match) match = c;
      });
    }
    r.categoryId = match ? match.id : 'c_other_e';
    delete r.category;
  });
  return data;
}

function parseLedger(raw) {
  try {
    var data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return emptyLedger();
    if (!Array.isArray(data.records)) data.records = [];
    if (!Array.isArray(data.categories)) data.categories = defaultCategories();
    if (!Array.isArray(data.accounts)) data.accounts = [];
    if (typeof data.version !== 'number') data.version = 2;
    if (data.version < 2) data = migrateV1toV2(data);
    // 分类包补齐（一次性）：把新增的默认分类补进老账本；
    // 只补缺的 id，用户主动删过的分类不会被复活（catPack 标记防止重复执行）
    if (!data.catPack) {
      var have = {};
      data.categories.forEach(function (c) { have[c.id] = true; });
      defaultCategories().forEach(function (c) {
        if (!have[c.id]) data.categories.push(c);
      });
      data.catPack = 1;
    }
    return data;
  } catch (e) {
    return emptyLedger();
  }
}

function loadLedger() {
  var raw = localStorage.getItem(LEDGER_KEY);
  if (!raw) return emptyLedger();
  return parseLedger(raw);
}

function saveLedger(data) {
  localStorage.setItem(LEDGER_KEY, JSON.stringify(data));
}

// ---------- 演示数据 ----------
function demoOn() {
  return localStorage.getItem(DEMO_KEY) === '1';
}

function pad2(n) { return (n < 10 ? '0' : '') + n; }

function dateStr(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function todayStr() { return dateStr(new Date()); }

var DEMO_VERSION = 4; // 演示数据版本：旧版本缓存自动重建（v4：补去年记录，趋势图切年份不空）

function buildDemoLedger() {
  var cats = defaultCategories();
  var records = [];
  function d(daysAgo) {
    var t = new Date();
    t.setDate(t.getDate() - daysAgo);
    return dateStr(t);
  }
  var samples = [
    // [分类id, 金额, 距今天数, 备注]
    ['c_food_takeout', 28.5, 0, '示例：黄焖鸡米饭'],
    ['c_food_coffee', 15, 0, '示例：生椰拿铁'],
    ['c_transport', 6, 0, '示例：地铁'],
    ['c_shopping', 129, 1, '示例：双十一囤纸巾'],
    ['c_food_group', 168, 2, '示例：和朋友吃火锅'],
    ['c_fun', 68, 3, '示例：电影票'],
    ['c_food_takeout', 32, 4, '示例：麻辣烫'],
    ['c_medical', 45.8, 5, '示例：感冒药'],
    ['c_salary', 12000, 5, '示例：12月工资'],
    ['c_housing', 2600, 6, '示例：房租（演示）'],
    ['c_food_coffee', 32, 7, '示例：蛋糕'],
    ['c_transport', 38.5, 8, '示例：打车回家'],
    ['c_shopping', 89.9, 9, '示例：洗衣液'],
    ['c_food_takeout', 25, 10, '示例：早餐'],
    ['c_bonus', 2000, 11, '示例：项目奖金'],
    ['c_fun', 30, 12, '示例：游戏'],
    ['c_food_group', 96, 14, '示例：日料'],
    ['c_other_e', 50, 15, '示例：给猫买零食'],
    ['c_food_takeout', 22, 17, '示例：轻食'],
    ['c_transport', 6, 18, '示例：公交'],
    ['c_shopping', 259, 20, '示例：新围巾'],
    ['c_food_coffee', 18, 22, '示例：奶茶'],
    ['c_medical', 120, 25, '示例：洗牙'],
    ['c_salary', 12000, 41, '示例：上月工资'],
    ['c_housing', 2600, 40, '示例：房租（演示）'],
    ['c_food_group', 210, 38, '示例：生日聚餐'],
    ['c_shopping', 76, 36, '示例：拖鞋'],
    ['c_transport_taxi', 23.5, 1, '示例：打车去猫咖'],
    ['c_shopping_beauty', 89, 3, '示例：新口红'],
    ['c_fun_movie', 45, 2, '示例：电影《喵星往事》'],
    ['c_pet', 68, 4, '示例：猫爬架'],
    ['c_social', 200, 6, '示例：同事婚礼随礼'],
    ['c_study', 59, 8, '示例：买了本理财书'],
    ['c_shopping_daily', 36, 10, '示例：洗衣液'],
    ['c_parttime', 800, 13, '示例：周末猫咖兼职'],
    ['c_redpack', 88.88, 9, '示例：长辈红包'],
    ['c_fun_sport', 99, 16, '示例：健身房月卡'],
    // 去年（上一年）的零星记录：让趋势图切换年份时有数据可看
    ['c_salary', 11500, 395, '示例：去年工资'],
    ['c_housing', 2500, 390, '示例：房租（演示）'],
    ['c_food_group', 180, 380, '示例：年底聚餐'],
    ['c_shopping', 320, 375, '示例：冬天买外套'],
    ['c_fun', 60, 370, '示例：演唱会门票'],
    ['c_salary', 11500, 360, '示例：去年12月工资'],
    ['c_transport', 12, 365, '示例：地铁']
  ];
  var catTypeMap = {};
  cats.forEach(function (c) { catTypeMap[c.id] = c.type; });
  samples.forEach(function (s, i) {
    records.push({
      id: 'demo-' + i,
      type: catTypeMap[s[0]] === 'income' ? 'income' : 'expense',
      amount: s[1],
      categoryId: s[0],
      date: d(s[2]),
      note: s[3]
    });
  });
  return { version: 2, catPack: 1, demoVersion: DEMO_VERSION, categories: cats, records: records };
}

function loadDemoLedger() {
  var raw = localStorage.getItem(DEMO_LEDGER_KEY);
  if (!raw) {
    var demo = buildDemoLedger();
    localStorage.setItem(DEMO_LEDGER_KEY, JSON.stringify(demo));
    return demo;
  }
  var demo = parseLedger(raw);
  if (demo.demoVersion !== DEMO_VERSION) {
    // 旧版演示数据（比如日期算到未来了），重建
    demo = buildDemoLedger();
    localStorage.setItem(DEMO_LEDGER_KEY, JSON.stringify(demo));
  }
  return demo;
}

function saveDemoLedger(data) {
  localStorage.setItem(DEMO_LEDGER_KEY, JSON.stringify(data));
}

// 统一读写入口：演示模式开 = 读写演示账本，关 = 读写真实账本
function loadAll() {
  return demoOn() ? loadDemoLedger() : loadLedger();
}

function saveAll(data) {
  if (demoOn()) saveDemoLedger(data);
  else saveLedger(data);
}

// ---------- 游戏化：小鱼干 / 连续打卡 / 预算 / 上次用的分类 ----------
var FISH_KEY = 'bingji_fish';
var STREAK_KEY = 'bingji_streak';
var BUDGET_KEY = 'bingji_budget';
var BUDGET_CAT_KEY = 'bingji_budget_cats'; // 大类预算：{ 分类id: 金额 }，与总预算分开存
var LASTCAT_KEY = 'bingji_lastcat';

function getFish() { return parseInt(localStorage.getItem(FISH_KEY) || '0', 10) || 0; }
function getBudget() { return parseFloat(localStorage.getItem(BUDGET_KEY) || '0') || 0; }

function getCatBudgets() {
  try {
    var o = JSON.parse(localStorage.getItem(BUDGET_CAT_KEY) || '{}');
    return (o && typeof o === 'object') ? o : {};
  } catch (e) { return {}; }
}
function getCatBudget(id) { return parseFloat(getCatBudgets()[id]) || 0; }
function setCatBudget(id, v) {
  var o = getCatBudgets();
  if (v > 0) o[id] = v; else delete o[id];
  localStorage.setItem(BUDGET_CAT_KEY, JSON.stringify(o));
}

function getStreak() {
  try {
    var s = JSON.parse(localStorage.getItem(STREAK_KEY) || 'null');
    if (s && typeof s.count === 'number' && typeof s.last === 'string') return s;
  } catch (e) { /* 坏数据当没有 */ }
  return { last: '', count: 0 };
}

function yesterdayStr() {
  var t = new Date();
  t.setDate(t.getDate() - 1);
  return dateStr(t);
}

// 对外显示的连续天数：隔了一天没记就清零
function streakDays() {
  var s = getStreak();
  if (!s.last) return 0;
  if (s.last === todayStr() || s.last === yesterdayStr()) return s.count;
  return 0;
}

// 记一笔成功后调用：+1 小鱼干、打卡。返回 { fish, streak }
function grantReward() {
  var fish = getFish() + 1;
  localStorage.setItem(FISH_KEY, String(fish));
  var s = getStreak();
  var today = todayStr();
  if (s.last !== today) {
    s.count = (s.last === yesterdayStr()) ? s.count + 1 : 1;
    s.last = today;
    localStorage.setItem(STREAK_KEY, JSON.stringify(s));
  }
  return { fish: fish, streak: s.count };
}

function catTitle(fish) {
  if (fish >= 300) return '传说猫管家';
  if (fish >= 100) return '金牌铲屎官';
  if (fish >= 50) return '资深猫奴';
  if (fish >= 20) return '见习猫奴';
  return '新手猫奴';
}

// 饼饼的傲娇语录（每天换一句）
var ME_QUIPS = [
  '才、才不是特意帮你记账的，只是路过而已！',
  '哼，这点小钱都记不住，笨人类。',
  '记了记了，本喵勉为其难帮你收着。',
  '今天的钱袋还好吗？别问，问就是关心。',
  '别看我，我才不看你的账本……偷瞄一眼。',
  '小鱼干又多了，这是你应得的，别骄傲。'
];

// 记账成功的随机夸夸（傲娇版）
var SAVE_QUIPS = [
  '记好啦 ✓ 饼饼勉为其难帮你存着喵',
  '记上了记上了。哼，也不看看谁这么厉害',
  '已入账 ✓ 本喵的账本可不是谁都能碰的'
];

// ---------- 分类查询工具 ----------
function catsOf(data, type) {
  return data.categories
    .filter(function (c) { return c.type === type; })
    .sort(function (a, b) { return a.order - b.order; });
}

function topCats(data, type) {
  return catsOf(data, type).filter(function (c) { return !c.parentId; });
}

function subsOf(data, parentId) {
  return data.categories
    .filter(function (c) { return c.parentId === parentId; })
    .sort(function (a, b) { return a.order - b.order; });
}

function catById(data, id) {
  for (var i = 0; i < data.categories.length; i++) {
    if (data.categories[i].id === id) return data.categories[i];
  }
  return null;
}

function otherCatId(data, type) {
  var tops = topCats(data, type);
  for (var i = 0; i < tops.length; i++) {
    if (tops[i].name === '其他') return tops[i].id;
  }
  return tops.length ? tops[tops.length - 1].id : null;
}

// 账目显示名：小类显示「大类 · 小类」
function catLabel(data, record) {
  var c = catById(data, record.categoryId);
  if (!c) return '未知分类';
  if (c.parentId) {
    var p = catById(data, c.parentId);
    if (p) return p.name + ' · ' + c.name;
  }
  return c.name;
}

function fmtMoney(n) {
  return (Math.round(n * 100) / 100).toFixed(2);
}

// ---------- 币种支持：记录可带 currency 字段（如 HKD/JPY），默认 CNY ----------
var CUR_LIST = [
  { code: 'CNY', symbol: '¥', name: '人民币' },
  { code: 'HKD', symbol: 'HK$', name: '港币' },
  { code: 'USD', symbol: 'US$', name: '美元' },
  { code: 'JPY', symbol: 'JP¥', name: '日元' },
  { code: 'EUR', symbol: '€', name: '欧元' },
  { code: 'GBP', symbol: '£', name: '英镑' },
  { code: 'KRW', symbol: '₩', name: '韩元' },
  { code: 'TWD', symbol: 'NT$', name: '台币' },
  { code: 'MOP', symbol: 'MOP$', name: '澳币' }
];
function curByCode(code) {
  for (var i = 0; i < CUR_LIST.length; i++) if (CUR_LIST[i].code === code) return CUR_LIST[i];
  return null;
}
// 带币种代码的金额显示：外币带符号前缀（如 HK$500.00），人民币带 ¥
function fmtMoneyCur(amount, code) {
  if (code && code !== 'CNY') {
    var c = curByCode(code);
    return (c ? c.symbol : code + ' ') + fmtMoney(amount);
  }
  return '¥' + fmtMoney(amount);
}

// 金额显示：外币带符号前缀（如 HK$500.00），人民币保持原样
function fmtAmountCur(r) {
  if (r.currency && r.currency !== 'CNY') {
    var c = curByCode(r.currency);
    return (c ? c.symbol : r.currency + ' ') + fmtMoney(r.amount);
  }
  return fmtMoney(r.amount);
}

// 转账显示名：「转出账户 → 转入账户」；账户已删则退化为「转账」
function transferLabel(data, r) {
  var f = r.fromAccountId ? accById(data, r.fromAccountId) : null;
  var t = r.toAccountId ? accById(data, r.toAccountId) : null;
  if (f && t) return f.name + ' → ' + t.name;
  if (f) return f.name + ' → 转出';
  if (t) return '转入 ← ' + t.name;
  return '转账';
}

// ---------- 顶部：翻历卡片 + 昼夜模式 ----------
var THEME_KEY = 'bingji_theme'; // 'light' | 'dark'，没记录 = 自动
var WEEK_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

// 自动判断：19 点后到早上 7 点前算夜间
function autoTheme() {
  var h = new Date().getHours();
  return (h >= 19 || h < 7) ? 'dark' : 'light';
}

function effectiveTheme() {
  var pref = localStorage.getItem(THEME_KEY);
  return (pref === 'light' || pref === 'dark') ? pref : autoTheme();
}

function applyTheme() {
  var eff = effectiveTheme();
  document.documentElement.setAttribute('data-theme', eff);
  var btn = document.getElementById('btnTheme');
  if (btn) {
    btn.textContent = eff === 'dark' ? '🌙' : '☀️';
    btn.title = eff === 'dark' ? '夜间模式（点一下切到白天）' : '白天模式（点一下切到夜间）';
  }
}

function renderFlipCal() {
  var now = new Date();
  var month = document.getElementById('flipMonth');
  var day = document.getElementById('flipDay');
  var week = document.getElementById('flipWeek');
  if (!month || !day || !week) return;
  month.textContent = (now.getMonth() + 1) + '月';
  day.textContent = pad2(now.getDate());
  week.textContent = WEEK_NAMES[now.getDay()];
}

(function initClock() {
  applyTheme();
  renderFlipCal();
  var btn = document.getElementById('btnTheme');
  if (btn) btn.addEventListener('click', function () {
    var next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    applyTheme();
    showToast(next === 'dark' ? '夜间模式 🌙 猫头鹰时间到' : '白天模式 ☀️ 精神多了喵');
  });
  // 每分钟检查一次：自动模式跟随时间，跨天时翻历自动更新
  setInterval(function () { applyTheme(); renderFlipCal(); }, 60000);
})();

// ---------- 二次确认弹窗（删除类操作用，防止手滑） ----------
// 傲娇猫风格：弹窗里的话会配合场景吐槽，但确认/取消按钮永远清晰。
var confirmCb = null;
function showConfirm(opts, onOk) {
  var mask = document.getElementById('confirmMask');
  var dialog = document.getElementById('confirmDialog');
  if (!mask || !dialog) return;
  document.getElementById('confirmEmoji').textContent = opts.emoji || '🙀';
  document.getElementById('confirmTitle').textContent = opts.title || '确定吗？';
  document.getElementById('confirmMsg').textContent = opts.msg || '';
  document.getElementById('confirmOk').textContent = opts.okText || '确定删除';
  confirmCb = onOk;
  mask.classList.add('open');
  dialog.classList.add('open');
  dialog.setAttribute('aria-hidden', 'false');
}
function hideConfirm() {
  var mask = document.getElementById('confirmMask');
  var dialog = document.getElementById('confirmDialog');
  if (mask) mask.classList.remove('open');
  if (dialog) {
    dialog.classList.remove('open');
    dialog.setAttribute('aria-hidden', 'true');
  }
  confirmCb = null;
}
(function initConfirm() {
  var ok = document.getElementById('confirmOk');
  var cancel = document.getElementById('confirmCancel');
  var mask = document.getElementById('confirmMask');
  if (ok) ok.addEventListener('click', function () {
    var cb = confirmCb;
    hideConfirm();
    if (cb) cb();
  });
  if (cancel) cancel.addEventListener('click', hideConfirm);
  if (mask) mask.addEventListener('click', function (e) {
    if (e.target === mask) hideConfirm();
  });
})();

// ---------- 轻提示 ----------
var toastTimer = null;
function showToast(msg) {
  var toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toast.classList.remove('show');
  }, 1800);
}

// ---------- 页面切换 ----------
function showPage(pageId) {
  var pages = document.querySelectorAll('.page');
  pages.forEach(function (p) { p.classList.remove('active'); });
  var target = document.getElementById(pageId);
  if (target) target.classList.add('active');
  var tabs = document.querySelectorAll('.tab');
  tabs.forEach(function (t) {
    t.classList.toggle('active', t.dataset.page === pageId);
  });
  if (pageId === 'page-chart') renderChart();
  if (pageId === 'page-me') renderMe();
  if (pageId === 'page-budget') renderBudget();
  if (pageId === 'page-account') renderAccount();
  // 文档滚动：切页回到顶部，否则新页会停在上一个页签的滚动位置（短页直接悬空）
  window.scrollTo(0, 0);
  // 「记一笔」已内置 tabbar 凸起按钮，任何页面都可见，无需隐藏逻辑
}

(function initTabs() {
  var tabs = document.querySelectorAll('.tab');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      showPage(tab.dataset.page);
    });
  });
})();

// 分类管理页返回按钮
(function initCatMgmtEntry() {
  var back = document.getElementById('btnCatBack');
  if (back) back.addEventListener('click', function () {
    showPage('page-me');
  });
})();

// 账户页返回按钮
(function initAccBack() {
  var back = document.getElementById('btnAccBack');
  if (back) back.addEventListener('click', function () {
    showPage('page-me');
  });
})();

// ---------- 我的页：游戏化卡片 + 功能列表 ----------
function renderMe() {
  var card = document.getElementById('meCard');
  var list = document.getElementById('meList');
  if (!card || !list) return;
  var fish = getFish();
  var streak = streakDays();
  var data = loadAll();
  var hour = new Date().getHours();
  var greet = hour < 5 ? '夜猫子注意' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';
  var quip = ME_QUIPS[new Date().getDate() % ME_QUIPS.length];
  var nick = localStorage.getItem(NICK_KEY) || '记账人';
  card.innerHTML =
    '<div class="me-top">' +
      '<div class="me-avatar" id="btnAvatarPick" title="点我换头像">' + avatarIcon() + '</div>' +
      '<div class="me-info">' +
        '<div class="me-hello">' + greet + '，' + escapeHtml(nick) + '！' +
          '<button class="nick-edit" id="btnNickEdit" type="button" aria-label="修改昵称">✏️</button></div>' +
        '<div class="me-title' + (shopState().equipped.effect === 'fx_aurora' ? ' aurora' : '') + '">「' + catTitle(fish) + '」</div>' +
        '<div class="me-quip">' + quip + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="me-stats">' +
      '<div class="me-stat"><div class="me-stat-num">🐟 <span class="count-up" data-to="' + fish + '">0</span></div><div class="me-stat-label">小鱼干</div></div>' +
      '<div class="me-stat"><div class="me-stat-num">🔥 <span class="count-up" data-to="' + streak + '">0</span></div><div class="me-stat-label">连续打卡</div></div>' +
      '<div class="me-stat"><div class="me-stat-num">📒 <span class="count-up" data-to="' + data.records.length + '">0</span></div><div class="me-stat-label">账目</div></div>' +
    '</div>';
  list.innerHTML =
    '<div class="list-item" id="itemShop">🛍 小鱼干商店<span class="list-item-note">🐟 ' + fish + '</span></div>' +
    '<div class="list-item" id="itemEgg">🥚 饼饼的碎碎念<span class="list-item-note">' + (getEggs().length ? getEggs().length + ' 条彩蛋' : '去看看') + '</span></div>' +
    '<div class="list-item" id="itemCatMgmt">🗂 分类管理<span class="list-item-note">大类 / 小类</span></div>' +
    '<div class="list-item" id="itemAccounts">💳 我的账户<span class="list-item-note">' + (accountOn() ? accountsOf(data).length + ' 个' : '默认关闭 · 点我开启') + '</span></div>' +
    '<div class="list-item" id="itemBackup">💾 数据备份与恢复<span class="list-item-note">导出 / 导入</span></div>' +
    '<div class="list-item" id="itemTabIcons">🎨 图标管理<span class="list-item-note">自定义底栏</span></div>' +
    '<div class="list-item" id="itemAbout">🐾 关于饼饼记<span class="list-item-note">v0.5</span>' +
    '<button class="mini-btn" id="btnCheatWaimai" type="button">🍱 点外卖 +100🐟</button>' +
    '</div>';
  wireMeItems();
  countUpStats();
}

/* 数字滚动（借自 libraries.dev 的弹簧/滚动反馈理念，原生 rAF 实现）：
   每次 renderMe 重画都把 .count-up 从 0 滚到 data-to；showPage('page-me') 会调 renderMe，
   所以切到「我的」页必播；动画中途重画则自动掐掉旧一轮 */
var _countUpRaf = null;
function countUpStats() {
  var nums = document.querySelectorAll('.me-stat-num .count-up');
  if (!nums.length) return;
  if (_countUpRaf) { cancelAnimationFrame(_countUpRaf); _countUpRaf = null; }
  var start = null;
  var DUR = 550;
  function step(ts) {
    if (start === null) start = ts;
    var p = Math.min((ts - start) / DUR, 1);
    var eased = 1 - Math.pow(1 - p, 3); /* ease-out cubic：快起慢收 */
    for (var i = 0; i < nums.length; i++) {
      var to = parseInt(nums[i].getAttribute('data-to'), 10) || 0;
      nums[i].textContent = Math.round(to * eased);
    }
    if (p < 1) { _countUpRaf = requestAnimationFrame(step); } else { _countUpRaf = null; }
  }
  _countUpRaf = requestAnimationFrame(step);
}

function wireMeItems() {
  // 昵称铅笔：改称呼，存 localStorage
  var nickBtn = document.getElementById('btnNickEdit');
  if (nickBtn) nickBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    var cur = localStorage.getItem(NICK_KEY) || '记账人';
    var n = prompt('给饼饼的记账人起个称呼吧（最多 12 字）：', cur);
    if (n !== null && n.trim()) {
      localStorage.setItem(NICK_KEY, n.trim().slice(0, 12));
      renderMe();
      showToast('好喵，以后就这么叫你～');
    }
  });
  // 头像：点开选择面板
  var avatarBtn = document.getElementById('btnAvatarPick');
  if (avatarBtn) avatarBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    openAvatarSheet();
  });
  var itemShop = document.getElementById('itemShop');
  if (itemShop) itemShop.addEventListener('click', openShopSheet);
  var itemEgg = document.getElementById('itemEgg');
  if (itemEgg) itemEgg.addEventListener('click', openEggSheet);
  var itemCat = document.getElementById('itemCatMgmt');
  if (itemCat) itemCat.addEventListener('click', function () {
    showPage('page-cat');
    renderCatMgmt();
  });
  var itemAccounts = document.getElementById('itemAccounts');
  if (itemAccounts) itemAccounts.addEventListener('click', function () {
    if (!accountOn()) {
      localStorage.setItem(ACCOUNT_ON_KEY, '1');
      showToast('账户功能已开启 🎉');
    }
    showPage('page-account');
  });
  var itemBackup = document.getElementById('itemBackup');
  if (itemBackup) itemBackup.addEventListener('click', openBackupSheet);
  var itemTabIcons = document.getElementById('itemTabIcons');
  if (itemTabIcons) itemTabIcons.addEventListener('click', openTabIconSheet);
  var itemAbout = document.getElementById('itemAbout');
  if (itemAbout) itemAbout.addEventListener('click', openAboutSheet);
  // 外卖彩蛋按钮：stopPropagation 防止误开关于页；每点一次 +100 小鱼干，不限次数
  var cheatBtn = document.getElementById('btnCheatWaimai');
  if (cheatBtn) cheatBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    localStorage.setItem(FISH_KEY, String(getFish() + 100));
    feedbackClick();
    showToast('外卖到！+100 小鱼干，饼饼勉为其难陪你吃 🐟');
    renderMe();
  });
}

// ---------- 头像选择（我的页点头像换猫） ----------
var AVATARS = ['😺','😸','😹','🐱','😻','🐈','🐈‍⬛','🐯','🦁','🐾'];
function avatarIcon() {
  var a = localStorage.getItem(AVATAR_KEY);
  return a || skinIcon();
}
function openAvatarSheet() {
  var grid = document.getElementById('avatarGrid');
  if (!grid) return;
  var cur = avatarIcon();
  grid.innerHTML = AVATARS.map(function (a) {
    return '<button type="button" class="avatar-opt' + (a === cur ? ' selected' : '') + '" data-avatar="' + a + '">' + a + '</button>';
  }).join('');
  openSimple('avatarSheet', 'avatarMask');
}
(function initAvatarSheet() {
  var mask = document.getElementById('avatarMask');
  var cancel = document.getElementById('btnAvatarCancel');
  var grid = document.getElementById('avatarGrid');
  // iOS 兜底：touchend 先执行一次，700ms 内紧随的 click 忽略，防双触发
  var lastTouch = 0;
  function bindTap(el, fn) {
    if (!el) return;
    el.addEventListener('touchend', function (e) { lastTouch = Date.now(); fn(e); });
    el.addEventListener('click', function (e) { if (Date.now() - lastTouch < 700) return; fn(e); });
  }
  bindTap(mask, function () { closeSimple('avatarSheet', 'avatarMask'); });
  bindTap(cancel, function () { closeSimple('avatarSheet', 'avatarMask'); });
  bindTap(grid, function (e) {
    var b = e.target.closest ? e.target.closest('.avatar-opt') : null;
    if (!b) return;
    localStorage.setItem(AVATAR_KEY, b.getAttribute('data-avatar'));
    closeSimple('avatarSheet', 'avatarMask');
    renderMe();
    feedbackClick();
  });
})();

// ---------- 小弹窗通用开关 ----------
function openSimple(sheetId, maskId) {
  var sheet = document.getElementById(sheetId);
  var mask = document.getElementById(maskId);
  if (!sheet) return;
  sheet.classList.add('open');
  if (mask) mask.classList.add('open');
  sheet.setAttribute('aria-hidden', 'false');
}

function closeSimple(sheetId, maskId) {
  var sheet = document.getElementById(sheetId);
  var mask = document.getElementById(maskId);
  if (sheet) {
    sheet.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
  }
  if (mask) mask.classList.remove('open');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

// ---------- 预算设置（总预算 + 全部大类分项预算，统一在一个表单里改） ----------
function openBudgetSheet() {
  var title = document.getElementById('budgetSheetTitle');
  if (title) title.textContent = '预算设置';
  var input = document.getElementById('inputBudget');
  if (input) { var b = getBudget(); input.value = b > 0 ? String(b) : ''; }
  renderBudgetSetList();
  openSimple('budgetSheet', 'budgetMask');
}

// 分项列表：每个支出大类一行，行内直接填预算（留空/0 = 不设）
function renderBudgetSetList() {
  var list = document.getElementById('budgetSetList');
  if (!list) return;
  var data = loadAll();
  var catBudgets = getCatBudgets();
  list.innerHTML = topCats(data, 'expense').map(function (c) {
    var v = catBudgets[c.id] || 0;
    return '<div class="budget-set-row">'
      + '<span class="bs-icon" aria-hidden="true">' + c.icon + '</span>'
      + '<span class="bs-name">' + escapeHtml(c.name) + '</span>'
      + '<input type="number" inputmode="decimal" class="bs-input" data-id="' + c.id + '"'
      + ' placeholder="未设" min="0" step="1" value="' + (v > 0 ? v : '') + '"'
      + ' aria-label="' + escapeHtml(c.name) + '预算">'
      + '</div>';
  }).join('');
}

(function initBudgetSheet() {
  var mask = document.getElementById('budgetMask');
  var cancel = document.getElementById('btnBudgetCancel');
  var save = document.getElementById('btnBudgetSave');
  var input = document.getElementById('inputBudget');
  if (mask) mask.addEventListener('click', function () { closeSimple('budgetSheet', 'budgetMask'); });
  if (cancel) cancel.addEventListener('click', function () { closeSimple('budgetSheet', 'budgetMask'); });
  if (save) save.addEventListener('click', function () {
    // 总预算
    var v = parseFloat(input.value);
    if (isNaN(v) || v < 0) v = 0;
    if (v > 0) localStorage.setItem(BUDGET_KEY, String(v));
    else localStorage.removeItem(BUDGET_KEY);
    // 全部分项预算：只存 >0 的，留空即清除
    var cats = {};
    document.querySelectorAll('#budgetSetList .bs-input').forEach(function (inp) {
      var cv = parseFloat(inp.value);
      if (!isNaN(cv) && cv > 0) cats[inp.getAttribute('data-id')] = cv;
    });
    if (Object.keys(cats).length) localStorage.setItem(BUDGET_CAT_KEY, JSON.stringify(cats));
    else localStorage.removeItem(BUDGET_CAT_KEY);
    // 保存后检查大类合计是否超总预算，超了就温油提醒一句
    var cSum = 0;
    Object.keys(cats).forEach(function (k) { cSum += cats[k]; });
    if (v > 0 && cSum > v) {
      showToast('存好啦～不过分项合计 ¥' + fmtMoney(cSum) + ' 超过总预算 ¥' + fmtMoney(v) + ' 了喵 ⚠️');
    } else {
      showToast('预算存好啦，饼饼盯着你喵 🎯');
    }
    closeSimple('budgetSheet', 'budgetMask');
    renderFlow();
    renderMe();
    renderBudget();
  });
})();

// ---------- 预算页：总览环 + 大类预算 ----------
function renderBudget() {
  var body = document.getElementById('budgetPageBody');
  if (!body) return;
  var data = loadAll();
  var now = new Date();
  var monthPrefix = now.getFullYear() + '-' + pad2(now.getMonth() + 1);
  var catBudgets = getCatBudgets();
  // 大类预算合计：总预算未设时，这个合计就是显示的总额（有几个算几个）
  var catSum = 0;
  Object.keys(catBudgets).forEach(function (k) { catSum += parseFloat(catBudgets[k]) || 0; });
  var totalSet = getBudget();
  var totalAuto = totalSet <= 0 && catSum > 0;
  var total = totalSet > 0 ? totalSet : catSum;

  // 本月支出按大类汇总
  var spentByTop = {};
  var mExp = 0;
  data.records.forEach(function (r) {
    if (r.type !== 'expense' || r.date.indexOf(monthPrefix) !== 0) return;
    mExp += r.amount;
    var c = catById(data, r.categoryId);
    var topId = c ? (c.parentId || c.id) : null;
    if (topId) spentByTop[topId] = (spentByTop[topId] || 0) + r.amount;
  });

  // 大类行：设了预算或本月有支出的才显示
  var rows = topCats(data, 'expense').map(function (c) {
    return { id: c.id, name: c.name, icon: c.icon, budget: catBudgets[c.id] || 0, spent: spentByTop[c.id] || 0 };
  }).filter(function (r) { return r.budget > 0 || r.spent > 0; });
  rows.sort(function (a, b) {
    if (b.budget !== a.budget) return b.budget - a.budget;
    return b.spent - a.spent;
  });

  var html = '';
  // --- 本月总览环 ---
  var pct = total > 0 ? Math.min(100, Math.round(mExp / total * 100)) : 0;
  var over = total > 0 && mExp > total;
  var segs = '<circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--line)" stroke-width="5"></circle>';
  if (total > 0) {
    segs += '<circle cx="21" cy="21" r="15.9155" fill="none" stroke="' + (over ? 'var(--expense)' : 'var(--primary)') + '" stroke-width="5"'
          + ' stroke-dasharray="' + pct + ' ' + (100 - pct) + '"'
          + ' stroke-dashoffset="25" stroke-linecap="round"></circle>';
  }
  html += '<div class="chart-card">'
        + '<div class="chart-card-title">' + (now.getMonth() + 1) + '月预算总览</div>'
        + '<div class="donut-wrap">'
        +   '<svg class="donut" viewBox="0 0 42 42" aria-label="预算环形图">' + segs + '</svg>'
        +   '<div class="donut-center">'
        +     (total > 0
              ? '<span class="donut-label">' + (over ? '已超支' : '还剩') + '</span>'
                + '<span class="donut-total ' + (over ? 'over-text' : 'ok-text') + '">¥' + fmtMoney(Math.abs(total - mExp)) + '</span>'
              : '<button class="ring-set-btn" id="btnBudgetRingSet" type="button">去设置 🎯</button>')
        +   '</div>'
        + '</div>'
        + '<div class="budget-stats">'
        +   '<div class="budget-stat"><div class="budget-stat-num">' + (total > 0 ? '¥' + fmtMoney(total) : '—') + '</div><div class="budget-stat-label">本月预算</div></div>'
        +   '<div class="budget-stat"><div class="budget-stat-num expense">¥' + fmtMoney(mExp) + '</div><div class="budget-stat-label">已花</div></div>'
        +   '<div class="budget-stat"><div class="budget-stat-num' + (over ? ' expense' : '') + '">' + (total > 0 ? '¥' + fmtMoney(total - mExp) : '—') + '</div><div class="budget-stat-label">' + (over ? '超支' : '剩余') + '</div></div>'
        + '</div>'
        + (totalAuto ? '<div class="budget-tip">未设总预算，按已填的大类预算合计计算喵 🐾</div>' : '')
        + '</div>';

  // --- 大类预算 ---
  html += '<div class="chart-card">'
        + '<div class="chart-card-title">大类预算 <button class="cat-mgmt-link" id="btnBudgetSetAll" type="button">⚙️ 去设置</button></div>';

  // 软提醒：大类预算合计超过总预算时提示（不强制拦截；总预算自动取大类合计时两者相等，不会触发）
  if (total > 0 && catSum > total) {
    html += '<div class="budget-warn">⚠️ 大类预算合计 ¥' + fmtMoney(catSum) + ' 超过了总预算 ¥' + fmtMoney(total)
          + '。不强制，但饼饼建议你捋一捋喵～</div>';
  }
  if (rows.length === 0) {
    html += '<div class="budget-none-hint">还没有分类预算喵。点右上「去设置」，给常花的类别设个上限吧：</div>';
    topCats(data, 'expense').forEach(function (c) {
      html += '<div class="cb-row">'
            + '<div class="cb-head"><span class="cb-icon">' + c.icon + '</span><span class="cb-name">' + c.name + '</span>'
            + '<span class="cb-amts">未设预算</span></div>'
            + '</div>';
    });
  } else {
    rows.forEach(function (r) {
      var rPct = r.budget > 0 ? Math.min(100, Math.round(r.spent / r.budget * 100)) : 0;
      var rOver = r.budget > 0 && r.spent > r.budget;
      html += '<div class="cb-row" data-id="' + r.id + '">'
            + '<div class="cb-head"><span class="cb-icon">' + r.icon + '</span><span class="cb-name">' + r.name + '</span>'
            + (r.budget > 0
                ? '<span class="cb-amts">¥' + fmtMoney(r.spent) + ' / ¥' + fmtMoney(r.budget)
                  + (rOver ? ' <span class="cb-over">超了!</span>' : '') + '</span>'
                : '<span class="cb-amts">¥' + fmtMoney(r.spent) + ' · 未设预算</span>')
            + '</div>'
            + (r.budget > 0
                ? '<div class="cb-track"><div class="cb-fill' + (rOver ? ' over' : '') + '" style="width:' + rPct + '%"></div></div>'
                : '')
            + '</div>';
    });
  }
  html += '</div>';

  body.innerHTML = html;

  var ringBtn = document.getElementById('btnBudgetRingSet');
  if (ringBtn) ringBtn.addEventListener('click', function () { openBudgetSheet(); });
  // 分项预算只能在「去设置」表单里改，页面上的行不再可点
  var setAllBtn = document.getElementById('btnBudgetSetAll');
  if (setAllBtn) setAllBtn.addEventListener('click', function () { openBudgetSheet(); });
}

// ---------- 账户（可选功能，默认关闭；在「我的」页开启） ----------
var ACCOUNT_ON_KEY = 'bingji_account_on';
var NICK_KEY = 'bingji_nick';
var AVATAR_KEY = 'bingji_avatar';
var ACC_ICONS = ['💳','🏦','💰','📱','💵','🧧','🪙','💸','🎁','⭐','🐱','✨'];
function accountOn() { return localStorage.getItem(ACCOUNT_ON_KEY) === '1'; }
function syncAccountTab() {
  var tab = document.getElementById('tabAccount');
  if (tab) tab.hidden = !accountOn();
  // 图标式 tab 栏（无文字）4/5 个都自然对称，不再需要 tabs6 定宽 hack
}
function accountsOf(data) { return Array.isArray(data.accounts) ? data.accounts : []; }
function accById(data, id) {
  var list = accountsOf(data);
  for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return null;
}
// 账户余额 = 初始余额 + 挂钩该账户的收入 - 挂钩该账户的支出 ± 转账 ± 余额校正记录
function accBalance(data, id) {
  var a = accById(data, id);
  var bal = (a && typeof a.opening === 'number') ? a.opening : 0;
  if (a && Array.isArray(a.balLog)) {
    a.balLog.forEach(function (e) { bal += (typeof e.delta === 'number' ? e.delta : 0); });
  }
  data.records.forEach(function (r) {
    if (r.type === 'transfer') {
      // 转账：从转出账户扣、往转入账户加（不算收支）
      if (r.fromAccountId === id) bal -= r.amount;
      if (r.toAccountId === id) bal += r.amount;
      return;
    }
    if (r.accountId !== id) return;
    bal += (r.type === 'income' ? r.amount : -r.amount);
  });
  return bal;
}
// 本月收入/支出（资产总览卡片用）
function monthTotals(data) {
  var now = new Date();
  var mk = now.getFullYear() + '-' + pad2(now.getMonth() + 1);
  var inc = 0, exp = 0;
  data.records.forEach(function (r) {
    if (r.type === 'transfer') return; // 转账不是收支
    if (monthKeyOf(r.date) !== mk) return;
    if (r.type === 'income') inc += r.amount; else exp += r.amount;
  });
  return { inc: inc, exp: exp };
}

function renderAccount() {
  var body = document.getElementById('accountBody');
  if (!body) return;
  var data = loadAll();
  var accs = accountsOf(data);
  if (!accs.length) {
    body.innerHTML =
      '<div class="empty-state">' +
        '<div class="empty-icon" aria-hidden="true">💳</div>' +
        '<p class="empty-title">还没有账户</p>' +
        '<p class="empty-hint">银行卡、微信、支付宝……点下面添加，记账时就能给每笔账挂上账户喵 🐾</p>' +
      '</div>';
    return;
  }
  var counts = {};
  data.records.forEach(function (r) { if (r.accountId) counts[r.accountId] = (counts[r.accountId] || 0) + 1; });
  // 资产总览卡片：按币种分组（人民币为主数字，外币账户单列）+ 本月收支
  var groups = {};
  accs.forEach(function (a) {
    var code = a.currency || 'CNY';
    var b = accBalance(data, a.id);
    var g = groups[code] || (groups[code] = { asset: 0, liab: 0, n: 0, nLiab: 0 });
    g.n++;
    if (a.kind === 'liability') { g.liab += b; g.nLiab++; } else g.asset += b;
  });
  var codes = Object.keys(groups);
  if (groups['CNY']) codes = ['CNY'].concat(codes.filter(function (c) { return c !== 'CNY'; })); // 人民币排最前
  var gMain = groups[codes[0]];
  var hasLiab = gMain.nLiab > 0;
  var total = gMain.asset + gMain.liab; // 负债余额通常为负数（信用卡消费），直接相加 = 资产 − 负债
  var mt = monthTotals(data);
  var curLines = codes.slice(1).map(function (code) {
    var g = groups[code];
    return '<div class="asset-cur-line"><b>' + fmtMoneyCur(g.asset + g.liab, code) + '</b><small>' + g.n + ' 个账户' + (g.nLiab ? ' · 含负债' : '') + '</small></div>';
  }).join('');
  var summary =
    '<div class="asset-summary">' +
      '<div class="asset-total">' +
        '<div class="asset-total-label">' + (hasLiab ? '净资产' : '总资产') + '</div>' +
        '<div class="asset-total-num">' + fmtMoneyCur(total, codes[0]) + '</div>' +
        '<div class="asset-total-hint">' + (hasLiab ? '资产 − 负债 · ' + gMain.n + ' 个账户' : gMain.n + ' 个账户合计 · 含初始余额') + '</div>' +
        (curLines ? '<div class="asset-cur-wrap"><div class="asset-cur-title">外币账户</div>' + curLines + '</div>' : '') +
      '</div>' +
      '<div class="asset-month">' +
        '<div class="asset-month-item"><span>本月收入</span><b class="income">+' + fmtMoney(mt.inc) + '</b></div>' +
        '<div class="asset-month-item"><span>本月支出</span><b class="expense">-' + fmtMoney(mt.exp) + '</b></div>' +
        '<div class="asset-month-item"><span>本月结余</span><b>' + fmtMoney(mt.inc - mt.exp) + '</b></div>' +
      '</div>' +
    '</div>';
  body.innerHTML = summary + '<div class="list-card">' + accs.map(function (a) {
    var bal = accBalance(data, a.id);
    var isLiab = a.kind === 'liability';
    var cur = a.currency || 'CNY';
    return '<div class="list-item acc-row' + (isLiab ? ' liab' : '') + '" data-id="' + a.id + '">' +
      '<span class="acc-grip" data-id="' + a.id + '" title="按住拖动排序" aria-label="拖动排序">' + a.icon + '</span>' +
      '<span class="acc-name">' + escapeHtml(a.name) +
        (isLiab ? '<span class="acc-kind-tag">负债</span>' : '') +
        '<span class="acc-count">' + (counts[a.id] || 0) + ' 笔</span></span>' +
      '<span class="acc-bal' + (bal < 0 ? ' neg' : '') + '" data-id="' + a.id + '" role="button" aria-label="点击编辑余额">' + fmtMoneyCur(bal, cur) + '</span>' +
      '<span class="acc-actions">' +
        '<button class="acc-edit" type="button" data-id="' + a.id + '" aria-label="查看流水账">📜</button>' +
        '<button class="acc-del" type="button" data-id="' + a.id + '" aria-label="删除">🗑</button>' +
      '</span>' +
    '</div>';
  }).join('') + '</div>' +
    (accs.length > 1 ? '<p class="acc-hint">💡 按住账户图标拖动可调整顺序；电脑上也能直接拖整行</p>' : '');
  body.querySelectorAll('.acc-edit').forEach(function (b) {
    b.addEventListener('click', function (e) { e.stopPropagation(); openAccTrail(b.getAttribute('data-id')); });
  });
  body.querySelectorAll('.acc-row').forEach(function (r) {
    r.addEventListener('pointerdown', function (e) { onAccRowPointerDown(r, e); });
  });
  body.querySelectorAll('.acc-bal').forEach(function (s) {
    s.addEventListener('click', function (e) { e.stopPropagation(); startAccBalEdit(s, s.getAttribute('data-id')); });
  });
  body.querySelectorAll('.acc-del').forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var id = b.getAttribute('data-id');
      var a = accById(data, id);
      var n = counts[id] || 0;
      showConfirm({
        emoji: '🙀',
        title: '确定删除这个账户吗？',
        msg: '「' + (a ? a.name : '账户') + '」' + (n ? '还挂着 ' + n + ' 笔账，删掉后它们就不挂钩了' : '还没挂任何账目'),
        okText: '确定删除'
      }, function () {
        var d2 = loadAll();
        d2.accounts = accountsOf(d2).filter(function (x) { return x.id !== id; });
        d2.records.forEach(function (r) { if (r.accountId === id) delete r.accountId; });
        saveAll(d2);
        renderAccount();
        showToast('已删除 🐾');
      });
    });
  });
}

// 点击账户余额数字 → 原地编辑余额（保存时按差值调整初始余额，账目历史不动）
function startAccBalEdit(balSpan, id) {
  var data = loadAll();
  var a = accById(data, id);
  if (!a) return;
  var bal = accBalance(data, id);
  var input = document.createElement('input');
  input.type = 'text';
  input.inputMode = 'decimal';
  input.className = 'acc-bal-input';
  input.value = String(Math.round(bal * 100) / 100);
  input.setAttribute('aria-label', '编辑余额');
  balSpan.style.display = 'none';
  balSpan.parentNode.insertBefore(input, balSpan.nextSibling);
  input.focus();
  var done = false;
  function finish(save) {
    if (done) return; // 防 blur 与 Enter 连发导致重复保存
    done = true;
    if (!save) { renderAccount(); return; }
    var raw = input.value.replace(/[\s,，¥]/g, '');
    var v = parseFloat(raw);
    if (raw === '' || !isFinite(v)) {
      showToast('金额格式不对，重新点一下再改喵 🙀');
      renderAccount();
      return;
    }
    var nv = Math.round(v * 100) / 100;
    var d2 = loadAll();
    var a2 = accById(d2, id);
    if (!a2) { renderAccount(); return; }
    // 负债账户：余额应为负数（欠款）。用户填正数（欠款金额）→ 自动取负；填负数 → 保留原值。
    if (a2.kind === 'liability' && nv > 0) nv = -nv;
    if (!Array.isArray(a2.balLog)) a2.balLog = [];
    // 记一条「余额校正」事件进流水账，初始余额不动，历史账目不受影响
    a2.balLog.push({ date: todayStr(), delta: Math.round((nv - bal) * 100) / 100 });
    saveAll(d2);
    renderAccount();
    showToast('余额已更新 🐾');
  }
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', function () { finish(true); }); // 点到别处 = 保存
}

// ---------- 账户顺序拖拽 ----------
// 鼠标/笔：整行任意位置可拖（移动超过阈值才算拖拽，否则按点击处理）；
// 触屏：只能从图标手柄起拖（行本身 touch-action 自动，保住页面滚动）
var accDrag = null;
var ACC_DRAG_THRESHOLD = 10; // 像素：低于此位移视为点击，不进入拖拽
function onAccRowPointerDown(row, e) {
  if (accDrag) return;
  if (e.target.closest('.acc-actions')) return; // 按钮区（📜/🗑）不起拖
  if (e.pointerType === 'touch' && !e.target.closest('.acc-grip')) return; // 触屏只认手柄
  accDrag = { id: row.getAttribute('data-id'), row: row, list: row.parentElement, startX: e.clientX, startY: e.clientY, started: false, hole: null };
  window.addEventListener('pointermove', onAccDragMove);
  window.addEventListener('pointerup', onAccDragEnd);
  window.addEventListener('pointercancel', onAccDragEnd);
}
function onAccDragMove(e) {
  if (!accDrag) return;
  if (!accDrag.started) {
    var dx = Math.abs(e.clientX - accDrag.startX);
    var dy = Math.abs(e.clientY - accDrag.startY);
    if (dx + dy < ACC_DRAG_THRESHOLD) return; // 还没过阈值：当作点击，什么都不做
    // 过阈值才真正抬起：虚线槽位 + 浮动行
    var r = accDrag.row.getBoundingClientRect();
    var hole = document.createElement('div');
    hole.className = 'drag-hole';
    hole.style.height = r.height + 'px';
    accDrag.list.insertBefore(hole, accDrag.row.nextSibling);
    accDrag.row.classList.add('drag-lift');
    accDrag.row.style.position = 'fixed';
    accDrag.row.style.left = r.left + 'px';
    accDrag.row.style.width = r.width + 'px';
    accDrag.row.style.zIndex = '60';
    accDrag.hole = hole;
    accDrag.started = true;
  }
  var h = accDrag.row.offsetHeight;
  accDrag.row.style.top = (e.clientY - h / 2) + 'px';
  // 找插入槽位：其他行的中线，指针在谁上面就插到谁前面
  var rows = Array.prototype.filter.call(accDrag.list.children, function (el) {
    return el.classList.contains('acc-row') && el !== accDrag.row;
  });
  var idx = -1;
  for (var i = 0; i < rows.length; i++) {
    var rr = rows[i].getBoundingClientRect();
    if (e.clientY < rr.top + rr.height / 2) { idx = i; break; }
  }
  if (idx === -1) accDrag.list.appendChild(accDrag.hole);
  else accDrag.list.insertBefore(accDrag.hole, rows[idx]);
  e.preventDefault();
}
function onAccDragEnd() {
  if (!accDrag) return;
  var d = accDrag;
  accDrag = null;
  window.removeEventListener('pointermove', onAccDragMove);
  window.removeEventListener('pointerup', onAccDragEnd);
  window.removeEventListener('pointercancel', onAccDragEnd);
  if (!d.started) return; // 没过阈值：只是点击，原样恢复（点击事件照常触发）
  d.list.insertBefore(d.row, d.hole.nextSibling); // 落回槽位
  d.hole.remove();
  d.row.classList.remove('drag-lift');
  d.row.style.position = '';
  d.row.style.top = '';
  d.row.style.left = '';
  d.row.style.width = '';
  d.row.style.zIndex = '';
  // 按 DOM 顺序重排账户数据
  var data = loadAll();
  var order = Array.prototype.map.call(d.list.querySelectorAll('.acc-row'), function (el) { return el.getAttribute('data-id'); });
  data.accounts.sort(function (a, b) { return order.indexOf(a.id) - order.indexOf(b.id); });
  saveAll(data);
  renderAccount();
  showToast('账户顺序已更新 🐾');
}

// ---------- 账户流水账（audit trail） ----------
var trailState = { id: null, items: [], shown: 0, currency: 'CNY' };
var TRAIL_CHUNK = 100;
function accNameOf(data, id) {
  var a = accById(data, id);
  return a ? a.name : '未知账户';
}
function buildTrail(data, id) {
  var a = accById(data, id);
  if (!a) return null;
  var opening = (typeof a.opening === 'number') ? a.opening : 0;
  var logs = Array.isArray(a.balLog) ? a.balLog : [];
  var entries = [];
  data.records.forEach(function (r, i) {
    if (r.type === 'transfer') {
      if (r.fromAccountId === id) entries.push({ date: r.date, seq: i, dir: -1, amount: r.amount, type: 'transfer', label: '转出 → ' + accNameOf(data, r.toAccountId), note: r.note || '' });
      else if (r.toAccountId === id) entries.push({ date: r.date, seq: i, dir: 1, amount: r.amount, type: 'transfer', label: '转入 ← ' + accNameOf(data, r.fromAccountId), note: r.note || '' });
    } else if (r.accountId === id) {
      var cat = null;
      if (Array.isArray(data.categories)) {
        for (var c = 0; c < data.categories.length; c++) if (data.categories[c].id === r.categoryId) { cat = data.categories[c]; break; }
      }
      entries.push({ date: r.date, seq: i, dir: r.type === 'income' ? 1 : -1, amount: r.amount, type: r.type, label: cat ? cat.name : '未分类', note: r.note || '' });
    }
  });
  logs.forEach(function (e, i) {
    entries.push({ date: e.date, seq: 100000 + i, dir: e.delta >= 0 ? 1 : -1, amount: Math.abs(e.delta), type: 'bal', label: '余额校正', note: '' });
  });
  entries.sort(function (x, y) {
    return String(x.date) < String(y.date) ? -1 : (String(x.date) > String(y.date) ? 1 : x.seq - y.seq);
  });
  var bal = opening;
  var items = [{ kind: 'opening', label: '初始余额', amount: opening, dir: 0, date: '', run: bal, note: '' }];
  entries.forEach(function (e) {
    bal += e.dir * e.amount;
    items.push({ kind: e.type, label: e.label, amount: e.amount, dir: e.dir, date: e.date, run: Math.round(bal * 100) / 100, note: e.note });
  });
  return { account: a, items: items };
}
function trailRowHtml(it) {
  var cls = it.dir > 0 ? 'in' : it.dir < 0 ? 'out' : 'neu';
  var sign = it.dir > 0 ? '+' : it.dir < 0 ? '−' : '';
  return '<div class="trail-row">' +
    '<span class="trail-date">' + (it.date || '期初') + '</span>' +
    '<span class="trail-label">' + escapeHtml(it.label) + (it.note ? '<small>' + escapeHtml(it.note) + '</small>' : '') + '</span>' +
    '<span class="trail-amt ' + cls + '">' + sign + fmtMoneyCur(it.amount, trailState.currency) + '</span>' +
    '<span class="trail-run">' + fmtMoneyCur(it.run, trailState.currency) + '</span>' +
  '</div>';
}
function renderTrailList() {
  var list = document.getElementById('accTrailList');
  var more = document.getElementById('btnTrailMore');
  if (!list) return;
  var html = '';
  for (var i = 0; i < trailState.items.length && i < trailState.shown; i++) html += trailRowHtml(trailState.items[i]);
  list.innerHTML = html;
  var rest = trailState.items.length - trailState.shown;
  if (more) {
    more.hidden = rest <= 0;
    more.textContent = '加载更多（还有 ' + rest + ' 条）';
  }
}
function openAccTrail(id) {
  var data = loadAll();
  var t = buildTrail(data, id);
  if (!t) return;
  trailState = { id: id, items: t.items, shown: 0, currency: t.account.currency || 'CNY' };
  var title = document.getElementById('accTrailTitle');
  if (title) title.textContent = t.account.name + ' · 流水账';
  var sum = document.getElementById('trailSummary');
  if (sum) {
    var isLiab = t.account.kind === 'liability';
    var curNote = trailState.currency !== 'CNY' ? ' · ' + trailState.currency : '';
    sum.innerHTML =
      '<span class="trail-sum-icon" aria-hidden="true">' + t.account.icon + '</span>' +
      '<span class="trail-sum-info"><b>' + escapeHtml(t.account.name) + '</b>' +
      '<small>' + (isLiab ? '负债账户' : '资产账户') + curNote + ' · ' + (t.items.length - 1) + ' 条变动</small></span>' +
      '<span class="trail-sum-bal' + (accBalance(data, id) < 0 ? ' neg' : '') + '">' + fmtMoneyCur(accBalance(data, id), trailState.currency) + '</span>';
  }
  trailState.shown = TRAIL_CHUNK;
  renderTrailList();
  openSimple('accTrailSheet', 'accTrailMask');
}
(function initAccTrailSheet() {
  var mask = document.getElementById('accTrailMask');
  var close = document.getElementById('btnTrailClose');
  var edit = document.getElementById('btnTrailEdit');
  var more = document.getElementById('btnTrailMore');
  if (mask) mask.addEventListener('click', function () { closeSimple('accTrailSheet', 'accTrailMask'); });
  if (close) close.addEventListener('click', function () { closeSimple('accTrailSheet', 'accTrailMask'); });
  if (edit) edit.addEventListener('click', function () {
    var id = trailState.id;
    closeSimple('accTrailSheet', 'accTrailMask');
    openAccSheet(id);
  });
  if (more) more.addEventListener('click', function () {
    trailState.shown += TRAIL_CHUNK;
    renderTrailList();
  });
})();

// 账户编辑 半屏表单
var accSheetState = { editingId: null, icon: '💳', kind: 'asset', currency: 'CNY' };
function openAccSheet(id) {
  accSheetState.editingId = id || null;
  var data = loadAll();
  var a = id ? accById(data, id) : null;
  accSheetState.icon = a ? a.icon : '💳';
  var title = document.getElementById('accSheetTitle');
  if (title) title.textContent = a ? '编辑账户' : '添加账户';
  var input = document.getElementById('inputAccName');
  if (input) input.value = a ? a.name : '';
  var oi = document.getElementById('inputAccOpening');
  if (oi) oi.value = (a && typeof a.opening === 'number') ? a.opening : '';
  accSheetState.kind = (a && a.kind === 'liability') ? 'liability' : 'asset';
  accSheetState.currency = (a && a.currency) ? a.currency : 'CNY';
  renderAccCurrencies();
  renderAccKinds();
  renderAccIcons();
  openSimple('accSheet', 'accMask');
}
function renderAccCurrencies() {
  var row = document.getElementById('accCurRow');
  if (!row) return;
  row.innerHTML = CUR_LIST.map(function (c) {
    return '<button type="button" class="cur-chip' + (accSheetState.currency === c.code ? ' selected' : '') + '" data-code="' + c.code + '">' + c.symbol + ' ' + c.name + '</button>';
  }).join('');
  row.querySelectorAll('.cur-chip').forEach(function (b) {
    b.addEventListener('click', function () {
      accSheetState.currency = b.getAttribute('data-code') || 'CNY';
      renderAccCurrencies();
    });
  });
}
function renderAccKinds() {
  var row = document.getElementById('accKindRow');
  if (!row) return;
  var kinds = [{ id: 'asset', label: '资产 🏦' }, { id: 'liability', label: '负债 💳' }];
  row.innerHTML = kinds.map(function (k) {
    return '<button type="button" class="cur-chip' + (accSheetState.kind === k.id ? ' selected' : '') + '" data-kind="' + k.id + '">' + k.label + '</button>';
  }).join('');
  row.querySelectorAll('.cur-chip').forEach(function (b) {
    b.addEventListener('click', function () {
      accSheetState.kind = b.getAttribute('data-kind');
      renderAccKinds();
    });
  });
}
function renderAccIcons() {
  var grid = document.getElementById('accIconGrid');
  if (!grid) return;
  grid.innerHTML = ACC_ICONS.map(function (ic) {
    return '<button type="button" class="icon-pick' + (accSheetState.icon === ic ? ' selected' : '') + '" data-icon="' + ic + '">' + ic + '</button>';
  }).join('');
  grid.querySelectorAll('.icon-pick').forEach(function (b) {
    b.addEventListener('click', function () {
      accSheetState.icon = b.getAttribute('data-icon');
      renderAccIcons();
    });
  });
}
(function initAccSheet() {
  var add = document.getElementById('btnAccAdd');
  var mask = document.getElementById('accMask');
  var cancel = document.getElementById('btnAccCancel');
  var save = document.getElementById('btnAccSave');
  var input = document.getElementById('inputAccName');
  if (add) add.addEventListener('click', function () { openAccSheet(null); });
  if (mask) mask.addEventListener('click', function () { closeSimple('accSheet', 'accMask'); });
  if (cancel) cancel.addEventListener('click', function () { closeSimple('accSheet', 'accMask'); });
  if (save) save.addEventListener('click', function () {
    var name = (input ? input.value : '').trim();
    if (!name) { showToast('给账户起个名字吧'); return; }
    var oi = document.getElementById('inputAccOpening');
    var opening = 0;
    if (oi && String(oi.value).trim() !== '') {
      var v = parseFloat(oi.value);
      if (!isNaN(v)) opening = v;
    }
    // 负债账户：余额应为负数（欠款）。用户填正数（欠款金额）→ 自动取负；填负数 → 保留原值。
    if (accSheetState.kind === 'liability' && opening > 0) opening = -opening;
    var data = loadAll();
    if (!Array.isArray(data.accounts)) data.accounts = [];
    if (accSheetState.editingId) {
      data.accounts.forEach(function (a) {
        if (a.id === accSheetState.editingId) { a.name = name; a.icon = accSheetState.icon; a.opening = opening; a.kind = accSheetState.kind; a.currency = accSheetState.currency; }
      });
      showToast('账户已更新 ✓');
    } else {
      data.accounts.push({ id: 'acc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), name: name, icon: accSheetState.icon, opening: opening, kind: accSheetState.kind, currency: accSheetState.currency });
      showToast('账户添加成功 🐾');
    }
    saveAll(data);
    closeSimple('accSheet', 'accMask');
    renderAccount();
  });
})();

// 记账挂钩账户：选择半屏表单（叠在记一笔表单之上）
function openAccPickSheet() {
  var list = document.getElementById('accPickList');
  if (!list) return;
  var data = loadAll();
  var accs = accountsOf(data);
  var rows = '<button class="acc-pick-row' + (sheetState.selectedAccountId ? '' : ' selected') + '" data-id="" type="button">' +
    '<span class="acc-icon" aria-hidden="true">💨</span><span class="acc-name">无账户</span></button>';
  rows += accs.map(function (a) {
    return '<button class="acc-pick-row' + (sheetState.selectedAccountId === a.id ? ' selected' : '') + '" data-id="' + a.id + '" type="button">' +
      '<span class="acc-icon" aria-hidden="true">' + a.icon + '</span><span class="acc-name">' + escapeHtml(a.name) + '</span></button>';
  }).join('');
  if (!accs.length) rows += '<p class="acc-pick-empty">还没有账户，去「账户」页加一个吧～</p>';
  list.innerHTML = rows;
  list.querySelectorAll('.acc-pick-row').forEach(function (b) {
    b.addEventListener('click', function () {
      sheetState.selectedAccountId = b.getAttribute('data-id') || null;
      closeSimple('accPickSheet', 'accPickMask');
      syncSheetAccBtn();
    });
  });
  openSimple('accPickSheet', 'accPickMask');
}
(function initAccPickSheet() {
  var mask = document.getElementById('accPickMask');
  var cancel = document.getElementById('btnAccPickCancel');
  if (mask) mask.addEventListener('click', function () { closeSimple('accPickSheet', 'accPickMask'); });
  if (cancel) cancel.addEventListener('click', function () { closeSimple('accPickSheet', 'accPickMask'); });
})();

// 记一笔表单金额右端的账户按钮：仅在账户功能开启时显示
function syncSheetAccBtn() {
  var btn = document.getElementById('btnSheetAcc');
  if (!btn) return;
  if (!accountOn()) { btn.hidden = true; return; }
  btn.hidden = false;
  var data = loadAll();
  var a = sheetState.selectedAccountId ? accById(data, sheetState.selectedAccountId) : null;
  btn.innerHTML = a ? (a.icon + ' ' + escapeHtml(a.name)) : '💳 无账户';
}

// ---------- 下拉刷新（仅流水页） ----------
var pullState = { startY: 0, dist: 0, active: false };
function pullReset() {
  var ind = document.getElementById('pullRefresh');
  if (!ind) return;
  ind.style.height = '0px';
  ind.classList.remove('ready', 'refreshing');
  var t = ind.querySelector('.pull-text');
  if (t) t.textContent = '下拉刷新';
}
function pullDoRefresh() {
  var ind = document.getElementById('pullRefresh');
  if (!ind) return;
  ind.style.height = '48px';
  ind.classList.add('refreshing');
  var t = ind.querySelector('.pull-text');
  if (t) t.textContent = '刷新中…';
  setTimeout(function () {
    renderFlow();
    pullReset();
    showToast('刷新成功，账本最新啦 🐾');
    if (window.bingjiVersionCheck) window.bingjiVersionCheck();
  }, 600);
}

// ---------- 版本检查：手机缓存了旧版时，自动刷新到最新版 ----------
// 原理：index.html 里有一个 <meta name="bingji-version"> 版本号；
// 这里用 cache:'no-store' 绕过手机缓存去问服务器“现在最新是哪版”，
// 不一样就提示并自动重载一次（账本存在 localStorage，重载不会丢）。
(function versionCheck() {
  var meta = document.querySelector('meta[name="bingji-version"]');
  if (!meta) return;
  var current = meta.getAttribute('content');
  // 防死循环：如果刚自动重载过，本次打开就不再检查（避免版本号没更新时无限刷新）
  if (sessionStorage.getItem('bingji_reloaded_once')) {
    sessionStorage.removeItem('bingji_reloaded_once');
    return;
  }
  function check() {
    fetch('./index.html?_v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        var m = html.match(/name="bingji-version"\s+content="([^"]+)"/);
        if (!m || m[1] === current) return;
        sessionStorage.setItem('bingji_reloaded_once', '1');
        showToast('发现新版本，马上为你刷新 🐾');
        setTimeout(function () { location.reload(); }, 900);
      })
      .catch(function () { /* 断网等情况：安静跳过，不影响记账 */ });
  }
  window.bingjiVersionCheck = check;
  // 打开页面后稍等片刻检查一次（不阻塞首屏）
  setTimeout(check, 2000);
})();
(function initPullRefresh() {
  var flow = document.getElementById('page-flow');
  var ind = document.getElementById('pullRefresh');
  if (!flow || !ind) return;
  // 文档滚动：监听挂在 document 上，顶栏判定用 window.scrollY
  document.addEventListener('touchstart', function (e) {
    if (!flow.classList.contains('active')) return;
    if (window.scrollY > 0) return;
    // 浮层开着时不触发下拉刷新：否则隔着遮罩下拉会把刷新指示器拽出来
    if (document.querySelector('.sheet.open, .sheet-mask.open, .confirm-mask.open, .letter-mask.open')) return;
    pullState.startY = e.touches[0].clientY;
    pullState.dist = 0;
    pullState.active = true;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!pullState.active) return;
    var dy = e.touches[0].clientY - pullState.startY;
    if (dy <= 0 || window.scrollY > 0) { pullReset(); pullState.active = false; return; }
    pullState.dist = Math.min(dy * 0.5, 90);
    ind.style.height = pullState.dist + 'px';
    var ready = pullState.dist >= 60;
    ind.classList.toggle('ready', ready);
    var t = ind.querySelector('.pull-text');
    if (t) t.textContent = ready ? '松开刷新 🐾' : '下拉刷新';
  }, { passive: true });
  document.addEventListener('touchend', function () {
    if (!pullState.active) return;
    pullState.active = false;
    if (pullState.dist >= 60) pullDoRefresh();
    else pullReset();
  });
})();

// ---------- 随机彩蛋：饼饼偶尔多嘴一句 ----------
var EGG_KEY = 'bingji_eggs';
var EASTER_EGGS = [
  '今天记账格外顺利呢 🍀',
  '饼饼觉得你很棒哦，才不是夸奖',
  '坚持记账的你最可爱了 🐾',
  '小鱼干在向你招手～',
  '偷偷告诉你：你的钱包有在变瘦哦',
  '这笔花得值不值，饼饼才不会告诉你',
  '今天也是努力生活的人类呢 ✨',
  '饼饼在旁边看着你，继续加油喵',
  '哼，才不是担心你，只是顺便看了一眼',
  '又记了一笔？你比饼饼想的勤快嘛',
  '小鱼干罐子又满了一格 🐟',
  '钱就像指缝里的沙子，记清楚才抓得住',
  '饼饼嗅了嗅，今天有「认真生活」的味道',
  '才不是在意你花了多少，是在意你会不会心疼',
  '这笔记下了，饼饼的尾巴摇了一下（表示认可）',
  '人类真奇怪，记完账才安心',
  '加油，小鱼干攒满了饼饼就考虑夸你（也许）',
  '你今天的自制力 +1 小鱼干',
  '嘶——不对，是喵～饼饼替你高兴',
  '账本厚了一页，底气多了一分',
  '饼饼打了个哈欠，还是陪你记完了',
  '别误会，我不是在为你加油，是路过顺便看看',
  '每一笔账，都是写给未来自己的情书 💌',
  '今天的你也成功守住了钱包，饼饼点头（轻微）',
  '小鱼干说想跟你聊聊 🐟',
  '记账就像梳毛，一天一次毛毛顺',
  '哼，你的支出曲线比饼饼的毛还顺',
  '饼饼已把这笔记下，之后要乖哦',
  '星空很美，但不如记账的你美（饼饼才没说）',
  '又记一笔，离财务自由更近一步',
  '饼饼的胡须抖了抖，感应到你今天做对了什么',
  '钱要记清楚，花得才踏实，像饼饼的午睡一样',
  '你比小鱼干还持久',
  '今日饼饼心情：莫名其妙地好（别问）',
  '这笔是饼饼认真记的，要乖',
  '哼，其实……你还不错，有一点点'
];
function getEggs() {
  try {
    var a = JSON.parse(localStorage.getItem(EGG_KEY) || '[]');
    return Array.isArray(a) ? a : [];
  } catch (e) { return []; }
}
// 记账成功后 55% 概率触发彩蛋（用户要求多触达），记录下来供回顾
function maybeEasterEgg() {
  if (Math.random() >= 0.55) return null;
  var text = EASTER_EGGS[Math.floor(Math.random() * EASTER_EGGS.length)];
  var eggs = getEggs();
  eggs.unshift({ date: todayStr(), text: text });
  if (eggs.length > 20) eggs = eggs.slice(0, 20);
  localStorage.setItem(EGG_KEY, JSON.stringify(eggs));
  return text;
}
function renderEggList() {
  var list = document.getElementById('eggList');
  if (!list) return;
  var eggs = getEggs();
  if (!eggs.length) {
    list.innerHTML = '<div class="egg-empty">还没有彩蛋哦，多记几笔账，饼饼忍不住就会多嘴一句～</div>';
    return;
  }
  list.innerHTML = eggs.map(function (e) {
    return '<div class="egg-item"><span class="egg-date">' + e.date + '</span><span class="egg-text">' + escapeHtml(e.text) + '</span></div>';
  }).join('');
}
function openEggSheet() {
  renderEggList();
  openSimple('eggSheet', 'eggMask');
}
(function initEggSheet() {
  var mask = document.getElementById('eggMask');
  var cancel = document.getElementById('btnEggCancel');
  if (mask) mask.addEventListener('click', function () { closeSimple('eggSheet', 'eggMask'); });
  if (cancel) cancel.addEventListener('click', function () { closeSimple('eggSheet', 'eggMask'); });
})();

// ---------- 音效震动反馈 ----------
var SOUND_ON_KEY = 'bingji_sound';
function soundOn() { return localStorage.getItem(SOUND_ON_KEY) !== '0'; } // 默认开
var audioCtx = null;
function playClickSound() {
  try {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 800;
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  } catch (e) { /* 音频不可用就静默 */ }
}
function vibrateShort() {
  try { if (navigator.vibrate) navigator.vibrate(50); } catch (e) {}
}
// 记账成功时的“咖嗒”反馈，受开关控制
function feedbackClick() {
  if (!soundOn()) return;
  playClickSound();
  vibrateShort();
}

// ---------- 小鱼干商店 / 猫窝装扮 ----------
var SHOP_KEY = 'bingji_shop';
var SHOP_ITEMS = [
  { id: 'bg_default', type: 'background', name: '奶油白', icon: '🏠', cost: 0 },
  { id: 'bg_sakura', type: 'background', name: '樱花庭', icon: '🌸', cost: 30 },
  { id: 'bg_star', type: 'background', name: '星空夜', icon: '🌌', cost: 50 },
  { id: 'skin_default', type: 'skin', name: '三花·饼饼', icon: '🐱', cost: 0 },
  { id: 'skin_ginger', type: 'skin', name: '橘猫·吐司', icon: '🐈', cost: 40 },
  { id: 'skin_tabby', type: 'skin', name: '狸花·里花', icon: '🐯', cost: 40 },
  { id: 'fx_shimmer', type: 'effect', name: '称号流光', icon: '✨', cost: 0 },
  { id: 'fx_aurora', type: 'effect', name: '极光称号', icon: '🌈', cost: 60 }
];
var SHOP_DEFAULT_OWNED = ['bg_default', 'skin_default', 'fx_shimmer'];
function shopState() {
  var s = null;
  try { s = JSON.parse(localStorage.getItem(SHOP_KEY) || 'null'); } catch (e) {}
  if (!s || typeof s !== 'object') s = {};
  if (!Array.isArray(s.owned)) s.owned = SHOP_DEFAULT_OWNED.slice();
  if (!s.equipped || typeof s.equipped !== 'object') {
    s.equipped = { background: 'bg_default', skin: 'skin_default', effect: 'fx_shimmer' };
  }
  return s;
}
function saveShop(s) { localStorage.setItem(SHOP_KEY, JSON.stringify(s)); }
function shopItem(id) {
  for (var i = 0; i < SHOP_ITEMS.length; i++) if (SHOP_ITEMS[i].id === id) return SHOP_ITEMS[i];
  return null;
}
function skinIcon() {
  var it = shopItem(shopState().equipped.skin);
  return it ? it.icon : '🐱';
}
// 把装扮应用到界面：背景渐变 / 称号特效（头像在 renderMe 里读 skinIcon）
function applyDecor() {
  var s = shopState();
  var app = document.querySelector('.app');
  if (app) {
    app.classList.remove('bg-sakura', 'bg-star');
    if (s.equipped.background === 'bg_sakura') app.classList.add('bg-sakura');
    if (s.equipped.background === 'bg_star') app.classList.add('bg-star');
  }
  var title = document.querySelector('.me-title');
  if (title) title.classList.toggle('aurora', s.equipped.effect === 'fx_aurora');
}
var shopTab = 'background';
function renderShop() {
  var grid = document.getElementById('shopGrid');
  var fishEl = document.getElementById('shopFish');
  if (!grid) return;
  var s = shopState();
  if (fishEl) fishEl.textContent = '🐟 ' + getFish() + ' 小鱼干';
  grid.innerHTML = SHOP_ITEMS.filter(function (it) { return it.type === shopTab; }).map(function (it) {
    var owned = s.owned.indexOf(it.id) !== -1;
    var equipped = s.equipped[it.type] === it.id;
    var act;
    if (equipped) act = '<span class="shop-status on">使用中</span>';
    else if (owned) act = '<button class="shop-btn" type="button" data-act="equip" data-id="' + it.id + '">装备</button>';
    else act = '<button class="shop-btn" type="button" data-act="buy" data-id="' + it.id + '">🐟 ' + it.cost + '</button>';
    return '<div class="shop-item' + (equipped ? ' equipped' : owned ? ' owned' : '') + '">' +
      '<div class="shop-item-icon" aria-hidden="true">' + it.icon + '</div>' +
      '<div class="shop-item-name">' + it.name + '</div>' + act + '</div>';
  }).join('');
  grid.querySelectorAll('.shop-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var it = shopItem(b.getAttribute('data-id'));
      if (!it) return;
      var s2 = shopState();
      if (b.getAttribute('data-act') === 'buy') {
        var fish = getFish();
        if (fish < it.cost) { showToast('小鱼干不够，继续记账攒鱼干吧 🐾'); return; }
        localStorage.setItem(FISH_KEY, String(fish - it.cost));
        s2.owned.push(it.id);
        saveShop(s2);
        renderShop();
        renderMe();
        showToast('买到「' + it.name + '」啦！饼饼超开心 🐾');
      } else {
        s2.equipped[it.type] = it.id;
        saveShop(s2);
        applyDecor();
        renderShop();
        renderMe();
        showToast('已装备「' + it.name + '」✓');
      }
    });
  });
}
function openShopSheet() {
  shopTab = 'background';
  Array.prototype.forEach.call(document.querySelectorAll('#shopTabs .shop-tab'), function (t) {
    t.classList.toggle('active', t.getAttribute('data-type') === 'background');
  });
  renderShop();
  openSimple('shopSheet', 'shopMask');
}
(function initShopSheet() {
  var mask = document.getElementById('shopMask');
  var cancel = document.getElementById('btnShopCancel');
  var tabs = document.getElementById('shopTabs');
  if (mask) mask.addEventListener('click', function () { closeSimple('shopSheet', 'shopMask'); });
  if (cancel) cancel.addEventListener('click', function () { closeSimple('shopSheet', 'shopMask'); });
  if (tabs) tabs.addEventListener('click', function (e) {
    var t = e.target.closest('.shop-tab');
    if (!t) return;
    shopTab = t.getAttribute('data-type');
    Array.prototype.forEach.call(tabs.querySelectorAll('.shop-tab'), function (x) {
      x.classList.toggle('active', x === t);
    });
    renderShop();
  });
})();

// ---------- 数据备份与恢复 ----------
function openBackupSheet() { openSimple('backupSheet', 'backupMask'); }

function exportBackup() {
  var data = loadLedger(); // 只导出真实账本，演示数据不掺和
  var payload = { app: 'bingji', version: 2, exportedAt: new Date().toISOString(), ledger: data };
  var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  var d = new Date();
  a.href = url;
  a.download = '饼饼记备份_' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  showToast('备份已导出 ✓ 好好保存喵');
}

function importBackup() {
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.addEventListener('change', function () {
    var file = input.files && input.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = null;
      try { parsed = JSON.parse(String(reader.result)); } catch (e) { parsed = null; }
      var ledger = parsed && parsed.ledger ? parsed.ledger : parsed;
      if (!ledger || !Array.isArray(ledger.records)) {
        showToast('这个文件不像饼饼记的备份……');
        return;
      }
      showConfirm({
        emoji: '📦',
        title: '导入会覆盖当前账本',
        msg: '备份里有 ' + ledger.records.length + ' 条记录，导入后现在的账本就被替换掉啦',
        okText: '确定覆盖' }, function () {
        saveLedger(parseLedger(JSON.stringify(ledger)));
        // 备份里带账户就顺手开启账户功能，省得用户再去「我的」里点一次
        if (Array.isArray(ledger.accounts) && ledger.accounts.length && !accountOn()) {
          localStorage.setItem(ACCOUNT_ON_KEY, '1');
        }
        closeSimple('backupSheet', 'backupMask');
        renderFlow();
        renderMe();
        showToast('导入成功 ✓ 欢迎回来喵');
      });
    };
    reader.readAsText(file);
  });
  input.click();
}

(function initBackupSheet() {
  var mask = document.getElementById('backupMask');
  var close = document.getElementById('btnBackupClose');
  var exp = document.getElementById('btnExport');
  var imp = document.getElementById('btnImport');
  if (mask) mask.addEventListener('click', function () { closeSimple('backupSheet', 'backupMask'); });
  if (close) close.addEventListener('click', function () { closeSimple('backupSheet', 'backupMask'); });
  if (exp) exp.addEventListener('click', exportBackup);
  if (imp) imp.addEventListener('click', importBackup);
})();

// ---------- 关于 ----------
function openAboutSheet() { syncDemoUI(); openSimple('aboutSheet', 'aboutMask'); }

(function initAboutSheet() {
  var mask = document.getElementById('aboutMask');
  var close = document.getElementById('btnAboutClose');
  if (mask) mask.addEventListener('click', function () { closeSimple('aboutSheet', 'aboutMask'); });
  if (close) close.addEventListener('click', function () { closeSimple('aboutSheet', 'aboutMask'); });
})();

// ---------- 记账即时反馈：小鱼干飞起来 ----------
function flyFishReward(text) {
  var app = document.querySelector('.app');
  if (!app) return;
  var el = document.createElement('div');
  el.className = 'fish-fly';
  el.textContent = text;
  app.appendChild(el);
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1500);
}

// ---------- 演示数据开关（入口在「关于饼饼记」里） ----------
function syncDemoUI() {
  var btn = document.getElementById('btnDemoAbout');
  var row = document.getElementById('aboutDemoRow');
  var banner = document.getElementById('demoBanner');
  var on = demoOn();
  if (btn) btn.classList.toggle('on', on);
  if (row) row.setAttribute('aria-checked', on ? 'true' : 'false');
  if (banner) banner.hidden = !on;
}

(function initDemoToggle() {
  var row = document.getElementById('aboutDemoRow');
  if (!row) return;
  syncDemoUI();
  row.addEventListener('click', function () {
    var on = !demoOn();
    localStorage.setItem(DEMO_KEY, on ? '1' : '0');
    syncDemoUI();
    renderFlow();
    showToast(on ? '🐭 演示模式已开启' : '已回到你的真实账本');
  });
})();

// ---------- 流水页月历 ----------
var flowCalSel = ''; // 本次会话选中的日期（跳家用）

// 日历小金额：超过一万显 w、超过一千显 k，其余最多一位小数
function fmtCalAmt(n) {
  if (n >= 10000) return (n / 10000).toFixed(1) + 'w';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
  var r = Math.round(n * 10) / 10;
  return (r % 1 === 0) ? String(Math.round(r)) : r.toFixed(1);
}

function renderFlowCal(data, now, monthPrefix) {
  var cal = document.getElementById('flowCal');
  if (!cal) return;
  var y = now.getFullYear(), m = now.getMonth();
  var startDow = new Date(y, m, 1).getDay(); // 0=周日
  var daysInMonth = new Date(y, m + 1, 0).getDate();
  var today = now.getDate();

  // 每日收支汇总（转账不算收支）
  var byDay = {};
  data.records.forEach(function (r) {
    if (r.type === 'transfer') return;
    if (r.date.indexOf(monthPrefix) !== 0) return;
    var d = parseInt(r.date.slice(8), 10);
    if (!byDay[d]) byDay[d] = { exp: 0, inc: 0 };
    if (r.type === 'income') byDay[d].inc += r.amount;
    else byDay[d].exp += r.amount;
  });

  var html = '<div class="cal-head">'
           + '<span class="cal-title">' + (m + 1) + '月日历</span>'
           + '<span class="cal-hint">点日期看当日流水</span>'
           + '</div><div class="cal-grid">';
  ['日', '一', '二', '三', '四', '五', '六'].forEach(function (w) {
    html += '<div class="cal-dow">' + w + '</div>';
  });
  for (var i = 0; i < startDow; i++) html += '<div class="cal-cell empty"></div>';
  for (var d = 1; d <= daysInMonth; d++) {
    var ds = monthPrefix + '-' + pad2(d);
    var t = byDay[d];
    var cls = 'cal-cell' + (d === today ? ' today' : '') + (flowCalSel === ds ? ' sel' : '');
    html += '<div class="' + cls + '" data-date="' + ds + '">'
          + '<span class="cal-day">' + d + '</span>';
    if (t) {
      if (t.exp > 0) html += '<span class="cal-amt exp">' + fmtCalAmt(t.exp) + '</span>';
      if (t.inc > 0) html += '<span class="cal-amt inc">' + fmtCalAmt(t.inc) + '</span>';
    }
    html += '</div>';
  }
  html += '</div>';
  cal.innerHTML = html;

  cal.querySelectorAll('.cal-cell[data-date]').forEach(function (cell) {
    cell.addEventListener('click', function () {
      var ds = cell.dataset.date;
      flowCalSel = ds;
      cal.querySelectorAll('.cal-cell.sel').forEach(function (c) { c.classList.remove('sel'); });
      cell.classList.add('sel');
      var target = document.getElementById('day-' + ds);
      if (target) {
        // 文档滚动：滚窗口即可；减去吸顶 topbar 高度，目标日不被顶栏盖住
        var tb = document.querySelector('.topbar');
        var offset = (tb ? tb.getBoundingClientRect().height : 0) + 8;
        var top = target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      } else {
        showToast('这天还没有账目喵 🐾');
      }
    });
  });
}

// ---------- 流水列表 ----------
var flowWindowDays = 90; // 增量渲染窗口（天）：默认只渲染近 N 天，老账目点「加载更多」再看
var flowStagger = true;  // 错峰入场开关：首次渲染和「加载更多」置 true，日常重绘不播动画
function renderFlow() {
  var data = loadAll();
  var listEl = document.getElementById('flowList');
  var emptyEl = document.getElementById('flowEmpty');
  var summaryEl = document.getElementById('flowSummary');
  if (!listEl) return;
  // 错峰入场：本轮是否播动画；读完立刻关开关，任何分支都不残留
  var stagger = flowStagger;
  flowStagger = false;

  var allRecords = data.records.slice().sort(function (a, b) {
    if (a.date === b.date) return (b.id > a.id) ? 1 : -1;
    return a.date < b.date ? 1 : -1;
  });

  // 增量渲染：只把近 flowWindowDays 天的记录画进 DOM（上万条全渲染会卡）
  var cutoff = (function () {
    var d = new Date();
    d.setDate(d.getDate() - flowWindowDays);
    return dateStr(d);
  })();
  var records = allRecords.filter(function (r) { return r.date >= cutoff; });
  var hiddenCount = allRecords.length - records.length;

  // 本月汇总（转账不算收支）
  var now = new Date();
  var monthPrefix = now.getFullYear() + '-' + pad2(now.getMonth() + 1);
  var mExp = 0, mInc = 0;
  data.records.forEach(function (r) {
    if (r.type === 'transfer') return;
    if (r.date.indexOf(monthPrefix) === 0) {
      if (r.type === 'income') mInc += r.amount;
      else mExp += r.amount;
    }
  });

  // 月历：日期下两行金额（红支出 / 绿收入），点日期跳当日流水
  renderFlowCal(data, now, monthPrefix);
  if (summaryEl) {
    if (data.records.length > 0) {
      summaryEl.hidden = false;
      summaryEl.innerHTML =
        '<div class="sum-item"><div class="sum-label">本月支出</div><div class="sum-value expense">¥' + fmtMoney(mExp) + '</div></div>' +
        '<div class="sum-item"><div class="sum-label">本月收入</div><div class="sum-value income">¥' + fmtMoney(mInc) + '</div></div>' +
        '<div class="sum-item"><div class="sum-label">本月结余</div><div class="sum-value">¥' + fmtMoney(mInc - mExp) + '</div></div>';
    } else {
      summaryEl.hidden = true;
    }
  }

  // 预算进度条
  var budgetCard = document.getElementById('budgetCard');
  if (budgetCard) {
    var budget = getBudget();
    if (budget > 0 && data.records.length > 0) {
      budgetCard.hidden = false;
      var pct = Math.min(100, Math.round(mExp / budget * 100));
      var over = mExp > budget;
      budgetCard.innerHTML =
        '<div class="budget-head"><span>🎯 本月预算 ¥' + fmtMoney(budget) + '</span>' +
        '<span class="' + (over ? 'budget-over' : 'budget-left') + '">' +
        (over ? '超支 ¥' + fmtMoney(mExp - budget) : '还剩 ¥' + fmtMoney(budget - mExp)) + '</span></div>' +
        '<div class="budget-track"><div class="budget-fill' + (over ? ' over' : '') + '" style="width:' + pct + '%"></div></div>' +
        '<div class="budget-tip">' + (over
          ? '哼，超支了哦！接下来吃猫粮省钱吧（才不借你钱）'
          : '稳稳的，饼饼满意喵。已经用了 ' + pct + '%') + '</div>';
    } else {
      budgetCard.hidden = true;
    }
  }

  if (allRecords.length === 0) {
    listEl.innerHTML = '';
    if (emptyEl) emptyEl.hidden = false;
    return;
  }
  if (emptyEl) emptyEl.hidden = true;
  if (records.length === 0) {
    // 账目全都比窗口早：只给一个「加载更多」入口
    listEl.innerHTML = '<button class="load-more-btn" id="btnLoadMore" type="button">还有 ' + hiddenCount + ' 笔更早的账目，点我看</button>';
    bindLoadMore();
    return;
  }

  // 按日分组
  var groups = [];
  var byDate = {};
  records.forEach(function (r) {
    if (!byDate[r.date]) {
      byDate[r.date] = { date: r.date, items: [], exp: 0, inc: 0 };
      groups.push(byDate[r.date]);
    }
    byDate[r.date].items.push(r);
    if (r.type === 'transfer') return; // 转账不计入当日收支合计
    if (r.type === 'income') byDate[r.date].inc += r.amount;
    else byDate[r.date].exp += r.amount;
  });

  var html = '';
  var staggerIdx = 0; /* 错峰入场序号：跨日分组连续计，第 12 行起封顶（45ms×11≈0.5s） */
  groups.forEach(function (g) {
    var d = new Date(g.date + 'T00:00:00');
    var week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    var label = (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + week;
    if (g.date === todayStr()) label = '今天 · ' + label;
    var totalParts = [];
    if (g.exp > 0) totalParts.push('支出 ¥' + fmtMoney(g.exp));
    if (g.inc > 0) totalParts.push('收入 ¥' + fmtMoney(g.inc));
    html += '<div class="day-group" id="day-' + g.date + '"><div class="day-head"><span>' + label + '</span>' +
            '<span class="day-total">' + totalParts.join(' · ') + '</span></div><div class="rec-card">';
    g.items.forEach(function (r) {
      var isTr = r.type === 'transfer';
      var c = isTr ? null : catById(data, r.categoryId);
      var icon = isTr ? '🔄' : (c ? c.icon : '❓');
      var label = isTr ? transferLabel(data, r) : catLabel(data, r);
      var sign = isTr ? '⇄ ' : (r.type === 'income' ? '+' : '-');
      var cls = isTr ? 'transfer' : (r.type === 'income' ? 'income' : 'expense');
      var swDelay = stagger ? ' style="animation-delay:' + Math.min(staggerIdx, 11) * 45 + 'ms"' : '';
      staggerIdx++;
      html += '<div class="rec-swipe' + (stagger ? ' stagger' : '') + '"' + swDelay + ' data-id="' + r.id + '">' +
              '<div class="rec-del-zone"><span class="del-zone-icon">🗑️</span>删除</div>' +
              '<button class="rec-row" type="button" data-id="' + r.id + '">' +
              '<span class="rec-icon">' + icon + '</span>' +
              '<span class="rec-mid"><span class="rec-cat">' + escapeHtml(label) + '</span>' +
              (r.note ? '<div class="rec-note">' + escapeHtml(r.note) + '</div>' : '') +
              '</span>' +
              '<span class="rec-amount ' + cls + '">' + sign + fmtAmountCur(r) + '</span>' +
              '</button></div>';
    });
    html += '</div></div>';
  });
  if (hiddenCount > 0) {
    html += '<button class="load-more-btn" id="btnLoadMore" type="button">加载更多 · 还有 ' + hiddenCount + ' 笔更早的账目</button>';
  }
  listEl.innerHTML = html;
  bindLoadMore();

  // 点击行 → 编辑；左滑 → 露出删除按钮（删除需二次确认）
  listEl.querySelectorAll('.rec-swipe').forEach(function (sw) {
    bindSwipe(sw);
  });
}

// 「加载更多」：窗口每次往后扩 90 天，重画流水
function bindLoadMore() {
  var lm = document.getElementById('btnLoadMore');
  if (!lm) return;
  lm.addEventListener('click', function () {
    flowWindowDays += 90;
    flowStagger = true; /* 扩窗重画 = 一批新行浮现，值得播一次入场 */
    renderFlow();
  });
}

// ---------- 左滑删除手势 ----------
var activeSwipe = null; // 同一时间只允许一行处于展开状态
var SWIPE_ZONE_W = 76; // 删除区宽度（px）

function resetSwipe(sw) {
  if (!sw) return;
  sw._open = false;
  sw.classList.remove('open');
  var r = sw.querySelector('.rec-row');
  if (r) {
    r.style.transition = 'transform 0.25s ease';
    r.style.transform = 'translateX(0)';
  }
  if (activeSwipe === sw) activeSwipe = null;
}

function bindSwipe(sw) {
  var row = sw.querySelector('.rec-row');
  var zone = sw.querySelector('.rec-del-zone');
  if (!row || !zone) return;
  var startX = 0, startY = 0, cur = 0;
  var decided = false, dragging = false, suppressClick = false;

  row.addEventListener('pointerdown', function (e) {
    startX = e.clientX;
    startY = e.clientY;
    decided = false;
    dragging = false;
    suppressClick = false;
    row.style.transition = 'none';
    try { row.setPointerCapture(e.pointerId); } catch (err) {}
  });

  row.addEventListener('pointermove', function (e) {
    var dx = e.clientX - startX;
    var dy = e.clientY - startY;
    if (!decided) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        decided = true;
        dragging = true;
        suppressClick = true;
        sw.classList.add('dragging'); // 拖动中才露出删除区，快速滚动不露边
        if (activeSwipe && activeSwipe !== sw) resetSwipe(activeSwipe);
      } else if (Math.abs(dy) > 10) {
        decided = true; // 竖向滑动：不当成横滑，交给页面滚动
      }
    }
    if (!dragging) return;
    var base = sw._open ? -SWIPE_ZONE_W : 0;
    var next = base + dx;
    if (next > 0) next = next * 0.25; // 右滑过头有阻尼
    var min = -(SWIPE_ZONE_W + 20);
    if (next < min) next = min + (next - min) * 0.25;
    cur = next;
    row.style.transform = 'translateX(' + cur + 'px)';
  });

  function endDrag() {
    sw.classList.remove('dragging');
    row.style.transition = 'transform 0.25s ease';
    if (!dragging) return;
    if (cur < -SWIPE_ZONE_W / 2) {
      sw._open = true;
      cur = -SWIPE_ZONE_W;
      activeSwipe = sw;
      sw.classList.add('open');
    } else {
      sw._open = false;
      cur = 0;
      sw.classList.remove('open');
      if (activeSwipe === sw) activeSwipe = null;
    }
    row.style.transform = 'translateX(' + cur + 'px)';
  }
  row.addEventListener('pointerup', endDrag);
  row.addEventListener('pointercancel', endDrag);

  row.addEventListener('click', function () {
    if (suppressClick) { suppressClick = false; return; }
    if (sw._open) { resetSwipe(sw); return; } // 展开状态下点行 → 先收起
    openSheetById(row.dataset.id);
  });

  zone.addEventListener('click', function () {
    var data = loadAll();
    var rec = null;
    data.records.forEach(function (r) { if (r.id === sw.dataset.id) rec = r; });
    var label = rec ? catLabel(data, rec) : '这笔账目';
    resetSwipe(sw);
    showConfirm({
      emoji: '🙀',
      title: '确定删除这笔账吗？',
      msg: label + '，删掉就找不回来啦，饼饼也帮不了你喵' }, function () {
      var d2 = loadAll();
      d2.records = d2.records.filter(function (r) { return r.id !== sw.dataset.id; });
      saveAll(d2);
      renderFlow();
      renderMe();
      showToast('已删除 🐾');
    });
  });
}

// 切页/滚动时收起已展开的删除区，避免状态残留
(function initSwipeGlobal() {
  document.addEventListener('scroll', function () {
    if (activeSwipe) resetSwipe(activeSwipe);
  }, true);
})();

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ---------- 记一笔 半屏表单 ----------
var sheetState = {
  editingId: null,
  currentType: 'expense',
  selectedTopId: null,
  selectedSubId: null,
  selectedAccountId: null,
  currency: 'CNY',      // 当前币种（导入的外币记录会带过来）
  transferMode: false,  // 转账记录只读模式：不能改类型/分类
  transferFrom: null,   // 新建转账：转出账户 id
  transferTo: null      // 新建转账：转入账户 id
};

function openSheet(record) {
  var mask = document.getElementById('sheetMask');
  var sheet = document.getElementById('sheet');
  sheetState.selectedAccountId = record ? (record.accountId || null) : null;
  sheetState.currency = (record && record.currency) ? record.currency : 'CNY';
  sheetState.transferMode = !!(record && record.type === 'transfer');
  if (record) {
    sheetState.editingId = record.id;
    sheetState.currentType = record.type;
    var data = loadAll();
    if (sheetState.transferMode) {
      // 转账没有分类，跳过分类预选
      sheetState.selectedTopId = null;
      sheetState.selectedSubId = null;
    } else {
      var c = catById(data, record.categoryId);
      if (c && c.parentId) {
        sheetState.selectedTopId = c.parentId;
        sheetState.selectedSubId = c.id;
      } else if (c) {
        sheetState.selectedTopId = c.id;
        sheetState.selectedSubId = null;
      } else {
        sheetState.selectedTopId = null;
        sheetState.selectedSubId = null;
      }
    }
    document.getElementById('inputAmount').value = record.amount;
    document.getElementById('inputDate').value = record.date;
    document.getElementById('inputNote').value = record.note || '';
  } else {
    sheetState.editingId = null;
    sheetState.currentType = 'expense';
    sheetState.selectedTopId = null;
    sheetState.selectedSubId = null;
    sheetState.transferFrom = null;
    sheetState.transferTo = null;
    // 智能预选：上次用的分类直接帮你选好
    var lastCatId = localStorage.getItem(LASTCAT_KEY);
    if (lastCatId) {
      var d0 = loadAll();
      var lc = catById(d0, lastCatId);
      if (lc) {
        sheetState.currentType = lc.type;
        if (lc.parentId) {
          sheetState.selectedTopId = lc.parentId;
          sheetState.selectedSubId = lc.id;
        } else {
          sheetState.selectedTopId = lc.id;
        }
      }
    }
    document.getElementById('inputAmount').value = '';
    document.getElementById('inputDate').value = todayStr();
    document.getElementById('inputNote').value = '';
    keypadFresh = false;
  }
  syncSheetTypeBtns();
  renderSheetCats();
  syncSheetAccBtn();
  syncSheetCurUI();
  mask.classList.add('open');
  sheet.classList.add('open');
  sheet.setAttribute('aria-hidden', 'false');
}

// 币种按钮文字 + 转账信息条 + 转账模式下的界面隐藏
function syncSheetCurUI() {
  var signBtn = document.getElementById('btnCurrency');
  var curRow = document.getElementById('curRow');
  var trInfo = document.getElementById('transferInfo');
  var typeToggle = document.querySelector('#sheet .type-toggle');
  var labelRow = document.querySelector('#sheet .sheet-label-row');
  var catGrid = document.getElementById('catGrid');
  var catDots = document.getElementById('catDots');
  var accBtn = document.getElementById('btnSheetAcc');
  if (curRow) curRow.hidden = true;
  if (signBtn) {
    var c = curByCode(sheetState.currency);
    signBtn.textContent = c ? c.symbol : '¥';
  }
  var trEdit = sheetState.transferMode;                                   // 编辑已有转账（只读类型）
  var trCreate = !sheetState.editingId && sheetState.currentType === 'transfer'; // 新建转账
  var hideCats = trEdit || trCreate;
  if (typeToggle) typeToggle.style.display = trEdit ? 'none' : '';
  if (labelRow) labelRow.style.display = hideCats ? 'none' : '';
  if (catGrid) catGrid.style.display = hideCats ? 'none' : '';
  if (catDots) catDots.style.display = hideCats ? 'none' : '';
  if (accBtn) accBtn.hidden = hideCats || !accountOn();
  var transferPick = document.getElementById('transferPick');
  if (transferPick) {
    if (trCreate) { transferPick.hidden = false; renderTransferPick(); }
    else { transferPick.hidden = true; transferPick.innerHTML = ''; }
  }
  if (trInfo) {
    if (trEdit) {
      var data = loadAll();
      var rec = null;
      data.records.forEach(function (r) { if (r.id === sheetState.editingId) rec = r; });
      trInfo.hidden = false;
      trInfo.innerHTML = rec
        ? '🔄 ' + escapeHtml(transferLabel(data, rec)) +
          '<div style="font-size:12px;opacity:.7;margin-top:4px">转账只挪账户余额，不算收支；可改金额 / 日期 / 备注</div>'
        : '';
    } else {
      trInfo.hidden = true;
      trInfo.innerHTML = '';
    }
  }
}

// 币种选择条：点金额旁的 ¥ 弹出，选完自动收起
function renderCurRow() {
  var curRow = document.getElementById('curRow');
  if (!curRow) return;
  curRow.innerHTML = CUR_LIST.map(function (c) {
    return '<button class="cur-chip' + (sheetState.currency === c.code ? ' selected' : '') + '" data-code="' + c.code + '" type="button">' + c.symbol + ' ' + c.name + '</button>';
  }).join('');
  curRow.querySelectorAll('.cur-chip').forEach(function (b) {
    b.addEventListener('click', function () {
      sheetState.currency = b.getAttribute('data-code') || 'CNY';
      syncSheetCurUI();
      var row2 = document.getElementById('curRow');
      if (row2) row2.hidden = true;
    });
  });
}

// ---------- 新建转账：转出/转入账户下拉（可检索） ----------
// 每个下拉 = 触发按钮（显示已选账户）+ 展开面板（搜索框 + 账户列表，实时过滤）
function tfSelectHtml(side, label, selectedId, accs) {
  var data = loadAll();
  var sel = selectedId ? accById(data, selectedId) : null;
  var valText = sel ? (sel.icon + ' ' + escapeHtml(sel.name)) : '选择账户';
  var opts = accs.map(function (a) {
    var isSel = selectedId === a.id;
    return '<button type="button" class="tf-option' + (isSel ? ' selected' : '') + '" data-id="' + a.id + '" data-name="' + escapeHtml(a.name) + '">' +
      '<span class="tf-opt-icon" aria-hidden="true">' + a.icon + '</span>' +
      '<span class="tf-opt-name">' + escapeHtml(a.name) + '</span>' +
      (isSel ? '<span class="tf-opt-check" aria-hidden="true">✓</span>' : '') +
      '</button>';
  }).join('');
  return '<div class="tf-select" data-side="' + side + '">' +
    '<div class="tf-select-label">' + label + '</div>' +
    '<button type="button" class="tf-trigger" data-side="' + side + '">' +
      '<span class="tf-trigger-val">' + valText + '</span>' +
      '<span class="tf-trigger-arrow" aria-hidden="true">▾</span>' +
    '</button>' +
    '<div class="tf-panel" hidden>' +
      '<input type="text" class="tf-search" placeholder="搜索账户名…" autocomplete="off">' +
      '<div class="tf-options">' + opts + '</div>' +
      '<p class="tf-nohit" hidden>没有匹配的账户</p>' +
    '</div>' +
  '</div>';
}

function closeTfPanels(box) {
  box.querySelectorAll('.tf-panel').forEach(function (p) { p.hidden = true; });
}

function renderTransferPick() {
  var box = document.getElementById('transferPick');
  if (!box) return;
  var data = loadAll();
  var accs = accountsOf(data);
  if (!accs.length) {
    box.innerHTML = '<p class="acc-pick-empty">还没有账户，先去「我的 → 我的账户」加两个吧～</p>';
    return;
  }
  box.innerHTML =
    tfSelectHtml('from', '转出账户（钱从哪来）', sheetState.transferFrom, accs) +
    tfSelectHtml('to', '转入账户（钱到哪去）', sheetState.transferTo, accs);

  // 触发按钮：展开 / 收起下拉（展开时自动聚焦搜索框）
  box.querySelectorAll('.tf-trigger').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var side = btn.getAttribute('data-side');
      var wrap = btn.closest('.tf-select');
      var panel = wrap.querySelector('.tf-panel');
      var wasOpen = !panel.hidden;
      closeTfPanels(box); // 先收起所有下拉
      if (!wasOpen) {
        panel.hidden = false;
        var si = panel.querySelector('.tf-search');
        if (si) { si.value = ''; si.focus(); }
      }
    });
  });
  // 选项：选中该账户 + 收起下拉（重建以更新触发按钮文字）
  box.querySelectorAll('.tf-option').forEach(function (b) {
    b.addEventListener('click', function () {
      var side = b.closest('.tf-select').getAttribute('data-side');
      var id = b.getAttribute('data-id');
      if (side === 'from') sheetState.transferFrom = id;
      else sheetState.transferTo = id;
      renderTransferPick();
    });
  });
  // 搜索框：实时过滤账户列表（就地显隐，不重建，保留输入焦点）
  box.querySelectorAll('.tf-search').forEach(function (inp) {
    inp.addEventListener('input', function () {
      var wrap = inp.closest('.tf-select');
      var q = inp.value.trim().toLowerCase();
      var shown = 0;
      wrap.querySelectorAll('.tf-option').forEach(function (o) {
        var name = (o.getAttribute('data-name') || '').toLowerCase();
        var hit = !q || name.indexOf(q) !== -1;
        o.hidden = !hit;
        if (hit) shown++;
      });
      var nohit = wrap.querySelector('.tf-nohit');
      if (nohit) nohit.hidden = shown > 0;
    });
  });
}

function openSheetById(id) {
  var data = loadAll();
  for (var i = 0; i < data.records.length; i++) {
    if (data.records[i].id === id) { openSheet(data.records[i]); return; }
  }
}

function closeSheet() {
  document.getElementById('sheetMask').classList.remove('open');
  document.getElementById('sheet').classList.remove('open');
  document.getElementById('sheet').setAttribute('aria-hidden', 'true');
  var curRow = document.getElementById('curRow');
  if (curRow) curRow.hidden = true;
  if (document.activeElement && document.activeElement.blur) {
    document.activeElement.blur();
  }
}

function syncSheetTypeBtns() {
  document.querySelectorAll('#sheet .type-btn').forEach(function (btn) {
    btn.classList.toggle('active', btn.dataset.type === sheetState.currentType);
    // 转账按钮仅在账户功能开启时出现（转账需要两个账户）
    if (btn.dataset.type === 'transfer') btn.hidden = !accountOn();
  });
}

function renderSheetCats() {
  var data = loadAll();
  var grid = document.getElementById('catGrid');
  var subRow = document.getElementById('subCatRow');
  if (!grid) return;
  grid.innerHTML = '';
  topCats(data, sheetState.currentType).forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cat' + (sheetState.selectedTopId === c.id ? ' selected' : '');
    b.innerHTML = '<span class="cat-icon">' + c.icon + '</span>' +
                  '<span class="cat-name">' + c.name + '</span>';
    b.addEventListener('click', function () {
      sheetState.selectedTopId = c.id;
      sheetState.selectedSubId = null;
      renderSheetCats();
    });
    grid.appendChild(b);
  });
  // 小类行
  var subs = sheetState.selectedTopId ? subsOf(data, sheetState.selectedTopId) : [];
  if (subs.length > 0) {
    subRow.hidden = false;
    subRow.innerHTML = '';
    subs.forEach(function (s) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'subcat-chip' + (sheetState.selectedSubId === s.id ? ' selected' : '');
      chip.textContent = s.icon + ' ' + s.name;
      chip.addEventListener('click', function () {
        sheetState.selectedSubId = (sheetState.selectedSubId === s.id) ? null : s.id;
        renderSheetCats();
      });
      subRow.appendChild(chip);
    });
  } else {
    subRow.hidden = true;
    subRow.innerHTML = '';
  }
  renderCatDots(grid);
}

// 分类网格页码圆点：每页 12 个（3行×4列），提示可左右滑；点击圆点跳页，滚动时高亮当前页
function renderCatDots(grid) {
  var dotsBox = document.getElementById('catDots');
  if (!dotsBox) return;
  dotsBox.innerHTML = '';
  var pages = Math.max(1, Math.ceil(grid.children.length / 12));
  if (pages <= 1) return; // 一页装得下就不显示圆点
  for (var pi = 0; pi < pages; pi++) {
    (function (idx) {
      var d = document.createElement('button');
      d.type = 'button';
      d.className = 'cat-dot' + (idx === 0 ? ' on' : '');
      d.setAttribute('aria-label', '第' + (idx + 1) + '页分类');
      d.addEventListener('click', function () {
        var max = grid.scrollWidth - grid.clientWidth;
        grid.scrollTo({ left: max * idx / (pages - 1), behavior: 'smooth' });
      });
      dotsBox.appendChild(d);
    })(pi);
  }
  if (!grid._dotBound) {
    grid._dotBound = true;
    grid.addEventListener('scroll', function () {
      var max = grid.scrollWidth - grid.clientWidth;
      var nPages = Math.max(1, Math.ceil(grid.children.length / 12));
      var idx = max > 0 ? Math.round(grid.scrollLeft / max * (nPages - 1)) : 0;
      var ds = dotsBox.children;
      for (var i = 0; i < ds.length; i++) ds[i].classList.toggle('on', i === idx);
    });
  }
}

// ---------- 计算器式数字键盘：支持 ＋/－ 运算，只操作 #inputAmount 的值 ----------
// 表达式求值：只含 ＋ 和 －，从左到右依次计算（同级运算，结果与标准计算器一致）
function evalExpr(s) {
  var tokens = String(s).match(/\d+(?:\.\d+)?|[+\-]/g);
  if (!tokens || !tokens.length || !/^\d/.test(tokens[0])) return null;
  var total = parseFloat(tokens[0]);
  for (var i = 1; i < tokens.length; i += 2) {
    var op = tokens[i], num = tokens[i + 1];
    if (!op || !num) return null; // 末尾悬空运算符，表达式不完整
    total = (op === '+') ? total + parseFloat(num) : total - parseFloat(num);
  }
  return Math.round(total * 100) / 100; // 保留 2 位小数，避免浮点误差
}

var keypadFresh = false; // 「＝」结算后按数字键应重新开始输入

function initKeypad() {
  var keypad = document.getElementById('keypad');
  var input = document.getElementById('inputAmount');
  if (!keypad || !input) return;
  keypad.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('button.key') : null;
    if (!btn) return;
    var k = btn.dataset.key;
    var v = input.value || '';

    if (k === 'today') {
      // 「今天」键：一键把日期设为今天（参考 IMG_9983 的右列上键）
      var d = document.getElementById('inputDate');
      if (d) d.value = todayStr();
      return;
    }
    if (k === 'eq') {
      var r = evalExpr(v);
      if (r === null) { showToast('表达式还没写完哦，喵'); return; }
      input.value = String(r);
      keypadFresh = true;
      return;
    }
    if (k === '+' || k === '-') {
      if (!v) return; // 不能以运算符开头
      keypadFresh = false;
      if (/[+\-]$/.test(v)) { input.value = v.slice(0, -1) + k; return; } // 连续运算符：替换
      input.value = v + k;
      return;
    }
    if (k === 'back') {
      keypadFresh = false;
      input.value = v.slice(0, -1);
      return;
    }
    // 数字键和小数点：只作用于「当前数字段」（最后一个运算符之后的部分）
    if (keypadFresh) { v = ''; keypadFresh = false; }
    var oldSeg = v.replace(/^.*[+\-]/, '');
    var prefix = v.slice(0, v.length - oldSeg.length); // 运算符及之前的部分，原样保留
    var dot = oldSeg.indexOf('.');
    var decLen = dot === -1 ? 0 : oldSeg.length - dot - 1;
    var newSeg;
    if (k === '.') {
      if (dot !== -1) return; // 每段最多一个小数点
      newSeg = (oldSeg === '' ? '0' : oldSeg) + '.';
    } else {
      if (decLen >= 2) return; // 小数最多 2 位
      var intLen = dot === -1 ? oldSeg.length : dot;
      if (intLen >= 7) return; // 整数最多 7 位
      newSeg = (oldSeg === '0') ? k : oldSeg + k;
    }
    input.value = prefix + newSeg;
  });
}

(function initSheet() {
  var fab = document.getElementById('fabAdd');
  var btnCancel = document.getElementById('btnCancel');
  var btnSave = document.getElementById('btnSave');
  var mask = document.getElementById('sheetMask');
  var inputAmount = document.getElementById('inputAmount');
  var inputDate = document.getElementById('inputDate');
  var inputNote = document.getElementById('inputNote');

  if (fab) fab.addEventListener('click', function () { openSheet(null); });
  initKeypad();
  var accBtn = document.getElementById('btnSheetAcc');
  if (accBtn) accBtn.addEventListener('click', openAccPickSheet);
  var curBtn = document.getElementById('btnCurrency');
  var curRow = document.getElementById('curRow');
  if (curBtn && curRow) {
    curBtn.addEventListener('click', function () {
      if (!curRow.hidden) { curRow.hidden = true; return; } // 再点一次收起
      renderCurRow();
      curRow.hidden = false;
    });
  }
  if (btnCancel) btnCancel.addEventListener('click', closeSheet);
  if (mask) mask.addEventListener('click', closeSheet);

  document.querySelectorAll('#sheet .type-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      sheetState.currentType = btn.dataset.type;
      sheetState.selectedTopId = null;
      sheetState.selectedSubId = null;
      if (btn.dataset.type === 'transfer') { sheetState.transferFrom = null; sheetState.transferTo = null; }
      syncSheetTypeBtns();
      renderSheetCats();
      syncSheetCurUI();
    });
  });

  if (btnSave) btnSave.addEventListener('click', function () {
    var amount = evalExpr(inputAmount.value); // 支持 12+3 这类表达式，保存时自动算出结果
    if (amount === null) {
      showToast('表达式还没写完哦，喵');
      return;
    }
    if (amount <= 0) {
      showToast('金额要大于 0 哦');
      return;
    }
    // 新建转账：选转出/转入账户，不算收支、不进分类
    if (!sheetState.editingId && sheetState.currentType === 'transfer') {
      var dT = loadAll();
      var accsT = accountsOf(dT);
      if (!accsT.length) { showToast('还没有账户，先去账户页加两个吧'); return; }
      if (!sheetState.transferFrom || !sheetState.transferTo) { showToast('先选转出和转入账户'); return; }
      if (sheetState.transferFrom === sheetState.transferTo) { showToast('转出和转入不能是同一个账户'); return; }
      var recT = {
        id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        type: 'transfer',
        amount: Math.round(amount * 100) / 100,
        date: inputDate.value || todayStr(),
        note: inputNote.value.trim(),
        fromAccountId: sheetState.transferFrom,
        toAccountId: sheetState.transferTo
      };
      if (sheetState.currency && sheetState.currency !== 'CNY') recT.currency = sheetState.currency;
      dT.records.push(recT);
      var rewardT = grantReward();
      feedbackClick();
      showToast('转账已记录 🔄 余额已挪账');
      var eggT = maybeEasterEgg();
      if (eggT) setTimeout(function () { showToast('🥚 饼饼：' + eggT); }, 2200);
      flyFishReward('+1 🐟');
      if (rewardT.streak === 3 || rewardT.streak === 7 || rewardT.streak === 14 || rewardT.streak === 30 || rewardT.streak === 100) {
        setTimeout(function () { showToast('🔥 连续打卡 ' + rewardT.streak + ' 天！'); }, 2000);
      }
      saveAll(dT);
      closeSheet();
      renderFlow();
      return;
    }
    if (!sheetState.transferMode && !sheetState.selectedTopId) {
      showToast('先选个分类吧');
      return;
    }
    var categoryId = sheetState.selectedSubId || sheetState.selectedTopId;
    if (categoryId) localStorage.setItem(LASTCAT_KEY, categoryId);
    var data = loadAll();
    if (sheetState.editingId) {
      data.records.forEach(function (r) {
        if (r.id === sheetState.editingId) {
          if (!sheetState.transferMode) {
            // 转账记录不改类型和分类，只更新金额/日期/备注/币种
            r.type = sheetState.currentType;
            r.categoryId = categoryId;
          }
          r.amount = Math.round(amount * 100) / 100;
          r.date = inputDate.value || todayStr();
          r.note = inputNote.value.trim();
          if (sheetState.selectedAccountId) r.accountId = sheetState.selectedAccountId; else delete r.accountId;
          if (sheetState.currency && sheetState.currency !== 'CNY') r.currency = sheetState.currency; else delete r.currency;
        }
      });
      showToast('已更新 ✓');
    } else {
      var rec = {
        id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        type: sheetState.currentType,
        amount: Math.round(amount * 100) / 100,
        categoryId: categoryId,
        date: inputDate.value || todayStr(),
        note: inputNote.value.trim()
      };
      if (sheetState.selectedAccountId) rec.accountId = sheetState.selectedAccountId;
      if (sheetState.currency && sheetState.currency !== 'CNY') rec.currency = sheetState.currency;
      data.records.push(rec);
      // 即时反馈：+1 小鱼干 + 连续打卡 + 傲娇夸夸
      var reward = grantReward();
      feedbackClick();
      showToast(SAVE_QUIPS[Math.floor(Math.random() * SAVE_QUIPS.length)]);
      var eggText = maybeEasterEgg();
      if (eggText) {
        setTimeout(function () { showToast('🥚 饼饼：' + eggText); }, 2200);
      }
      flyFishReward('+1 🐟');
      if (reward.streak === 3 || reward.streak === 7 || reward.streak === 14 || reward.streak === 30 || reward.streak === 100) {
        setTimeout(function () {
          showToast('🔥 连续打卡 ' + reward.streak + ' 天！饼饼才不是被你感动的');
        }, 2000);
      }
    }
    saveAll(data);
    closeSheet();
    renderFlow();
  });
})();

// ---------- 分类管理页 ----------
var ICON_CHOICES = ['🍜','🍱','🛵','🍲','☕','🍰','🍢','🚌','🚇','🚕','🚗','✈️','🛍️','👕','💄','🧸','🏠','🏘️','💡','📶','🎮','🕹️','🎬','🎵','📚','🎓','📖','💊','🏥','💰','🎁','🧧','💼','📈','🧾','🐱','🐾','❤️','⭐','🎯','✂️','🏋️','🧴','📱','💻','🌸','🍺','⛽','🎒','🤝'];

function renderCatMgmt() {
  var data = loadAll();
  var wrap = document.getElementById('catMgmtList');
  if (!wrap) return;
  var html = '';
  [['expense', '支出分类'], ['income', '收入分类']].forEach(function (pair) {
    var type = pair[0];
    html += '<div class="cat-section-title">' + pair[1] + '</div><div class="cat-mgmt-card">';
    topCats(data, type).forEach(function (c) {
      var subs = subsOf(data, c.id);
      var locked = c.name === '其他';
      html += '<div class="cat-mgmt-row" data-id="' + c.id + '">' +
              '<span class="cat-mgmt-icon">' + c.icon + '</span>' +
              '<span class="cat-mgmt-name">' + c.name + '</span>' +
              (subs.length ? '<span class="cat-mgmt-subcount">' + subs.length + ' 个小类</span>' : '') +
              '<span class="cat-mgmt-ops">' +
              '<button class="cat-op" type="button" data-act="up" title="上移">↑</button>' +
              '<button class="cat-op" type="button" data-act="down" title="下移">↓</button>' +
              '<button class="cat-op" type="button" data-act="edit" title="编辑">✏️</button>' +
              (locked ? '' : '<button class="cat-op danger" type="button" data-act="del" title="删除">🗑</button>') +
              '</span></div>';
      subs.forEach(function (s) {
        html += '<div class="cat-mgmt-row sub" data-id="' + s.id + '">' +
                '<span class="cat-mgmt-icon">' + s.icon + '</span>' +
                '<span class="cat-mgmt-name">' + s.name + '</span>' +
                '<span class="cat-mgmt-ops">' +
                '<button class="cat-op" type="button" data-act="up" title="上移">↑</button>' +
                '<button class="cat-op" type="button" data-act="down" title="下移">↓</button>' +
                '<button class="cat-op" type="button" data-act="edit" title="编辑">✏️</button>' +
                '<button class="cat-op danger" type="button" data-act="del" title="删除">🗑</button>' +
                '</span></div>';
      });
    });
    html += '</div>';
  });
  wrap.innerHTML = html;

  wrap.querySelectorAll('.cat-op').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var row = btn.closest('.cat-mgmt-row');
      catAction(row.dataset.id, btn.dataset.act);
    });
  });
}

function catAction(id, act) {
  var data = loadAll();
  var c = catById(data, id);
  if (!c) return;
  var siblings = c.parentId
    ? subsOf(data, c.parentId)
    : topCats(data, c.type);
  var idx = -1;
  siblings.forEach(function (s, i) { if (s.id === id) idx = i; });

  if (act === 'up' && idx > 0) {
    var a = siblings[idx - 1];
    var tmp = a.order; a.order = c.order; c.order = tmp;
    saveAll(data); renderCatMgmt();
  } else if (act === 'down' && idx < siblings.length - 1) {
    var b = siblings[idx + 1];
    var tmp2 = b.order; b.order = c.order; c.order = tmp2;
    saveAll(data); renderCatMgmt();
  } else if (act === 'edit') {
    openCatSheet(c);
  } else if (act === 'del') {
    if (c.name === '其他') { showToast('「其他」分类不能删哦'); return; }
    // 收集要删除的分类（大类连小类一起删）
    var toDelete = [c.id];
    if (!c.parentId) {
      subsOf(data, c.id).forEach(function (s) { toDelete.push(s.id); });
    }
    var fallbackId = otherCatId(data, c.type);
    var moved = 0;
    data.records.forEach(function (r) {
      if (toDelete.indexOf(r.categoryId) >= 0) moved++;
    });
    showConfirm({
      emoji: '🙀',
      title: '确定删除「' + c.name + '」吗？',
      msg: moved > 0
        ? '它的 ' + moved + ' 笔账目会挪到「其他」，删掉就找不回来啦'
        : '删掉就找不回来啦，饼饼也帮不了你喵' }, function () {
      var d2 = loadAll();
      d2.records.forEach(function (r) {
        if (toDelete.indexOf(r.categoryId) >= 0) r.categoryId = fallbackId;
      });
      d2.categories = d2.categories.filter(function (x) {
        return toDelete.indexOf(x.id) < 0;
      });
      saveAll(d2);
      renderCatMgmt();
      showToast(moved > 0 ? '已删除，' + moved + ' 笔账目挪到「其他」了' : '已删除 🐾');
    });
  }
}

// ---------- 分类编辑 半屏表单 ----------
var catSheetState = {
  editingId: null,
  currentType: 'expense',
  selectedParentId: null,
  selectedIcon: '🐾'
};

function openCatSheet(cat, type) {
  var mask = document.getElementById('catMask');
  var sheet = document.getElementById('catSheet');
  if (cat) {
    catSheetState.editingId = cat.id;
    catSheetState.currentType = cat.type;
    catSheetState.selectedParentId = cat.parentId;
    catSheetState.selectedIcon = cat.icon;
    document.getElementById('inputCatName').value = cat.name;
  } else {
    catSheetState.editingId = null;
    catSheetState.currentType = type || 'expense';
    catSheetState.selectedParentId = null;
    catSheetState.selectedIcon = '🐾';
    document.getElementById('inputCatName').value = '';
  }
  syncCatTypeBtns();
  renderCatParentSelect();
  renderIconGrid();
  mask.classList.add('open');
  sheet.classList.add('open');
  sheet.setAttribute('aria-hidden', 'false');
}

// 是否从「记一笔」表单里打开的分类管理（关回去时要刷新分类格子）
var catSheetFromLedger = false;

function closeCatSheet() {
  document.getElementById('catMask').classList.remove('open');
  document.getElementById('catSheet').classList.remove('open');
  document.getElementById('catSheet').setAttribute('aria-hidden', 'true');
  if (document.activeElement && document.activeElement.blur) {
    document.activeElement.blur();
  }
  if (catSheetFromLedger) {
    catSheetFromLedger = false;
    renderSheetCats(); // 账目表单还开着，分类变了要立刻刷新
  }
}

function syncCatTypeBtns() {
  document.querySelectorAll('#catTypeToggle .type-btn').forEach(function (btn) {
    btn.classList.toggle('active', btn.dataset.type === catSheetState.currentType);
  });
}

function renderCatParentSelect() {
  var data = loadAll();
  var sel = document.getElementById('selectCatParent');
  if (!sel) return;
  sel.innerHTML = '';
  var optNone = document.createElement('option');
  optNone.value = '';
  optNone.textContent = '作为大类（没有上级）';
  sel.appendChild(optNone);
  topCats(data, catSheetState.currentType).forEach(function (c) {
    // 编辑时不能把自己或自己的后代设为上级（防环）
    if (catSheetState.editingId && c.id === catSheetState.editingId) return;
    var opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.icon + ' ' + c.name;
    sel.appendChild(opt);
  });
  sel.value = catSheetState.selectedParentId || '';
}

function renderIconGrid() {
  var grid = document.getElementById('iconGrid');
  if (!grid) return;
  grid.innerHTML = '';
  ICON_CHOICES.forEach(function (ic) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'icon-pick' + (catSheetState.selectedIcon === ic ? ' selected' : '');
    b.textContent = ic;
    b.addEventListener('click', function () {
      catSheetState.selectedIcon = ic;
      renderIconGrid();
    });
    grid.appendChild(b);
  });
}

// 「记一笔」表单里的「管理分类」入口：叠在表单上打开，关回去表单还在
(function initCatMgmtFromSheet() {
  var link = document.getElementById('btnCatMgmtFromSheet');
  if (!link) return;
  link.addEventListener('click', function () {
    catSheetFromLedger = true;
    openCatSheet(null, sheetState.currentType);
  });
})();

(function initCatSheet() {
  var addBtn = document.getElementById('btnCatAdd');
  var mask = document.getElementById('catMask');
  var btnCancel = document.getElementById('btnCatCancel');
  var btnSave = document.getElementById('btnCatSave');
  var nameInput = document.getElementById('inputCatName');
  var parentSel = document.getElementById('selectCatParent');

  if (addBtn) addBtn.addEventListener('click', function () { openCatSheet(null); });
  if (btnCancel) btnCancel.addEventListener('click', closeCatSheet);
  if (mask) mask.addEventListener('click', closeCatSheet);

  document.querySelectorAll('#catTypeToggle .type-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      catSheetState.currentType = btn.dataset.type;
      catSheetState.selectedParentId = null;
      syncCatTypeBtns();
      renderCatParentSelect();
    });
  });

  if (parentSel) parentSel.addEventListener('change', function () {
    catSheetState.selectedParentId = parentSel.value || null;
  });

  if (btnSave) btnSave.addEventListener('click', function () {
    var name = nameInput.value.trim();
    if (!name) {
      showToast('给分类起个名字吧');
      return;
    }
    var data = loadAll();
    var parentId = catSheetState.selectedParentId;
    // 同名检查（同类型同上级下不允许重名）
    var dup = false;
    data.categories.forEach(function (c) {
      if (c.id !== catSheetState.editingId && c.type === catSheetState.currentType &&
          c.name === name && (c.parentId || null) === (parentId || null)) dup = true;
    });
    if (dup) {
      showToast('已经有同名的分类啦');
      return;
    }
    if (catSheetState.editingId) {
      data.categories.forEach(function (c) {
        if (c.id === catSheetState.editingId) {
          c.name = name;
          c.icon = catSheetState.selectedIcon;
          c.parentId = parentId;
        }
      });
      showToast('分类已更新 ✓');
    } else {
      var maxOrder = 0;
      data.categories.forEach(function (c) {
        if (c.type === catSheetState.currentType && c.order > maxOrder) maxOrder = c.order;
      });
      data.categories.push({
        id: 'c_' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        name: name,
        icon: catSheetState.selectedIcon,
        parentId: parentId,
        type: catSheetState.currentType,
        order: maxOrder + 10
      });
      showToast('分类已添加 ✓');
    }
    saveAll(data);
    closeCatSheet();
    renderCatMgmt();
  });
})();

// ---------- M4 图表 ----------
var CHART_COLORS = ['#F5A623', '#E8834A', '#C9453A', '#8A6DBA', '#4A90D9', '#3A9A5C', '#D9A6C9', '#9C948A'];

// 图表升级状态：构成范围 / 展开的大类 / 小类排序 / 趋势年份
var donutRange = 'month';   // month | 3m | 6m | 12m | year | all
var donutOpenCat = null;    // 当前展开的大类名（null = 收起）
var donutSort = 'amount';   // amount | time
var donutSortDir = -1;      // -1 = 降序（大→小 / 新→旧），1 = 升序；再点已激活的排序按钮即翻转方向
var trendYear = null;       // 趋势图年份，null = 跟随当前年
var trendLastYear = null;   // 上次渲染的年份（控制默认滚动位置只在换年时重置）

// 账目日期 'YYYY-MM-DD' → 月份 'YYYY-MM'
function monthKeyOf(dateStr) { return dateStr.slice(0, 7); }

// 范围 → { from, to, label }；from/to 为 'YYYY-MM' 字符串（全部时 null），字典序比较即可
function chartRangeMonths(range, now) {
  var y = now.getFullYear(), m = now.getMonth();
  var thisKey = y + '-' + pad2(m + 1);
  if (range === 'month') return { from: thisKey, to: thisKey, label: '本月' };
  if (range === 'year') return { from: y + '-01', to: thisKey, label: '今年' };
  if (range === 'all') return { from: null, to: null, label: '全部' };
  var n = parseInt(range, 10);
  var d = new Date(y, m - (n - 1), 1);
  return { from: d.getFullYear() + '-' + pad2(d.getMonth() + 1), to: thisKey, label: '近' + n + '月' };
}

// 账目所属大类名（小类归到父级）
function topCatName(data, categoryId) {
  var c = catById(data, categoryId);
  if (!c) return '其他';
  if (c.parentId) {
    var p = catById(data, c.parentId);
    return p ? p.name : c.name;
  }
  return c.name;
}

function renderChart() {
  var data = loadAll();
  var empty = document.getElementById('chartEmpty');
  var body = document.getElementById('chartBody');
  if (!empty || !body) return;
  if (!data.records.length) {
    empty.hidden = false;
    body.hidden = true;
    return;
  }
  empty.hidden = true;
  body.hidden = false;

  var now = new Date();
  var rg = chartRangeMonths(donutRange, now);

  // --- 支出构成（小类归到大类，按范围筛选）---
  var byCat = {};
  var totalExp = 0;
  data.records.forEach(function (r) {
    if (r.type !== 'expense') return;
    var k = monthKeyOf(r.date);
    if (rg.from && k < rg.from) return;
    if (rg.to && k > rg.to) return;
    var name = topCatName(data, r.categoryId);
    byCat[name] = (byCat[name] || 0) + r.amount;
    totalExp += r.amount;
  });

  var items = Object.keys(byCat).map(function (k) { return { name: k, amount: byCat[k] }; });
  items.sort(function (a, b) { return b.amount - a.amount; });

  var labelEl = document.getElementById('donutLabel');
  if (labelEl) labelEl.textContent = rg.label + '支出';
  var totalEl = document.getElementById('donutTotal');
  if (totalEl) totalEl.textContent = '¥' + fmtMoney(totalExp);

  // 环形图：r=15.9155 时周长正好 100，dasharray 直接用百分比；色块可点开展开明细
  var svg = document.getElementById('donutSvg');
  if (svg) {
    var segs = '<circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--line)" stroke-width="5.5"></circle>';
    var cum = 0;
    items.forEach(function (it, i) {
      var pct = totalExp > 0 ? it.amount / totalExp * 100 : 0;
      if (pct <= 0) return;
      segs += '<circle class="donut-seg' + (donutOpenCat === it.name ? ' seg-active' : '') + '" cx="21" cy="21" r="15.9155" fill="none"'
            + ' stroke="' + CHART_COLORS[i % CHART_COLORS.length] + '" stroke-width="5.5"'
            + ' stroke-dasharray="' + pct.toFixed(2) + ' ' + (100 - pct).toFixed(2) + '"'
            + ' stroke-dashoffset="' + (25 - cum).toFixed(2) + '"'
            + ' data-cat="' + escapeHtml(it.name) + '"></circle>';
      cum += pct;
    });
    svg.innerHTML = segs;
  }

  var legend = document.getElementById('donutLegend');
  if (legend) {
    legend.innerHTML = items.map(function (it, i) {
      var pct = totalExp > 0 ? (it.amount / totalExp * 100) : 0;
      var open = donutOpenCat === it.name;
      // 展开时明细直接内联在这一行下方
      return '<div class="legend-row' + (open ? ' legend-open' : '') + '" data-cat="' + escapeHtml(it.name) + '" role="button" tabindex="0">'
           + '<span class="legend-dot" style="background:' + CHART_COLORS[i % CHART_COLORS.length] + '"></span>'
           + '<span class="legend-name">' + escapeHtml(it.name) + '</span>'
           + '<span class="legend-pct">' + pct.toFixed(1) + '%</span>'
           + '<span class="legend-amt">¥' + fmtMoney(it.amount) + '</span>'
           + '<span class="legend-caret" aria-hidden="true">' + (open ? '▾' : '▸') + '</span>'
           + '</div>'
           + (open ? donutDetailHtml(data, rg) : '');
    }).join('');
  }

  // --- 收支趋势：自然年 12 个月，横滑，默认当前月为最右列 ---
  var ty = trendYear || now.getFullYear();
  var minYear = ty;
  data.records.forEach(function (r) {
    var y = parseInt(r.date.slice(0, 4), 10);
    if (y < minYear) minYear = y;
  });
  if (ty < minYear) ty = minYear;
  if (ty > now.getFullYear()) ty = now.getFullYear();
  trendYear = ty;

  var months = [];
  for (var i = 0; i < 12; i++) {
    months.push({ key: ty + '-' + pad2(i + 1), label: (i + 1) + '月', exp: 0, inc: 0 });
  }
  data.records.forEach(function (r) {
    if (r.type === 'transfer') return; // 转账不是收支，不进趋势图
    var k = monthKeyOf(r.date);
    months.forEach(function (m) {
      if (m.key !== k) return;
      if (r.type === 'expense') m.exp += r.amount; else m.inc += r.amount;
    });
  });
  var maxVal = 1;
  months.forEach(function (m) {
    if (m.exp > maxVal) maxVal = m.exp;
    if (m.inc > maxVal) maxVal = m.inc;
  });
  var yearLabel = document.getElementById('trendYearLabel');
  if (yearLabel) yearLabel.textContent = ty + '年';
  var prevBtn = document.getElementById('trendPrev');
  var nextBtn = document.getElementById('trendNext');
  if (prevBtn) prevBtn.disabled = ty <= minYear;
  if (nextBtn) nextBtn.disabled = ty >= now.getFullYear();

  var trend = document.getElementById('trendChart');
  if (trend) {
    var isNow = ty === now.getFullYear();
    trend.innerHTML = months.map(function (m, idx) {
      var hExp = Math.max(2, Math.round(m.exp / maxVal * 80));
      var hInc = Math.max(2, Math.round(m.inc / maxVal * 80));
      var isCur = isNow && idx === now.getMonth();
      return '<div class="trend-col' + (isCur ? ' trend-col-now' : '') + '">'
           + '<div class="trend-bars">'
           + '<div class="bar bar-exp" style="height:' + hExp + 'px" title="支出 ¥' + fmtMoney(m.exp) + '"></div>'
           + '<div class="bar bar-inc" style="height:' + hInc + 'px" title="收入 ¥' + fmtMoney(m.inc) + '"></div>'
           + '</div>'
           + '<div class="trend-label">' + m.label + '</div>'
           + '</div>';
    }).join('');
    // 默认位置只在换年时重置：当年 → 当前月贴最右；历史年 → 滑到 12 月
    var sc = document.getElementById('trendScroll');
    if (sc && trendLastYear !== ty) {
      var colW = 64; // 列宽 56 + 间距 8（与 CSS 一致）
      var targetIdx = isNow ? now.getMonth() : 11;
      sc.scrollLeft = Math.max(0, (targetIdx + 1) * colW - sc.clientWidth);
      trendLastYear = ty;
    }
  }
}

// 展开大类的下钻明细 HTML：逐条列出所有关联记录（图标 + 小类名 + 备注 + 日期 + 金额），
// 紧凑行仿流水样式，支持按金额 / 按时间排序
function donutDetailHtml(data, rg) {
  if (!donutOpenCat) return '';
  var rows = [];
  data.records.forEach(function (r) {
    if (r.type !== 'expense') return;
    var k = monthKeyOf(r.date);
    if (rg.from && k < rg.from) return;
    if (rg.to && k > rg.to) return;
    if (topCatName(data, r.categoryId) !== donutOpenCat) return;
    var c = catById(data, r.categoryId);
    rows.push({
      icon: c ? c.icon : '🐾',
      name: c ? c.name : '其他',
      note: r.note || '',
      date: r.date,
      amount: r.amount
    });
  });
  var dir = donutSortDir;
  if (donutSort === 'time') {
    rows.sort(function (a, b) {
      var c = a.date < b.date ? -1 : (a.date > b.date ? 1 : 0);
      return c !== 0 ? c * dir : dir * (a.amount - b.amount);
    });
  } else {
    rows.sort(function (a, b) { return dir * (a.amount - b.amount); });
  }
  // 激活的排序按钮带方向箭头：▼ 大→小，▲ 小→大
  var arrowAmt = donutSort === 'amount' ? (donutSortDir === -1 ? ' ▼' : ' ▲') : '';
  var arrowTime = donutSort === 'time' ? (donutSortDir === -1 ? ' ▼' : ' ▲') : '';
  var html = '<div class="legend-detail"><div class="detail-head">'
    + '<span class="detail-sort">'
    + '<button type="button" class="sort-btn' + (donutSort === 'amount' ? ' active' : '') + '" data-sort="amount">按金额' + arrowAmt + '</button>'
    + '<button type="button" class="sort-btn' + (donutSort === 'time' ? ' active' : '') + '" data-sort="time">按时间' + arrowTime + '</button>'
    + '</span></div>';
  if (!rows.length) {
    html += '<div class="detail-empty">这个范围内还没有明细喵 🐾</div>';
  } else {
    html += rows.map(function (r) {
      return '<div class="dd-row">'
        + '<span class="dd-icon">' + r.icon + '</span>'
        + '<span class="dd-main"><span class="dd-name">' + escapeHtml(r.name) + '</span>'
        + (r.note ? '<span class="dd-note">' + escapeHtml(r.note) + '</span>' : '')
        + '</span>'
        + '<span class="dd-date">' + r.date.slice(5).replace('-', '/') + '</span>'
        + '<span class="dd-amt">¥' + fmtMoney(r.amount) + '</span>'
        + '</div>';
    }).join('');
  }
  html += '</div>';
  return html;
}

// 图表交互：范围 pills / 图例与色块展开 / 明细排序 / 年份切换（事件委托，只绑一次）
(function initChartEvents() {
  var rangeBox = document.getElementById('donutRange');
  if (rangeBox) {
    rangeBox.addEventListener('click', function (e) {
      var btn = e.target.closest('.range-pill');
      if (!btn) return;
      donutRange = btn.getAttribute('data-range');
      donutOpenCat = null; // 换范围时收起已展开项
      Array.prototype.forEach.call(rangeBox.querySelectorAll('.range-pill'), function (p) {
        p.classList.toggle('active', p === btn);
      });
      renderChart();
    });
  }
  function toggleCat(cat) {
    donutOpenCat = (donutOpenCat === cat) ? null : cat;
    renderChart();
  }
  var legend = document.getElementById('donutLegend');
  if (legend) {
    legend.addEventListener('click', function (e) {
      var sbtn = e.target.closest('.sort-btn');
      if (sbtn) {
        var s = sbtn.getAttribute('data-sort');
        if (donutSort === s) donutSortDir = -donutSortDir; // 再点已激活按钮：翻转方向
        else { donutSort = s; donutSortDir = -1; }         // 换排序方式：回到降序
        renderChart();
        return;
      }
      var row = e.target.closest('.legend-row');
      if (row) toggleCat(row.getAttribute('data-cat'));
    });
  }
  var svg = document.getElementById('donutSvg');
  if (svg) {
    svg.addEventListener('click', function (e) {
      var seg = e.target.closest('.donut-seg');
      if (seg) toggleCat(seg.getAttribute('data-cat'));
    });
  }
  var prev = document.getElementById('trendPrev');
  var next = document.getElementById('trendNext');
  if (prev) prev.addEventListener('click', function () {
    trendYear = (trendYear || new Date().getFullYear()) - 1;
    renderChart();
  });
  if (next) next.addEventListener('click', function () {
    trendYear = (trendYear || new Date().getFullYear()) + 1;
    renderChart();
  });
})();

// ---------- 饼饼的今日来信（每天第一次打开时的小纸条） ----------
var LETTER_KEY = 'bingji_letter_date';
var LETTERS = [
  '钱像鱼干，记下的不是数字，是被你认真花掉的每一天。',
  '才不是担心你存不存得下……只是你不记的话，我会半夜替你操心。',
  '每一笔都是脚印。慢慢走，我陪你。',
  '记账的意义不是变有钱，是知道辛苦钱去了哪儿。',
  '今天辛苦了。猫忙完一天，也要舔舔毛。',
  '钱像水一样流走，账本像网一样接住。',
  '不怕花钱，怕的是稀里糊涂地花。',
  '你的小鱼干我都数过了，每一颗都有故事。',
  '生活不只是算清楚，还要算得温柔。',
  '账本很薄，日子很长，慢慢来。',
  '少点一次外卖，我也会偷偷为你高兴。',
  '财富是一点点攒的，像猫一点点团成一个球。',
  '今天记下的，是三个月后的答案。',
  '别羡慕别人的丰盛，守好自己那一小堆。',
  '猫不问你要去哪，只是陪着；账不问你要不要开心，只是记得。',
  '赚来的每一分钱，都值得被温柔对待。',
  '省钱不是苦行，是给未来的自己一个拥抱。',
  '数字是冷的，但记下的日子是暖的。',
  '今天不用很厉害，在就已经很好。',
  '账本里有山海，也有你的日常。',
  '钱是潮水，记账是学会游泳。',
  '才不是在等你记账……是今天的鱼干不够了。',
  '最好的记账时间是昨天，其次是现在。',
  '薄薄的账本，翻开来全是人生。',
  '别急着回头，账本会替你记得。',
  '快乐不在多，在刚刚好。',
  '你把钱安排明白，钱就把命运安排明白。',
  '猫伸了个懒腰：今天也要记一点账、少一点愁。',
  '每一笔，都是对自己一个小承诺。',
  '去吧，认真生活。账本我替你守着。'
];
function todayKey() {
  var d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function letterOfDay() {
  return LETTERS[Math.floor(Date.now() / 86400000) % LETTERS.length];
}
function openLetter() {
  var nickEl = document.getElementById('letterNick');
  var body = document.getElementById('letterBody');
  var card = document.getElementById('letterCard');
  var mask = document.getElementById('letterMask');
  if (!card || !mask) return;
  nickEl.textContent = localStorage.getItem(NICK_KEY) || '记账人';
  // 按分句切开逐条淡入（.letter-line + animation-delay）：像信正在被一行行写出来
  var text = letterOfDay();
  var parts = [];
  var buf = '';
  for (var i = 0; i < text.length; i++) {
    buf += text.charAt(i);
    if ('，。；！？、'.indexOf(text.charAt(i)) !== -1) { parts.push(buf); buf = ''; }
  }
  if (buf) parts.push(buf);
  var letterHtml = '';
  for (var j = 0; j < parts.length; j++) {
    letterHtml += '<span class="letter-line" style="animation-delay:' + (j * 180) + 'ms">' + escapeHtml(parts[j]) + '</span>';
  }
  body.innerHTML = letterHtml;
  mask.classList.add('open');
  card.classList.add('open');
  card.setAttribute('aria-hidden', 'false');
}
function closeLetter() {
  var card = document.getElementById('letterCard');
  var mask = document.getElementById('letterMask');
  if (card) { card.classList.remove('open'); card.setAttribute('aria-hidden', 'true'); }
  if (mask) mask.classList.remove('open');
}
function maybeShowLetter() {
  if (window.location.hash) return; // 测试钩子不打扰
  if (localStorage.getItem(LETTER_KEY) === todayKey()) return;
  localStorage.setItem(LETTER_KEY, todayKey());
  setTimeout(openLetter, 450); // 等首屏站稳，像轻轻推门进来
}
(function initLetter() {
  var mask = document.getElementById('letterMask');
  var close = document.getElementById('btnLetterClose');
  var pen = document.getElementById('btnLetterNick');
  if (mask) mask.addEventListener('click', closeLetter);
  if (close) close.addEventListener('click', function () { feedbackClick(); closeLetter(); });
  if (pen) pen.addEventListener('click', function () {
    var cur = localStorage.getItem(NICK_KEY) || '记账人';
    var n = prompt('给饼饼的记账人起个称呼吧（最多 12 字）：', cur);
    if (n !== null && n.trim()) {
      localStorage.setItem(NICK_KEY, n.trim().slice(0, 12));
      var nickEl = document.getElementById('letterNick');
      if (nickEl) nickEl.textContent = n.trim().slice(0, 12);
      showToast('好喵，以后就这么叫你～');
    }
  });
})();

// ---------- 图标管理：自定义底栏图标 ----------
var TAB_ICONS_KEY = 'bingji_tab_icons';
var TAB_ICON_DEFAULTS = { flow: '📒', chart: '📊', budget: '🎯', me: '😺', add: '＋' };
var TAB_ICON_SLOTS = [
  { key: 'flow', name: '流水' },
  { key: 'chart', name: '图表' },
  { key: 'add', name: '记一笔' },
  { key: 'budget', name: '预算' },
  { key: 'me', name: '我的' }
];
var tabIconSel = 'flow';
// 取第一个「字素簇」：emoji 可能是多个码点拼成的（如 👨‍👩‍👧、带肤色的 👍🏽），
// 不能简单按字符切，否则会把组合 emoji 切坏。优先用 Intl.Segmenter，老浏览器回退。
function firstGrapheme(s) {
  s = (s || '').trim();
  if (!s) return '';
  if (window.Intl && typeof Intl.Segmenter === 'function') {
    try {
      var seg = new Intl.Segmenter('zh', { granularity: 'grapheme' });
      var it = seg.segment(s)[Symbol.iterator]();
      var first = it.next();
      if (!first.done && first.value) return first.value.segment;
    } catch (e) { /* 落到下面的回退 */ }
  }
  var arr = Array.from(s);
  return arr.length ? arr[0] : '';
}
function tabIcons() {
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(TAB_ICONS_KEY) || '{}'); } catch (e) { saved = {}; }
  var out = {};
  Object.keys(TAB_ICON_DEFAULTS).forEach(function (k) { out[k] = saved[k] || TAB_ICON_DEFAULTS[k]; });
  return out;
}
function applyTabIcons() {
  var ic = tabIcons();
  var map = { 'page-flow': 'flow', 'page-chart': 'chart', 'page-budget': 'budget', 'page-me': 'me' };
  document.querySelectorAll('.tab').forEach(function (t) {
    var k = map[t.getAttribute('data-page')];
    var el = t.querySelector('.tab-icon');
    if (k && el) el.textContent = ic[k];
  });
  var addEl = document.getElementById('tabIconAdd');
  if (addEl) addEl.textContent = ic.add;
}
function renderTabIconSheet() {
  var ic = tabIcons();
  var list = document.getElementById('tabSlotList');
  if (list) {
    list.innerHTML = TAB_ICON_SLOTS.map(function (s) {
      return '<button type="button" class="tab-slot' + (s.key === tabIconSel ? ' selected' : '') + '" data-slot="' + s.key + '">' +
        '<span class="slot-ic">' + ic[s.key] + '</span><span class="slot-name">' + s.name + '</span></button>';
    }).join('');
  }
}
function openTabIconSheet() {
  tabIconSel = 'flow';
  renderTabIconSheet();
  openSimple('tabIconSheet', 'tabIconMask');
}
(function initTabIconSheet() {
  var mask = document.getElementById('tabIconMask');
  var cancel = document.getElementById('btnTabIconCancel');
  if (mask) mask.addEventListener('click', function () { closeSimple('tabIconSheet', 'tabIconMask'); });
  if (cancel) cancel.addEventListener('click', function () { closeSimple('tabIconSheet', 'tabIconMask'); });
  var list = document.getElementById('tabSlotList');
  if (list) list.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.tab-slot') : null;
    if (!b) return;
    tabIconSel = b.getAttribute('data-slot');
    renderTabIconSheet();
    feedbackClick();
  });
  // 键盘自定义：像改昵称那样，直接打字输入任意 emoji
  var customInput = document.getElementById('tabIconCustomInput');
  var customBtn = document.getElementById('btnTabIconCustom');
  function applyCustomIcon() {
    if (!customInput) return;
    var g = firstGrapheme(customInput.value);
    if (!g) { showToast('先输入一个 emoji 喵～'); return; }
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(TAB_ICONS_KEY) || '{}'); } catch (err) { saved = {}; }
    saved[tabIconSel] = g;
    localStorage.setItem(TAB_ICONS_KEY, JSON.stringify(saved));
    applyTabIcons();
    renderTabIconSheet();
    customInput.value = '';
    showToast('换好啦，这个图标就归它了～');
    feedbackClick();
  }
  if (customBtn) customBtn.addEventListener('click', applyCustomIcon);
  if (customInput) {
    customInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); applyCustomIcon(); }
    });
    // 手机上键盘会弹起遮住底部表单：只滚表单自己内部，绝不用 scrollIntoView
    // （scrollIntoView 会连带滚动背后的页面，导致关表单后我的页停在半截）
    var sheetEl = document.getElementById('tabIconSheet');
    customInput.addEventListener('focus', function () {
      setTimeout(function () {
        if (sheetEl) sheetEl.scrollTop = sheetEl.scrollHeight;
      }, 300);
    });
  }
})();

// ---------- 首次渲染 + 测试钩子 ----------
syncAccountTab();
applyDecor();
renderFlow();
applyTabIcons();
maybeShowLetter();

(function testHooks() {
  var hash = window.location.hash;
  if (hash === '#measure') {
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); renderFlow(); }
    setTimeout(function () {
      var app = document.querySelector('.app').getBoundingClientRect();
      var tb = document.querySelector('.tabbar').getBoundingClientRect();
      var out = {
        inner: window.innerWidth,
        innerH: window.innerHeight,
        docH: document.documentElement.clientHeight,
        appH: Math.round(document.querySelector('.app').getBoundingClientRect().height),
        tabTop: Math.round(document.querySelector('.tabbar').getBoundingClientRect().top),
        scrollW: document.documentElement.scrollWidth,
        bodyW: Math.round(document.body.getBoundingClientRect().width),
        appW: Math.round(app.width), appL: Math.round(app.left),
        tabbarW: Math.round(tb.width),
        tabs: Array.prototype.map.call(document.querySelectorAll('.tab'), function (t) { return Math.round(t.getBoundingClientRect().width); })
      };
      var pre = document.createElement('pre');
      pre.id = 'measureOut';
      pre.textContent = 'MEASURE:' + JSON.stringify(out);
      document.body.appendChild(pre);
    }, 300);
  } else if (hash === '#demo') {
    if (!demoOn()) {
      localStorage.setItem(DEMO_KEY, '1');
      syncDemoUI();
      renderFlow();
    }
  } else if (hash === '#add') {
    openSheet(null);
  } else if (hash === '#cat') {
    showPage('page-cat');
    renderCatMgmt();
  } else if (hash === '#me') {
    showPage('page-me');
  } else if (hash === '#avatar') {
    // 测试钩子：打开头像选择面板，并把层叠/可点性诊断写进 DOM 供 --dump-dom 核查
    showPage('page-me');
    renderMe();
    openAvatarSheet();
    setTimeout(function () {
      var sheet = document.getElementById('avatarSheet');
      var mask = document.getElementById('avatarMask');
      var grid = document.getElementById('avatarGrid');
      var opts = grid ? grid.querySelectorAll('.avatar-opt') : [];
      function cs(el, p) { return el ? getComputedStyle(el)[p] : 'n/a'; }
      var sr = sheet ? sheet.getBoundingClientRect() : null;
      var out = {
        sheetOpen: sheet ? sheet.classList.contains('open') : false,
        maskOpen: mask ? mask.classList.contains('open') : false,
        optCount: opts.length,
        sheetVis: cs(sheet, 'visibility'),
        sheetPE: cs(sheet, 'pointerEvents'),
        sheetZ: cs(sheet, 'zIndex'),
        sheetTransform: cs(sheet, 'transform'),
        maskPE: cs(mask, 'pointerEvents'),
        maskZ: cs(mask, 'zIndex'),
        sheetRect: sr ? { left: Math.round(sr.left), top: Math.round(sr.top), w: Math.round(sr.width), bottom: Math.round(sr.bottom), h: Math.round(sr.height) } : null,
        innerH: window.innerHeight,
        pos: cs(sheet, 'position'),
        cssLeft: cs(sheet, 'left'),
        cssWidth: cs(sheet, 'width'),
        ml: cs(sheet, 'marginLeft'),
        parent: sheet.parentElement ? (sheet.parentElement.id || sheet.parentElement.className) : null,
        parentRect: (function () { var p = sheet.parentElement; if (!p) return null; var r = p.getBoundingClientRect(); return { left: Math.round(r.left), w: Math.round(r.width) }; })(),
        offsetParent: sheet.offsetParent ? (sheet.offsetParent.id || sheet.offsetParent.tagName) : null,
        anim: cs(sheet, 'animationName') + '/' + cs(sheet.parentElement, 'animationName'),
        innerW: window.innerWidth,
        clientW: document.documentElement.clientWidth,
        vvW: window.visualViewport ? Math.round(window.visualViewport.width) : null,
        bodyRect: (function () { var r = document.body.getBoundingClientRect(); return { left: Math.round(r.left), w: Math.round(r.width) }; })(),
        appML: cs(document.getElementById('app') || document.querySelector('.app'), 'marginLeft'),
        bodyML: cs(document.body, 'marginLeft') + '/' + cs(document.body, 'paddingLeft'),
        hitOpt: (function () { if (!opts[0]) return null; var r = opts[0].getBoundingClientRect(); var el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); var b = el && el.closest ? el.closest('button') : null; return el ? (el.tagName + '#' + (el.id || '') + '.' + (typeof el.className === 'string' ? el.className : '') + '=>btn:' + (b ? (b.id || b.className) : 'none')) : 'null'; })(),
        hitCancel: (function () { var c = document.getElementById('btnAvatarCancel'); if (!c) return null; var r = c.getBoundingClientRect(); var el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); var b = el && el.closest ? el.closest('button') : null; return el ? (el.tagName + '#' + (el.id || '') + '=>btn:' + (b ? (b.id || b.className) : 'none')) : 'null'; })()
      };
      var pre = document.createElement('pre');
      pre.id = 'avatarDiag';
      pre.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99;background:#fff;color:#000;font-size:11px;margin:0;padding:4px;white-space:pre-wrap;word-break:break-all;';
      pre.textContent = 'AVATARDIAG:' + JSON.stringify(out);
      document.body.appendChild(pre);
    }, 350);
  } else if (hash === '#avatartap') {
    // 行为回归测试：真实点击头像弹层全链路（打开→选头像→取消），断言状态变化
    // 2026-12-15 教训：IIFE 漏了 () 从未执行、监听器没绑上，命中测试诊断抓不到，只有真实点击能抓到
    try {
      var origAvatar = localStorage.getItem(AVATAR_KEY);
      showPage('page-me');
      renderMe();
      var results = {};
      document.getElementById('btnAvatarPick').click();
      results.openOk = document.getElementById('avatarSheet').classList.contains('open');
      var cur = avatarIcon();
      var target = null;
      var allOpts = document.querySelectorAll('#avatarGrid .avatar-opt');
      for (var i = 0; i < allOpts.length; i++) {
        if (allOpts[i].getAttribute('data-avatar') !== cur) { target = allOpts[i]; break; }
      }
      if (!target) throw new Error('no alternative option');
      target.click();
      results.pickOk = localStorage.getItem(AVATAR_KEY) === target.getAttribute('data-avatar');
      results.closeOk = !document.getElementById('avatarSheet').classList.contains('open');
      document.getElementById('btnAvatarPick').click();
      document.getElementById('btnAvatarCancel').click();
      results.cancelOk = !document.getElementById('avatarSheet').classList.contains('open')
        && localStorage.getItem(AVATAR_KEY) === target.getAttribute('data-avatar');
      // 恢复现场，测试不污染真实数据
      if (origAvatar === null) localStorage.removeItem(AVATAR_KEY); else localStorage.setItem(AVATAR_KEY, origAvatar);
      closeSimple('avatarSheet', 'avatarMask');
      renderMe();
      results.restoreOk = localStorage.getItem(AVATAR_KEY) === origAvatar;
      var allPass = results.openOk && results.pickOk && results.closeOk && results.cancelOk && results.restoreOk;
      var div = document.createElement('div');
      div.id = 'avatartapResult';
      div.textContent = 'AVATARTAP ' + (allPass ? 'ALL PASS' : 'FAIL') + ' ' + JSON.stringify(results);
      document.body.appendChild(div);
    } catch (err) {
      var div2 = document.createElement('div');
      div2.id = 'avatartapResult';
      div2.textContent = 'AVATARTAP ERROR ' + err.message;
      document.body.appendChild(div2);
    }
  } else if (hash === '#light' || hash === '#dark') {
    localStorage.setItem(THEME_KEY, hash.slice(1));
    applyTheme();
  } else if (hash === '#smoke') {
    // 冒烟测试：模拟记一笔 → 奖励 → 我的页链路，结果写入 DOM 供 --dump-dom 检查
    try {
      var sd = loadLedger();
      sd.records.push({
        id: 'smoke-' + Date.now(),
        type: 'expense',
        amount: 9.9,
        categoryId: 'c_food_takeout',
        date: todayStr(),
        note: '冒烟测试'
      });
      saveLedger(sd);
      var rw = grantReward();
      showPage('page-me');
      var fishOk = getFish() === rw.fish && rw.fish >= 1;
      var streakOk = streakDays() === rw.streak && rw.streak >= 1;
      var meHtml = document.getElementById('meCard') ? document.getElementById('meCard').innerHTML : '';
      var renderOk = meHtml.indexOf('🐟 ' + rw.fish) !== -1 && meHtml.indexOf('📒 ' + sd.records.length) !== -1;
      var lastCatOk = localStorage.getItem(LASTCAT_KEY) === null; // 未记账时不应预选写入
      var div = document.createElement('div');
      div.id = 'smokeResult';
      div.textContent = 'SMOKE fish=' + rw.fish + ' fishOk=' + fishOk + ' streak=' + rw.streak + ' streakOk=' + streakOk + ' renderOk=' + renderOk + ' records=' + sd.records.length;
      document.body.appendChild(div);
    } catch (err) {
      var div2 = document.createElement('div');
      div2.id = 'smokeResult';
      div2.textContent = 'SMOKE ERROR ' + err.message;
      document.body.appendChild(div2);
    }
  } else if (hash === '#budget') {
    openBudgetSheet();
  } else if (hash === '#budgetcatsheet') {
    // 测试钩子：演示数据 + 打开「餐饮」大类预算表单
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-budget');
    renderBudget();
    openBudgetSheet('c_food');
  } else if (hash === '#budgetpage') {
    // 测试钩子：演示数据 + 总预算 3000 + 三个大类预算，看预算页
    localStorage.setItem(BUDGET_KEY, '3000');
    localStorage.setItem(BUDGET_CAT_KEY, JSON.stringify({ c_food: 800, c_transport: 300, c_shopping: 600 }));
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-budget');
    renderBudget();
  } else if (hash === '#budgetauto') {
    // 测试钩子：演示数据 + 只设大类预算、不设总预算 → 预算页总额应自动取大类合计
    localStorage.removeItem(BUDGET_KEY);
    localStorage.setItem(BUDGET_CAT_KEY, JSON.stringify({ c_food: 800, c_transport: 300, c_shopping: 600 }));
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-budget');
    renderBudget();
  } else if (hash === '#budgetwarn') {
    // 测试钩子：总预算 1000 < 大类合计 1700，验证超预算软提醒条
    localStorage.setItem(BUDGET_KEY, '1000');
    localStorage.setItem(BUDGET_CAT_KEY, JSON.stringify({ c_food: 800, c_transport: 300, c_shopping: 600 }));
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-budget');
    renderBudget();
  } else if (hash === '#tabacc') {
    // 测试钩子：开启账户功能 + 演示数据 + 流水页，验证图标式 tabbar
    if (!accountOn()) localStorage.setItem(ACCOUNT_ON_KEY, '1');
    syncAccountTab();
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-flow');
    renderFlow();
  } else if (hash === '#meacc') {
    // 测试钩子：开启账户功能 + 演示数据 + 我的页，验证行内「添加账户」小按钮
    if (!accountOn()) localStorage.setItem(ACCOUNT_ON_KEY, '1');
    syncAccountTab();
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-me');
    renderMe();
  } else if (hash === '#backup') {
    openBackupSheet();
  } else if (hash === '#about') {
    openAboutSheet();
  } else if (hash === '#flowbudget') {
    // 测试钩子：演示数据 + 预设预算 3000，看预算进度条
    localStorage.setItem(BUDGET_KEY, '3000');
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-flow');
    renderFlow();
  } else if (hash === '#chart' || hash === '#chartdemo') {
    if (hash === '#chartdemo' && !demoOn()) {
      localStorage.setItem(DEMO_KEY, '1');
      syncDemoUI();
      renderFlow();
    }
    showPage('page-chart');
    renderChart();
  } else if (hash === '#chartdetail') {
    // 测试钩子：演示数据 + 近6月范围 + 展开第一个大类的下钻明细
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); renderFlow(); }
    showPage('page-chart');
    donutRange = '6m';
    Array.prototype.forEach.call(document.querySelectorAll('#donutRange .range-pill'), function (p) {
      p.classList.toggle('active', p.getAttribute('data-range') === '6m');
    });
    renderChart();
    var firstSeg = document.querySelector('#donutSvg .donut-seg');
    if (firstSeg) { donutOpenCat = firstSeg.getAttribute('data-cat'); renderChart(); }
  } else if (hash === '#chart6m') {
    // 测试钩子：演示数据 + 近6月范围（不展开明细）
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); renderFlow(); }
    showPage('page-chart');
    donutRange = '6m';
    Array.prototype.forEach.call(document.querySelectorAll('#donutRange .range-pill'), function (p) {
      p.classList.toggle('active', p.getAttribute('data-range') === '6m');
    });
    renderChart();
  } else if (hash === '#chartyear') {
    // 测试钩子：演示数据 + 趋势图切到上一年
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); renderFlow(); }
    showPage('page-chart');
    trendYear = new Date().getFullYear() - 1;
    renderChart();
    var ts = document.getElementById('trendScroll');
    if (ts && ts.scrollIntoView) ts.scrollIntoView({ block: 'center' });
  } else if (hash === '#account' || hash === '#accsheet' || hash === '#accpick' || hash === '#asset') {
    // 测试钩子：开启账户功能 + 演示数据 + 预置三个账户（带初始余额）
    if (!accountOn()) localStorage.setItem(ACCOUNT_ON_KEY, '1');
    syncAccountTab();
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    var dA = loadAll();
    if (!Array.isArray(dA.accounts) || !dA.accounts.length) {
      dA.accounts = [
        { id: 'acc-1', name: '工资卡', icon: '🏦', opening: 5000 },
        { id: 'acc-2', name: '微信', icon: '📱', opening: 268.5 },
        { id: 'acc-3', name: '支付宝', icon: '💰', opening: 120 }
      ];
      dA.records.forEach(function (r, i) {
        if (i % 3 === 0) r.accountId = 'acc-1';
        else if (i % 3 === 1) r.accountId = 'acc-2';
      });
      // 演示转账 + 外币记录：验证 🔄 行渲染、只读编辑弹层、币种符号显示
      dA.records.push({
        id: 'demo-transfer-1',
        type: 'transfer',
        amount: 200,
        date: todayStr(),
        note: '示例：微信转支付宝',
        fromAccountId: 'acc-2',
        toAccountId: 'acc-3'
      });
      dA.records.push({
        id: 'demo-hkd-1',
        type: 'expense',
        amount: 88,
        categoryId: 'c_food_takeout',
        date: todayStr(),
        note: '示例：港币餐费',
        currency: 'HKD',
        accountId: 'acc-2'
      });
      saveAll(dA);
    }
    if (hash === '#account' || hash === '#asset') {
      showPage('page-account');
      renderAccount();
    } else if (hash === '#accsheet') {
      showPage('page-account');
      renderAccount();
      openAccSheet(null);
    } else {
      showPage('page-flow');
      renderFlow();
      openSheet(null);
      openAccPickSheet();
    }
  } else if (hash === '#pull') {
    // 测试钩子：演示数据 + 流水页 + 直接触发一次刷新动画（看指示器样式）
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); renderFlow(); }
    showPage('page-flow');
    renderFlow();
    pullDoRefresh();
  } else if (hash === '#egg') {
    // 测试钩子：预置几条彩蛋 + 打开彩蛋回顾
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); renderFlow(); }
    localStorage.setItem(EGG_KEY, JSON.stringify([
      { date: todayStr(), text: '今天记账格外顺利呢 🍀' },
      { date: '2026-12-12', text: '饼饼觉得你很棒哦，才不是夸奖' },
      { date: '2026-12-11', text: '小鱼干在向你招手～' }
    ]));
    showPage('page-me');
    renderMe();
    openEggSheet();
  } else if (hash === '#sound') {
    // 测试钩子：演示数据 + 开启音效 + 触发一次记账反馈（验证不报错）
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); renderFlow(); }
    localStorage.removeItem(SOUND_ON_KEY);
    showPage('page-me');
    renderMe();
    feedbackClick();
  } else if (hash === '#shop') {
    // 测试钩子：演示数据 + 预置 100 小鱼干 + 打开商店表单
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); renderFlow(); }
    localStorage.setItem(FISH_KEY, '100');
    showPage('page-me');
    renderMe();
    openShopSheet();
  } else if (hash === '#shopstar') {
    // 测试钩子：演示数据 + 预置鱼干 + 购买并装备星空背景，看全局背景效果
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); renderFlow(); }
    localStorage.setItem(FISH_KEY, '100');
    var sS = shopState();
    if (sS.owned.indexOf('bg_star') === -1) sS.owned.push('bg_star');
    sS.equipped.background = 'bg_star';
    saveShop(sS);
    applyDecor();
    showPage('page-me');
    renderMe();
  } else if (hash === '#flowbot') {
    // 测试钩子：演示数据 + 流水页；把底部留白度量写进 fixed 小窗
    // （headless 截图滚到底部会拍到未合成帧，改用数字验证：最后一笔底边 vs 文档高/tabbar 高）
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-flow');
    renderFlow();
    setTimeout(function () {
      var rows = document.querySelectorAll('#page-flow .rec-row');
      var last = rows.length ? rows[rows.length - 1].getBoundingClientRect() : null;
      var tb = document.querySelector('.tabbar').getBoundingClientRect();
      var m = {
        docH: document.documentElement.scrollHeight,
        innerH: window.innerHeight,
        rowCount: rows.length,
        lastRecBottomDoc: last ? Math.round(last.bottom + window.scrollY) : null,
        tabbarTop: Math.round(tb.top),
        tabbarH: Math.round(tb.height)
      };
      var pre = document.createElement('pre');
      pre.style.cssText = 'position:fixed;top:0;left:0;z-index:99;background:#fff;color:#000;font-size:11px;margin:0;padding:4px;white-space:pre-wrap;word-break:break-all;right:0;';
      pre.textContent = 'FLOWDIAG:' + JSON.stringify(m);
      document.body.appendChild(pre);
    }, 300);
  } else if (hash === '#confirm') {
    // 测试钩子：演示数据 + 流水页 + 弹出删除二次确认弹窗
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-flow');
    renderFlow();
    showConfirm({
      emoji: '🙀',
      title: '确定删除这笔账吗？',
      msg: '餐饮 · 外卖，删掉就找不回来啦，饼饼也帮不了你喵' }, function () {});
  } else if (hash === '#swipe') {
    // 测试钩子：演示数据 + 流水页 + 第一行展开左滑删除区
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-flow');
    renderFlow();
    var first = document.querySelector('.rec-swipe');
    if (first) {
      first._open = true;
      first.classList.add('open');
      var row = first.querySelector('.rec-row');
      if (row) row.style.transform = 'translateX(-' + SWIPE_ZONE_W + 'px)';
      activeSwipe = first;
    }
  } else if (hash === '#letter') {
    // 测试钩子：强制打开今日来信弹窗（截图自检用）
    openLetter();
  } else if (hash === '#tabicons') {
    // 测试钩子：演示数据 + 我的页 + 图标管理面板
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-me');
    renderMe();
    openTabIconSheet();
  } else if (hash === '#dbg') {
    // 临时调试：把布局度量写进页面，配合 --dump-dom 排查右缘裁切
    if (!demoOn()) { localStorage.setItem(DEMO_KEY, '1'); syncDemoUI(); }
    showPage('page-chart');
    renderChart();
    var m = {
      innerWidth: window.innerWidth,
      dpr: window.devicePixelRatio,
      docScrollW: document.documentElement.scrollWidth,
      docClientW: document.documentElement.clientWidth,
      appRect: (function () { var r = document.querySelector('.app').getBoundingClientRect(); return [r.left, r.width]; })(),
      topbar: (function () { var t = document.querySelector('.topbar'); return [t.scrollWidth, t.clientWidth]; })(),
      flipcal: (function () { var f = document.querySelector('.flip-cal'); if (!f) return null; var r = f.getBoundingClientRect(); return [r.left, r.right, r.width]; })(),
      pages: (function () { var p = document.querySelector('.pages'); return [p.scrollWidth, p.clientWidth]; })(),
      topbarKids: Array.prototype.map.call(document.querySelector('.topbar').children, function (k) { var r = k.getBoundingClientRect(); return [k.className || k.tagName, Math.round(r.left), Math.round(r.right)]; })
    };
    var pre = document.createElement('pre');
    pre.id = 'dbgout';
    pre.textContent = JSON.stringify(m);
    document.body.appendChild(pre);
  }
})();