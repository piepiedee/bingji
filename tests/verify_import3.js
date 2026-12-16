#!/usr/bin/env node
/**
 * 饼饼记 · 导入三件套验证脚本 tests/verify_import3.js
 * 零依赖 CDP 无头 Edge，验证：
 *   ① 转账类型：流水行 🔄 渲染、编辑弹层只读模式、账户页余额
 *   ② 外币：币种选择器、HK$ 金额显示、保存带 currency
 *   ③ 增量渲染：默认 90 天窗口 + 「加载更多」按钮
 * 用法：node tests/verify_import3.js
 */
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const BASE = process.env.BINGJI_URL || 'http://127.0.0.1:8123';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const VIEW = { w: 430, h: 932 };
const SHOT_DIR = path.join(__dirname, 'reports', 'shots_verify');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

async function launch() {
  if (!fs.existsSync(EDGE)) throw new Error('未找到 Edge');
  const port = 9300 + Math.floor(Math.random() * 400);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bingji_v3_'));
  const args = [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-session-crashed-bubble', '--hide-crash-restore-bubble',
    '--disable-extensions', '--disable-component-extensions-with-background-pages',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile,
    '--window-size=' + VIEW.w + ',' + VIEW.h,
    'about:blank'
  ];
  const proc = spawn(EDGE, args, { stdio: 'ignore' });
  let version = null;
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + port + '/json/version');
      version = await r.json();
      break;
    } catch { await sleep(250); }
  }
  if (!version) { try { proc.kill(); } catch {} throw new Error('浏览器启动超时'); }
  const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const pages = list.filter((t) => t.type === 'page');
  const page = pages.find((t) => t.url === 'about:blank') || pages[pages.length - 1];
  if (!page) { try { proc.kill(); } catch {} throw new Error('未找到 page target'); }
  return { proc, profile, wsUrl: page.webSocketDebuggerUrl };
}

function cleanup(launch) {
  try { launch.proc.kill(); } catch {}
  setTimeout(() => {
    try { fs.rmSync(launch.profile, { recursive: true, force: true }); } catch {}
  }, 500);
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const L = await launch();
  const ws = new WebSocket(L.wsUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  const cdp = new CDP(ws);
  const errors = [];
  cdp.on((msg) => {
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push('EXC: ' + JSON.stringify(msg.params.exceptionDetails).slice(0, 300));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push('CONSOLE: ' + (msg.params.args || []).map((a) => a.value || a.description || '').join(' ').slice(0, 200));
    }
  });
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs', { urls: ['https://fonts.googleapis.com/*', 'https://fonts.gstatic.com/*'] });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: VIEW.w, height: VIEW.h, deviceScaleFactor: 1, mobile: true });

  const evalJs = async (expr) => {
    const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (r.exceptionDetails) throw new Error('EVAL FAIL: ' + expr.slice(0, 80) + ' → ' + JSON.stringify(r.exceptionDetails).slice(0, 200));
    return r.result.value;
  };
  const shot = async (name) => {
    const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOT_DIR, name + '.png'), Buffer.from(r.data, 'base64'));
  };

  const checks = {};

  // 1. #account 钩子：演示数据 + 3 账户 + 转账 + 外币记录
  await cdp.send('Page.navigate', { url: BASE + '/index.html#account' });
  await sleep(2500);

  // 2. 切到流水页：验证转账行 / 外币行 / 增量渲染
  await evalJs("showPage('page-flow'); renderFlow();");
  await sleep(400);
  checks.transferAmount = await evalJs("(function(){var el=document.querySelector('.rec-amount.transfer');return el?el.textContent.trim():null;})()");
  checks.transferCat = await evalJs("(function(){var el=document.querySelector('.rec-amount.transfer');if(!el)return null;var row=el.closest('.rec-row');var cat=row.querySelector('.rec-cat');return cat?cat.textContent:null;})()");
  checks.hkdRow = await evalJs("(function(){var els=document.querySelectorAll('.rec-amount');for(var i=0;i<els.length;i++){if(els[i].textContent.indexOf('HK$')!==-1)return els[i].textContent.trim();}return null;})()");
  checks.loadMoreBtn = await evalJs("(function(){var b=document.getElementById('btnLoadMore');return b?b.textContent.trim():null;})()");
  checks.dayTotalHasTransfer = await evalJs("(function(){var heads=document.querySelectorAll('.day-head .day-total');for(var i=0;i<heads.length;i++){if(heads[i].textContent.indexOf('转账')!==-1)return heads[i].textContent;}return null;})()");
  await shot('01_flow');

  // 3. 点「加载更多」：窗口扩大，重画不报错
  if (checks.loadMoreBtn) {
    await evalJs("document.getElementById('btnLoadMore').click();");
    await sleep(500);
    checks.afterLoadMore_rows = await evalJs("document.querySelectorAll('.rec-swipe').length");
    checks.afterLoadMore_btn = await evalJs("(function(){var b=document.getElementById('btnLoadMore');return b?b.textContent.trim():null;})()");
    await shot('02_after_loadmore');
  }

  // 4. 转账记录编辑弹层：只读模式
  await evalJs("openSheetById('demo-transfer-1');");
  await sleep(400);
  checks.trInfo = await evalJs("(function(){var el=document.getElementById('transferInfo');return el&&!el.hidden?el.textContent.trim().slice(0,60):null;})()");
  checks.typeToggleDisplay = await evalJs("(function(){var el=document.querySelector('#sheet .type-toggle');return el?el.style.display:'?';})()");
  checks.catGridDisplay = await evalJs("(function(){var el=document.getElementById('catGrid');return el?el.style.display:'?';})()");
  checks.accBtnHidden = await evalJs("(function(){var el=document.getElementById('btnSheetAcc');return el?el.hidden:'?';})()");
  checks.trAmountInput = await evalJs("document.getElementById('inputAmount').value");
  await shot('03_transfer_sheet');

  // 5. 转账弹层改金额保存：类型必须保持 transfer，分类不变
  await evalJs("(function(){var k=document.querySelectorAll('#keypad .key');for(var i=0;i<k.length;i++){if(k[i].dataset.key==='9'){k[i].click();break;}}})()");
  await sleep(200);
  await evalJs("document.getElementById('btnSave').click();");
  await sleep(500);
  checks.trStillTransfer = await evalJs("(function(){var rs=loadAll().records;for(var i=0;i<rs.length;i++){if(rs[i].id==='demo-transfer-1')return rs[i].type+'|'+rs[i].amount+'|'+(rs[i].categoryId||'nocat');}return 'gone';})()");

  // 6. 币种选择器：打开记一笔 → 点 ¥ → 选 HKD → 保存一笔 500 → 流水出现 HK$500.00
  await evalJs("openSheet(null);");
  await sleep(300);
  await evalJs("document.getElementById('btnCurrency').click();");
  await sleep(300);
  checks.curRowOpen = await evalJs("!document.getElementById('curRow').hidden");
  checks.curChips = await evalJs("document.querySelectorAll('#curRow .cur-chip').length");
  await shot('04_currency_picker');
  await evalJs("(function(){var chips=document.querySelectorAll('#curRow .cur-chip');for(var i=0;i<chips.length;i++){if(chips[i].dataset.code==='HKD'){chips[i].click();return;}}})()");
  await sleep(200);
  checks.signAfterHkd = await evalJs("document.getElementById('btnCurrency').textContent");
  checks.curRowClosed = await evalJs("document.getElementById('curRow').hidden");
  await evalJs("(function(){var cats=document.querySelectorAll('#catGrid .cat');if(cats.length)cats[0].click();})()");
  await sleep(200);
  await evalJs("(function(){var k=document.querySelectorAll('#keypad .key');for(var i=0;i<k.length;i++){if(k[i].dataset.key==='5')k[i].click();}for(var i=0;i<k.length;i++){if(k[i].dataset.key==='0'){k[i].click();k[i].click();}}})()");
  await sleep(200);
  await evalJs("document.getElementById('btnSave').click();");
  await sleep(500);
  checks.savedCurrency = await evalJs("(function(){var rs=loadAll().records;var r=rs[rs.length-1];return r?(r.currency||'none')+'|'+r.amount:'none';})()");
  checks.hkd500InFlow = await evalJs("(function(){var els=document.querySelectorAll('.rec-amount');for(var i=0;i<els.length;i++){if(els[i].textContent.indexOf('HK$500.00')!==-1)return true;}return false;})()");
  await shot('05_after_save_hkd');

  // 7. 账户页：渲染正常 + 余额含转账影响
  await evalJs("showPage('page-account'); renderAccount();");
  await sleep(400);
  checks.assetTotal = await evalJs("(function(){var el=document.querySelector('.asset-total-num');return el?el.textContent:null;})()");
  checks.acc2Balance = await evalJs("accBalance(loadAll(),'acc-2')");
  checks.acc3Balance = await evalJs("accBalance(loadAll(),'acc-3')");
  await shot('06_account');

  // 8. 图表页：渲染正常（转账不进趋势图）
  await evalJs("showPage('page-chart'); renderChart();");
  await sleep(500);
  checks.chartOk = await evalJs("(function(){var b=document.getElementById('chartBody');return b?!b.hidden:null;})()");
  await shot('07_chart');

  console.log(JSON.stringify({ checks, errors }, null, 2));
  ws.close();
  cleanup(L);
  process.exit(errors.length ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e && e.message ? e.message : e); process.exit(2); });