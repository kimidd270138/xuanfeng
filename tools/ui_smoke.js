const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const OUT = '/tmp/shots';
fs.mkdirSync(OUT, { recursive: true });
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

  await page.goto('http://127.0.0.1:8765/index.html', { waitUntil: 'networkidle0', timeout: 30000 });
  await new Promise(r => setTimeout(r, 600));

  const tabs = ['paipan','liunian','taisui','combos','luan','rike','cases','rules','search'];
  const report = {};
  for (const t of tabs) {
    await page.evaluate((tab) => {
      const a = document.querySelector(`#sidenav a[data-tab="${tab}"]`);
      if (a) a.click();
    }, t);
    await new Promise(r => setTimeout(r, 350));
    const len = await page.evaluate(() => document.getElementById('content').innerText.length);
    report[t] = len;
    await page.screenshot({ path: path.join(OUT, `${t}.png`), fullPage: false });
  }

  // 交互：排盘切换三种口径
  await page.evaluate(() => document.querySelector('#sidenav a[data-tab="paipan"]').click());
  await new Promise(r => setTimeout(r, 300));
  for (const mode of ['mountain','star','image']) {
    await page.select('#modeSel', mode);
    await page.click('#btnCalc');
    await new Promise(r => setTimeout(r, 150));
  }
  const paipanText = await page.evaluate(() => document.getElementById('chartOut').innerText.slice(0, 400));
  await page.screenshot({ path: path.join(OUT, 'paipan-final.png') });

  // 流年 2026
  await page.evaluate(() => document.querySelector('#sidenav a[data-tab="liunian"]').click());
  await new Promise(r => setTimeout(r, 300));
  await page.evaluate(() => { const i=document.getElementById('lnYear'); i.value='2026'; });
  await page.click('#lnGo');
  await new Promise(r => setTimeout(r, 200));
  const lnText = await page.evaluate(() => document.getElementById('lnOut').innerText.slice(0,300) + '||EXTRA||' + (document.getElementById('lnExtra')?.innerText||'').slice(0,300));
  await page.screenshot({ path: path.join(OUT, 'liunian.png') });

  // 太岁查询：出生年支子，流年2026午 → 冲太岁
  await page.evaluate(() => document.querySelector('#sidenav a[data-tab="taisui"]').click());
  await new Promise(r => setTimeout(r, 300));
  await page.select('#tsBirth', '子');
  await page.evaluate(() => { const i=document.getElementById('tsQYear'); i.value='2026'; });
  const tsBtn = await page.$('#tsQBtn');
  if (tsBtn) await tsBtn.click();
  await new Promise(r => setTimeout(r, 200));
  const tsText = await page.evaluate(() => (document.getElementById('tsQOut')?.innerText||'').slice(0,300));
  await page.screenshot({ path: path.join(OUT, 'taisui.png') });

  // 双星搜索（触发 input 事件）
  await page.evaluate(() => document.querySelector('#sidenav a[data-tab="combos"]').click());
  await new Promise(r => setTimeout(r, 300));
  await page.evaluate(() => { const i=document.getElementById('comboQ'); i.value='1-2'; i.dispatchEvent(new Event('input',{bubbles:true})); });
  await new Promise(r => setTimeout(r, 200));
  const comboText = await page.evaluate(() => (document.getElementById('comboList')?.innerText||'').slice(0,200));

  // 全文检索
  await page.evaluate(() => document.querySelector('#sidenav a[data-tab="search"]').click());
  await new Promise(r => setTimeout(r, 300));
  await page.evaluate(() => { const i=document.getElementById('q'); if(i) i.value='五黄'; });
  const sBtn = await page.$('#qGo');
  if (sBtn) await sBtn.click();
  await new Promise(r => setTimeout(r, 300));
  const searchText = await page.evaluate(() => (document.getElementById('searchRes')?.innerText||'').slice(0,300));
  await page.screenshot({ path: path.join(OUT, 'search.png') });

  // 案例打开第一条
  await page.evaluate(() => document.querySelector('#sidenav a[data-tab="cases"]').click());
  await new Promise(r => setTimeout(r, 300));
  const caseBtn = await page.$('.case-card, .result button, [data-case]');
  if (caseBtn) { await caseBtn.click(); await new Promise(r=>setTimeout(r,200)); }
  const modalOpen = await page.evaluate(() => document.getElementById('modalMask').classList.contains('show') || document.getElementById('modalMask').style.display!=='none');

  console.log('CONTENT_LEN', JSON.stringify(report));
  console.log('PAIPAN', paipanText.replace(/\n/g,' | '));
  console.log('LIUNIAN', lnText.replace(/\n/g,' | '));
  console.log('TAISUI', tsText.replace(/\n/g,' | '));
  console.log('COMBO', comboText.replace(/\n/g,' | '));
  console.log('SEARCH', searchText.replace(/\n/g,' | '));
  console.log('MODAL_OPEN', modalOpen);
  console.log('ERRORS', errors.length);
  errors.forEach(e => console.log('  ', e));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
