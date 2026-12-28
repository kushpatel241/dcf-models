{
const U = window.UI, { esc, money, pct, spct, ud, kpi } = U;
const CO = window.COVERAGE, by = Object.fromEntries(CO.map(c => [c.id, c])), P = window.PROFILE;
const app = document.getElementById('app'), nav = document.getElementById('nav');
const NAV = [['home', 'Home'], ['models', 'DCF Models'], ['research', 'Investment Research'], ['valuation', 'Valuation Analysis'], ['pitchbooks', 'Pitchbooks'], ['methodology', 'Methodology'], ['about', 'About']];
const plain = s => String(s).replace(/<[^>]+>/g, '');
const pdec = v => v == null ? '–' : pct(v, 2);
const vs = (v, p) => ud(v / p - 1, 0);
const viewTag = c => `<span class="tag ${c.viewCls}">${esc(c.view)}</span>`;
const band = (title, body, id = '', cls = '') => `<section class="band sec ${cls}"${id ? ` id="s-${id}"` : ''}><div class="wrap">${title ? `<h2>${title}</h2>` : ''}${body}</div></section>`;
const full = y => !/^(Q\d|9M)/.test(y);

/* ---------- loading the model tabs only when a page needs them ---------- */
const loading = {};
const load = id => loading[id] = loading[id] || new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = `data/${id}.js`; s.onload = () => { if (window.DCF?.[id]) (window.SHEETS = window.SHEETS || {})[id] = window.DCF[id].sheets; ok(); }; s.onerror = no; document.head.append(s);
});

/* ---------- pieces ---------- */
const FILES = [['report', 'Research report (PDF)'], ['pitch', 'Pitchbook (PowerPoint)'], ['model', 'DCF model (Excel)'], ['summary', 'Valuation summary (Word)']];
function downloads(c, keys = ['report', 'pitch', 'model', 'summary']) {
  const have = FILES.filter(([k]) => keys.includes(k) && c.files[k]);
  if (U.embedded) return `<p class="small dlnote">Downloads (${have.map(([, t]) => t).join(', ')}) work on the public site, not in this preview.</p>`;
  const miss = keys.includes('model') && !c.files.model ? '<p class="small dlnote">The Excel model for this company is not attached yet.</p>' : '';
  return `<div class="dl">${have.map(([k, t], i) => `<a${i ? '' : ' class="main"'} href="files/${encodeURIComponent(c.files[k])}" download>${t}</a>`).join('')}</div>${miss}`;
}
const tabs = (c, on) => `<nav class="cotabs" aria-label="${esc(c.short)} pages"><div class="wrap"><b>${esc(c.short)}</b>${[[c.id, 'DCF model'], ['research-' + c.id, 'Research report'], ['valuation-' + c.id, 'Valuation'], ['pitchbooks-' + c.id, 'Pitchbook']].map(([h, t], i) => `<a href="#${h}"${i === on ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</div></nav>`;
const picker = (page, id) => `<div class="tabs" role="group" aria-label="Company">${CO.map(c => `<a class="pick" href="#${page}-${c.id}"${c.id === id ? ' aria-current="true"' : ''}>${esc(c.short)}</a>`).join('')}</div>`;

/* football field: DCF ranges, then the two methods not yet done, on one axis */
function field(c, methods) {
  const dcf = c.football.filter(r => r.kind === 'dcf'), top = Math.max(c.price, ...dcf.map(r => r.hi)) * 1.18;
  const lo = Math.min(c.price, ...c.football.map(r => r.lo)), min = lo > top * .35 ? lo * .85 : 0;
  const x = v => (Math.min(v, top) - min) / (top - min) * 100;
  const row = r => {
    const cut = r.hi > top, l = x(r.lo), h = x(r.hi);
    return `<div class="ffrow"><div class="fflab"><span>${esc(r.label)}</span><span class="rv">${money(r.lo)} – ${money(r.hi)}</span></div><div class="track">
      <div class="bar${r.kind === 'ref' ? ' hist' : ''}" style="left:${l}%;width:${Math.max(.6, h - l)}%"></div>
      ${l > 9 ? `<span class="v end" style="left:${l}%">${money(r.lo)}</span>` : ''}<span class="v ${cut || h > (l > 9 ? 84 : 58) ? 'in' : 'start'}" style="left:${h}%">${l > 9 ? '' : money(r.lo) + ' – '}${money(r.hi)}${cut ? ' →' : ''}</span>
      <div class="pt" style="left:${x(c.price)}%"></div>${r.dot != null ? `<div class="dot" style="left:${x(r.dot)}%;background:${r.dot >= c.price ? 'var(--mint)' : 'var(--rose)'}"></div>` : ''}</div></div>`;
  };
  const none = t => `<div class="ffrow none"><div class="fflab">${t}</div><div class="track"><span>Not completed</span></div></div>`;
  const price = `<div class="ffrow"><div class="fflab"><strong>Current share price</strong></div><div class="track"><div class="pt" style="left:${x(c.price)}%"></div><span class="v start" style="left:calc(${x(c.price)}% + 6px)"><strong>${money(c.price)}</strong></span></div></div>`;
  const ticks = U.niceTicks(min, top, 5).filter(t => x(t) < 97);
  return `<div class="ff field">${c.football.filter(r => r.kind === 'ref').map(row).join('')}${dcf.map(row).join('')}${methods ? none('Comparable company analysis') + none('Precedent transaction analysis') : ''}${price}
    <div class="ffrow"><div></div><div class="axis">${ticks.map(t => `<span style="left:${x(t)}%">$${t}</span>`).join('')}</div></div></div>
    <div class="legend"><span><i style="background:var(--dusk)"></i>DCF range</span><span><i class="hatch"></i>Market or reported reference</span><span><i style="background:var(--mint)"></i>Our value, above price</span><span><i style="background:var(--rose)"></i>Our value, below price</span><span><i class="dash"></i>Share price</span></div>`;
}

function rangeTable(c) {
  const r = (t, a, b, m, n) => `<tr><td class="lab">${t}</td><td class="n">${a}</td><td class="n">${m}</td><td class="n">${b}</td><td class="n">${n}</td></tr>`;
  const na = t => `<tr class="na"><td class="lab">${t}</td><td colspan="4">Not completed. No calculations exist yet, so no range is shown.</td></tr>`;
  return `<div class="scroll"><table><thead><tr><th>US$ per share</th><th class="n">Low</th><th class="n">Midpoint</th><th class="n">High</th><th class="n">Our value</th></tr></thead><tbody>
    ${c.football.filter(q => q.kind === 'dcf').map(q => r(esc(q.label), money(q.lo), money(q.hi), money((q.lo + q.hi) / 2), q.dot == null ? '–' : money(q.dot))).join('')}
    ${na('Comparable company analysis')}${na('Precedent transaction analysis')}
    <tr class="b"><td class="lab">Current share price, ${esc(c.val)}</td><td class="n"></td><td class="n">${money(c.price)}</td><td class="n"></td><td class="n"></td></tr>
    ${c.football.filter(q => q.kind === 'ref').map(q => r(esc(q.label) + ' (reference)', money(q.lo), money(q.hi), money((q.lo + q.hi) / 2), '–')).join('')}</tbody></table></div>`;
}

function bridge(c) {
  let run = 0;
  const st = c.bridge.map(b => { const from = b.total ? 0 : run, to = b.total ? b.v : run + b.v; run = to; return { ...b, from, to }; });
  const x = U.scale(Math.min(0, ...st.flatMap(s => [s.from, s.to])), Math.max(0, ...st.flatMap(s => [s.from, s.to])), .02);
  return `<div class="wf">${st.map(s => `<div class="ffrow wf4"><div class="fflab"${s.total ? ' style="font-weight:600"' : ''}>${esc(s.label)}</div><div class="track" style="height:24px"><div class="bar ${s.total ? 'tot' : s.v >= 0 ? 'pos' : 'neg'}" style="top:3px;bottom:3px;left:${x(Math.min(s.from, s.to))}%;width:${Math.max(.4, Math.abs(x(s.to) - x(s.from)))}%"></div></div><div class="bn">${s.f[0]}</div><div class="bn">${s.f[2]}</div></div>`).join('')}</div>`;
}

function heat(g, c) {
  return `<p class="axislab">Rows: ${esc(g.down)}. Columns: ${esc(g.across)}. Outlined cell = base case; shading = above or below the ${money(c.price)} price.</p><div class="scroll"><table class="heat"><tr><th></th>${g.cols.map(x => `<th>${esc(x)}</th>`).join('')}</tr>
  ${g.rows.map((r, i) => `<tr><th>${esc(r.h)}</th>${r.v.map((v, j) => { const t = v / c.price - 1, a = Math.min(Math.abs(t) / .6, 1) * .55 + .1; return `<td class="${g.base && g.base[0] === i && g.base[1] === j ? 'base' : ''}" style="background:rgba(${t >= 0 ? '31,122,92' : '180,72,61'},${a})">${esc(r.f[j] === '–' ? '$0.00' : r.f[j])}<small>${spct(t, 0)}</small></td>`; }).join('')}</tr>`).join('')}</table></div>${g.note ? `<p class="small" style="margin-top:8px">${esc(g.note)}</p>` : ''}`;
}
const sens = c => `<div class="tabs" role="group" aria-label="Sensitivity table">${c.grids.map((g, i) => `<button type="button" data-g="${i}" aria-pressed="${!i}">${esc(g.down.replace('Δ ', ''))} × ${esc(g.across.replace('Δ ', ''))}</button>`).join('')}</div><h3 id="gt"></h3><div id="heat"></div>`;
function wireSens(c) {
  const show = i => { document.getElementById('gt').textContent = c.grids[i].title; document.getElementById('heat').innerHTML = heat(c.grids[i], c); app.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.g === i))); };
  app.querySelectorAll('[data-g]').forEach(b => b.onclick = () => show(+b.dataset.g)); show(0);
}
function scenarios(c) {
  const m = Math.max(c.price, ...c.scenarios.map(s => s.value)) * 1.08;
  const row = (n, note, v) => `<div class="ffrow srow"><div class="fflab">${n}<small>${note}</small></div><div class="track"><div class="bar" style="left:0;width:${Math.max(.4, v / m * 100)}%;background:${v >= c.price ? 'var(--mint)' : 'var(--rose)'}"></div><div class="pt" style="left:${c.price / m * 100}%"></div></div><div class="val">${money(v)} ${vs(v, c.price)}</div></div>`;
  return `<div class="ff">${c.scenarios.map(s => row(s.name, 'Probability ' + pct(s.p, 0), s.value)).join('')}${row('Probability-weighted', 'All three combined', c.weighted)}</div>
  <div class="cols3">${c.scenarios.map(s => `<div class="panel"><h3>${s.name}</h3><p class="small" style="margin:0;color:var(--mute)">${esc(s.text)}</p></div>`).join('')}</div>`;
}
const scenTable = c => `<div class="scroll"><table><thead><tr><th>Scenario outputs</th><th class="n">Downside</th><th class="n">Base</th><th class="n">Upside</th><th class="n">Weighted</th></tr></thead><tbody>${c.scenTable.map(r => `<tr><td class="lab">${esc(r[0])}</td>${r.slice(1).map(x => `<td class="n">${esc(x || '–')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const needs = c => `<div class="scroll"><table><thead><tr><th>What the share price assumes</th>${c.needsCols.map(x => `<th class="n">${esc(x)}</th>`).join('')}</tr></thead><tbody>${c.needs.map(r => `<tr><td class="lab">${esc(r[0])}</td>${c.needsCols.map((_, i) => `<td class="n">${esc(r[i + 1] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const finTable = c => `<div class="scroll"><table><thead><tr><th>${c.unit === 'US$ k' ? 'US$ thousands' : 'US$ millions'}, except per share and ratios</th>${c.years.map(y => `<th class="n">${esc(y)}</th>`).join('')}</tr></thead><tbody>${c.fin.map(r => `<tr${r.bold ? ' class="b"' : ''}><td class="lab">${esc(r.label)}</td>${r.f.map(v => `<td class="n">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const MARK = { pass: ['Pass', ''], none: ['Not performed', 'na'], flag: ['One flag', 'fl'] };
const audit = c => `<ul class="audit">${c.checks.map(([t, s, d]) => `<li><b class="${MARK[s][1]}">${MARK[s][0]}</b><span>${esc(t)}<small>${esc(d === 'Not performed' ? '' : d)}</small></span></li>`).join('')}</ul>`;
const srcItem = i => `${i.url ? `<a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.title)}</a>` : esc(i.title)} <span>${[i.by, i.date].filter(Boolean).map(esc).join(', ')}${i.use ? '. ' + esc(i.use) : ''}</span>`;
const srcList = c => `<div class="src">${c.sources.map(g => `<div><h3>${esc(g.group)}</h3><ol start="${g.items[0]?.n || 1}">${g.items.map(i => `<li>${srcItem(i)}</li>`).join('')}</ol></div>`).join('')}</div>`;

/* value as a multiple of price, all companies on one axis */
function overview(list) {
  const top = 4.8, x = v => Math.min(v, top) / top * 100;
  return `<div class="ff">${list.map(c => `<div class="ffrow"><div class="fflab"><a href="#${c.id}">${esc(c.short)}</a><small>Base ${money(c.base)} vs. ${money(c.price)}</small></div><div class="track"><div class="bar" style="left:${x(c.down / c.price)}%;width:${x(c.up / c.price) - x(c.down / c.price)}%"></div><div class="pt" style="left:${x(1)}%"></div><div class="dot" style="left:${x(c.base / c.price)}%;background:${c.base >= c.price ? 'var(--mint)' : 'var(--rose)'}"></div></div></div>`).join('')}
  <div class="ffrow"><div></div><div class="axis">${[0, 1, 2, 3, 4].map(t => `<span style="left:${t ? x(t) : 1.5}%">${t === 1 ? 'At price' : t + 'x'}</span>`).join('')}</div></div></div>
  <div class="legend"><span><i style="background:var(--dusk)"></i>Downside to upside</span><span><i style="background:var(--mint)"></i>Base case above price</span><span><i style="background:var(--rose)"></i>Base case below price</span><span>Value as a multiple of the share price</span></div>`;
}
const covTable = list => `<div class="scroll"><table class="cov"><thead><tr><th>Company</th><th>Our view</th><th class="n">Price</th><th class="n">Base value</th><th class="n">Weighted value</th><th class="n">Weighted vs. price</th><th>Open</th></tr></thead><tbody>${list.map(c => `<tr><td><a href="#${c.id}"><strong>${esc(c.short)}</strong></a><small>${esc(c.exchange)}: ${esc(c.ticker)}</small></td><td>${viewTag(c)}</td><td class="n">${money(c.price)}</td><td class="n">${money(c.base)}</td><td class="n">${money(c.weighted)}</td><td class="n">${vs(c.weighted, c.price)}</td><td class="links"><a href="#${c.id}">Model</a> <a href="#research-${c.id}">Report</a> <a href="#pitchbooks-${c.id}">Pitchbook</a></td></tr>`).join('')}</tbody></table></div>`;
const G = g => CO.filter(c => c.group === g);

/* ---------- pages ---------- */
const V = {};
/* newest report in core coverage, shown at the top of the home page */
function latest() {
  const c = [...G('core')].sort((a, b) => b.valISO.localeCompare(a.valISO))[0];
  const lo = Math.min(c.down, c.price), hi = Math.max(c.up, c.price), x = v => (4 + (v - lo) / (hi - lo) * 92).toFixed(2) + '%';
  return `<aside class="latest" aria-label="Latest core report"><p class="small">Latest core report, valued ${esc(c.val)}</p><h2>${esc(c.research.headline)}</h2>
    <div class="row"><strong>${esc(c.name)}</strong><span class="small">${esc(c.exchange)}: ${esc(c.ticker)}</span>${viewTag(c)}</div>
    <dl><dt>Share price</dt><dd>${money(c.price)}</dd><dt>Base-case value</dt><dd>${money(c.base)}</dd><dt>Base vs. price</dt><dd>${vs(c.base, c.price)}</dd></dl>
    <div class="rng" role="img" aria-label="Value per share from ${money(c.down)} to ${money(c.up)}, base case ${money(c.base)}, share price ${money(c.price)}"><i style="left:${x(c.down)};width:${((c.up - c.down) / (hi - lo) * 92).toFixed(2)}%"></i><u style="left:${x(c.price)}"></u><b style="left:${x(c.base)};background:${c.base >= c.price ? 'var(--mint)' : 'var(--rose)'}"></b>
      <span style="left:${x(c.price)};top:-3px;transform:translateX(-50%)">Price</span><span style="left:${x(c.base)};top:-3px;transform:translateX(-50%)">Base</span><span style="left:${x(c.down)};top:42px">Downside ${money(c.down)}</span><span style="right:calc(100% - ${x(c.up)});top:42px">Upside ${money(c.up)}</span></div>
    <div class="dl"><a class="main" href="#research-${c.id}">Read the report</a><a href="#${c.id}">See the model</a></div></aside>`;
}
V.home = () => {
  app.innerHTML = `<section class="band navy home"><div class="wrap home-top"><div><h1>Equity research built from the financial statements up</h1>
    <p class="lede">The ${esc(P.club)} researches public companies and shares the full work behind each view. Every company we cover has a three-statement forecast, a discounted cash flow valuation, a written thesis and a presentation.</p>
    <div class="dl"><a class="main" href="#models">See the DCF models</a><a href="#research">Read the research</a><a href="#about">About the club</a></div></div>${latest()}</div></section>
  ${band('Core coverage', `<p class="muted">Large and mid-size companies valued on their long-run cash flow.</p>${covTable(G('core'))}${overview(G('core'))}`)}
  ${band('Special situations', `<p class="muted">Very small companies where dilution, cash and the chance of failure matter more than growth. A standard DCF is not enough for these, so each model also values a wind-down or a total loss.</p>${covTable(G('special'))}`)}
  ${band('', `<div class="cols3"><a class="card" href="#valuation"><h3>Valuation analysis</h3><p>Football fields, sensitivity tables and scenarios for every company.</p></a><a class="card" href="#pitchbooks"><h3>Pitchbooks</h3><p>An eight-slide presentation for each valuation, built from the same model data.</p></a><a class="card" href="#methodology"><h3>Methodology</h3><p>How the models work, what was checked and what was not.</p></a></div>`)}`;
};
V.models = () => {
  const card = c => `<a class="card" href="#${c.id}"><div><h3>${esc(c.short)}</h3><span class="small">${esc(c.exchange)}: ${esc(c.ticker)}. ${esc(c.sector)}</span></div><div><span class="big ${c.base >= c.price ? 'up' : 'down'}">${spct(c.base / c.price - 1, 0)}</span><div class="small">Base case vs. share price</div></div><dl><dt>Share price</dt><dd>${money(c.price)}</dd><dt>Base-case value</dt><dd>${money(c.base)}</dd><dt>Probability-weighted</dt><dd>${money(c.weighted)}</dd><dt>${esc(c.rateName)}</dt><dd>${pdec(c.rate)}</dd><dt>Valued</dt><dd>${esc(c.val)}</dd></dl><span class="go">Open the model →</span></a>`;
  app.innerHTML = `<section class="band navy"><div class="wrap"><h1>DCF models</h1><p class="lede">Open a company to see the forecast, cost of capital, sensitivity tables, scenarios and every tab of the workbook.</p></div></section>${band('Core coverage', `<div class="cards">${G('core').map(card).join('')}</div>`)}${band('Special situations', `<div class="cards">${G('special').map(card).join('')}</div>`)}`;
};
function model(c) {
  const parts = [['forecast', 'Forecast'], ['value', 'Value per share'], ...(c.model ? [['rate', 'Cost of capital']] : []), ['sens', 'Sensitivity'], ['scen', 'Scenarios'], ['audit', 'Model audit'], ...(c.model ? [['tabs', 'Full model']] : []), ['sources', 'Sources']];
  app.innerHTML = `${tabs(c, 0)}<section class="band"><div class="wrap"><p class="meta">${esc(c.exchange)}: ${esc(c.ticker)}. ${esc(c.sector)}. Valued ${esc(c.val)}, in US dollars.</p>
    <h1>${esc(c.short)}: ${money(c.base)} base-case value against a ${money(c.price)} price</h1><p class="lede">${plain(c.research.exec[0][1])}</p>
    <div class="kpis six">${c.kpis.map(k => kpi(esc(k[0]), esc(k[1]), esc(k[2] || ''))).join('')}</div>${downloads(c)}
    <h3 style="margin-top:28px">Valuation summary, US$ per share</h3>${field(c)}</div></section>
  <nav class="sub" aria-label="Sections"><div class="wrap">${parts.map(([i, t]) => `<button type="button" data-to="s-${i}">${t}</button>`).join('')}</div></nav>
  ${band('Forecast', `<p class="small">Light blue bars are reported years; navy bars are estimates (red when negative). ${c.unit === 'US$ k' ? 'US$ thousands' : 'US$ millions'}.</p><div class="charts">${c.charts.map((k, i) => `<div class="panel"><h3>${esc(c.fin[k].label)}</h3><div class="fig" id="bc${i}"></div></div>`).join('')}</div>${finTable(c)}${c.finNote ? `<p class="small" style="margin-top:10px">${esc(c.finNote)}</p>` : ''}`, 'forecast')}
  ${band('From cash flows to value per share', `<div class="cols"><div><div class="wfhead"><span>${c.unit === 'US$ k' ? 'US$ thousands' : 'US$ millions'}, base case</span><span>Total</span><span>Per share</span></div>${bridge(c)}</div><div>${needs(c)}</div></div>`, 'value')}
  ${c.model ? band('Cost of capital', '<div id="rate"><p class="muted">Loading the model…</p></div>', 'rate') : ''}
  ${band('Sensitivity', sens(c), 'sens')}${band('Scenarios', scenarios(c) + scenTable(c), 'scen')}${band('Model audit', `<p class="muted">Checks run on December 26, 2026. Anything not done is marked as not performed.</p>${audit(c)}`, 'audit')}
  ${c.model ? band('Full model', '<p class="small">Every tab of the workbook, base case. Key outputs in green.</p><div id="tabs"></div>', 'tabs') : ''}${band('Sources', srcList(c), 'sources')}`;
  const keep = c.years.map((y, i) => full(y) ? i : -1).filter(i => i >= 0);
  c.charts.forEach((k, i) => { const ix = keep.filter(j => c.fin[k].v[j] != null); U.barChart(document.getElementById('bc' + i), ix.map(j => c.years[j].replace('FY20', "'").replace(/^20/, "'")), ix.map(j => c.fin[k].v[j]), { title: c.fin[k].label, fmt: v => Math.round(v).toLocaleString('en-US') }); });
  wireSens(c);
  app.querySelectorAll('.sub button').forEach(b => b.onclick = () => document.getElementById(b.dataset.to).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  if (c.model) load(c.id).then(() => {
    const s = window.SHEETS[c.id], r = document.getElementById('rate'); if (!r || here !== c.id) return;
    const rk = s.WACC ? 'WACC' : 'Discount Rate'; r.innerHTML = U.sheetHtml(s[rk]);
    document.getElementById('tabs').innerHTML = Object.keys(s).filter(k => k !== rk).map(k => `<details><summary>${esc(k)}</summary><div data-tab="${esc(k)}"></div></details>`).join('');
    app.querySelectorAll('#tabs details').forEach(d => d.ontoggle = () => { const e = d.querySelector('[data-tab]'); if (d.open && !e.innerHTML) e.innerHTML = U.sheetHtml(s[e.dataset.tab]); });
  }).catch(() => { const r = document.getElementById('rate'); if (r) r.innerHTML = '<p class="muted">The model tabs could not be loaded. Refresh the page to try again.</p>'; });
}

/* ---------- research report, set as a white page so it prints to PDF as is ---------- */
const LAB = { fact: 'Reported', assumption: 'Assumption', view: 'Our view' };
const refs = r => r ? ` <sup>${r.split(',').map(x => `<a href="#" data-ref="r-${x}">${x}</a>`).join(', ')}</sup>` : '';
const paras = L => L.map(([k, h, r]) => `<div class="ev ${k}"><span>${LAB[k]}</span><p>${h}${refs(r)}</p></div>`).join('');
function bars(c, k, title) {
  const r = c.fin[k], ix = c.years.map((y, i) => full(y) && r.v[i] != null ? i : -1).filter(i => i >= 0).slice(0, 9), v = ix.map(i => r.v[i]);
  const W = 480, H = 210, t = 34, b = 28, hi = Math.max(0, ...v), lo = Math.min(0, ...v), y = q => t + (hi - q) / ((hi - lo) || 1) * (H - t - b - (lo < 0 ? 14 : 0)), w = W / v.length;
  const sh = q => { const a = Math.abs(q), m = c.unit === 'US$ k' ? 1e3 : 1; const s = c.unit === 'US$ k' ? (a >= 1000 ? (a / 1000).toFixed(1) + 'M' : a.toFixed(0) + 'k') : a >= 1000 ? (a / 1000).toFixed(a >= 1e5 ? 0 : 1) + 'B' : a.toFixed(0) + 'M'; return (q < 0 ? '−' : '') + s; };
  return `<figure><figcaption>${esc(title || r.label)}, US$</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(r.label)}"><line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="#9aa5b8"/>${v.map((q, i) => `<rect x="${i * w + w * .16}" y="${Math.min(y(q), y(0))}" width="${w * .68}" height="${Math.max(1, Math.abs(y(q) - y(0)))}" fill="${/A$/.test(c.years[ix[i]]) ? '#8c9ab5' : q < 0 ? '#b4483d' : '#1f3a68'}"/><text x="${i * w + w / 2}" y="${q >= 0 ? y(q) - 6 : y(q) + 15}" text-anchor="middle">${sh(q)}</text><text x="${i * w + w / 2}" y="${H - 6}" text-anchor="middle" class="ax">${c.years[ix[i]].replace('FY20', "FY").replace(/^20/, "'")}</text>`).join('')}</svg><small>Grey = reported, navy = estimate. Source: ${c.model ? 'DCF model' : 'valuation summary'}</small></figure>`;
}
function report(c) {
  const r = c.research, T = r.thesis, S = (id, t, b) => `<section id="r-s-${id}"><h2>${t}</h2>${b}</section>`;
  const yrs = c.years.map((y, i) => i).filter(i => i < 7), tb = (rows, cls = '') => `<div class="scroll"><table class="${cls}"><thead><tr>${rows[0].map(x => `<th>${plain(x)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(q => `<tr>${q.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const th = [['Main argument', T.argument], ['Revenue growth drivers', T.growth], ['Competitive advantages', T.advantages], ['Industry trends', T.trends], ['Margin potential', T.margins], ['Upside and downside', T.valuation], ['Catalysts', T.catalysts], ['Principal risks', T.risks]];
  return `<article class="paper"><header><div class="mast"><img src="img/logo.svg" alt="" width="46" height="46"><b>${esc(P.club)}</b><span>${esc(c.sector)}</span><span>${esc(c.val)}</span></div>
    <h1>${esc(r.headline)}</h1><p class="co"><strong>${esc(c.name)}</strong> (${esc(c.exchange)}: ${esc(c.ticker)})</p></header>
    <div class="first"><div>${S('exec', 'Executive summary', paras(r.exec))}<p class="key"><b>How to read this report.</b> Each paragraph is marked <em>Reported</em> (from a filing or named source), <em>Assumption</em> (a forecast input we chose) or <em>Our view</em> (opinion). Numbers in small type refer to the source list.</p></div>
    <aside><div class="call ${c.viewCls}"><small>Our view</small><b>${esc(c.view)}</b></div><table><tbody>${[['Share price', money(c.price)], ['Base-case value', money(c.base)], ['Weighted value', money(c.weighted)], ['Weighted vs. price', spct(c.weighted / c.price - 1, 0)], ['Downside / upside', `${money(c.down)} / ${money(c.up)}`], ...(c.baseEx != null ? [['Base, exit multiple', money(c.baseEx)]] : []), [c.rateName, pdec(c.rate)], ...(c.g != null ? [['Terminal growth', pct(c.g)]] : []), ['52-week range', `${money(c.lo)} – ${money(c.hi)}`]].map(([a, b]) => `<tr><td>${esc(a)}</td><td>${b}</td></tr>`).join('')}</tbody></table><p class="by">${esc(P.club)}<br>${esc(P.name)}, ${esc(P.role)}<br>${esc(P.email)}</p></aside></div>
    ${S('overview', 'Company overview', paras(r.overview))}${S('business', 'Business model', paras(r.business))}${S('industry', 'Industry overview', paras(r.industry))}${S('comp', 'Competitive landscape', paras(r.competition))}
    ${S('history', 'Historical financial performance', paras(r.history) + `<div class="figs">${bars(c, c.charts[0])}${bars(c, c.charts[1])}</div>`)}
    ${S('growth', 'Revenue growth drivers', paras(r.growth))}${S('margins', 'Margin analysis', paras(r.margins))}
    ${S('assume', 'Forecast assumptions', tb(r.assume) + `<h3>Financial summary</h3><div class="scroll"><table class="num"><thead><tr><th>${c.unit === 'US$ k' ? 'US$ thousands' : 'US$ millions'}, except per share</th>${yrs.map(i => `<th>${esc(c.years[i])}</th>`).join('')}</tr></thead><tbody>${c.fin.map(q => `<tr${q.bold ? ' class="b"' : ''}><td>${esc(q.label)}</td>${yrs.map(i => `<td>${esc(q.f[i] || '–')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${c.finNote ? `<p class="nt">${esc(c.finNote)}</p>` : ''}`)}
    ${S('method', 'Valuation methodology', paras(r.method) + `<div class="figs one">${paperField(c)}</div>`)}
    ${S('thesis', 'Investment thesis', `<div class="ev view"><span>Our view</span><div class="scroll"><table class="th"><tbody>${th.map(([a, b]) => `<tr><td>${a}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table></div></div><h3>What could the market be missing?</h3>${paras(r.missing)}`)}
    ${S('bb', 'Bull and bear case', `<div class="bb"><div><h3>Bull case: ${money(c.up)}</h3><p>${esc(r.bull)}</p><small>${pct(c.scenarios[2].p, 0)} probability, ${spct(c.up / c.price - 1, 0)} vs. price</small></div><div><h3>Bear case: ${money(c.down)}</h3><p>${esc(r.bear)}</p><small>${pct(c.scenarios[0].p, 0)} probability, ${spct(c.down / c.price - 1, 0)} vs. price</small></div></div>`)}
    ${S('risks', 'Key risks', paras(r.risks))}${S('concl', 'Valuation conclusion', paras(r.conclusion))}
    ${S('limits', 'Model limitations', `<ul>${r.limitations.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`)}
    <section class="srcs"><h2>Sources</h2><ol>${c.sources.flatMap(g => g.items).map(i => `<li id="r-${i.n}" value="${i.n}">${srcItem(i)}</li>`).join('')}</ol><h3>Industry sources added for this report</h3><ul>${r.extra.map(i => `<li id="r-${i.n}"><b>${i.n}.</b> ${srcItem(i)}</li>`).join('')}</ul></section>
    <footer>Published by the ${esc(P.club)}. Prepared by ${esc(P.name)} with AI assistance; assumptions and conclusions reviewed by ${esc(P.name)}. For educational purposes only; not investment advice.</footer></article>`;
}
function paperField(c) {
  const R = c.football, dcf = R.filter(r => r.kind === 'dcf'), top = Math.max(c.price, ...dcf.map(r => r.hi)) * 1.15, W = 980, L = 330, h = 34, H = R.length * h + 40;
  const lo = Math.min(c.price, ...R.map(r => r.lo)), min = lo > top * .35 ? lo * .85 : 0, x = v => L + 70 + (Math.min(v, top) - min) / (top - min) * (W - L - 150);
  return `<figure><figcaption>Valuation ranges, US$ per share</figcaption><svg class="wide" viewBox="0 0 ${W} ${H}" role="img" aria-label="Football field"><line x1="${x(c.price)}" x2="${x(c.price)}" y1="2" y2="${H - 26}" stroke="#b4483d" stroke-width="2" stroke-dasharray="5 4"/>${R.map((r, i) => `<text x="0" y="${i * h + 25}">${esc(r.label)}</text><rect x="${x(r.lo)}" y="${i * h + 10}" width="${Math.max(3, x(r.hi) - x(r.lo))}" height="20" fill="${r.kind === 'ref' ? '#c5cddb' : '#1f3a68'}"/><text x="${x(r.lo) - 6}" y="${i * h + 25}" text-anchor="end">${money(r.lo)}</text><text x="${x(r.hi) + 6}" y="${i * h + 25}">${money(r.hi)}${r.hi > top ? ' →' : ''}</text>`).join('')}<text x="${x(c.price)}" y="${H - 8}" text-anchor="middle" style="font-weight:600">Price ${money(c.price)}</text></svg><small>Navy = DCF, grey = market or reported reference. Comparable company and precedent transaction analyses have not been completed. Source: ${c.model ? 'DCF model' : 'valuation summary'}</small></figure>`;
}
V.research = id => {
  const c = by[id];
  if (c) {
    app.innerHTML = `${tabs(c, 1)}<section class="band desk"><div class="wrap">${downloads(c, ['report', 'pitch'])}${report(c)}</div></section>`;
    app.querySelectorAll('[data-ref]').forEach(a => a.onclick = e => { e.preventDefault(); document.getElementById(a.dataset.ref)?.scrollIntoView({ block: 'center' }); });
    return;
  }
  const row = c => `<a class="rrow" href="#research-${c.id}"><div><span class="small">${esc(c.short)} (${esc(c.ticker)}), ${esc(c.val)}</span><h3>${esc(c.research.headline)}</h3></div>${viewTag(c)}</a>`;
  app.innerHTML = `<section class="band navy"><div class="wrap"><h1>Investment research</h1><p class="lede">One report per company. Each separates what the company reported from what we assumed and what we think, and names its sources.</p></div></section>${band('Core coverage', G('core').map(row).join(''))}${band('Special situations', G('special').map(row).join(''))}`;
};
V.valuation = id => {
  const c = by[id];
  if (!c) { app.innerHTML = `<section class="band navy"><div class="wrap"><h1>Valuation analysis</h1><p class="lede">Pick a company to see its valuation ranges, sensitivity tables and scenarios.</p></div></section><section class="band"><div class="wrap">${picker('valuation', '')}</div></section>${band('Where each value sits against its price', overview(CO))}`; return; }
  app.innerHTML = `${tabs(c, 2)}<section class="band"><div class="wrap">${picker('valuation', c.id)}<h1>${esc(c.short)}: valuation ranges</h1><p class="lede">${esc(c.research.thesis.valuation)} The price was ${money(c.price)} on ${esc(c.val)}.</p>${field(c, true)}</div></section>
    ${band('Low, midpoint and high', rangeTable(c) + `<p class="small" style="margin-top:10px">Midpoint is halfway between low and high. "Our value" is the base case, or the probability-weighted value on the downside-to-upside row.</p>`)}
    ${band('Sensitivity', sens(c))}${band('Scenarios', scenarios(c))}${band('What the share price assumes', needs(c))}`;
  wireSens(c);
};
V.pitchbooks = id => {
  const c = by[id] || CO[0];
  app.innerHTML = `${by[id] ? tabs(c, 3) : ''}<section class="band${by[id] ? '' : ' navy'}"><div class="wrap"><h1>${by[id] ? esc(c.short) + ' pitchbook' : 'Pitchbooks'}</h1><p class="lede">${by[id] ? 'Eight slides' : 'An eight-slide presentation for each valuation'}, with editable charts and every figure taken from the model.</p>${by[id] ? '' : '</div></section><section class="band"><div class="wrap">'}${picker('pitchbooks', c.id)}${downloads(c, ['pitch', 'report'])}
    <div class="slides">${[1, 2, 3, 4, 5, 6, 7, 8].map(i => `<img src="img/${c.id}-${i}.jpg" alt="${esc(c.short)} pitchbook, slide ${i}" width="1200" height="675" ${i > 2 ? 'loading="lazy"' : ''}>`).join('')}</div></div></section>`;
};
V.methodology = () => {
  const st = (c, n) => { const k = c.checks.find(q => q[0] === n); return k ? MARK[k[1]] : ['–', 'na']; };
  const five = CO, test = CO[0].checks.map(k => k[0]);
  app.innerHTML = `<section class="band navy"><div class="wrap"><h1>Methodology</h1><p class="lede">How the models are built, where the numbers come from, and what was and was not checked.</p></div></section>
  ${band('How a model works', `<div class="cols prose"><ul><li><strong>Three linked statements.</strong> Reported history and a multi-year forecast run from one assumptions tab. A single switch moves every tab between base, upside and downside.</li><li><strong>Free cash flow.</strong> After-tax operating profit, plus depreciation, less capital spending and working capital, discounted from the valuation date with mid-year timing.</li><li><strong>Cost of capital.</strong> The capital asset pricing model with an average industry beta, adjusted for debt. Risk-free rates and risk premiums are dated in each model.</li></ul><ul><li><strong>Terminal value.</strong> The value-driver formula, where growth has to be paid for by reinvestment. An exit multiple is shown as a cross-check.</li><li><strong>Companies that may not survive.</strong> For HeartCore, Eshallgo and Compower, value is weighted by the chance of failure. That risk is not also added to the discount rate.</li><li><strong>Sensitivity.</strong> The four core models test the discount rate against growth. Every model then tests the assumptions that matter most for that company.</li></ul></div>`)}
  ${band('Rates, growth and reporting periods', `<div class="scroll"><table><thead><tr><th>Company</th><th>Valued</th><th>Reported periods used</th><th class="n">Discount rate</th><th class="n">Terminal growth</th><th class="n">Terminal value, share of enterprise value</th></tr></thead><tbody>${CO.map(c => `<tr><td><a href="#${c.id}">${esc(c.short)}</a></td><td>${esc(c.val)}</td><td>${c.years.filter(y => /A$/.test(y)).join(', ')}</td><td class="n">${pdec(c.rate)}</td><td class="n">${c.g == null ? 'None' : pct(c.g)}</td><td class="n">${c.tv == null ? '–' : pct(c.tv, 0)}</td></tr>`).join('')}</tbody></table></div><p class="small" style="margin-top:10px">Berkshire's rate is a blend; its four segments use 6.3% to 8.8%. HeartCore and Eshallgo are valued mainly on assets, and Compower has no terminal value.</p>`)}
  ${band('Model audit checklist', `<p class="muted">Run on December 26, 2026. A check is marked as passed only if it was actually performed.</p><div class="scroll"><table class="mx"><thead><tr><th>Check</th>${five.map(c => `<th>${esc(c.short.replace(' Hathaway', ''))}</th>`).join('')}</tr></thead><tbody>${test.map(t => `<tr><td>${esc(t)}</td>${five.map(c => `<td class="${st(c, t)[1]}">${st(c, t)[0]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="small" style="margin-top:12px">Flag on Nebius: ${esc(by.nebius.checks.find(k => k[1] === 'flag')[2])}.</p>`)}
  ${band('Limitations by company', `<div class="cards two">${CO.map(c => `<div class="panel"><h3>${esc(c.short)}</h3><ul class="lim">${c.research.limitations.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>`)}
  ${band('Not completed yet', '<p class="muted">Comparable company analysis and precedent transaction analysis have not been done for any company. They are shown as not completed on the valuation pages rather than filled with placeholder numbers.</p>')}
  ${band('Sources', `<p class="muted">Every model lists its filings, market data and references with dates and links. Open a company to see them: ${CO.map(c => `<a href="#research-${c.id}">${esc(c.short)}</a>`).join(', ')}.</p>`)}`;
};
V.about = () => {
  const N = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][CO.length] || CO.length;
  app.innerHTML = `<section class="band navy"><div class="wrap about-top"><div><h1>${esc(P.club)}</h1><p class="lede">${esc(P.clubSummary)}</p>
    <p class="lede">The club started in ${esc(P.started)}. It has ${esc(P.members)} members and has covered ${N} companies so far.</p></div><img src="img/logo-light.svg" alt="Golden Oak tree logo" width="250" height="250"></div></section>
  ${band('What we do', `<div class="cols prose"><ul><li><strong>Financial analysis.</strong> We link a company's three financial statements, forecast them under three scenarios and discount the cash flows to a value per share.</li><li><strong>Qualitative analysis.</strong> We study the business model, competitors, industry and main risks, and say what the market could be missing.</li></ul><ul><li><strong>Clear views.</strong> Each report ends in a conclusion and separates what the company reported from what we assume and what we think.</li><li><strong>Open work.</strong> Every model, summary, report and pitchbook can be downloaded, with its sources and known limits.</li></ul></div>`)}
  ${band('What we cover', `<p class="muted">The club is working on new companies each week.</p><div class="scroll"><table class="text"><thead><tr><th>Company</th><th>Sector</th><th>Our view</th></tr></thead><tbody>${CO.map(c => `<tr><td><a href="#research-${c.id}">${esc(c.short)}</a></td><td>${esc(c.sector)}</td><td>${esc(c.view)}</td></tr>`).join('')}</tbody></table></div>`)}
  ${band('Leadership', `${P.leaders.map(m => `<p><strong>${esc(m.name)}</strong><br><span class="small">${esc(m.role)}</span></p>`).join('')}`)}`;
};

/* ---------- routing ---------- */
let here = '';
function route() {
  U.clear();
  const h = location.hash.slice(1) || 'home', i = h.indexOf('-'), page = i > 0 ? h.slice(0, i) : h, id = i > 0 ? h.slice(i + 1) : '';
  here = h;
  const c = by[h], on = c ? 'models' : V[page] ? page : 'home';
  nav.innerHTML = NAV.map(([k, t]) => `<a href="#${k}"${k === on ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const cur = nav.querySelector('[aria-current]'); if (cur) nav.scrollLeft = cur.offsetLeft - 60;
  window.scrollTo(0, 0);
  if (c) model(c); else V[on](id);
  const co = by[h] || by[id];
  document.title = (co ? `${co.short} ${c ? 'DCF model' : { research: 'research report', valuation: 'valuation', pitchbooks: 'pitchbook' }[page] || ''}` : NAV.find(n => n[0] === on)[1]) + ` | ${P.club}`;
}
addEventListener('hashchange', route);
route();
}
