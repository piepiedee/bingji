#!/usr/bin/env node
/**
 * 饼饼记 · 账户入口验证 tests/verify_accentry.js
 * 验证「我的 → 我的账户」入口：默认关闭提示 → 点击开启并进账户页 → 返回键回「我的」
 * 用法：node tests/verify_accentry.js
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bingji_ac_'));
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
  await cdp.send('Page.navigate', { url: BASE + '/index.html' });
  await sleep(2000);

  // 1. 「我的」页出现账户入口，默认关闭提示
  await evalJs("showPage('page-me'); renderMe();");
  await sleep(300);
  checks.meHasAccounts = await evalJs("(function(){var el=document.getElementById('itemAccounts');return el?el.textContent.trim():null;})()");
  await shot('10_me_entry');

  // 2. 点击 → 开启账户功能 + 进账户页
  await evalJs("document.getElementById('itemAccounts').click();");
  await sleep(400);
  checks.accOn = await evalJs("accountOn()");
  checks.accPageActive = await evalJs("document.getElementById('page-account').classList.contains('active')");
  checks.accBody = await evalJs("(function(){var el=document.getElementById('accountBody');return el?el.textContent.trim().slice(0,40):null;})()");
  await shot('11_account_page');

  // 3. 返回键回「我的」
  await evalJs("document.getElementById('btnAccBack').click();");
  await sleep(300);
  checks.backToMe = await evalJs("document.getElementById('page-me').classList.contains('active')");
  checks.meNoteAfterOn = await evalJs("(function(){var el=document.getElementById('itemAccounts');return el?el.textContent.trim():null;})()");

  console.log(JSON.stringify({ checks, errors }, null, 2));
  ws.close();
  try { L.proc.kill(); } catch {}
  setTimeout(() => { try { fs.rmSync(L.profile, { recursive: true, force: true }); } catch {} }, 500);
  process.exit(errors.length ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e && e.message ? e.message : e); process.exit(2); });