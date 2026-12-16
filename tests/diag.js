#!/usr/bin/env node
// 快速诊断：页面加载后 showPage 到底存不存在
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

class CDP {
  constructor(ws) {
    this.ws = ws; this.nextId = 1; this.pending = new Map(); this.events = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
      if (msg.id !== undefined && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.method + ': ' + JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) { this.events.push(msg); }
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('timeout ' + method)); } }, 10000);
    });
  }
}

(async () => {
  const port = 9800 + Math.floor(Math.random() * 100);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bingji_diag_'));
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  let ver = null;
  for (let i = 0; i < 80; i++) {
    try { ver = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json(); break; } catch { await sleep(250); }
  }
  if (!ver) { console.log('浏览器启动失败'); proc.kill(); process.exit(1); }
  const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  console.log('targets:', list.map((t) => t.type + ' ' + t.url).join(' | '));
  const pages = list.filter((t) => t.type === 'page');
  const page = pages.find((t) => t.url === 'about:blank') || pages[pages.length - 1];
  console.log('选中 target:', page.url);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  const cdp = new CDP(ws);
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs', { urls: ['https://fonts.googleapis.com/*', 'https://fonts.gstatic.com/*'] });
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8123/index.html#account' });
  await sleep(3000);
  const evalJs = async (expr) => {
    const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true });
    return r.exceptionDetails ? 'EXCEPTION: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) : r.result.value;
  };
  console.log('readyState:', await evalJs('document.readyState'));
  console.log('location.href:', await evalJs('location.href'));
  console.log('typeof showPage:', await evalJs('typeof showPage'));
  console.log('typeof window.showPage:', await evalJs('typeof window.showPage'));
  console.log('scripts:', await evalJs('[...document.querySelectorAll("script")].map(s => s.src || "(inline)").join(", ")'));
  console.log('bodyLen:', await evalJs('document.body.innerText.trim().length'));
  console.log('--- 事件流（错误相关）---');
  for (const e of cdp.events) {
    if (e.method === 'Runtime.exceptionThrown') console.log('EXCEPTION:', JSON.stringify(e.params.exceptionDetails).slice(0, 300));
    if (e.method === 'Log.entryAdded') console.log('LOG[' + e.params.entry.level + '/' + e.params.entry.source + ']:', e.params.entry.text.slice(0, 200));
    if (e.method === 'Network.loadingFailed') console.log('LOAD_FAILED:', JSON.stringify(e.params).slice(0, 200));
    if (e.method === 'Network.responseReceived' && e.params.response.status >= 400) console.log('HTTP ' + e.params.response.status + ':', e.params.response.url);
  }
  proc.kill();
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  process.exit(0);
})().catch((e) => { console.error('诊断失败:', e.message); process.exit(1); });