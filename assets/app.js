{
const D = window.DCF = window.DCF || {};
const IDS = (window.DCF_IDS || Object.keys(D)).filter(id => D[id]);
const app = document.getElementById('app');
const nav = document.getElementById('nav');
const embedded = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();

const SECTOR = { nebius: 'AI cloud infrastructure' };
const MODEL_SHEETS = ['Assumptions', '2026 Bridge', 'Income Statement', 'Balance Sheet', 'Cash Flow', 'Operating Build', 'Debt & Equity', 'Ratios'];

/* ---------- formatting ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = v => (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (v, d = 1) => (v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(d) + '%';
const spct = (v, d = 1) => (v > 0 ? '+' : '') + pct(v, d);
const ud = (v, d = 1) => `<span class="${v >= 0 ? 'up' : 'down'}">${spct(v, d)}</span>`;
const mult = v => v.toFixed(1) + 'x';
const mm = (v, c) => (v < 0 ? '−' : '') + c + Math.round(Math.abs(v)).toLocaleString('en-US') + 'M';
const short = v => { const a = Math.abs(v); const s = a >= 10000 ? (a / 1000).toFixed(0) + 'k' : a >= 1000 ? (a / 1000).toFixed(1) + 'k' : a.toFixed(0); return (v < 0 ? '−' : '') + s; };
const dateLong = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };
const shortName = d => d.name.replace(/ (Ltd\.|Corp\.|Group N\.V\.)$/, '');
const colorFor = (v, price) => v >= price ? 'var(--mint)' : 'var(--rose)';

/* ---------- small builders ---------- */
const kpi = (label, big, note) => `<div class="kpi"><span>${label}</span><b>${big}</b>${note ? `<i>${note}</i>` : ''}</div>`;

function scale(lo, hi, padFrac = 0.06) {
  const pad = (hi - lo) * padFrac;
  const a = lo - pad, b = hi + pad;
  return v => ((v - a) / (b - a)) * 100;
}

function niceTicks(lo, hi, n = 6) {
  const span = hi - lo, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(s => s * mag).find(s => s >= raw);
  const out = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out.push(+t.toFixed(6));
  return out;
}

function axisHtml(ticks, x, fmt, price) {
  const px = price != null ? x(price) : null;
  return `<div class="axis">${ticks.filter(t => px == null || Math.abs(x(t) - px) > 7).map(t => `<span style="left:${x(t)}%">${fmt(t)}</span>`).join('')}${px != null ? `<b style="left:${px}%">Price ${money(price)}</b>` : ''}</div>`;
}

/* Football field: every valuation range on one $/share axis */
function football(d) {
  const h = d.head, price = h.price;
  const rows = d.football.filter(r => !/price/i.test(r.label));
  const base = r => /perpetuity/i.test(r.label) ? h.pgm : /exit/i.test(r.label) ? h.emm : /scenario/i.test(r.label) ? h.pw : /unit/i.test(r.label) ? h.pgm : null;
  const lo = Math.min(price, ...rows.map(r => r.lo)), hi = Math.max(price, ...rows.map(r => r.hi));
  const x = scale(lo, hi, 0.16);
  const body = rows.map(r => {
    const b = base(r), hist = /52/.test(r.label);
    const what = hist ? 'Trading range' : /scenario/i.test(r.label) ? 'Downside to upside; dot = probability-weighted' : r.detail.replace(/ \(Table \d+\)$/, '').replace(/^DCF — (?:[^(]+\()?/, '').replace(/\)$/, '');
    return `<div class="ffrow"><div class="fflab">${esc(r.label.replace(/^DCF: /, 'DCF, '))}<small>${esc(what)}</small></div>
      <div class="track"><span class="v" style="left:calc(${x(r.lo)}% - 28px)">${money(r.lo)}</span>
      <div class="bar${hist ? ' hist' : ''}" style="left:${x(r.lo)}%;width:${x(r.hi) - x(r.lo)}%"></div>
      <span class="v" style="left:calc(${x(r.hi)}% + 28px)">${money(r.hi)}</span>
      <div class="pt" style="left:${x(price)}%"></div>
      ${b != null ? `<div class="dot" style="left:${x(b)}%;background:${colorFor(b, price)}" title="${money(b)}"></div>` : ''}</div></div>`;
  }).join('');
  return `<div class="ff">${body}<div class="ffrow"><div></div>${axisHtml(niceTicks(lo - (hi - lo) * 0.14, hi + (hi - lo) * 0.14, 6).filter(t => t > 0), x, v => '$' + v, price)}</div></div>
  <div class="legend"><span><i style="background:var(--dusk)"></i>Valuation range</span><span><i style="background:var(--mint)"></i>Base value above price</span><span><i style="background:var(--rose)"></i>Base value below price</span><span><i style="border-left:2px dashed #fff;border-radius:0;width:2px"></i>Current share price</span></div>`;
}

/* EV to equity bridge as a waterfall of HTML rows */
function waterfall(d) {
  const c = d.currency;
  let run = 0;
  const steps = d.bridge.map(b => {
    const total = /^(Enterprise value|Equity value)/.test(b.label);
    const from = total ? 0 : run, to = total ? b.v : run + b.v;
    run = total ? b.v : to;
    return { ...b, from, to, total };
  });
  const lo = Math.min(0, ...steps.flatMap(s => [s.from, s.to])), hi = Math.max(...steps.flatMap(s => [s.from, s.to]));
  const x = scale(lo, hi, 0.02);
  const rows = steps.map(s => {
    const cls = s.total ? 'tot' : s.v >= 0 ? 'pos' : 'neg';
    const lab = s.label.replace(/\s*\((?!incl)[^)]*\)\s*$/, '').replace(/ attributable to .*/, '');
    return `<div class="ffrow" style="grid-template-columns:minmax(10em,17em) minmax(0,1fr) 6.5em"><div class="fflab"${s.total ? ' style="font-weight:600"' : ''}>${esc(lab)}</div>
      <div class="track" style="height:24px"><div class="bar ${cls}" style="top:3px;bottom:3px;left:${x(Math.min(s.from, s.to))}%;width:${Math.max(0.4, Math.abs(x(s.to) - x(s.from)))}%"></div></div>
      <div class="fflab nowrap" style="text-align:right;font-variant-numeric:tabular-nums">${mm(s.v, c)}</div></div>`;
  }).join('');
  return `<div class="wf">${rows}</div>`;
}

/* Vertical bar chart in SVG, drawn at real pixel size */
const observers = [];
function barChart(el, labels, values, opts = {}) {
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    const vals = values.map(v => (typeof v === 'number' ? v : 0));
    const m = { t: 22, r: 6, b: Math.min(...vals) < 0 ? 46 : 30, l: 6 };
    const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
    const y = v => m.t + (hi - v) / ((hi - lo) || 1) * (H - m.t - m.b);
    const bw = (W - m.l - m.r) / vals.length;
    const narrow = W < 360;
    let s = `<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" stroke="rgba(255,255,255,.3)"/>`;
    const every = bw < 26 ? 3 : bw < 44 ? 2 : 1;
    vals.forEach((v, i) => {
      const x0 = m.l + i * bw + bw * 0.16, w = bw * 0.68, top = Math.min(y(v), y(0)), h = Math.max(1, Math.abs(y(v) - y(0)));
      const actual = /A$/.test(labels[i]);
      const fill = actual ? 'var(--dusk)' : v < 0 ? 'var(--rose)' : '#fff';
      s += `<rect x="${x0}" y="${top}" width="${w}" height="${h}" rx="2" fill="${fill}"><title>${esc(labels[i])}: ${esc(opts.fmt ? opts.fmt(v) : v)}</title></rect>`;
      const show = (vals.length - 1 - i) % every === 0;
      if (show) {
        const ty = v >= 0 ? top - 6 : Math.min(top + h + 14, H - 28);
        s += `<text x="${x0 + w / 2}" y="${ty}" text-anchor="middle">${esc(short(v))}</text>`;
        s += `<text x="${x0 + w / 2}" y="${H - 6}" text-anchor="middle">${esc(labels[i].replace(/^20/, "'").replace(/ \(stub\)/, ''))}</text>`;
      }
    });
    el.innerHTML = `<svg role="img" aria-label="${esc(opts.title || '')}">${s}</svg>`;
  };
  const ro = new ResizeObserver(draw);
  ro.observe(el);
  observers.push(ro);
}

/* Generic table for one section of a model sheet */
function sheetTable(sec) {
  if (!sec.rows.length) return '';
  const rows = sec.rows.map(r => {
    const cls = [r.head ? 'hd' : '', r.bold && !r.head ? 'b' : ''].join(' ').trim();
    const cells = r.cells.map(c => {
      const key = c.startsWith('★');
      const t = key ? c.slice(1) : c;
      const textual = t.length > 18 && /[a-z]{3}/i.test(t) && !/^\(?[$\d]/.test(t);
      return `<td class="${textual ? '' : 'n'}${key ? ' key' : ''}">${esc(t)}</td>`;
    }).join('');
    const ind = r.indent ? ` style="padding-left:${10 + r.indent * 12}px"` : '';
    return `<tr${cls ? ` class="${cls}"` : ''}><td class="lab"${ind}>${esc(r.label)}${r.note ? `<small>${esc(r.note)}</small>` : ''}</td>${cells}</tr>`;
  }).join('');
  return `<div class="tbl">${sec.title ? `<h3>${esc(sec.title)}</h3>` : ''}<div class="scroll"><table>${rows}</table></div></div>`;
}
const sheetHtml = (sh, skip = []) => sh ? sh.sections.filter(s => !skip.some(k => s.title.startsWith(k))).map(sheetTable).join('') : '';

/* Sensitivity heat map */
function heatmap(g, price, basePrice) {
  const mid = Math.floor(g.rows.length / 2), midc = Math.floor(g.cols.length / 2);
  const [down, across] = (g.axes || '').split('×').map(s => s.replace(/\((down|across)\)/, '').trim());
  const head = `<tr><th></th>${g.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>`;
  const body = g.rows.map((r, i) => `<tr><th>${esc(r.h)}</th>${r.v.map((v, j) => {
    const t = v / price - 1;
    const a = Math.min(Math.abs(t) / 0.6, 1) * 0.55 + 0.1;
    const bg = t >= 0 ? `rgba(127,224,181,${a})` : `rgba(255,143,163,${a})`;
    return `<td class="${i === mid && j === midc ? 'base' : ''}" style="background:${bg}">${esc(r.f[j])}<small>${v > 0 ? spct(t) : ''}</small></td>`;
  }).join('')}</tr>`).join('');
  return `<p class="axislab">Rows: ${esc(down)}. Columns: ${esc(across)}. Outlined cell = base case; shading = upside or downside vs. the ${money(basePrice)} share price.</p><div class="scroll"><table class="heat">${head}${body}</table></div>`;
}

/* ---------- views ---------- */
function company(d) {
  const h = d.head, c = d.currency, s = d.summary;
  const sec = t => s?.sections.find(x => x.title.startsWith(t));
  const items = (x, only) => x ? x.items.filter(i => !only || i.t === only) : [];
  const concl = sec('Valuation Conclusion');
  const verdict = concl && (concl.items[0].h.match(/view the shares as <strong>([^<]+)<\/strong>/) || [])[1];
  const title = verdict
    ? `${shortName(d)} looks ${verdict} at ${money(h.price)} against a ${money(h.pgm)} DCF value`
    : `${shortName(d)} trades at ${money(h.price)} against a ${money(h.pgm)} base-case DCF value`;
  const reverse = `At ${money(h.price)} the market is pricing in perpetual growth of ${pct(h.impliedG, 2)} (base case ${pct(h.g)}) or an exit multiple of ${mult(h.impliedExit)} (base case ${mult(h.exit)}).`;
  const lede = concl ? concl.items[0].h
    : esc(`The perpetuity-growth DCF gives ${money(h.pgm)} per share (${spct(h.pgmUp)} vs. the ${money(h.price)} close), the exit-multiple cross-check ${money(h.emm)} and the probability-weighted scenarios ${money(h.pw)}. ${reverse}`);

  const fin = d.fin;
  const rev = fin[0];
  const ebitda = fin.find(r => /EBITDA$/.test(r.label) && !/\//.test(r.label));
  const ufcf = fin.find(r => /^Unlevered free cash flow/.test(r.label));
  const finTable = `<div class="scroll"><table><thead><tr><th>${esc(c)} millions, except per share</th>${d.years.map(y => `<th class="n">${esc(y)}</th>`).join('')}</tr></thead><tbody>
    ${fin.map(r => `<tr${r.bold ? ' class="b"' : ''}><td class="lab"${/^(% |Utilities|Midstream|Corporate|Gathering|Liquids|Marketing|Fee-based|Nebius AI|Adjusted EBITDA margin)/.test(r.label) ? ' style="padding-left:22px;color:var(--mute)"' : ''}>${esc(r.label)}</td>${r.f.map(v => `<td class="n">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  const sharesRow = d.sheets.DCF.sections.flatMap(x => x.rows).find(r => /^Diluted shares/.test(r.label));
  const shares = sharesRow ? sharesRow.cells.find(x => /^[\d,.]+$/.test(x)) || '' : '';
  const scen = d.scenarios;
  const smax = Math.max(h.price, ...scen.map(x => x.value)) * 1.08;
  const scenRows = scen.map(x => `<div class="ffrow srow"><div class="fflab">${esc(x.name)}<small>${/weighted/i.test(x.name) ? 'Blend of the three cases' : 'Probability ' + pct(x.p, 0)}</small></div>
    <div class="track"><div class="bar" style="left:0;width:${x.value / smax * 100}%;background:${colorFor(x.value, h.price)}"></div><div class="pt" style="left:${h.price / smax * 100}%"></div></div>
    <div class="val">${money(x.value)} ${ud(x.up)}</div></div>`).join('');

  const thesis = s ? `
    <div class="cols prose"><div>${items(concl).slice(1).map(i => `<p>${i.h}</p>`).join('')}<h3>Business overview</h3>${items(sec('Business Overview')).map(i => `<p>${i.h}</p>`).join('')}</div>
    <div><h3>Investment considerations</h3><ul>${items(sec('Investment Considerations')).map(i => `<li>${i.h}</li>`).join('')}</ul></div></div>`
    : `<p class="small">Model notes taken from the workbook's cover tab.</p><div class="cols prose"><ul>${d.conventions.slice(0, Math.ceil(d.conventions.length / 2)).map(t => `<li>${esc(t)}</li>`).join('')}</ul><ul>${d.conventions.slice(Math.ceil(d.conventions.length / 2)).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;

  const assumptions = sec('Key Forecast');
  const risks = sec('Key Risks');
  const method = sec('Methodology');
  const textTable = rows => `<div class="scroll"><table class="text"><thead><tr>${rows[0].map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  const parts = [
    ['thesis', s ? 'Investment thesis' : 'About the model', thesis],
    ['forecast', 'Forecast', `<p class="small">Purple bars are reported years; white bars are model estimates (red when negative). ${esc(c)} millions.</p>
      <div class="charts">${[rev, ebitda, ufcf].filter(Boolean).map((r, i) => `<div class="panel"><h3>${esc(r.label.replace(/ \(full fiscal year\)/, ''))}</h3><div class="fig" id="bc${i}"></div></div>`).join('')}</div>${finTable}`],
    ['dcf', 'From cash flows to value per share', `
      <div class="cols"><div><h3>Enterprise value to equity value, perpetuity growth method</h3>${waterfall(d)}
        <p class="small" style="margin-top:12px">Equity value ÷ ${esc(shares)}M diluted shares = <strong style="color:var(--ink)">${money(h.pgm)}</strong> per share. Terminal value is ${pct(h.tvShare)} of enterprise value.</p></div>
      <div><div class="callout"><span class="small">Reverse DCF</span><b>${pct(h.impliedG, 2)}</b><p class="muted" style="margin:0">${esc(reverse)}</p></div>
        <div class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr))">${kpi('Enterprise value', mm(h.ev, c))}${kpi('Terminal value share', pct(h.tvShare))}${kpi('Terminal growth, RONIC', `${pct(h.g)}, ${pct(h.ronic, 0)}`)}${kpi('Exit multiple', mult(h.exit), esc(h.exitLabel.replace(/^Exit (multiple)?,? ?/i, '').replace(/ \(selected scenario\)/, '')))}</div></div></div>
      ${sheetHtml(d.sheets['Unlevered FCF'])}${sheetHtml(d.sheets.DCF, ['Implied perpetuity growth solver'])}
      <details><summary>Implied perpetuity growth solver<span>quadratic solution of the value-driver formula</span></summary><div>${sheetHtml({ sections: d.sheets.DCF.sections.filter(x => x.title.startsWith('Implied perpetuity growth solver')) })}</div></details>`],
    ['wacc', 'Cost of capital', `<div class="kpis">${kpi('Risk-free rate', pct(h.rf, 2))}${kpi('Equity beta', h.beta.toFixed(2))}${kpi('Equity risk premium', pct(h.erp, 2))}${kpi('Cost of equity', pct(h.coe, 2))}${kpi('WACC', pct(h.wacc, 2))}</div>${sheetHtml(d.sheets.WACC)}`],
    ['sens', 'Sensitivity', `<div class="tabs" role="group" aria-label="Sensitivity table">${d.grids.map((g, i) => `<button type="button" data-g="${i}" aria-pressed="${i === 0}">${esc(g.title.replace(/^Implied value per share, /, '').replace(/ — full-model re-runs \(stored values\)/, '').replace(/^Value per share \(perpetuity growth\) vs\. /, '').replace(/^./, m => m.toUpperCase()))}</button>`).join('')}</div><div id="heat"></div>`],
    ['scen', 'Scenarios', `<div class="ff">${scenRows}</div>${sheetHtml(d.sheets.Scenarios)}`],
    ...(s ? [['risks', 'Assumptions and risks', `${assumptions ? `<h3>Key forecast and valuation assumptions, base case</h3>${items(assumptions, 'table').map(t => textTable(t.rows)).join('')}` : ''}
      <div class="cols prose"><div><h3>Key risks</h3><ul>${items(risks).map(i => `<li>${i.h}</li>`).join('')}</ul></div><div><h3>Methodology notes</h3>${items(method).map(i => `<p>${i.h}</p>`).join('')}</div></div>`]] : []),
    ['checks', 'Model integrity checks', `<p class="small">Each check is zero in the model when it passes.</p><ul class="checks">${d.checks.map(k => `<li><span>${esc(k.label)}</span><b class="${k.ok ? '' : 'bad'}">${k.ok ? 'OK' : 'Error'}</b></li>`).join('')}</ul>`],
    ['model', 'Full model', `<p class="small">Every forecast tab of the workbook, base case. Key outputs in green.</p>${MODEL_SHEETS.filter(n => d.sheets[n]).map(n => `<details><summary>${esc(n)}<span>${esc(d.sheets[n].subtitle || '')}</span></summary><div>${sheetHtml(d.sheets[n])}</div></details>`).join('')}`],
    ['sources', 'Sources', `${window.DCF_DOWNLOADS && !embedded ? `<div class="dl"><a href="files/${encodeURIComponent(d.files.model)}">Download the Excel model</a>${d.files.summary ? `<a href="files/${encodeURIComponent(d.files.summary)}">Download the Word summary</a>` : ''}</div>` : ''}
      <div class="cols src">${d.sources.map(g => `<div><h3>${esc(g.group)}</h3><ol start="${g.items[0]?.n || 1}">${g.items.map(i => `<li>${i.url ? `<a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.title)}</a>` : esc(i.title)} <span>${esc(i.by || '')}${i.date ? ', ' + esc(i.date) : ''}. ${esc(i.use || '')}</span></li>`).join('')}</ol></div>`).join('')}</div>`],
  ];

  app.innerHTML = `
  <section class="band"><div class="wrap">
    <p class="meta">${esc(d.exchange)}: ${esc(d.ticker)}. ${esc(SECTOR[d.id] || '')}. Valued at the ${esc(dateLong(h.valuationDate))} close in ${c === 'US$' ? 'US' : 'Canadian'} dollars.</p>
    <div class="hero"><div><h1>${esc(title)}</h1>
    <p class="lede">${lede}</p></div>
    <div class="kpis">
      ${kpi('Share price', money(h.price), '52-week ' + esc(h.range))}
      ${kpi('DCF value, perpetuity growth', money(h.pgm), ud(h.pgmUp) + ' vs. price')}
      ${kpi('DCF value, exit multiple', money(h.emm), ud(h.emmUp) + ' vs. price')}
      ${kpi('Probability-weighted', money(h.pw), ud(h.pwUp) + ' vs. price')}
      ${kpi('WACC', pct(h.wacc, 2), `Terminal growth ${pct(h.g)}, RONIC ${pct(h.ronic, 0)}`)}
    </div></div>
    <h3 style="margin-top:26px">Valuation summary, $ per share</h3>
    ${football(d)}
  </div></section>
  <nav class="sub" aria-label="Sections"><div class="wrap">${parts.map(([id, t]) => `<button type="button" data-to="s-${id}">${esc(t)}</button>`).join('')}</div></nav>
  ${parts.map(([id, t, body]) => `<section class="band sec" id="s-${id}"><div class="wrap"><h2>${esc(t)}</h2>${body}</div></section>`).join('')}`;

  [rev, ebitda, ufcf].filter(Boolean).forEach((r, i) => {
    const el = document.getElementById('bc' + i);
    if (el) barChart(el, d.years, r.v, { title: r.label, fmt: v => mm(v, c) });
  });
  const heat = document.getElementById('heat');
  const showGrid = i => { heat.innerHTML = heatmap(d.grids[i], h.price, h.price); app.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.g === i))); };
  if (d.grids.length) showGrid(0);
  app.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showGrid(+b.dataset.g)));
  app.querySelectorAll('.sub button').forEach(b => b.addEventListener('click', () => document.getElementById(b.dataset.to)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })));
}

/* shared with assets/pages.js */
window.UI = { esc, money, pct, spct, ud, kpi, scale, niceTicks, axisHtml, barChart, sheetTable, sheetHtml, company, embedded, clear: () => observers.splice(0).forEach(o => o.disconnect()) };
}
