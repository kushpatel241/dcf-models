{
const embedded = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();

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
    let s = `<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line2)"/>`;
    const every = bw < 26 ? 3 : bw < 44 ? 2 : 1;
    vals.forEach((v, i) => {
      const x0 = m.l + i * bw + bw * 0.16, w = bw * 0.68, top = Math.min(y(v), y(0)), h = Math.max(1, Math.abs(y(v) - y(0)));
      const actual = /A$/.test(labels[i]);
      const fill = actual ? 'var(--dusk)' : v < 0 ? 'var(--rose)' : 'var(--ink)';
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

/* shared with assets/pages.js */
window.UI = { esc, money, pct, spct, ud, kpi, scale, niceTicks, axisHtml, barChart, sheetTable, sheetHtml, embedded, clear: () => observers.splice(0).forEach(o => o.disconnect()) };
}
