#!/usr/bin/env node
/**
 * 饼饼记 · 账户三件套验证 tests/verify_accBatch.js
 * ① 铅笔→流水账(audit trail) ② 账户顺序拖拽 ③ 资产/负债区分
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

  // ---------- ② 拖拽排序：把 acc-1 拖到最下面 ----------
  const orderBefore = await evalJs("JSON.stringify(loadAll().accounts.map(function(a){return a.id;}))");
  const g1 = await evalJs("(function(){var g=document.querySelector('.acc-grip[data-id=\"acc-1\"]');var r=g.getBoundingClientRect();return JSON.stringify({y:r.top+r.height/2});})()");
  const p1 = JSON.parse(g1);
  const y3 = await evalJs("(function(){var g=document.querySelector('.acc-row[data-id=\"acc-3\"]');var r=g.getBoundingClientRect();return r.top+r.height+12;})()");
  await evalJs("(function(){var g=document.querySelector('.acc-grip[data-id=\"acc-1\"]');g.dispatchEvent(new PointerEvent('pointerdown',{clientY:" + p1.y + ",bubbles:true,cancelable:true}));return 1;})()");
  await sleep(150);
  await evalJs("(function(){var g=document.querySelector('.acc-grip[data-id=\"acc-1\"]');g.dispatchEvent(new PointerEvent('pointermove',{clientY:" + y3 + ",bubbles:true,cancelable:true}));return 1;})()");
  await sleep(150);
  checks.dragLift = await evalJs("(function(){var r=document.querySelector('.acc-row[data-id=\"acc-1\"]');return r?{lift:r.classList.contains('drag-lift'),fixed:getComputedStyle(r).position==='fixed',hole:!!document.querySelector('.drag-hole')}:null;})()");
  await shot('31_drag_mid');
  await evalJs("(function(){window.dispatchEvent(new PointerEvent('pointerup',{clientY:" + y3 + ",bubbles:true}));return 1;})()");
  await sleep(500);
  const orderAfter = await evalJs("JSON.stringify(loadAll().accounts.map(function(a){return a.id;}))");
  checks.dragDomOrder = await evalJs("JSON.stringify(Array.prototype.map.call(document.querySelectorAll('#accountBody .acc-row'),function(e){return e.getAttribute('data-id');}))");
  checks.dragChanged = orderBefore !== orderAfter;
  checks.dragNoLiftLeft = await evalJs("!document.querySelector('.drag-lift') && !document.querySelector('.drag-hole')");
  await shot('32_drag_done');

  // ---------- ③ 资产/负债 ----------
  // 通过真实弹层把 acc-3 设为负债：openAccSheet → 点负债 chip → 保存
  await evalJs("openAccSheet('acc-3');");
  await sleep(300);
  checks.kindChipCount = await evalJs("document.querySelectorAll('#accKindRow .cur-chip').length");
  await evalJs("document.querySelector('#accKindRow .cur-chip[data-kind=\"liability\"]').click();");
  await sleep(200);
  await evalJs("document.getElementById('btnAccSave').click();");
  await sleep(500);
  checks.kindSaved = await evalJs("accById(loadAll(),'acc-3').kind");
  checks.liabTag = await evalJs("(function(){var r=document.querySelector('.acc-row[data-id=\"acc-3\"]');return r?{tag:!!r.querySelector('.acc-kind-tag'),cls:r.className.includes('liab')}:null;})()");
  checks.netWorthLabel = await evalJs("(function(){var el=document.querySelector('.asset-total-label');return el?el.textContent:null;})()");
  await shot('33_liability');

  console.log(JSON.stringify({ checks, errors }, null, 2));
  ws.close();
  try { L.proc.kill(); } catch {}
  setTimeout(() => { try { fs.rmSync(L.profile, { recursive: true, force: true }); } catch {} }, 500);
  process.exit(errors.length ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e && e.message ? e.message : e); process.exit(2); });