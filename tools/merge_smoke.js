/* 合并版冒烟测试：
 * 1) 十个导航模块均可切换、无控制台错误；
 * 2) ⑩五行 iframe 加载，demo1/demo2 合计与分档正确（回归计分口径）；
 * 3) 五行案例写入 localStorage，切走再切回状态保留；
 * 4) 探测 file:// 双击打开时 iframe 与 localStorage 是否可用（仅记录，不硬失败）。
 * 用法：先在合并目录起 python3 -m http.server 8765，再
 *   NODE_PATH=<原玄空目录>/node_modules node tools/merge_smoke.js
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = '/tmp/merge_shots';
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const TABS = ['paipan','liunian','combos','luan','taisui','rike','cases','search','rules','wuxing'];

const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS', name); }
  else { fail++; console.log('  FAIL', name, extra !== undefined ? '=> ' + JSON.stringify(extra) : ''); }
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/local/bin/chromium',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1360, height: 1000 });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

  await page.goto(BASE + '/index.html', { waitUntil: 'networkidle0', timeout: 30000 });
  await sleep(500);

  // ---- 1) 十个导航切换 ----
  for (const t of TABS) {
    await page.evaluate(tab => {
      const a = document.querySelector(`#sidenav a[data-tab="${tab}"]`);
      if (a) a.click();
    }, t);
    await sleep(250);
    const state = await page.evaluate(tab => {
      const w = document.getElementById('wuxingPane');
      const c = document.getElementById('content');
      return {
        wuxingHidden: w ? w.classList.contains('hidden') : null,
        contentHidden: c ? c.classList.contains('hidden') : null,
        contentLen: c ? c.innerText.length : 0,
      };
    }, t);
    if (t === 'wuxing') {
      ok('⑩五行面板显示、玄空面板隐藏', state.wuxingHidden === false && state.contentHidden === true, state);
    } else {
      ok(`模块 ${t} 渲染且玄空面板可见`, state.contentHidden === false && state.contentLen > 0, state);
    }
  }
  await page.screenshot({ path: path.join(OUT, 'wuxing-desktop.png') });

  // ---- 2) 五行 iframe 内计分 ----
  const frame = page.frames().find(f => f.url().includes('wuxing/index.html'));
  ok('五行 iframe 已加载', !!frame, page.frames().map(f => f.url()));
  if (frame) {
    await frame.waitForSelector('#demo1', { timeout: 5000 });

    await frame.click('#demo1');
    await sleep(150);
    const d1 = await frame.evaluate(() => ({
      total: document.querySelector('.total .num')?.childNodes[0]?.textContent?.trim(),
      grade: document.querySelector('.grade')?.textContent?.trim(),
      rows: document.querySelectorAll('#out table tr').length,
    }));
    ok('demo1 合计=2.85（近满格大凶）', d1.total === '2.85' && /大凶/.test(d1.grade || ''), d1);

    await frame.click('#demo2');
    await sleep(150);
    const d2 = await frame.evaluate(() => ({
      total: document.querySelector('.total .num')?.childNodes[0]?.textContent?.trim(),
      grade: document.querySelector('.grade')?.textContent?.trim(),
      hasStove: document.body.innerText.includes('灶火'),
      zuo: document.getElementById('zuo').value,
      xiang: document.getElementById('xiang').value,
    }));
    ok('demo2 合计=4.15（癌症线）且含灶火+1', d2.total === '4.15' && /癌症/.test(d2.grade || '') && d2.hasStove, d2);

    // ---- 3) 存档 + 切换保留 ----
    await frame.evaluate(() => { document.getElementById('note').value = '合并冒烟测试备注'; });
    await frame.click('#savecase');
    await sleep(150);
    const stored = await frame.evaluate(() => {
      const raw = localStorage.getItem('lswuxing_cases_v1');
      const arr = raw ? JSON.parse(raw) : [];
      return { count: arr.length, title: arr[0] && arr[0].title, note: arr[0] && arr[0].note };
    });
    ok('案例写入 localStorage（键 lswuxing_cases_v1）', stored.count === 1 && /巽宫/.test(stored.title || '') && stored.note === '合并冒烟测试备注', stored);

    // 切到玄空排盘再切回
    await page.evaluate(() => document.querySelector('#sidenav a[data-tab="paipan"]').click());
    await sleep(300);
    const hiddenWhileAway = await page.evaluate(() => document.getElementById('wuxingPane').classList.contains('hidden'));
    ok('离开⑩时五行面板隐藏（iframe 不销毁）', hiddenWhileAway === true);
    await page.evaluate(() => document.querySelector('#sidenav a[data-tab="wuxing"]').click());
    await sleep(300);
    const after = await frame.evaluate(() => ({
      cases: document.querySelectorAll('#caselist .case').length,
      zuo: document.getElementById('zuo').value,
      total: document.querySelector('.total .num')?.childNodes[0]?.textContent?.trim(),
    }));
    ok('切回后案例仍在、demo2 输入与分数保留', after.cases === 1 && after.zuo === '5' && after.total === '4.15', after);
    await page.screenshot({ path: path.join(OUT, 'wuxing-after-switch.png') });
  }

  // ---- 4) 手机视口（模拟切换会触发重载，验证“记住上次模块”恢复）----
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await sleep(600);
  await page.waitForSelector('#wuxingFrame', { timeout: 5000 }).catch(() => {});
  await sleep(300);
  await page.screenshot({ path: path.join(OUT, 'wuxing-mobile.png') });
  const mobileInfo = await page.evaluate(() => {
    const f = document.getElementById('wuxingFrame');
    const pane = document.getElementById('wuxingPane');
    const r = f.getBoundingClientRect();
    return { w: r.width, h: r.height, paneHidden: pane.classList.contains('hidden'), innerW: window.innerWidth, innerH: window.innerHeight };
  });
  ok('手机视口下恢复五行页且 iframe 有合理尺寸',
    mobileInfo.paneHidden === false && mobileInfo.w > 300 && mobileInfo.h > 400, mobileInfo);

  // ---- 5) file:// 双击探测（不硬失败）----
  const fileUrl = 'file://' + path.join(ROOT, 'index.html');
  const p2 = await browser.newPage();
  const fErrors = [];
  p2.on('pageerror', e => fErrors.push(e.message));
  try {
    await p2.goto(fileUrl, { waitUntil: 'load', timeout: 15000 });
    await sleep(800);
    const f2 = p2.frames().find(f => f.url().includes('wuxing/index.html'));
    let ls = 'NO_FRAME';
    if (f2) {
      try {
        ls = await f2.evaluate(() => {
          localStorage.setItem('__merge_probe__', '1');
          const v = localStorage.getItem('__merge_probe__');
          localStorage.removeItem('__merge_probe__');
          return v === '1' ? 'OK' : 'BLOCKED';
        });
      } catch (e) { ls = 'ERROR:' + e.message; }
    }
    const title = await p2.title();
    console.log('  INFO file:// 入口标题:', title, '| iframe:', !!f2, '| localStorage:', ls, '| 页面错误:', fErrors.length);
  } catch (e) {
    console.log('  INFO file:// 探测异常:', e.message);
  }
  await p2.close();

  ok('全程无控制台/页面错误', errors.length === 0, errors);
  errors.forEach(e => console.log('   !', e));

  await browser.close();
  console.log(`\nRESULT pass=${pass} fail=${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
