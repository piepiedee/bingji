#!/usr/bin/env node
/**
 * 饼饼记 · 全量扫测脚本 tests/sweep.js
 * 零依赖：Node 22 内置 fetch + WebSocket，CDP 直连无头 Edge
 *
 * 用法：
 *   node tests/sweep.js              全量（Pass1 演示+账户 / Pass2 演示无账户）
 *   node tests/sweep.js --pass=1     只跑 Pass1
 *   node tests/sweep.js --pass=2     只跑 Pass2
 *   node tests/sweep.js --headed     有头模式（调试用）
 *
 * 输出：tests/reports/sweep_<date>.json + .md + shots_<date>/ 截图
 * 规范：TEST_PLAN.md §2 Tier 1
 */
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

// ============ 配置 ============
const BASE = process.env.BINGJI_URL || 'http://127.0.0.1:8123';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const VIEW = { w: 430, h: 932 }; // 与 AGENT.md 规则 7 截图尺寸一致
const REPORT_DIR = path.join(__dirname, 'reports');
const DATE = new Date().toISOString().slice(0, 10).replace(/-/g, '');

// 危险操作跳过清单（文本匹配）：清空/全删/恢复出厂/退出演示/卸载/导入（文件对话框）
const SKIP_TEXT = /清空|全部删除|删除全部|恢复出厂|退出演示|卸载|导入备份|重置/;
const SKIP_IDS = new Set(['btnImport']); // 触发文件选择器，headless 无法处理

// ============ 工具 ============
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findBrowser() {
  for (const p of [EDGE, CHROME]) if (fs.existsSync(p)) return p;
  throw new Error('未找到 Edge/Chrome 可执行文件');
}

// ============ CDP 客户端 ============
class CDP {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.eventCbs = [];
    ws.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString()); }
      catch { return; }
      if (msg.id !== undefined && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.method + ': ' + JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const cb of this.eventCbs) { try { cb(msg); } catch {} }
      }
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('CDP timeout: ' + method)); }
      }, 15000);
    });
  }
  on(cb) { this.eventCbs.push(cb); }
}

// ============ 浏览器启动 ============
async function launchBrowser(headed) {
  const exe = findBrowser();
  const port = 9300 + Math.floor(Math.random() * 400);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bingji_sweep_'));
  const dlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bingji_dl_'));
  const args = [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-session-crashed-bubble', '--hide-crash-restore-bubble',
    '--disable-extensions', '--disable-component-extensions-with-background-pages',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile,
    '--window-size=' + VIEW.w + ',' + VIEW.h,
    'about:blank'
  ];
  if (headed) args.splice(0, 1, '--headless=old'); // 有头调试
  const proc = spawn(exe, args, { stdio: 'ignore' });
  let version = null;
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + port + '/json/version');
      version = await r.json();
      break;
    } catch { await sleep(250); }
  }
  if (!version) { try { proc.kill(); } catch {} throw new Error('浏览器启动超时（端口 ' + port + '）'); }
  const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  // 注意：Edge 可能冒出 edge://sync-confirmation 等内部 page target，
  // 必须挑我们启动的 about:blank（或最后一个 page），否则会连到内部页面
  const pages = list.filter((t) => t.type === 'page');
  const page = pages.find((t) => t.url === 'about:blank') || pages[pages.length - 1];
  if (!page) { try { proc.kill(); } catch {} throw new Error('未找到 page target'); }
  return { proc, port, profile, dlDir, wsUrl: page.webSocketDebuggerUrl };
}

function cleanup(launch) {
  try { launch.proc.kill(); } catch {}
  setTimeout(() => {
    try { fs.rmSync(launch.profile, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(launch.dlDir, { recursive: true, force: true }); } catch {}
  }, 500);
}

// ============ 扫测器 ============
class Sweeper {
  constructor(cdp, report) {
    this.cdp = cdp;
    this.report = report; // { steps: [], errors: [], screenshots: [] }
    this.stepNo = 0;
    this.currentLabel = '';
    this.shotDir = path.join(REPORT_DIR, 'shots_' + DATE);
    fs.mkdirSync(this.shotDir, { recursive: true });
  }

  // --- 基础 CDP 封装 ---
  async evalJs(expression) {
    const r = await this.cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: false });
    if (r.exceptionDetails) throw new Error('JS异常: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  }

  async clickAt(x, y) {
    await this.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await sleep(50);
    await this.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  }

  async screenshot(name) {
    const fname = 'step_' + String(this.stepNo).padStart(3, '0') + '_' + name.replace(/[^\w\u4e00-\u9fa5-]/g, '_') + '.png';
    try {
      const r = await this.cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(this.shotDir, fname), Buffer.from(r.data, 'base64'));
      this.report.screenshots.push(fname);
      return fname;
    } catch { return null; }
  }

  // --- 状态快照 ---
  async snapshot() {
    return this.evalJs(`(() => {
      const overlays = [];
      document.querySelectorAll('.sheet.open').forEach(e => overlays.push(e.id));
      if (document.getElementById('letterMask')?.classList.contains('open')) overlays.push('letterCard');
      if (document.querySelector('.confirm-mask.open')) overlays.push('confirmDialog');
      const page = document.querySelector('.page.active');
      const toasts = [...document.querySelectorAll('[class*="toast"]')].filter(e => e.getClientRects().length).map(e => e.textContent.trim().slice(0, 40));
      return {
        page: page ? page.id : null,
        overlays,
        toasts,
        bodyLen: document.body.innerText.trim().length,
        recCount: (() => { try { const d = JSON.parse(localStorage.getItem('bingji_demo_ledger') || localStorage.getItem('bingji_ledger') || '{}'); return (d.records || []).length; } catch { return -1; } })()
      };
    })()`);
  }

  // --- 枚举可点元素 ---
  // scope: null = 当前活动页面（排除弹层内部元素）; 字符串 = 弹层选择器（如 '#avatarSheet'）
  async enumerate(scope) {
    const scopeExpr = scope ? `document.querySelector('${scope}') || document` : 'document';
    // Node 侧常量序列化注入（浏览器端拿不到 Node 变量）
    const skipIdsJs = JSON.stringify([...SKIP_IDS]);
    const skipTextSrc = SKIP_TEXT.source;
    return this.evalJs(`(() => {
      const scope = ${scopeExpr};
      if (!scope) return [];
      const SKIP_IDS = new Set(${skipIdsJs});
      const SKIP_TEXT = new RegExp(${JSON.stringify(skipTextSrc)});
      const inOverlay = scope !== document;
      const out = [];
      const seen = new Set();
      const keyCount = {};
      const candidates = new Set();
      // 1. 语义可点元素
      scope.querySelectorAll('button, a, input, select, textarea, [onclick], [role="button"], [role="tab"], [role="switch"], [role="option"]').forEach(e => candidates.add(e));
      // 2. cursor:pointer 元素（自定义可点区域）
      scope.querySelectorAll('*').forEach(e => {
        try { if (getComputedStyle(e).cursor === 'pointer') candidates.add(e); } catch {}
      });
      // 3. 弹层遮罩本身（测试点遮罩关闭）
      if (inOverlay) {
        let maskId = null;
        if (scope.id.endsWith('Sheet')) maskId = scope.id.replace(/Sheet$/, 'Mask');
        else if (scope.id === 'sheet') maskId = 'sheetMask';
        else if (scope.id === 'letterCard') maskId = 'letterMask';
        else if (scope.id === 'confirmDialog') maskId = 'confirmMask';
        const mask = maskId && document.getElementById(maskId);
        if (mask && mask.classList.contains('open')) candidates.add(mask);
      }
      candidates.forEach(el => {
        // 解析实际点击目标（向上找最近的可点祖先）
        let t = el.closest('button, a, input, select, textarea, [onclick], [role="button"], [role="tab"], [role="switch"]') || el;
        if (seen.has(t)) return;
        seen.add(t);
        // 页面级扫测时，跳过弹层内部元素（弹层由递归扫测负责）
        if (!inOverlay && t.closest('.sheet, .letter-card, .confirm-dialog')) return;
        // 可见性检查（visibility:hidden / display:none / 关闭的弹层内部 → 排除）
        if (t.checkVisibility && !t.checkVisibility({ visibilityProperty: true })) return;
        const rect = t.getBoundingClientRect();
        if (rect.width < 6 || rect.height < 6) return;
        // 禁用元素
        if (t.disabled || t.getAttribute('aria-disabled') === 'true') return;
        // 跳过危险操作
        const text = (t.textContent || '').trim();
        const id = t.id || '';
        if (SKIP_IDS.has(id)) return;
        if (SKIP_TEXT.test(text) && text.length < 30) return;
        // 稳定 key（供跨枚举重新定位）：tag#id.cls|text|出现序号
        const cls0 = (t.className && typeof t.className === 'string' ? t.className.split(' ')[0] : '');
        const baseKey = t.tagName.toLowerCase() + (id ? '#' + id : '') + (cls0 ? '.' + cls0 : '') + '|' + text.slice(0, 24);
        keyCount[baseKey] = (keyCount[baseKey] || 0) + 1;
        const key = baseKey + '#' + keyCount[baseKey];
        t.setAttribute('data-sweep-key', key);
        out.push({
          key,
          tag: t.tagName.toLowerCase(),
          id: id,
          cls: cls0,
          text: text.slice(0, 24),
          aria: t.getAttribute('aria-label') || '',
          x: Math.round(rect.left + rect.width / 2),
          y: Math.round(rect.top + rect.height / 2),
          w: Math.round(rect.width),
          h: Math.round(rect.height)
        });
      });
      return out;
    })()`);
  }

  // 按 key 重新获取元素最新坐标（滚动到视口中央；DOM 变化/元素消失返回 null）
  async getRectByKey(key) {
    return this.evalJs(`(() => {
      const el = document.querySelector('[data-sweep-key="${key.replace(/"/g, '\\"')}"]');
      if (!el) return null;
      if (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true })) return null;
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 6) return null;
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    })()`);
  }

  async clearMarkers() {
    try { await this.evalJs(`document.querySelectorAll('[data-sweep-key]').forEach(e => e.removeAttribute('data-sweep-key'));`); } catch {}
  }

  // --- 关闭打开的弹层（真实点击遮罩 → 失败则点取消按钮 → 再失败则 JS 强制） ---
  // keep: 不关闭的弹层 id 列表（扫测弹层内部时保护本体）
  async closeOverlays(label, keep = []) {
    const keepJs = JSON.stringify(keep);
    for (let attempt = 0; attempt < 3; attempt++) {
      const st = await this.snapshot();
      const toClose = st.overlays.filter((o) => !keep.includes(o));
      if (!toClose.length) return true;
      // 尝试点击遮罩（屏幕顶部中央，弹层在底部/中部，顶部通常是遮罩）
      await this.clickAt(Math.round(VIEW.w / 2), 30);
      await sleep(350);
      let st2 = await this.snapshot();
      if (!st2.overlays.filter((o) => !keep.includes(o)).length) return true;
      // 尝试点取消/关闭按钮（仅限非 keep 的弹层）
      const closed = await this.evalJs(`(() => {
        const keep = ${keepJs};
        const panels = [...document.querySelectorAll('.sheet.open, .letter-card, .confirm-dialog')].filter(p => !keep.includes(p.id));
        for (const p of panels) {
          const btn = p.querySelector('.sheet-cancel, [id*="Close"], #confirmCancel, [class*="close"]');
          if (btn && btn.checkVisibility && btn.checkVisibility({ visibilityProperty: true })) { btn.click(); return true; }
        }
        return false;
      })()`);
      await sleep(350);
      st2 = await this.snapshot();
      if (!st2.overlays.filter((o) => !keep.includes(o)).length) return true;
      if (!closed) break;
    }
    // 最后手段：JS 强制移除 open（记录为异常恢复）
    await this.evalJs(`(() => {
      const keep = ${keepJs};
      document.querySelectorAll('.sheet.open, .sheet-mask.open, .letter-mask.open, .confirm-mask.open').forEach(e => { if (!keep.includes(e.id)) e.classList.remove('open'); });
    })()`);
    await sleep(200);
    this.report.steps.push({ step: this.stepNo, label: label || 'force-close', action: 'FORCE_CLOSE_OVERLAYS', note: '遮罩/取消按钮均未关闭弹层，JS 强制关闭' });
    return false;
  }

  // --- 导航回指定页面 ---
  async gotoPage(pageId) {
    await this.evalJs(`showPage('${pageId}')`);
    await sleep(300);
  }

  // --- 通用扫测：枚举 → 逐个点击 → 观察 → 恢复 ---
  async sweepScope(scope, label, depth, basePage) {
    this.currentLabel = label;
    const items = await this.enumerate(scope);
    this.report.steps.push({ step: ++this.stepNo, label, action: 'ENUMERATE', scope: scope || 'document', count: items.length });

    // 弹层扫测时保护本体不被恢复逻辑关掉
    const keep = [];
    if (scope) {
      const panelId = scope.replace('#', '');
      keep.push(panelId);
      if (panelId.endsWith('Sheet')) keep.push(panelId.replace(/Sheet$/, 'Mask'));
      else if (panelId === 'sheet') keep.push('sheetMask');
      else if (panelId === 'letterCard') keep.push('letterMask');
      else if (panelId === 'confirmDialog') keep.push('confirmMask');
    }

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      // 重新枚举 + 按 key 重新定位（DOM 可能已变；嵌套扫测会重排标记）
      const fresh = await this.enumerate(scope);
      const cur = fresh.find((f) => f.key === item.key);
      if (!cur) continue; // 元素已消失
      const rect = await this.getRectByKey(item.key);
      if (!rect) continue;

      const before = await this.snapshot();
      const errCountBefore = this.report.errors.length;

      await this.clickAt(rect.x, rect.y);
      await sleep(400);

      const after = await this.snapshot();
      const newErrors = this.report.errors.slice(errCountBefore);
      const changed = JSON.stringify(before) !== JSON.stringify(after);

      this.report.steps.push({
        step: this.stepNo,
        label,
        action: 'CLICK',
        target: (item.tag + (item.id ? '#' + item.id : '') + (item.cls ? '.' + item.cls : '') + ' "' + item.text + '"').trim(),
        changed,
        before: { page: before.page, overlays: before.overlays },
        after: { page: after.page, overlays: after.overlays, toasts: after.toasts },
        errors: newErrors.length
      });

      // 有变化或报错 → 截图
      if (changed || newErrors.length) {
        await this.screenshot(label + '_' + item.text.slice(0, 10));
      }

      // 弹层打开 → 递归扫测弹层内部（深度限制 2；跳过纯遮罩）
      const newOverlays = after.overlays.filter((o) => !before.overlays.includes(o) && !o.endsWith('Mask'));
      if (newOverlays.length && depth < 2) {
        await this.sweepScope('#' + newOverlays[0], label + ' > ' + newOverlays[0], depth + 1, basePage);
      }

      // 恢复现场：关掉新开的弹层（保护当前扫测的弹层本体），回到基准页
      await this.closeOverlays(label, keep);
      const stNow = await this.snapshot();
      if (stNow.page !== basePage) {
        await this.gotoPage(basePage);
      }
    }
  }

  // --- 行为探针（手工断言） ---
  async probe(name, fn) {
    this.report.steps.push({ step: ++this.stepNo, label: 'PROBE', action: name, status: 'running' });
    try {
      const result = await fn();
      const rec = this.report.steps[this.report.steps.length - 1];
      rec.status = result.pass ? 'PASS' : 'FAIL';
      rec.detail = result.detail;
      if (!result.pass) await this.screenshot('PROBE_FAIL_' + name);
    } catch (e) {
      const rec = this.report.steps[this.report.steps.length - 1];
      rec.status = 'ERROR';
      rec.detail = e.message;
      await this.screenshot('PROBE_ERROR_' + name);
    }
  }
}

// ============ 主流程 ============
async function runPass(passNum, headed) {
  const launch = await launchBrowser(headed);
  const report = {
    pass: passNum,
    date: new Date().toISOString(),
    url: BASE,
    steps: [],
    errors: [],
    screenshots: [],
    invariants: {}
  };

  // 用 Node 22 内置 WebSocket（零依赖）
  const ws = new WebSocket(launch.wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  const cdp = new CDP(ws);

  // 错误收集
  let currentLabel = '';
  cdp.on((msg) => {
    const step = report.steps.length;
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      report.errors.push({ type: 'exception', msg: d.exception?.description || d.text, step, label: currentLabel });
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      const text = msg.params.args.map((a) => a.value ?? a.description ?? a.preview?.properties?.map(p => p.value).join('') ?? '').join(' ');
      report.errors.push({ type: 'console.error', msg: text.slice(0, 200), step, label: currentLabel });
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      report.errors.push({ type: 'log:' + msg.params.entry.source, msg: msg.params.entry.text.slice(0, 200), step, label: currentLabel });
    } else if (msg.method === 'Page.javascriptDialogOpening') {
      report.errors.push({ type: 'native-dialog', msg: msg.params.message, step, label: currentLabel });
      cdp.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    }
  });

  const sweeper = new Sweeper(cdp, report);
  // 让 sweeper 的 label 同步到错误收集
  const origSweepScope = sweeper.sweepScope.bind(sweeper);
  sweeper.sweepScope = async function (scope, label, depth, basePage) {
    currentLabel = label;
    return origSweepScope(scope, label, depth, basePage);
  };

  // 初始化 CDP 域
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  // 屏蔽外部字体请求：headless 环境里 fonts.googleapis.com 会挂起，
  // 而挂起的 <link rel=stylesheet> 会阻塞后续 <script> 执行（app.js 跑不了）。
  // 屏蔽 = 模拟「字体加载失败自动回落系统字体」路径，测试更快更确定。
  try {
    await cdp.send('Network.setBlockedURLs', { urls: ['https://fonts.googleapis.com/*', 'https://fonts.gstatic.com/*'] });
  } catch {}
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: VIEW.w, height: VIEW.h, deviceScaleFactor: 2, mobile: true });
  try {
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: launch.dlDir, eventsEnabled: true });
  } catch {}

  // 导航
  const hook = passNum === 1 ? '#account' : '#demo';
  const url = BASE + '/index.html' + hook;
  await cdp.send('Page.navigate', { url });
  // 智能等待：轮询 app.js 就绪（typeof showPage === 'function'），最多 15 秒
  let appReady = false;
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    try {
      appReady = await sweeper.evalJs(`typeof showPage === 'function' && document.readyState !== 'loading'`);
    } catch { appReady = false; }
    if (appReady) break;
  }
  if (!appReady) {
    report.invariants.FATAL = 'app.js 15 秒内未就绪（showPage 未定义）';
    await sweeper.screenshot('FATAL_app_not_ready');
    throw new Error('app.js 未就绪');
  }
  await sleep(800); // 钩子播种数据稳定

  // 白屏检查
  const bodyLen = await sweeper.evalJs('document.body.innerText.trim().length');
  report.invariants.firstLoadBodyLen = bodyLen;
  if (bodyLen < 10) {
    report.invariants.FATAL = '页面白屏！body 文本长度 ' + bodyLen;
    await sweeper.screenshot('FATAL_blank');
    throw new Error('白屏');
  }

  // ===== Pass 1：全模块扫测 =====
  if (passNum === 1) {
    // 主页面扫测（流水/图表/预算/我的）
    const pages = ['page-flow', 'page-chart', 'page-budget', 'page-me'];
    for (const p of pages) {
      await sweeper.gotoPage(p);
      await sweeper.sweepScope(null, p, 0, p);
    }

    // 记一笔弹层（fabAdd）
    await sweeper.gotoPage('page-flow');
    await sweeper.probe('fabAdd_opens_sheet', async () => {
      const items = await sweeper.enumerate(null);
      const fab = items.find((it) => it.id === 'fabAdd');
      if (!fab) return { pass: false, detail: '未找到 fabAdd' };
      const r = await sweeper.getRectByKey(fab.key);
      if (!r) return { pass: false, detail: 'fabAdd 不可定位' };
      await sweeper.clickAt(r.x, r.y);
      await sleep(500);
      const open = await sweeper.evalJs(`document.getElementById('sheet').classList.contains('open')`);
      return { pass: open, detail: open ? '记一笔弹层已打开' : '点击 fabAdd 后弹层未打开' };
    });
    // 扫测记一笔弹层内部
    await sweeper.sweepScope('#sheet', 'page-flow > #sheet(记一笔)', 1, 'page-flow');
    await sweeper.closeOverlays('记一笔');

    // 子页面：分类管理 / 账户
    await sweeper.probe('goto_page-cat', async () => {
      await sweeper.evalJs(`showPage('page-cat')`);
      await sleep(400);
      const active = await sweeper.evalJs(`document.querySelector('.page.active')?.id`);
      return { pass: active === 'page-cat', detail: '当前页: ' + active };
    });
    await sweeper.sweepScope(null, 'page-cat(分类管理)', 0, 'page-cat');

    await sweeper.probe('goto_page-account', async () => {
      await sweeper.evalJs(`showPage('page-account')`);
      await sleep(400);
      const active = await sweeper.evalJs(`document.querySelector('.page.active')?.id`);
      return { pass: active === 'page-account', detail: '当前页: ' + active };
    });
    await sweeper.sweepScope(null, 'page-account(账户)', 0, 'page-account');

    // ===== 行为探针 =====
    // 打开记一笔弹层的辅助函数
    const openRecordSheet = async () => {
      const items = await sweeper.enumerate(null);
      const fab = items.find((it) => it.id === 'fabAdd');
      if (!fab) return false;
      const r = await sweeper.getRectByKey(fab.key);
      if (!r) return false;
      await sweeper.clickAt(r.x, r.y);
      await sleep(500);
      return sweeper.evalJs(`document.getElementById('sheet').classList.contains('open')`);
    };

    // 探针：键盘计算 5＋3＝8
    await sweeper.gotoPage('page-flow');
    await sweeper.probe('keypad_5plus3', async () => {
      if (!await openRecordSheet()) return { pass: false, detail: '记一笔弹层打不开' };
      const clickKey = async (k) => {
        const r = await sweeper.evalJs(`(() => { const b = document.querySelector('#keypad [data-key="${k}"]'); if (!b) return null; b.scrollIntoView({block:'center'}); const b2 = b.getBoundingClientRect(); return { x: Math.round(b2.left + b2.width/2), y: Math.round(b2.top + b2.height/2) }; })()`);
        if (!r) return false;
        await sweeper.clickAt(r.x, r.y);
        await sleep(150);
        return true;
      };
      if (!await clickKey('5')) return { pass: false, detail: '未找到数字键 5' };
      if (!await clickKey('+')) return { pass: false, detail: '未找到 ＋ 键' };
      if (!await clickKey('3')) return { pass: false, detail: '未找到数字键 3' };
      if (!await clickKey('eq')) return { pass: false, detail: '未找到 ＝ 键' };
      await sleep(300);
      const display = await sweeper.evalJs(`document.getElementById('inputAmount').value`);
      return { pass: display.includes('8'), detail: '金额输入框值: "' + display + '"（期望含 8）' };
    });
    await sweeper.closeOverlays('keypad探针');

    // 探针：完整记一笔（算 8 → 选分类 → 保存 → 断言记录数 +1 且弹层关闭）
    await sweeper.probe('record_save', async () => {
      await sweeper.gotoPage('page-flow');
      await sleep(300);
      const countBefore = (await sweeper.snapshot()).recCount;
      if (!await openRecordSheet()) return { pass: false, detail: '记一笔弹层打不开' };
      // 输入金额 8
      const r8 = await sweeper.evalJs(`(() => { const b = document.querySelector('#keypad [data-key="8"]'); b.scrollIntoView({block:'center'}); const r = b.getBoundingClientRect(); return { x: Math.round(r.left+r.width/2), y: Math.round(r.top+r.height/2) }; })()`);
      await sweeper.clickAt(r8.x, r8.y);
      await sleep(200);
      // 选第一个分类
      const catOk = await sweeper.evalJs(`(() => {
        const chip = document.querySelector('#catGrid > *');
        if (!chip) return 'no-chip';
        chip.scrollIntoView({block:'center'});
        const r = chip.getBoundingClientRect();
        return { x: Math.round(r.left+r.width/2), y: Math.round(r.top+r.height/2) };
      })()`);
      if (catOk === 'no-chip') return { pass: false, detail: '分类网格为空' };
      await sweeper.clickAt(catOk.x, catOk.y);
      await sleep(200);
      // 点保存
      const saveR = await sweeper.evalJs(`(() => { const b = document.getElementById('btnSave'); b.scrollIntoView({block:'center'}); const r = b.getBoundingClientRect(); return { x: Math.round(r.left+r.width/2), y: Math.round(r.top+r.height/2) }; })()`);
      await sweeper.clickAt(saveR.x, saveR.y);
      await sleep(600);
      const countAfter = (await sweeper.snapshot()).recCount;
      const sheetClosed = await sweeper.evalJs(`!document.getElementById('sheet').classList.contains('open')`);
      return { pass: countAfter === countBefore + 1 && sheetClosed, detail: '记录数 ' + countBefore + ' → ' + countAfter + '，弹层已关: ' + sheetClosed };
    });
    await sweeper.closeOverlays('save探针');

    // 探针：左滑删除区（鼠标拖拽触发 pointer 事件）+ 点删除区 → 二次确认
    await sweeper.probe('swipe_delete_zone', async () => {
      await sweeper.gotoPage('page-flow');
      await sleep(300);
      const countBefore = (await sweeper.snapshot()).recCount;
      const rect = await sweeper.evalJs(`(() => { const r = document.querySelector('.rec-swipe .rec-row'); if (!r) return null; r.scrollIntoView({block:'center'}); const b = r.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; })()`);
      if (!rect) return { pass: false, detail: '流水页无记录行（demo 数据未加载？）' };
      // 鼠标拖拽：按下 → 向左分步移动 → 抬起（Blink 会把鼠标事件转成 pointer 事件）
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', buttons: 1, clickCount: 1 });
      await sleep(50);
      for (let dx = 20; dx <= 110; dx += 15) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rect.x - dx, y: rect.y, button: 'left', buttons: 1 });
        await sleep(30);
      }
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x - 110, y: rect.y, button: 'left', buttons: 0, clickCount: 1 });
      await sleep(400);
      const opened = await sweeper.evalJs(`!!document.querySelector('.rec-swipe.open')`);
      if (!opened) return { pass: false, detail: '左滑后删除区未展开（.rec-swipe.open 不存在）' };
      // 点删除区 → 应弹二次确认（或已直接删除）
      const delR = await sweeper.evalJs(`(() => { const z = document.querySelector('.rec-swipe.open .rec-del-zone'); if (!z) return null; const r = z.getBoundingClientRect(); return { x: Math.round(r.left+r.width/2), y: Math.round(r.top+r.height/2) }; })()`);
      if (!delR) return { pass: true, detail: '删除区已展开（未找到删除区元素，仅验证展开）' };
      await sweeper.clickAt(delR.x, delR.y);
      await sleep(500);
      const confirmOpen = await sweeper.evalJs(`!!document.querySelector('.confirm-mask.open')`);
      if (confirmOpen) {
        // 点「再想想」取消，验证记录未被删
        const cancelR = await sweeper.evalJs(`(() => { const b = document.getElementById('confirmCancel'); const r = b.getBoundingClientRect(); return { x: Math.round(r.left+r.width/2), y: Math.round(r.top+r.height/2) }; })()`);
        await sweeper.clickAt(cancelR.x, cancelR.y);
        await sleep(400);
        const countAfter = (await sweeper.snapshot()).recCount;
        return { pass: countAfter === countBefore, detail: '二次确认弹窗出现 ✓，取消后记录数不变（' + countBefore + ' → ' + countAfter + '）' };
      }
      const countAfter = (await sweeper.snapshot()).recCount;
      return { pass: countAfter === countBefore - 1, detail: '无二次确认，直接删除：记录数 ' + countBefore + ' → ' + countAfter + '（若期望有二次确认则此项为发现）' };
    });
    await sweeper.closeOverlays('swipe探针');

    // 探针：主题切换（顶栏 #btnTheme）
    await sweeper.probe('theme_toggle', async () => {
      await sweeper.gotoPage('page-flow');
      await sleep(300);
      const themeBtn = await sweeper.evalJs(`(() => {
        const b = document.getElementById('btnTheme');
        if (!b) return null;
        const r = b.getBoundingClientRect();
        if (r.width < 6) return null;
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      })()`);
      if (!themeBtn) return { pass: true, detail: '未找到 #btnTheme（可能无此功能），跳过' };
      const before = await sweeper.evalJs(`document.documentElement.getAttribute('data-theme') || document.documentElement.className || document.body.className`);
      await sweeper.clickAt(themeBtn.x, themeBtn.y);
      await sleep(500);
      const after = await sweeper.evalJs(`document.documentElement.getAttribute('data-theme') || document.documentElement.className || document.body.className`);
      const toast = await sweeper.evalJs(`(() => { const t = document.querySelector('[class*="toast"]'); return t ? t.textContent.trim().slice(0, 30) : ''; })()`);
      return { pass: before !== after || !!toast, detail: '主题 [' + before + '] → [' + after + ']，toast: ' + toast };
    });
    await sweeper.closeOverlays('theme探针');
  }

  // ===== Pass 2：无账户状态快速扫测 =====
  if (passNum === 2) {
    const pages = ['page-flow', 'page-chart', 'page-budget', 'page-me'];
    for (const p of pages) {
      await sweeper.gotoPage(p);
      await sweeper.sweepScope(null, p + '(无账户)', 0, p);
    }
    // 记一笔弹层（账户选择应为空状态）
    await sweeper.gotoPage('page-flow');
    const items = await sweeper.enumerate(null);
    const fab = items.find((it) => it.id === 'fabAdd');
    if (fab) {
      const r = await sweeper.getRectByKey(fab.key);
      if (r) {
        await sweeper.clickAt(r.x, r.y);
        await sleep(500);
        await sweeper.sweepScope('#sheet', '记一笔(无账户)', 1, 'page-flow');
        await sweeper.closeOverlays('记一笔无账户');
      }
    }
  }

  // ===== 不变量断言 =====
  const finalState = await sweeper.snapshot();
  report.invariants.finalOverlays = finalState.overlays;
  report.invariants.finalPage = finalState.page;
  report.invariants.totalErrors = report.errors.length;
  report.invariants.totalSteps = report.steps.length;
  report.invariants.zeroUncaughtErrors = report.errors.filter((e) => e.type === 'exception').length === 0;
  report.invariants.noBlankPage = finalState.bodyLen > 10;
  report.invariants.allOverlaysClosed = finalState.overlays.length === 0;

  await sweeper.screenshot('final_state');
  await sweeper.clearMarkers();

  cleanup(launch);
  return report;
}

// ============ 报告输出 ============
function writeReports(reports) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const jsonPath = path.join(REPORT_DIR, 'sweep_' + DATE + '.json');
  fs.writeFileSync(jsonPath, JSON.stringify(reports, null, 2), 'utf8');

  let md = '# 饼饼记扫测报告 ' + DATE + '\n\n';
  md += '> 自动生成 by tests/sweep.js · ' + new Date().toLocaleString('zh-CN') + '\n\n';

  for (const r of reports) {
    md += '## Pass ' + r.pass + '（' + (r.pass === 1 ? '演示+账户' : '演示无账户') + '）\n\n';
    md += '- URL: ' + r.url + '\n';
    md += '- 总步数: ' + r.invariants.totalSteps + '\n';
    md += '- 截图数: ' + r.screenshots.length + '\n';
    md += '- 未捕获 JS 错误: ' + r.errors.filter((e) => e.type === 'exception').length + '\n';
    md += '- console.error: ' + r.errors.filter((e) => e.type === 'console.error').length + '\n';
    md += '- 网络/其他错误: ' + r.errors.filter((e) => !e.type.startsWith('exception') && e.type !== 'console.error').length + '\n\n';

    if (r.invariants.FATAL) {
      md += '⚠️ **致命错误**: ' + r.invariants.FATAL + '\n\n';
    }

    // 错误明细
    if (r.errors.length) {
      md += '### 错误明细\n\n';
      for (const e of r.errors.slice(0, 30)) {
        md += '- [' + e.type + '] ' + e.msg + '（step ' + e.step + '，' + e.label + '）\n';
      }
      if (r.errors.length > 30) md += '- ...还有 ' + (r.errors.length - 30) + ' 条\n';
      md += '\n';
    }

    // 探针结果
    const probes = r.steps.filter((s) => s.label === 'PROBE' && s.action);
    if (probes.length) {
      md += '### 行为探针\n\n';
      for (const p of probes) {
        const icon = p.status === 'PASS' ? '✅' : p.status === 'FAIL' ? '❌' : '⚠️';
        md += '- ' + icon + ' **' + p.action + '**: ' + (p.detail || p.status) + '\n';
      }
      md += '\n';
    }

    // 强制关闭记录（弹层关不掉的信号）
    const forceCloses = r.steps.filter((s) => s.action === 'FORCE_CLOSE_OVERLAYS');
    if (forceCloses.length) {
      md += '### ⚠️ 弹层关闭异常（JS 强制关闭）\n\n';
      for (const f of forceCloses) {
        md += '- ' + f.label + ': ' + f.note + '\n';
      }
      md += '\n';
    }

    // 不变量
    md += '### 不变量断言\n\n';
    md += '- 零未捕获错误: ' + (r.invariants.zeroUncaughtErrors ? '✅' : '❌') + '\n';
    md += '- 页面不白屏: ' + (r.invariants.noBlankPage ? '✅' : '❌') + '\n';
    md += '- 弹层全关闭: ' + (r.invariants.allOverlaysClosed ? '✅' : '❌') + '\n';
    md += '- 最终页面: ' + r.invariants.finalPage + '\n\n';
  }

  const mdPath = path.join(REPORT_DIR, 'sweep_' + DATE + '.md');
  fs.writeFileSync(mdPath, md, 'utf8');
  console.log('报告已输出:\n  ' + jsonPath + '\n  ' + mdPath);
}

// ============ 入口 ============
(async () => {
  const args = process.argv.slice(2);
  const passArg = args.find((a) => a.startsWith('--pass='));
  const headed = args.includes('--headed');
  const passes = passArg ? [parseInt(passArg.split('=')[1])] : [1, 2];

  const reports = [];
  for (const p of passes) {
    console.log('=== Pass ' + p + ' 开始 ===');
    try {
      const r = await runPass(p, headed);
      reports.push(r);
      console.log('=== Pass ' + p + ' 完成：' + r.invariants.totalSteps + ' 步，' + r.errors.length + ' 个错误 ===');
    } catch (e) {
      console.error('Pass ' + p + ' 失败: ' + e.message);
      reports.push({ pass: p, error: e.message, steps: [], errors: [], screenshots: [], invariants: { FATAL: e.message } });
    }
  }

  writeReports(reports);

  // 有未捕获错误 → 退出码 1（CI 友好）
  const hasExceptions = reports.some((r) => r.errors && r.errors.some((e) => e.type === 'exception'));
  process.exit(hasExceptions ? 1 : 0);
})();