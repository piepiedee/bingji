#!/usr/bin/env node
/**
 * 饼饼记 · 新建转账验证 tests/verify_transfer.js
 * 验证记一笔弹层「转账」类型：账户可检索下拉（展开/搜索过滤/选中）、校验提示、保存后余额挪账、流水显示、编辑已有转账
 * 用法：node tests/verify_transfer.js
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bingji_tr_'));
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
  const toastText = async () => await evalJs("(function(){var t=document.querySelector('.toast');return t?t.textContent.trim():null;})()");

  // 转账下拉助手：点触发按钮展开某侧下拉 → 点目标账户选项（选中后自动收起并重建）
  const tfPick = async (side, accId) => {
    await evalJs(`(function(){var w=document.querySelector('#transferPick .tf-select[data-side="${side}"]');if(!w)return 0;w.querySelector('.tf-trigger').click();return 1;})()`);
    await sleep(250);
    const ok = await evalJs(`(function(){var o=document.querySelector('#transferPick .tf-select[data-side="${side}"] .tf-option[data-id="${accId}"]');if(!o)return 0;o.click();return 1;})()`);
    await sleep(250);
    return ok === 1;
  };

  const checks = {};
  await cdp.send('Page.navigate', { url: BASE + '/index.html#account' });
  await sleep(2500);

  // 0. 账户就绪 + 记一笔弹层打开，转账按钮可见
  await evalJs("document.getElementById('fabAdd').click();");
  await sleep(400);
  checks.sheetOpen = await evalJs("document.getElementById('sheet').classList.contains('open')");
  checks.transferBtnVisible = await evalJs("(function(){var b=document.querySelector('#sheet .type-btn[data-type=\"transfer\"]');return b?{exists:!!b,hidden:!!b.hidden}:null;})()");
  await shot('40_transfer_sheet_open');

  // 1. 点转账类型 → 账户选择条出现，分类区/账户按钮隐藏
  await evalJs("document.querySelector('#sheet .type-btn[data-type=\"transfer\"]').click();");
  await sleep(400);
  checks.transferPickVisible = await evalJs("(function(){var p=document.getElementById('transferPick');return p?{hidden:!!p.hidden,selects:p.querySelectorAll('.tf-select').length,triggers:p.querySelectorAll('.tf-trigger').length,options:p.querySelectorAll('.tf-option').length}:null;})()");
  checks.catsHidden = await evalJs("(function(){var g=document.getElementById('catGrid');return g?getComputedStyle(g).display==='none':null;})()");
  checks.accBtnHidden = await evalJs("(function(){var b=document.getElementById('btnSheetAcc');return b?!!b.hidden:null;})()");
  await shot('41_transfer_pick');

  // 1b. 搜索过滤：转出下拉展开 → 搜「微信」只剩微信；清空恢复全部；再收起
  await evalJs("(function(){var w=document.querySelector('#transferPick .tf-select[data-side=\"from\"]');w.querySelector('.tf-trigger').click();return 1;})()");
  await sleep(250);
  await evalJs("(function(){var i=document.querySelector('#transferPick .tf-select[data-side=\"from\"] .tf-search');i.value='微信';i.dispatchEvent(new Event('input'));return 1;})()");
  await sleep(200);
  checks.searchFiltered = await evalJs("(function(){var vis=[].filter.call(document.querySelectorAll('#transferPick .tf-select[data-side=\"from\"] .tf-option'),function(o){return !o.hidden;}).map(function(o){return o.getAttribute('data-id');});return vis.length===1&&vis[0]==='acc-2';})()");
  await shot('41b_transfer_search');
  await evalJs("(function(){var i=document.querySelector('#transferPick .tf-select[data-side=\"from\"] .tf-search');i.value='';i.dispatchEvent(new Event('input'));return 1;})()");
  await sleep(200);
  checks.searchCleared = await evalJs("(function(){return document.querySelectorAll('#transferPick .tf-select[data-side=\"from\"] .tf-option:not([hidden])').length===3;})()");
  await evalJs("(function(){var w=document.querySelector('#transferPick .tf-select[data-side=\"from\"]');w.querySelector('.tf-trigger').click();return 1;})()"); // 收起，恢复初始状态
  await sleep(200);

  // 2. 没选账户就保存（金额已填）→ 提示选账户，记录数不变
  const recBefore = await evalJs("loadAll().records.length");
  await evalJs("document.getElementById('inputAmount').value='500';");
  await evalJs("document.getElementById('btnSave').click();");
  await sleep(400);
  checks.noAccToast = await evalJs("(function(){var t=document.querySelector('.toast');return t?t.textContent.includes('先选转出和转入账户'):null;})()");
  checks.noAccRecUnchanged = await evalJs("loadAll().records.length === " + recBefore);

  // 3. 转出=转入 同一账户 → 提示
  const samePicks = (await tfPick('from', 'acc-1')) && (await tfPick('to', 'acc-1'));
  checks.sameAccPicked = samePicks;
  await evalJs("document.getElementById('btnSave').click();");
  await sleep(400);
  checks.sameAccToast = await evalJs("(function(){var t=document.querySelector('.toast');return t?t.textContent.includes('同一个账户'):null;})()");

  // 4. 选 工资卡(acc-1) → 微信(acc-2)，金额 500，保存
  const bal1Before = await evalJs("accBalance(loadAll(),'acc-1')");
  const bal2Before = await evalJs("accBalance(loadAll(),'acc-2')");
  const realPicks = (await tfPick('from', 'acc-1')) && (await tfPick('to', 'acc-2'));
  checks.realPicks = realPicks;
  await evalJs("document.getElementById('inputAmount').value='500';document.getElementById('btnSave').click();");
  await sleep(500);
  checks.saveToast = await toastText();
  const lastRec = await evalJs("(function(){var r=loadAll().records[loadAll().records.length-1];return {type:r.type,amount:r.amount,from:r.fromAccountId,to:r.toAccountId,date:r.date};})()");
  checks.newRec = lastRec;
  checks.bal1Dropped = await evalJs("Math.round((accBalance(loadAll(),'acc-1') - " + JSON.stringify(bal1Before) + ") * 100) / 100 === -500");
  checks.bal2Grown = await evalJs("Math.round((accBalance(loadAll(),'acc-2') - " + JSON.stringify(bal2Before) + ") * 100) / 100 === 500");
  await shot('42_transfer_saved');

  // 5. 流水页显示转账行（🔄 图标 + ⇄ 前缀，不算收支）
  await evalJs("showPage('page-flow');");
  await sleep(600);
  checks.flowTransferRows = await evalJs("document.querySelectorAll('.rec-row .rec-amount.transfer').length");
  checks.flowTransferLabel = await evalJs("(function(){var els=document.querySelectorAll('.rec-row .rec-amount.transfer');if(!els.length)return null;var row=els[0].closest('.rec-row');var cat=row.querySelector('.rec-cat');return cat?cat.textContent.trim():null;})()");
  await shot('43_flow_with_transfer');

  // 6. 编辑已有转账：打开新转账记录 → transferInfo 出现、类型切换隐藏；改金额保存 → 余额再挪
  await evalJs("openSheetById(loadAll().records[loadAll().records.length-1].id);");
  await sleep(500);
  checks.editTransferInfo = await evalJs("(function(){var i=document.getElementById('transferInfo');return i?{hidden:!!i.hidden,text:i.textContent.trim().slice(0,40)}:null;})()");
  checks.editTypeToggleHidden = await evalJs("(function(){var t=document.querySelector('#sheet .type-toggle');return t?getComputedStyle(t).display==='none':null;})()");
  await shot('44_edit_transfer');
  const bal1AfterEdit = await evalJs("accBalance(loadAll(),'acc-1')");
  const bal2AfterEdit = await evalJs("accBalance(loadAll(),'acc-2')");
  await evalJs("document.getElementById('inputAmount').value='300';document.getElementById('btnSave').click();");
  await sleep(500);
  checks.editBal1 = await evalJs("Math.round((accBalance(loadAll(),'acc-1') - " + JSON.stringify(bal1AfterEdit) + ") * 100) / 100 === 200");
  checks.editBal2 = await evalJs("Math.round((accBalance(loadAll(),'acc-2') - " + JSON.stringify(bal2AfterEdit) + ") * 100) / 100 === -200");
  checks.editRecAmount = await evalJs("(function(){var r=loadAll().records[loadAll().records.length-1];return r.amount;})()");

  console.log(JSON.stringify({ checks, errors }, null, 2));
  ws.close();
  try { L.proc.kill(); } catch {}
  setTimeout(() => { try { fs.rmSync(L.profile, { recursive: true, force: true }); } catch {} }, 500);
  const fail = Object.values(checks).filter((v) => v === false || v === null).length;
  process.exit(errors.length || fail ? 1 : 0);
}

main().catch((e) => { console.error('FATAL', e && e.message ? e.message : e); process.exit(2); });
