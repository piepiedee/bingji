#!/usr/bin/env node
/**
 * 饼饼记 · 账户页验证 tests/verify_accBatch.js
 * ① 流水账(audit trail) ② 拖拽排序（真实 CDP 鼠标输入 + 点击阈值回归）
 * ③ 资产/负债区分 ④ 账户币种（行/总览/流水账按币种显示）
 * 用法：node tests/verify_accBatch.js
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
  const port = 9300 + Math.floor(Math.random() * 400);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bingji_ab_'));
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-session-crashed-bubble', '--hide-crash-restore-bubble',
    '--disable-extensions', '--disable-component-extensions-with-background-pages',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile,
    '--window-size=' + VIEW.w + ',' + VIEW.h,
    'about:blank'
  ], { stdio: 'ignore' });
  for (let i = 0; i < 80; i++) {
    try { await (await fetch('http://127.0.0.1:' + port + '/json/version')).json(); break; }
    catch { await sleep(250); }
  }
  const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const page = list.filter((t) => t.type === 'page').pop();
  return { proc, profile, wsUrl: page.webSocketDebuggerUrl };
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const L = await launch();
  const ws = new WebSocket(L.wsUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  const cdp = new CDP(ws);

  const errors = [];
  cdp.on((msg) => {
    if (msg.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + JSON.stringify(msg.params.exceptionDetails).slice(0, 300));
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
    if (r.exceptionDetails) throw new Error('EVAL FAIL: ' + expr.slice(0, 80));
    return r.result.value;
  };
  const shot = async (name) => {
    const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOT_DIR, name + '.png'), Buffer.from(r.data, 'base64'));
  };

  const checks = {};
  await cdp.send('Page.navigate', { url: BASE + '/index.html#account' });
  await sleep(2500);

  // ---------- ① 流水账 ----------
  checks.trailBtnIcon = await evalJs("(function(){var b=document.querySelector('.acc-row .acc-edit');return b?b.textContent:null;})()");
  await evalJs("document.querySelector('.acc-row .acc-edit[data-id=\"acc-2\"]').click();");
  await sleep(400);
  checks.trailOpen = await evalJs("document.getElementById('accTrailSheet').classList.contains('open')");
  checks.trailTitle = await evalJs("document.getElementById('accTrailTitle').textContent");
  checks.trailRowCount = await evalJs("document.querySelectorAll('#accTrailList .trail-row').length");
  // 末行余额 == 当前余额
  checks.trailRunMatches = await evalJs("(function(){var rows=document.querySelectorAll('#accTrailList .trail-row');var last=rows[rows.length-1];if(!last)return null;var run=last.querySelector('.trail-run').textContent.replace(/[¥,]/g,'');return Math.abs(parseFloat(run)-accBalance(loadAll(),'acc-2'))<0.01;})()");
  checks.trailHasOpening = await evalJs("(function(){var rows=document.querySelectorAll('#accTrailList .trail-row');return rows.length?rows[0].querySelector('.trail-label').textContent.includes('初始余额'):null;})()");
  checks.trailMoreHidden = await evalJs("document.getElementById('btnTrailMore').hidden");
  await shot('30_trail_open');

  // 流水账里的「编辑」按钮 → 打开账户编辑弹层
  await evalJs("document.getElementById('btnTrailEdit').click();");
  await sleep(300);
  checks.editSheetOpen = await evalJs("document.getElementById('accSheet').classList.contains('open')");
  await evalJs("document.getElementById('btnAccCancel').click();");
  await sleep(300);

  // ---------- ② 拖拽排序：真实鼠标输入，从行身（非图标）把 acc-1 拖到最下面 ----------
  const orderBefore = await evalJs("JSON.stringify(loadAll().accounts.map(function(a){return a.id;}))");
  const p1 = await evalJs("(function(){var s=document.querySelector('.acc-row[data-id=\"acc-1\"] .acc-name');var r=s.getBoundingClientRect();return JSON.stringify({x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)});})()");
  const pp = JSON.parse(p1);
  const y3 = await evalJs("(function(){var r=document.querySelector('.acc-row[data-id=\"acc-3\"]');return Math.round(r.getBoundingClientRect().bottom+15);})()");
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pp.x, y: pp.y, button: 'left', clickCount: 1 });
  await sleep(100);
  // 先移动 15px（超过 10px 阈值 → 进入拖拽态），再逐步移到目标
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pp.x, y: pp.y + 15, button: 'left' });
  await sleep(100);
  checks.dragLift = await evalJs("(function(){var r=document.querySelector('.acc-row[data-id=\"acc-1\"]');return r?{lift:r.classList.contains('drag-lift'),fixed:getComputedStyle(r).position==='fixed',hole:!!document.querySelector('.drag-hole')}:null;})()");
  await shot('31_drag_mid');
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pp.x, y: y3, button: 'left' });
  await sleep(100);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pp.x, y: y3, button: 'left', clickCount: 1 });
  await sleep(500);
  const orderAfter = await evalJs("JSON.stringify(loadAll().accounts.map(function(a){return a.id;}))");
  checks.dragDomOrder = await evalJs("JSON.stringify(Array.prototype.map.call(document.querySelectorAll('#accountBody .acc-row'),function(e){return e.getAttribute('data-id');}))");
  checks.dragChanged = orderBefore !== orderAfter;
  checks.dragNoLiftLeft = await evalJs("!document.querySelector('.drag-lift') && !document.querySelector('.drag-hole')");
  await shot('32_drag_done');

  // 阈值回归：轻点余额（不移动）应仍打开原地编辑框，而不是触发拖拽
  const pb = await evalJs("(function(){var s=document.querySelector('.acc-row[data-id=\"acc-2\"] .acc-bal');var r=s.getBoundingClientRect();return JSON.stringify({x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)});})()");
  const pbb = JSON.parse(pb);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pbb.x, y: pbb.y, button: 'left', clickCount: 1 });
  await sleep(80);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pbb.x, y: pbb.y, button: 'left', clickCount: 1 });
  await sleep(300);
  checks.balClickOpensInput = await evalJs("!!document.querySelector('.acc-bal-input')");
  await evalJs("(function(){var i=document.querySelector('.acc-bal-input');if(i)i.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return 1;})()");
  await sleep(300);
  checks.balInputClosed = await evalJs("!document.querySelector('.acc-bal-input')");
  checks.hintShown = await evalJs("!!document.querySelector('.acc-hint')");

  // ---------- ③ 资产/负债 + ④ 币种：把 acc-3 设为负债 + HKD + 初始余额 5000（应自动记为 -5000）----------
  await evalJs("openAccSheet('acc-3');");
  await sleep(300);
  checks.kindChipCount = await evalJs("document.querySelectorAll('#accKindRow .cur-chip').length");
  checks.curChipCount = await evalJs("document.querySelectorAll('#accCurRow .cur-chip').length");
  await evalJs("document.querySelector('#accKindRow .cur-chip[data-kind=\"liability\"]').click();");
  await evalJs("document.querySelector('#accCurRow .cur-chip[data-code=\"HKD\"]').click();");
  await evalJs("(function(){var oi=document.getElementById('inputAccOpening');oi.value='5000';return 1;})()"); // 填正数 5000（欠款金额）
  await sleep(200);
  await evalJs("document.getElementById('btnAccSave').click();");
  await sleep(500);
  checks.kindSaved = await evalJs("accById(loadAll(),'acc-3').kind");
  checks.curSaved = await evalJs("accById(loadAll(),'acc-3').currency");
  checks.liabOpeningNegated = await evalJs("accById(loadAll(),'acc-3').opening"); // 应为 -5000
  checks.liabTag = await evalJs("(function(){var r=document.querySelector('.acc-row[data-id=\"acc-3\"]');return r?{tag:!!r.querySelector('.acc-kind-tag'),cls:r.className.includes('liab')}:null;})()");
  // 账户行余额按账户币种显示（HK$）
  checks.rowBalHKD = await evalJs("(function(){var r=document.querySelector('.acc-row[data-id=\"acc-3\"] .acc-bal');return r?r.textContent.indexOf('HK$')>=0:null;})()");
  // 总览按币种分组：人民币为主数字（无人民币负债 → 总资产），外币单列
  checks.mainLabel = await evalJs("(function(){var el=document.querySelector('.asset-total-label');return el?el.textContent:null;})()");
  checks.curWrapShown = await evalJs("(function(){var w=document.querySelector('.asset-cur-wrap');return w?{title:(w.querySelector('.asset-cur-title')||{}).textContent||null,hkd:w.textContent.indexOf('HK$')>=0}:null;})()");
  await shot('33_liability_currency');
  // 流水账也按账户币种显示
  await evalJs("document.querySelector('.acc-row[data-id=\"acc-3\"] .acc-edit').click();");
  await sleep(400);
  checks.trailCurBal = await evalJs("(function(){var el=document.querySelector('.trail-sum-bal');return el?el.textContent.indexOf('HK$')>=0:null;})()");
  checks.trailCurNote = await evalJs("(function(){var el=document.querySelector('.trail-sum-info small');return el?el.textContent:null;})()");
  await shot('34_trail_currency');
  await evalJs("document.getElementById('btnTrailClose').click();");
  await sleep(300);

  // ---------- ⑤ 负债账户余额校正：填正数 3000（欠款），应自动记为 -3000 ----------
  await evalJs("(function(){var s=document.querySelector('.acc-row[data-id=\"acc-3\"] .acc-bal');s.click();return 1;})()");
  await sleep(300);
  await evalJs("(function(){var i=document.querySelector('.acc-bal-input');i.value='3000';return 1;})()"); // 填正数 3000
  await evalJs("(function(){var i=document.querySelector('.acc-bal-input');i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));return 1;})()");
  await sleep(500);
  checks.balCorrectionNegated = await evalJs("accBalance(loadAll(),'acc-3')"); // 应为 -3000
  await shot('35_liab_bal_correction');

  console.log(JSON.stringify({ checks, errors }, null, 2));
  ws.close();
  try { L.proc.kill(); } catch {}
  setTimeout(() => { try { fs.rmSync(L.profile, { recursive: true, force: true }); } catch {} }, 500);
  process.exit(errors.length ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e && e.message ? e.message : e); process.exit(2); });