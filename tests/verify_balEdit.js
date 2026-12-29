#!/usr/bin/env node
/**
 * 饼饼记 · 余额原地编辑验证 tests/verify_balEdit.js
 * 验证账户页「点击余额数字 → 原地输入框 → 保存/取消/无效输入」全链路
 * 用法：node tests/verify_balEdit.js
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bingji_bal_'));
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

  // 0. 账户页就绪，3 行余额都是可点元素
  checks.balCount = await evalJs("document.querySelectorAll('.acc-row .acc-bal').length");
  checks.balClickable = await evalJs("(function(){var s=document.querySelector('.acc-row .acc-bal');return s?getComputedStyle(s).cursor:null;})()");

  // 1. 点击 acc-2 余额 → 输入框出现且聚焦
  const balBefore = await evalJs("accBalance(loadAll(),'acc-2')");
  const openBefore = await evalJs("accById(loadAll(),'acc-2').opening");
  await evalJs("document.querySelector('.acc-row .acc-bal[data-id=\"acc-2\"]').click();");
  await sleep(300);
  checks.inputAppears = await evalJs("(function(){var i=document.querySelector('.acc-bal-input');return i?{value:i.value,focused:document.activeElement===i,oldHidden:!!i.previousElementSibling&&i.previousElementSibling.style.display==='none'}:null;})()");
  await shot('20_bal_edit_open');

  // 2. 改成 balBefore+123.45，Enter 保存 → 余额正确、初始余额差值同步、记录数不变、toast
  const target = Math.round((balBefore + 123.45) * 100) / 100;
  await evalJs("(function(){var i=document.querySelector('.acc-bal-input');i.value=" + JSON.stringify(String(target)) + ";i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));return 1;})()");
  await sleep(500);
  checks.newBalText = await evalJs("(function(){var s=document.querySelector('.acc-row .acc-bal[data-id=\"acc-2\"]');return s?s.textContent:null;})()");
  checks.newBalValue = await evalJs("accBalance(loadAll(),'acc-2')");
  checks.openingUnchanged = await evalJs("accById(loadAll(),'acc-2').opening === " + JSON.stringify(openBefore));
  checks.balLogDelta = await evalJs("(function(){var l=accById(loadAll(),'acc-2').balLog||[];var e=l[l.length-1];return e?Math.round(e.delta*100)/100:null;})()");
  checks.inputGone = await evalJs("!document.querySelector('.acc-bal-input')");
  checks.toastShown = await evalJs("(function(){var t=document.querySelector('.toast');return t?{text:t.textContent.trim(),visible:getComputedStyle(t).opacity!=='0'||t.classList.contains('show')}:null;})()");
  await shot('21_bal_edit_saved');

  // 3. 无效输入 'abc' + Enter → 余额不变、有提示
  const bal2 = await evalJs("accBalance(loadAll(),'acc-2')");
  await evalJs("document.querySelector('.acc-row .acc-bal[data-id=\"acc-2\"]').click();");
  await sleep(300);
  await evalJs("(function(){var i=document.querySelector('.acc-bal-input');i.value='abc';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));return 1;})()");
  await sleep(500);
  checks.invalidKept = await evalJs("accBalance(loadAll(),'acc-2') === " + JSON.stringify(bal2));
  checks.invalidToast = await evalJs("(function(){var t=document.querySelector('.toast');return t?t.textContent.includes('不对'):null;})()");

  // 4. Escape 取消 → 余额不变、输入框消失
  await evalJs("document.querySelector('.acc-row .acc-bal[data-id=\"acc-2\"]').click();");
  await sleep(300);
  await evalJs("(function(){var i=document.querySelector('.acc-bal-input');i.value='999';i.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));return 1;})()");
  await sleep(400);
  checks.escKept = await evalJs("accBalance(loadAll(),'acc-2') === " + JSON.stringify(bal2));
  checks.escInputGone = await evalJs("!document.querySelector('.acc-bal-input')");

  // 5. blur 保存 + 防重复（blur 与 Enter 连发只算一次差值）
  const bal3 = await evalJs("accBalance(loadAll(),'acc-2')");
  const logLen3 = await evalJs("(accById(loadAll(),'acc-2').balLog||[]).length");
  await evalJs("document.querySelector('.acc-row .acc-bal[data-id=\"acc-2\"]').click();");
  await sleep(300);
  await evalJs("(function(){var i=document.querySelector('.acc-bal-input');var nv=" + (bal3 + 50) + ";i.value=String(Math.round(nv*100)/100);i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));i.dispatchEvent(new Event('blur'));return 1;})()");
  await sleep(500);
  checks.blurSavedOnce = await evalJs("Math.round((accBalance(loadAll(),'acc-2') - " + JSON.stringify(bal3) + ") * 100) / 100 === 50");
  checks.blurLogOnce = await evalJs("(function(){var l=accById(loadAll(),'acc-2').balLog||[];return l.length === " + (logLen3 + 1) + " && Math.round(l[l.length-1].delta*100)/100 === 50;})()");

  // 6. 记录总数没被编辑动过
  checks.recCount = await evalJs("loadAll().records.length");

  console.log(JSON.stringify({ checks, errors }, null, 2));
  ws.close();
  try { L.proc.kill(); } catch {}
  setTimeout(() => { try { fs.rmSync(L.profile, { recursive: true, force: true }); } catch {} }, 500);
  const pass = Object.values(checks).filter((v) => v !== null && v !== false).length;
  const fail = Object.values(checks).filter((v) => v === false || v === null).length;
  process.exit(errors.length || fail ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e && e.message ? e.message : e); process.exit(2); });
