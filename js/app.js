/* ============================================================
 * 玄空风水系统 · 前端应用
 * 数据：base.js / search.js / combos.js / rules.js / cases.js
 * 引擎：engine/paipan.js
 * ============================================================ */
(function () {
  'use strict';
  const FS = window.FS;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const DATA = {
    combos: window.FS_COMBOS || [],
    rules: window.FS_RULES || {},
    cases: window.FS_CASES || [],
    search: window.FS_SEARCH || { docs: [], index: { bigram: {} } }
  };

  const state = { tab: 'paipan', lastChart: null, lastYear: 2026, lastLiunian: null, scorePalace: null, xiangTop: false, tags: {}, pendingTag: null, chartKey: '' };
  window.__fsState = state;
  function sendToWuxing(p) {
    const payload = { type: 'xk-fill', palace: p };
    const c = state.lastChart;
    if (c) {
      if (c.shanGrid && c.shanGrid[p]) payload.shan = c.shanGrid[p];
      if (c.xiangGrid && c.xiangGrid[p]) payload.xiang = c.xiangGrid[p];
      payload.yun = c.yun;
    }
    if (state.lastLiunian && state.lastLiunian.grid && state.lastLiunian.grid[p]) payload.liunian = state.lastLiunian.grid[p];
    const fr = document.getElementById('wuxingFrame');
    if (fr && fr.contentWindow) fr.contentWindow.postMessage(payload, '*');
  }
  function goScore(p) {
    state.scorePalace = p;
    go('wuxing');
    setTimeout(() => sendToWuxing(p), 500);
  }

  /* ---------- 宫位标签（人物/厨房/卫生间/生肖） ---------- */
  const TAG_ZODIAC = ['鼠','牛','虎','兔','龙','蛇','马','羊','猴','鸡','狗','猪'];
  const TAG_PERSON = ['宅主','宅母','长子','长女','中男','中女','少男','少女'];
  function tagStore() { try { return JSON.parse(localStorage.getItem('xk_palace_tags') || '{}'); } catch (e) { return {}; } }
  function saveTags() { const all = tagStore(); all[state.chartKey] = state.tags; try { localStorage.setItem('xk_palace_tags', JSON.stringify(all)); } catch (e) {} }
  function loadTags() { state.tags = (tagStore()[state.chartKey]) || {}; }
  function tagClass(t) { return t === '厨房' ? 'c-kitchen' : (t === '卫生间' ? 'c-toilet' : (TAG_PERSON.indexOf(t) >= 0 ? 'c-person' : 'c-zodiac')); }

  /* ---------- 通用组件 ---------- */
  function badge(text, cls) { return `<span class="tag ${cls || 'gray'}">${esc(text)}</span>`; }
  function confBadge(c) {
    if (c === '高' || c === 'high') return badge('原文明确', 'ok');
    if (c === '中' || c === 'medium') return badge('部分原文', 'warn');
    if (c === '低' || c === 'low') return badge('待确认', 'bad');
    return badge(c || '待确认', 'warn');
  }
  function modal(title, html) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = html;
    $('#modalMask').classList.remove('hidden');
  }
  function closeModal() { $('#modalMask').classList.add('hidden'); }
  $('#modalClose').onclick = closeModal;
  $('#modalMask').addEventListener('click', e => { if (e.target.id === 'modalMask') closeModal(); });

  function rulesList(cat) {
    const arr = DATA.rules[cat] || [];
    if (!arr.length) return `<div class="empty">该分类暂未从资料中提取到明确规则，已列入“待确认”，不臆造。</div>`;
    return arr.map(r => `
      <div class="result">
        <div class="rhead">
          <div class="rtitle">${esc(r.topic || '未命名规则')} ${confBadge(r.confidence)}</div>
          <div class="rmeta">${esc(r.source_file || '')}</div>
        </div>
        <div class="snippet">${esc(r.rule || '')}</div>
        ${r.source_quote ? `<div class="quote-block">原文：${esc(r.source_quote)}</div>` : ''}
        ${r.notes ? `<div class="muted">备注：${esc(r.notes)}</div>` : ''}
      </div>`).join('');
  }

  /* ---------- 标准释义（太岁图 / 九星释义图，逐字录入） ---------- */
  function taiSuiCardHTML() {
    const I = window.FS_INTERP;
    if (!I || !I.taiSui) return '';
    return `<div class="card">
      <h3>太岁四类（《太岁定义图》原文）</h3>
      <div class="tai-sui-grid">${I.taiSui.map(t => `
        <div class="ts-card">
          <div class="ts-name">${esc(t.name)}</div>
          <div class="ts-role">${esc(t.role)}</div>
          <div class="ts-desc">${esc(t.desc)}</div>
        </div>`).join('')}</div>
      <p class="muted" style="margin-top:10px">以上为图片原文。下方“按出生年支查询”所用六冲/六害/三刑为通用地支关系，仅作查询工具，不是龙老师原文断语。</p>
    </div>`;
  }
  function taiSuiQueryCard(year) {
    const zhis = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    return `<div class="card">
      <h3>太岁查询（按出生年支）</h3>
      <div class="row">
        <div class="field"><label>出生年支</label><select id="tsBirth">${zhis.map(z => `<option value="${z}">${z}</option>`).join('')}</select></div>
        <div class="field"><label>流年</label><input id="tsQYear" type="number" value="${year}"></div>
        <button class="btn primary" id="tsQBtn">查询</button>
      </div>
      <div id="tsQOut" style="margin-top:10px"></div>
    </div>`;
  }
  function bindTaiSuiQuery(year) {
    const btn = $('#tsQBtn');
    if (!btn) return;
    const run = () => {
      const b = $('#tsBirth').value;
      const y = parseInt($('#tsQYear').value, 10) || year;
      const ts = FS.engine.taiSui(y);
      const yz = ts.zhi;
      const types = window.FS_INTERP.taiSuiTypes(b, yz);
      const I = window.FS_INTERP;
      const hits = types.map(k => {
        const t = I.taiSui.find(x => x.key === k);
        return `<div class="ts-hit"><b>${esc(t.name)}</b>（${esc(t.role)}）：${esc(t.desc)}</div>`;
      }).join('');
      $('#tsQOut').innerHTML = `<div class="snippet">${y} 年为<b>${esc(yz)}</b>年；出生年支<b>${esc(b)}</b>。${hits || '<span class="muted">该年与出生年支无值/冲/害/刑关系。</span>'}</div>`;
    };
    btn.onclick = run;
    run();
  }
  function starSetHTML(key) {
    const I = window.FS_INTERP;
    if (!I) return '';
    const data = key === '8' ? I.liuNianBaYun : I.liuNianJiuYun;
    const title = key === '8' ? '八运期间（2004–2023）' : '九运期间（2024–2043）';
    const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => {
      const e = data[n];
      return `<tr><td class="num">${n}</td><td class="ttl">${esc(e.title)}</td><td>${esc(e.detail)}</td>${e.note ? `<td class="note">${esc(e.note)}</td>` : ''}</tr>`;
    }).join('');
    return `<div class="muted" style="margin:6px 0">${title} · 按《流年九星释义》原图逐字录入</div>
      <table class="data-table"><thead><tr><th>星</th><th>名称/吉凶</th><th>释义（原文）</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  function starInterpCard(initialKey) {
    return `<div class="card">
      <h3>流年九星释义（原图两套）</h3>
      <div class="row" style="margin:6px 0">
        <button class="btn sm ${initialKey === '8' ? 'primary' : ''}" data-star="8">八运期间</button>
        <button class="btn sm ${initialKey === '9' ? 'primary' : ''}" data-star="9">九运期间</button>
      </div>
      <div id="starSetBox">${starSetHTML(initialKey)}</div>
    </div>`;
  }
  function bindStarCard(root) {
    $$('[data-star]', root).forEach(b => b.onclick = () => {
      $$('[data-star]', root).forEach(x => x.classList.toggle('primary', x === b));
      const box = $('#starSetBox', root);
      if (box) box.innerHTML = starSetHTML(b.dataset.star);
    });
  }

  /* ---------- 路由 ---------- */
  const TABS = {
    paipan: renderPaipan, liunian: renderLiunian, combos: renderCombos,
    luan: renderLuan, taisui: renderTaisui, rike: renderRike,
    cases: renderCases, search: renderSearch, rules: renderRules
  };
  const ALL_TABS = Object.keys(TABS).concat(['wuxing']);
  function saveLastTab(tab) {
    try { localStorage.setItem('xk_last_tab', tab); } catch (e) { /* 隐私模式/file:// 受限则忽略 */ }
  }
  function go(tab) {
    state.tab = tab;
    saveLastTab(tab);
    $$('#sidenav a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
    // ⑩ 五行计分是独立 iframe 模块：常驻不重载，切走再切回保留已填内容与案例列表
    const isWuxing = tab === 'wuxing';
    $('#wuxingPane').classList.toggle('hidden', !isWuxing);
    $('#content').classList.toggle('hidden', isWuxing);
    if (!isWuxing) {
      $('#content').innerHTML = '';
      (TABS[tab] || renderPaipan)();
    }
    window.scrollTo(0, 0);
  }
  $$('#sidenav a').forEach(a => a.addEventListener('click', () => go(a.dataset.tab)));

  /* ============================================================
   * ① 玄空排盘
   * ============================================================ */
  function mountainOptions(sel) {
    return FS.MOUNTAINS.map(m => `<option value="${m.c}" ${m.c === sel ? 'selected' : ''}>${m.n}山（${m.c}°，${m.p}宫·${m.y}元龙${m.yy}）</option>`).join('');
  }
  function renderPaipan() {
    const c = $('#content');
    c.innerHTML = `
      <div class="card">
        <h2>玄空排盘（运盘 / 山星 / 向星）</h2>
        <div class="row">
          <div class="field"><label>坐山（二十四山）</label>
            <select id="zuoSel">${mountainOptions(0)}</select></div>
          <div class="field"><label>坐山精确度数（0–360，可手填）</label>
            <input id="zuoDeg" type="number" min="0" max="359.99" step="0.1" value="0"></div>
          <div class="field"><label>向首度数（默认坐+180）</label>
            <input id="xiangDeg" type="number" min="0" max="359.99" step="0.1" value="180"></div>
          <div class="field"><label>元运（三元九运）</label>
            <select id="yunSel">${FS.YUN.map(y => `<option value="${y.yun}" ${y.yun === 8 ? 'selected' : ''}>${y.yun}运（${y.start}-${y.end}）</option>`).join('')}</select></div>
          <div class="field"><label>顺逆判定口径</label>
            <select id="modeSel">
              <option value="image" selected>示意图口径：入中星→卦宫天元龙（用户强调“要顶”）</option>
              <option value="mountain">坐/向自身三元龙阴阳（24山详解）</option>
              <option value="star">Excel 九星挨星阴阳（4/6/8顺，1/2/3/7/9逆）</option>
            </select></div>
          <div class="field"><label>叠加流年（红字，可留空）</label>
            <div class="lnquick">
              <input id="lnOverlay" type="number" min="1864" max="2100" placeholder="如 2027" value="${state.lastYear}">
              <button type="button" class="btn sm" data-lnq="0">今年</button>
              <button type="button" class="btn sm" data-lnq="1">+1年</button>
              <button type="button" class="btn sm" data-lnq="2">+2年</button>
              <button type="button" class="btn sm" id="lnClear">清除</button>
            </div></div>
          <div class="field"><label>视角</label>
            <label class="ck"><input type="checkbox" id="xiangTopCk" ${state.xiangTop ? 'checked' : ''}> 向首在上</label></div>
          <div class="field"><label>&nbsp;</label><button class="btn primary" id="btnCalc">起盘</button></div>
        </div>
        <p class="muted" style="margin-top:10px">说明：正向为中心 ±4.5°；兼向（替卦）为 ±4.5°～±7.5°；越界为出卦骑线/空亡。兼向替卦的具体起星算法原文不足，本版先按正向试排并标注。</p>
      </div>
      <div id="chartOut"></div>`;

    const syncZuo = () => {
      const v = parseFloat($('#zuoSel').value);
      $('#zuoDeg').value = v;
      $('#xiangDeg').value = (v + 180) % 360;
    };
    $('#zuoSel').addEventListener('change', syncZuo);
    $('#btnCalc').addEventListener('click', calcChart);
    $$('#content [data-lnq]').forEach(b => b.addEventListener('click', () => {
      const off = parseInt(b.dataset.lnq, 10);
      $('#lnOverlay').value = (off === 0 ? new Date().getFullYear() : state.lastYear + off);
      calcChart();
    }));
    $('#lnClear').addEventListener('click', () => { $('#lnOverlay').value = ''; calcChart(); });
    $('#xiangTopCk').addEventListener('change', e => { state.xiangTop = e.target.checked; calcChart(); });
    calcChart();
  }

  const CNH = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  // 顺时针（从正上方起）：离→坤→兑→乾→坎→艮→震→巽
  const CW8 = ['离', '坤', '兑', '乾', '坎', '艮', '震', '巽'];
  function gridOrder(xiangPalace) {
    const base = ['巽', '离', '坤', '震', '中', '兑', '艮', '坎', '乾']; // 上南下北·标准洛书
    if (!state.xiangTop || !xiangPalace || xiangPalace === '中') return base;
    const i = CW8.indexOf(xiangPalace);
    const rot = CW8.slice(i).concat(CW8.slice(0, i)); // 向排到正上方，其余顺时针
    // 3x3 位置：TL,TC,TR,ML,C,MR,BL,BC,BR
    return [rot[7], rot[0], rot[1], rot[6], '中', rot[2], rot[5], rot[4], rot[3]];
  }
  function gridHTML(r, lnGrid, lnY) {
    let taisuiPalace = null, wuhuangPalace = null;
    if (lnGrid && lnY) {
      try { taisuiPalace = FS.engine.taiSui(lnY).palace; wuhuangPalace = FS.engine.wuHuangOfYear(lnY).palace; } catch (e) {}
    }
    const order = gridOrder(r.xiang && r.xiang.p);
    return `<div class="grid9">${order.map(p => {
      const isZ = r.zuo && r.zuo.p === p;
      const isX = r.xiang && r.xiang.p === p;
      const yun = r.yunGrid[p], sh = r.shanGrid ? r.shanGrid[p] : '—', xi = r.xiangGrid ? r.xiangGrid[p] : '—';
      const ln = lnGrid ? lnGrid[p] : null;
      const chips = (state.tags[p] || []).map((t, i) => `<span class="chip ${tagClass(t)}" data-p="${p}" data-i="${i}" title="点击撕掉">${esc(t)} ✕</span>`).join('');
      return `<div class="palace ${isZ ? 'is-zuo' : ''} ${isX ? 'is-xiang' : ''}">
        ${isZ ? '<span class="corner">坐</span>' : ''}${isX ? '<span class="corner x">向</span>' : ''}
        <div class="pname">${p}宫${taisuiPalace === p ? '<span class="chip c-taisui">太岁</span>' : ''}${wuhuangPalace === p && wuhuangPalace !== taisuiPalace ? '<span class="chip c-wuhuang">五黄</span>' : ''}${wuhuangPalace === p && wuhuangPalace === taisuiPalace ? '<span class="chip c-wuhuang">五黄·太岁</span>' : ''}</div>
        <div class="stars">
          <span class="s-shan">${sh}</span>
          <span class="s-xiang">${xi}</span>
          ${ln != null ? `<span class="s-ln">${ln}</span>` : `<span class="s-yun">${yun}</span>`}
        </div>
        <div class="lbl">${ln != null ? `${CNH[yun]}运 · 流年${ln}` : '山 / 向' + (lnGrid ? '' : ' / 运')}</div>
        ${chips}
        <button class="sc-go" data-p="${p}" title="该宫送入⑩五行计分">计分</button>
      </div>`;
    }).join('')}</div>`;
  }

  function tagBarHTML() {
    const mk = (list, id, ph) => `<select id="${id}"><option value="">${ph}</option>${list.map(t => {
      const sel = state.pendingTag === t ? 'selected' : '';
      return `<option ${sel}>${t}</option>`;
    }).join('')}</select>`;
    const has = Object.keys(state.tags).length;
    return `<div class="tagbar no-print">
      <b>贴标签到宫</b>
      ${mk(TAG_PERSON, 'tagPerson', '选人物…')}
      ${mk(TAG_ZODIAC, 'tagZodiac', '选生肖…')}
      <button type="button" class="btn sm" data-tag="厨房">＋厨房</button>
      <button type="button" class="btn sm" data-tag="卫生间">＋卫生间</button>
      <span class="muted">选好→点宫位贴上（可连点多宫）；点宫内标签撕掉</span>
      ${has ? '<button type="button" class="btn sm ghost" id="tagClearAll">清空本盘标签</button>' : ''}
    </div>`;
  }
  function bindTagBar() {
    const rebind = () => {
      $$('#chartOut .chip[data-p]').forEach(ch => ch.onclick = (e) => {
        e.stopPropagation();
        const p = ch.dataset.p, i = parseInt(ch.dataset.i, 10);
        if (state.tags[p]) { state.tags[p].splice(i, 1); if (!state.tags[p].length) delete state.tags[p]; saveTags(); calcChart(); }
      });
      $$('#chartOut .palace').forEach(cell => cell.addEventListener('click', () => {
        if (!state.pendingTag) return;
        const p = $('.pname', cell).textContent.replace(/宫.*$/,'').trim();
        state.tags[p] = state.tags[p] || [];
        if (state.tags[p].indexOf(state.pendingTag) < 0) { state.tags[p].push(state.pendingTag); saveTags(); calcChart(); }
      }));
    };
    const tp = $('#tagPerson'); if (tp) tp.onchange = () => { state.pendingTag = tp.value || null; $('#tagZodiac').value=''; };
    const tz = $('#tagZodiac'); if (tz) tz.onchange = () => { state.pendingTag = tz.value || null; $('#tagPerson').value=''; };
    $$('#chartOut [data-tag]').forEach(b => b.onclick = () => { state.pendingTag = b.dataset.tag; $('#tagPerson').value=''; $('#tagZodiac').value=''; b.classList.add('primary'); });
    const tc = $('#tagClearAll'); if (tc) tc.onclick = () => { state.tags = {}; saveTags(); calcChart(); };
    rebind();
  }

  function calcChart() {
    const zuo = parseFloat($('#zuoDeg').value);
    const xiang = parseFloat($('#xiangDeg').value);
    const yun = parseInt($('#yunSel').value, 10);
    const mode = $('#modeSel').value;
    const lnY = parseInt($('#lnOverlay').value, 10);
    let lnGrid = null;
    if (lnY >= 1864 && lnY <= 2100) {
      const ln = FS.engine.liunian(lnY);
      lnGrid = ln.grid;
      state.lastLiunian = ln;
      state.lastYear = lnY;
    }
    const r = FS.engine.buildChart(zuo, xiang, yun, mode);
    state.lastChart = { ...r, zuoDeg: zuo, xiangDeg: xiang, mode };
    state.chartKey = [zuo, xiang, yun, (lnY >= 1864 && lnY <= 2100) ? lnY : ''].join('|');
    loadTags();

    const warn = (r.warnings || []).map(w => `<div class="alert warn">⚠ ${esc(w)}</div>`).join('');
    const dirs = r.shanDir && r.xiangDir ? `
      <div class="kv">
        <dt>山星入中</dt><dd>${r.shanCenter}（${esc(r.shanDir.detail)}）</dd>
        <dt>向星入中</dt><dd>${r.xiangCenter}（${esc(r.xiangDir.detail)}）</dd>
      </div>` : '';
    const pats = (r.pattern && r.pattern.labels.length)
      ? r.pattern.labels.map(l => badge(l, 'brand')).join(' ')
      : '<span class="muted">未识别到典型格局（或数据不足）。</span>';

    $('#chartOut').innerHTML = `
      <div class="card">
        <h2>排盘结果 ${lnY >= 1864 && lnY <= 2100 ? `<span class="tag brand">${lnY}流年叠加</span>` : ''}</h2>
        ${tagBarHTML()}
        <div class="row" style="align-items:flex-start">
          <div>${gridHTML(r, lnGrid, lnY)}</div>
          <div style="flex:1;min-width:280px">
            <div class="kv">
              <dt>坐山</dt><dd>${r.zuo ? `${r.zuo.n}山 ${r.zuo.c}°（${r.zuo.p}宫·${r.zuo.y}元龙${r.zuo.yy}）·${esc(r.zuo.kind)}` : '—'}</dd>
              <dt>向首</dt><dd>${r.xiang ? `${r.xiang.n}向 ${r.xiang.c}°（${r.xiang.p}宫·${r.xiang.y}元龙${r.xiang.yy}）·${esc(r.xiang.kind)}` : '—'}</dd>
              <dt>元运</dt><dd>${yun}运（${(FS.YUN.find(y => y.yun === yun) || {}).start ? FS.YUN.find(y => y.yun === yun).start + '-' + FS.YUN.find(y => y.yun === yun).end : '年份待确认'}），当令旺星 ${yun}</dd>
            </div>
            <h3>顺逆依据</h3>${dirs}
            <p class="muted" style="margin-top:8px;font-size:12px">常见排盘错误修正/标注：① 顺逆判定混用流派——本盘三套口径可选，默认龙老师「入中星→卦宫天元龙」口径；② 兼向替卦被静默按正向排——本盘遇兼向出警告并标注；③ 流年盘不标太岁、五黄——本盘红字即流年飞星，宫内红/黄签标注太岁、五黄位。</p>
            <h3>格局初判</h3><div class="pill-row">${pats}</div>
            <p class="muted">${esc(r.pattern ? r.pattern.note : '')}</p>
          </div>
        </div>
        ${warn}
        <div class="no-print" style="margin-top:14px">
          <button class="btn" onclick="window.__exportReport()">导出本盘报告（打印/存PDF）</button>
        </div>
      </div>
      ${(yun === 8 || yun === 9)
        ? `<div style="margin-top:16px">${starInterpCard(yun === 8 ? '8' : '9')}</div>`
        : `<div class="card"><h3>九星释义</h3><p class="muted">《流年九星释义》图仅给出八运、九运两套。本盘为 ${yun} 运，其余元运的星义待龙老师资料补充，暂不套用。</p></div>`}`;
    bindStarCard($('#chartOut'));
    bindTagBar();
    $$('.sc-go').forEach(b => b.onclick = (e) => { e.stopPropagation(); goScore(b.dataset.p); });
  }

  /* ============================================================
   * ② 流年流月
   * ============================================================ */
  function renderLiunian() {
    $('#content').innerHTML = `
      <div class="card">
        <h2>流年飞星 / 太岁 / 五黄</h2>
        <div class="row">
          <div class="field"><label>年份</label><input id="lnYear" type="number" value="${state.lastYear}" min="1864" max="2100"></div>
          <button class="btn primary" id="lnGo">计算</button>
        </div>
        <div id="lnOut" style="margin-top:16px"></div>
      </div>
      <div id="lnExtra" style="margin-top:16px"></div>
      <div class="card"><h2>流月飞星</h2>
        <div class="alert warn">龙老师资料中“流月飞星”的起法与逐月排布仅见零星表述（原文约 2 处），不足以还原完整算法。本版不臆造，待用户补充资料或确认口径后接入。</div>
        ${rulesList('liuYue')}
      </div>`;
    $('#lnGo').onclick = () => { state.lastYear = parseInt($('#lnYear').value, 10) || 2026; drawLiunian(); };
    drawLiunian();
  }
  function drawLiunian() {
    const y = state.lastYear;
    const ln = FS.engine.liunian(y);
    state.lastLiunian = ln;
    const ts = FS.engine.taiSui(y);
    const wh = FS.engine.wuHuangOfYear(y);
    const order = ['巽', '离', '坤', '震', '中', '兑', '艮', '坎', '乾'];
    const cells = order.map(p => `<div class="palace"><div class="pname">${p}宫</div><div class="stars"><span class="s-shan">${ln.grid[p]}</span></div><div class="lbl">${p === ts.palace ? '太岁' : ''}${p === wh.palace ? ' · 五黄' : ''}</div><button class="sc-go" data-p="${p}" title="该宫流年星送入⑩五行计分">计分</button></div>`).join('');
    $('#lnOut').innerHTML = `
      <div class="row" style="align-items:flex-start">
        <div class="grid9">${cells}</div>
        <div style="flex:1;min-width:260px">
          <div class="kv">
            <dt>流年入中</dt><dd>${ln.center} 白（年紫白，通用推算法；龙老师若另有起法以资料为准）</dd>
            <dt>太岁</dt><dd>${ts.zhi}年，太岁在${ts.palace}宫</dd>
            <dt>岁破</dt><dd>${ts.suiPoPalace}宫（对宫）</dd>
            <dt>五黄</dt><dd>${wh.palace}宫${wh.palace === ts.palace ? '（与太岁同宫，需重点防范）' : ''}</dd>
          </div>
          <p class="muted" style="margin-top:8px">年星一律顺飞。${y} 年盘：${Object.entries(ln.grid).map(([k, v]) => k + v).join('，')}</p>
        </div>
      </div>
      <h3>资料中相关原文</h3>${rulesList('liuNian')}
      <h3>太岁 / 五黄原文</h3>${rulesList('taiSui')}${rulesList('wuHuang')}`;
    $$('#lnOut .sc-go').forEach(b => b.onclick = () => goScore(b.dataset.p));
    const extra = $('#lnExtra');
    extra.innerHTML = taiSuiCardHTML() + taiSuiQueryCard(y) + starInterpCard((y >= 2004 && y <= 2023) ? '8' : '9');
    bindTaiSuiQuery(y);
    bindStarCard(extra);
  }

  /* ============================================================
   * ③ 双星组合断事
   * ============================================================ */
  let comboFilter = { q: '', rel: '' };
  function renderCombos() {
    const rels = [...new Set(DATA.combos.map(c => c.relation).filter(Boolean))];
    $('#content').innerHTML = `
      <div class="card">
        <h2>双星组合断事（来自《双星断事》原文）</h2>
        <div class="row">
          <div class="field" style="flex:1"><label>搜索（星数 / 关键词 / 断语）</label><input id="comboQ" placeholder="如：14、25、旺、衰、煞" value="${esc(comboFilter.q)}"></div>
          <div class="field"><label>关系筛选</label><select id="comboRel"><option value="">全部</option>${rels.map(r => `<option ${r === comboFilter.rel ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></div>
        </div>
        <div id="comboList" style="margin-top:14px"></div>
      </div>`;
    $('#comboQ').addEventListener('input', e => { comboFilter.q = e.target.value; drawCombos(); });
    $('#comboRel').addEventListener('change', e => { comboFilter.rel = e.target.value; drawCombos(); });
    drawCombos();
  }
  function drawCombos() {
    const q = comboFilter.q.trim().toLowerCase();
    const list = DATA.combos.filter(c => {
      if (comboFilter.rel && c.relation !== comboFilter.rel) return false;
      if (!q) return true;
      return JSON.stringify(c).toLowerCase().includes(q);
    });
    const box = $('#comboList');
    if (!list.length) { box.innerHTML = `<div class="empty">没有匹配的双星条目。${DATA.combos.length ? '' : '（规则数据尚未导入，请先运行 tools/build_data.py）'}</div>`; return; }
    box.innerHTML = `<div class="muted" style="margin-bottom:10px">共 ${list.length} 条</div><div class="combo-grid">` +
      list.map(c => `
        <div class="combo" data-id="${esc(c.id)}">
          <div class="head"><span class="pair">${esc(c.pair || c.stars || '')}</span>${confBadge(c.confidence)}</div>
          <div class="title">${esc(c.title || '')}</div>
          <div class="rel">${esc(c.relation || '')}${c.dangling ? ' · ' + esc(c.dangling) : ''}</div>
          <div class="brief">${esc((c.shuaisi || c.luanTou || c.raw || '').slice(0, 90))}</div>
        </div>`).join('') + `</div>`;
    $$('.combo', box).forEach(el => el.onclick = () => {
      const c = DATA.combos.find(x => String(x.id) === el.dataset.id);
      if (!c) return;
      modal(`双星 ${c.pair || c.stars || ''} · ${c.title || ''}`, `
        <div class="pill-row">${confBadge(c.confidence)}${c.relation ? badge(c.relation, 'info') : ''}${c.dangling ? badge(c.dangling, 'warn') : ''}</div>
        ${c.shuaisi ? `<h3>衰死/旺相</h3><div class="snippet">${esc(c.shuaisi)}</div>` : ''}
        ${c.luanTou ? `<h3>峦头配合</h3><div class="snippet">${esc(c.luanTou)}</div>` : ''}
        ${c.classics ? `<h3>经典/口诀</h3><div class="quote-block">${Array.isArray(c.classics) ? c.classics.map(q => `${q.book ? `《${esc(q.book)}》：` : ''}${esc(q.quote || q)}`).join('<br>') : esc(c.classics)}</div>` : ''}
        ${c.raw ? `<h3>原文摘录</h3><div class="quote-block">${esc(c.raw)}</div>` : ''}
        ${c.notes ? `<div class="alert info">${esc(c.notes)}</div>` : ''}
      `);
    });
  }

  /* ============================================================
   * ④ 峦头 / 形煞 / 水法
   * ============================================================ */
  function renderLuan() {
    $('#content').innerHTML = `
      <div class="card">
        <h2>峦头 · 形煞 · 水法</h2>
        <div class="tabs-sub">
          <button data-cat="luanTou" class="active">峦头/形煞</button>
          <button data-cat="shuiFa">水法（通气/相见/消亡水）</button>
        </div>
        <div id="luanOut"></div>
      </div>`;
    const draw = cat => {
      $$('.tabs-sub button').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
      $('#luanOut').innerHTML = rulesList(cat);
    };
    $$('.tabs-sub button').forEach(b => b.onclick = () => draw(b.dataset.cat));
    draw('luanTou');
  }

  /* ============================================================
   * ⑤ 太岁 / 三煞 / 五黄
   * ============================================================ */
  function renderTaisui() {
    $('#content').innerHTML = `
      <div class="card">
        <h2>太岁 · 三煞 · 五黄</h2>
        <div class="row">
          <div class="field"><label>年份</label><input id="tsYear" type="number" value="${state.lastYear}"></div>
          <button class="btn primary" id="tsGo">计算</button>
        </div>
        <div id="tsOut" style="margin-top:14px"></div>
      </div>
      <div id="tsExtra" style="margin-top:16px"></div>
      <div class="card"><h2>三煞（原文提取）</h2>
        <div class="alert warn">资料中“三煞”仅见少量表述（约 9 处），完整的三煞方位起法与化解口径不足，以下为原文片段，不补外部算法。</div>
        ${rulesList('sanSha')}
      </div>
      <div class="card"><h2>太岁 / 五黄原文</h2>${rulesList('taiSui')}${rulesList('wuHuang')}</div>`;
    $('#tsGo').onclick = () => { state.lastYear = parseInt($('#tsYear').value, 10) || 2026; drawTs(); };
    drawTs();
  }
  function drawTs() {
    const y = state.lastYear, ts = FS.engine.taiSui(y), wh = FS.engine.wuHuangOfYear(y);
    $('#tsOut').innerHTML = `
      <div class="kv">
        <dt>太岁</dt><dd>${ts.zhi}年，太岁方在${ts.palace}宫</dd>
        <dt>岁破（对宫）</dt><dd>${ts.suiPoPalace}宫</dd>
        <dt>流年五黄</dt><dd>${wh.palace}宫${wh.palace === ts.palace ? '（与太岁同宫）' : ''}</dd>
      </div>
      <p class="muted">三煞方位需以龙老师确认的起法为准，本页不自动推算。</p>`;
    const extra = $('#tsExtra');
    extra.innerHTML = taiSuiCardHTML() + taiSuiQueryCard(y);
    bindTaiSuiQuery(y);
  }

  /* ============================================================
   * ⑥ 日课校验
   * ============================================================ */
  function renderRike() {
    $('#content').innerHTML = `
      <div class="card">
        <h2>日课校验（择日）</h2>
        <div class="alert bad">龙老师资料中“日课/择日”的完整校验规则（如坐山分金、时辰吉凶、四柱与山向生克等）原文不足（约 18 处零散提及）。本系统不使用外部择日口诀臆造校验结论；待补充资料后接入。</div>
        ${rulesList('riKe')}
      </div>`;
  }

  /* ============================================================
   * ⑦ 案例库
   * ============================================================ */
  function renderCases() {
    const list = DATA.cases;
    $('#content').innerHTML = `
      <div class="card">
        <h2>案例库（来自《玄空风水实例判断》等）</h2>
        <div class="muted" style="margin-bottom:12px">共 ${list.length} 个案例。</div>
        <div id="caseList"></div>
      </div>`;
    const box = $('#caseList');
    if (!list.length) { box.innerHTML = `<div class="empty">案例数据尚未导入（运行 tools/build_data.py 后生成）。</div>`; return; }
    box.innerHTML = '<div class="combo-grid">' + list.map(c => `
      <div class="combo" data-id="${esc(c.id)}">
        <div class="head"><span class="pair">${esc(c.zuo || '')}${c.xiang ? '·' + esc(c.xiang) : ''}</span>${confBadge(c.confidence)}</div>
        <div class="title">${esc(c.title || '未命名案例')}</div>
        <div class="rel">${esc([c.yun, c.year].filter(Boolean).join(' / '))}</div>
        <div class="brief">${esc((c.summary || c.analysis || '').slice(0, 100))}</div>
      </div>`).join('') + '</div>';
    $$('.combo', box).forEach(el => el.onclick = () => {
      const c = list.find(x => String(x.id) === el.dataset.id);
      modal(`案例：${c.title || ''}`, `
        <div class="pill-row">${confBadge(c.confidence)}${c.yun ? badge(c.yun + '运', 'brand') : ''}${c.year ? badge(String(c.year), 'info') : ''}</div>
        ${c.summary ? `<h3>概要</h3><div class="snippet">${esc(c.summary)}</div>` : ''}
        ${c.analysis ? `<h3>分析</h3><div class="snippet">${esc(c.analysis)}</div>` : ''}
        ${c.source_quote ? `<h3>原文</h3><div class="quote-block">${esc(c.source_quote)}</div>` : ''}
        ${c.raw ? `<h3>原始记录</h3><div class="quote-block">${esc(c.raw)}</div>` : ''}
        ${c.notes ? `<div class="alert info">${esc(c.notes)}</div>` : ''}
      `);
    });
  }

  /* ============================================================
   * ⑧ 原文全文检索
   * ============================================================ */
  function renderSearch() {
    const docs = DATA.search.docs || [];
    $('#content').innerHTML = `
      <div class="card">
        <h2>原文全文检索（${docs.length} 篇，约 ${(DATA.search.index && DATA.search.index.totalChars) || '—'} 字）</h2>
        <div class="search-box">
          <input id="q" placeholder="输入关键词，如：双星会向、五黄、通气、上山下水、子山午向" />
          <button class="btn primary" id="qGo">检索</button>
        </div>
        <div class="muted" style="margin-top:8px">已索引：${docs.map(d => esc(d.title)).join('、')}</div>
        <div id="searchRes" style="margin-top:16px"></div>
      </div>`;
    const doSearch = () => {
      const q = $('#q').value.trim();
      const box = $('#searchRes');
      if (!q) { box.innerHTML = '<div class="empty">请输入关键词。</div>'; return; }
      const hits = searchDocs(q);
      if (!hits.length) { box.innerHTML = `<div class="empty">未在原文中找到“${esc(q)}”。</div>`; return; }
      box.innerHTML = `<div class="muted" style="margin-bottom:10px">命中 ${hits.length} 条</div>` + hits.map(h => `
        <div class="result">
          <div class="rhead"><div class="rtitle">${esc(h.doc.title)}</div><div class="rmeta">${esc(h.doc.source || '')} · 相关度 ${h.score}</div></div>
          <div class="snippet">${h.snippet}</div>
          <button class="btn sm" style="margin-top:8px" data-doc="${esc(h.doc.id)}">查看全文</button>
        </div>`).join('');
      $$('button[data-doc]', box).forEach(b => b.onclick = () => {
        const d = docs.find(x => String(x.id) === b.dataset.doc);
        modal(d.title, `<div class="quote-block" style="max-height:60vh;overflow:auto">${esc(d.text)}</div>`);
      });
    };
    $('#qGo').onclick = doSearch;
    $('#q').addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });
    $('#q').focus();
  }

  function bigrams(s) {
    const out = [];
    for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2));
    return out;
  }
  function highlight(text, q) {
    const terms = [q, ...bigrams(q)].filter((v, i, a) => v && a.indexOf(v) === i);
    let html = esc(text);
    terms.sort((a, b) => b.length - a.length).forEach(t => {
      const re = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
      html = html.replace(re, m => `<mark>${m}</mark>`);
    });
    return html;
  }
  function searchDocs(q) {
    const idx = (DATA.search.index && DATA.search.index.bigram) || DATA.search.index || {};
    const grams = bigrams(q);
    const scores = {};
    grams.forEach(g => {
      const map = idx[g];
      if (!map) return;
      Object.entries(map).forEach(([docId, cnt]) => { scores[docId] = (scores[docId] || 0) + cnt; });
    });
    // 兜底：单字、或二元词未命中时，直接做原文子串计数
    if (!Object.keys(scores).length) {
      (DATA.search.docs || []).forEach(d => {
        const cnt = d.text.split(q).length - 1;
        if (cnt > 0) scores[d.id] = cnt;
      });
    }
    const hits = Object.entries(scores).sort((a, b) => b[1] - a[1]).slice(0, 30);
    return hits.map(([docId, score]) => {
      const doc = DATA.search.docs.find(d => String(d.id) === String(docId));
      if (!doc) return null;
      const pos = findSnippetPos(doc.text, q, grams);
      const start = Math.max(0, pos - 60), end = Math.min(doc.text.length, pos + 160);
      const snip = (start > 0 ? '…' : '') + doc.text.slice(start, end) + (end < doc.text.length ? '…' : '');
      return { doc, score, snippet: highlight(snip, q) };
    }).filter(Boolean);
  }
  function findSnippetPos(text, q, grams) {
    let best = -1, bestHits = 0;
    for (const g of grams) {
      const i = text.indexOf(g);
      if (i >= 0) {
        const cnt = (text.match(new RegExp(g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
        if (cnt > bestHits) { bestHits = cnt; best = i; }
      }
    }
    if (best < 0) best = text.indexOf(q);
    return best < 0 ? 0 : best;
  }

  /* ============================================================
   * ⑨ 规则库与待确认
   * ============================================================ */
  const PENDING = [
    { t: '顺逆飞判定口径（三套并存，未擅自二选一）', d: '①示意图：入中星所在卦宫的天元龙阴阳（用户强调“要顶”，默认）；②24山详解：坐/向自身三元龙阴阳；③Excel《九星挨星阴阳》：入中星自身阴阳（4/6/8顺，1/2/3/7/9逆，5无定）。三者在“2黑”等星上结论不同，需龙老师确认以哪套为准。' },
    { t: 'Excel 九运酉山卯向度数疑似偏移', d: 'Excel 写酉约277.5–292.5°、卯约97.5–112.5°；按《坐向速记卡》《24山坐向详解》，酉全山为262.5–277.5°（正向265.5–274.5），卯全山82.5–97.5°（正向85.5–94.5）。引擎采用两份PDF一致口径，Excel原值保留待确认。' },
    { t: '兼向/替卦起星算法', d: '资料中“替卦”仅约2处提及，未给完整起星与飞布规则。当前仅识别兼向并提示，不计算替卦盘。' },
    { t: '流月飞星', d: '原文仅约2处，缺逐月入中与飞布规则，待补资料。' },
    { t: '日课/择日校验', d: '原文约18处零散提及，缺四柱、分金、时辰吉凶与山向生克的完整校验法，待补资料。' },
    { t: '三煞完整起法与化解', d: '原文约9处，缺三煞方位推算与化解细则，待补资料。' },
    { t: '流年/年星起法', d: '当前采用通用年紫白（2024三碧入中、逐年递减，与原文“2026一白入中”一致）。若龙老师另有起星公式，以原文为准。' },
    { t: '九运“无旺山旺向”等定论', d: '速记卡称九运与一运皆无旺山旺向、宜取双星会向/会坐及卦气相通救应；该表述需确认是否作为定论。' },
    { t: '亡水/消水“先天→后天”方向矛盾', d: '原文首句称消水“从先天流到后天”，举例却为先天离→后天离、亡水为后天离→先天离；申→甲又作“先天巽→后天巽”。文字与方向存在对调/口误可能，当前原样收录，未替用户判定。' },
    { t: '太岁“破/穿”与图片“害”的关系', d: '图片四类为值/冲/害/刑；原文另列“破太岁、穿”（卯午破、丑未穿）。当前按通用六冲/六害/三刑查询，未把破、穿并入害，是否为独立类别待确认。' },
    { t: '七赤“退流凶”疑为“退气凶”', d: '《流年九星释义》图原文作“退流凶”，玄空常用词为“退气”。系统照录原图并标注疑义，未擅自改字。' }
  ];
  function renderRules() {
    const cats = [
      ['yuanYun', '三元九运'], ['paiPan', '排盘/起星'], ['liuNian', '流年飞星'],
      ['liuYue', '流月飞星'], ['taiSui', '太岁'], ['sanSha', '三煞'], ['wuHuang', '五黄'],
      ['luanTou', '峦头形煞'], ['shuiFa', '水法'], ['riKe', '日课'], ['other', '其他']
    ];
    $('#content').innerHTML = `
      <div class="card">
        <h2>口径冲突与待确认清单</h2>
        <div class="alert info">以下为资料内部不一致或原文缺失项。系统不自行改口径、不补外部流派算法；请龙老师/用户逐项确认后，再固化为规则。</div>
        ${PENDING.map(p => `<div class="result"><div class="rtitle">${esc(p.t)}</div><div class="snippet">${esc(p.d)}</div></div>`).join('')}
      </div>
      ${cats.map(([k, name]) => `
        <div class="card"><h2>${esc(name)} <span class="muted">（${(DATA.rules[k] || []).length} 条）</span></h2>${rulesList(k)}</div>
      `).join('')}`;
  }

  /* ---------- 报告导出 ---------- */
  window.__exportReport = function () {
    const r = state.lastChart;
    if (!r) { alert('请先起盘。'); return; }
    const order = ['巽', '离', '坤', '震', '中', '兑', '艮', '坎', '乾'];
    const cells = order.map(p => `<td style="border:1px solid #999;text-align:center;padding:8px;min-width:70px">
      <div style="font-size:11px;color:#666">${p}宫</div>
      <div style="font-size:12px;color:#888">运${r.yunGrid[p]}</div>
      <div style="font-size:18px;font-weight:800;color:#8a2b23">${r.shanGrid ? r.shanGrid[p] : '—'}</div>
      <div style="font-size:18px;font-weight:800;color:#2b5fa8">${r.xiangGrid ? r.xiangGrid[p] : '—'}</div>
    </td>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>玄空排盘报告</title>
      <style>body{font-family:"Microsoft YaHei",sans-serif;color:#222;max-width:820px;margin:30px auto;padding:0 20px}
      h1{font-size:20px}table{border-collapse:collapse}td{height:78px}.kv{display:grid;grid-template-columns:120px 1fr;gap:6px;margin:14px 0}
      .m{color:#666;font-size:12px}.w{color:#8a2b23}.b{color:#2b5fa8}</style></head><body>
      <h1>玄空风水排盘报告</h1>
      <div class="m">生成时间：${new Date().toLocaleString('zh-CN')}　口径：龙老师资料（示意图/24山详解/Excel 三套顺逆可切换）</div>
      <div class="kv">
        <div>坐山</div><div>${r.zuo ? r.zuo.n + '山 ' + r.zuoDeg + '°（' + r.zuo.p + '宫·' + r.zuo.y + '元龙' + r.zuo.yy + '）·' + r.zuo.kind : '—'}</div>
        <div>向首</div><div>${r.xiang ? r.xiang.n + '向 ' + r.xiangDeg + '°（' + r.xiang.p + '宫·' + r.xiang.y + '元龙' + r.xiang.yy + '）·' + r.xiang.kind : '—'}</div>
        <div>元运</div><div>${r.yun}运</div>
        <div>顺逆口径</div><div>${esc(r.shanDir ? r.shanDir.basis : '')}；山星 ${r.shanCenter}、向星 ${r.xiangCenter}</div>
        <div>格局初判</div><div>${(r.pattern && r.pattern.labels.length) ? r.pattern.labels.join('；') : '无典型格局'}</div>
      </div>
      <table><tr>${cells.slice(0, 3).join('')}</tr><tr>${cells.slice(3, 6).join('')}</tr><tr>${cells.slice(6, 9).join('')}</tr></table>
      <p class="m">注：运/山/向三数分别为灰色运星、红色山星、蓝色向星。兼向替卦、流月、日课、三煞等缺失规则见系统“规则库与待确认”。本报告为资料整理与机械排盘，不构成决策依据。</p>
      <script>window.onload=function(){window.print()}<\/script>
      </body></html>`;
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
  };

  $('#btnExport').onclick = () => { if (state.tab === 'paipan') window.__exportReport(); else go('paipan'); setTimeout(() => window.__exportReport(), 300); };
  $('#btnAbout').onclick = () => { go('rules'); };

  // 启动：恢复上次所在模块（刷新/重载后回到原页）；无记录或记录失效则默认排盘
  let lastTab = 'paipan';
  try {
    const saved = localStorage.getItem('xk_last_tab');
    if (saved && ALL_TABS.includes(saved)) lastTab = saved;
  } catch (e) { /* 忽略 */ }
  go(lastTab);
})();
