import { TZ } from './api.js?v=3';
import { LEVELS } from './impact.js?v=3';

export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
}
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
};

const dtf = (o) => { const f = new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o }); return (t) => f.format(t * 1000); };
export const fmtHour = dtf({ weekday: 'short', hour: 'numeric' });
export const fmtDay = dtf({ weekday: 'short', month: 'numeric', day: 'numeric' });
const fmtFull = dtf({ weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric' });
const hourOf = dtf({ hour: 'numeric', hourCycle: 'h23' });
const fmtTick = dtf({ hour: 'numeric' });

const color = (slot) => `var(--s${slot})`;
const M = { l: 48, r: 14, t: 12, b: 38 };

function niceTicks(lo, hi, n = 4) {
  const raw = (hi - lo) / n || 1, mag = 10 ** Math.floor(Math.log10(raw));
  const st = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((x) => x >= raw);
  const out = [];
  for (let v = Math.floor(lo / st) * st; ; v += st) { out.push(+v.toFixed(6)); if (v >= hi - 1e-9) break; }
  return out;
}

function timeAxis(svg, time, X, top, bottom, width) {
  const span = (time.at(-1) - time[0]) / 3600, long = span > 72;
  const perDay = (width - M.l - M.r) / (span / 24);
  const every = long ? 24 : perDay > 240 ? 3 : 6;
  const skip = long ? Math.ceil(46 / perDay) : 1;
  let d = -1;
  time.forEach((t) => {
    const hr = +hourOf(t);
    if (hr % every) return;
    if (hr === 0) d++;
    svg.append(s('line', { x1: X(t), x2: X(t), y1: top, y2: bottom, class: 'grid' }));
    if (long && d % skip) return;
    if (X(t) > width - 22) return;
    svg.append(s('text', { x: X(t), y: bottom + 15, class: 'tick', 'text-anchor': 'middle' }, long ? fmtDay(t).split(',')[0] : fmtTick(t)));
    if (long || hr === 0) svg.append(s('text', { x: X(t), y: bottom + 29, class: 'tick', 'text-anchor': 'middle' }, long ? fmtDay(t).split(', ')[1] : fmtDay(t)));
  });
}

// Crosshair + tooltip, by pointer or arrow keys. rows(i) -> [{ slot|cls, name, value, note }]
function hover(wrap, svg, time, X, top, bottom, rows) {
  const line = s('line', { y1: top, y2: bottom, class: 'cross', visibility: 'hidden' });
  const tip = h('div', { class: 'tip', role: 'status', hidden: true });
  svg.append(line); wrap.append(tip);
  let cur = 0;
  const show = (i) => {
    cur = Math.max(0, Math.min(time.length - 1, i));
    const x = X(time[cur]);
    line.setAttribute('x1', x); line.setAttribute('x2', x); line.setAttribute('visibility', 'visible');
    tip.replaceChildren(h('div', { class: 'tip-t' }, fmtFull(time[cur])), ...rows(cur).map((r) =>
      h('div', { class: 'tip-r' }, h('i', { class: `key ${r.cls ?? ''}`, style: r.slot ? `background:${color(r.slot)}` : null }),
        h('b', {}, r.value), h('span', {}, r.name), r.note && h('small', {}, r.note))));
    tip.hidden = false;
    const w = tip.offsetWidth, W = wrap.clientWidth;
    tip.style.left = `${Math.max(0, x + 14 + w > W ? x - w - 14 : x + 14)}px`;
    tip.style.top = `${top}px`;
  };
  const hide = () => { tip.hidden = true; line.setAttribute('visibility', 'hidden'); };
  const nearest = (ev) => {
    const px = ev.clientX - svg.getBoundingClientRect().left;
    let b = 0; time.forEach((t, i) => { if (Math.abs(X(t) - px) < Math.abs(X(time[b]) - px)) b = i; });
    show(b);
  };
  svg.addEventListener('pointermove', nearest);
  svg.addEventListener('pointerdown', nearest);
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('focus', () => svg.matches(':focus-visible') && show(cur));
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', (ev) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (d) { ev.preventDefault(); show(cur + d * (ev.shiftKey ? 6 : 1)); }
    if (ev.key === 'Escape') hide();
  });
}

function card({ title, sub, legend, draw, table }) {
  const wrap = h('div', { class: 'plot' });
  const tableBox = h('div', { class: 'scroll' });
  const el = h('section', { class: 'card' }, h('h3', {}, title), sub && h('p', { class: 'sub' }, sub),
    legend && h('div', { class: 'legend' }, legend), wrap,
    h('details', { class: 'tbl', ontoggle: (e) => { if (e.target.open && !tableBox.firstChild) tableBox.append(table()); } },
      h('summary', {}, 'View as table'), tableBox));
  let last = 0;
  new ResizeObserver(() => {
    const w = wrap.clientWidth;
    if (w && w !== last) { last = w; requestAnimationFrame(() => { wrap.replaceChildren(); draw(wrap, w); }); }
  }).observe(wrap);
  return el;
}

export function simpleTable(head, rows) {
  return h('table', {}, h('thead', {}, h('tr', {}, head.map((x) => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => (i ? h('td', {}, c) : h('th', { scope: 'row' }, c)))))));
}

const path = (time, vals, X, Y) => {
  let d = '', pen = false;
  vals.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(time[i]).toFixed(1)},${Y(v).toFixed(1)}`; pen = true; });
  return d;
};

// series: [{ name, slot, values, lo?, hi? }] - lo/hi draw a shaded range
export function lineChart({ title, sub, time, series, fmt, ref, zero, minTop, height = 220 }) {
  series = series.filter((x) => x.values.some((v) => v != null));
  if (!series.length) return h('section', { class: 'card' }, h('h3', {}, title), h('p', { class: 'sub' }, 'None of the selected models provide this.'));
  const all = series.flatMap((x) => [...x.values, ...(x.lo ?? []), ...(x.hi ?? [])]).filter((v) => v != null);
  if (ref) all.push(ref.value);
  const val = (x, i) => (x.values[i] == null ? '–' : fmt(x.values[i]));
  const range = (x, i) => (x.lo?.[i] != null ? `${fmt(x.lo[i])} – ${fmt(x.hi[i])}` : null);
  return card({
    title, sub,
    legend: [...(series.length > 1 || ref ? series.map((x) => h('span', {}, h('i', { class: 'key', style: `background:${color(x.slot)}` }), x.name)) : []),
      ref && h('span', {}, h('i', { class: 'key dash' }), ref.label)],
    draw(wrap, width) {
      const lo = zero ? 0 : Math.min(...all), hi = Math.max(...all, minTop ?? -Infinity);
      const ticks = niceTicks(lo, hi === lo ? lo + 1 : hi);
      const y0 = ticks[0], y1 = ticks.at(-1), bottom = height - M.b;
      const X = (t) => M.l + ((t - time[0]) / (time.at(-1) - time[0])) * (width - M.l - M.r);
      const Y = (v) => bottom - ((v - y0) / (y1 - y0)) * (bottom - M.t);
      const svg = s('svg', { width, height, tabindex: 0, role: 'img', 'aria-label': `${title}. Use the arrow keys to read values, or open the table below.` });
      for (const t of ticks) {
        svg.append(s('line', { x1: M.l, x2: width - M.r, y1: Y(t), y2: Y(t), class: t === y0 ? 'axis' : 'grid' }),
          s('text', { x: M.l - 7, y: Y(t) + 4, class: 'tick', 'text-anchor': 'end' }, fmt(t)));
      }
      timeAxis(svg, time, X, M.t, bottom, width);
      for (const x of series) if (x.lo) {
        const idx = x.lo.map((v, i) => i).filter((i) => x.lo[i] != null);
        svg.append(s('polygon', { points: [...idx.map((i) => `${X(time[i])},${Y(x.hi[i])}`), ...idx.reverse().map((i) => `${X(time[i])},${Y(x.lo[i])}`)].join(' '), style: `fill:${color(x.slot)}`, opacity: 0.13 }));
      }
      if (ref) svg.append(s('line', { x1: M.l, x2: width - M.r, y1: Y(ref.value), y2: Y(ref.value), class: 'ref' }));
      for (const x of series) svg.append(s('path', { d: path(time, x.values, X, Y), class: 'line', style: `stroke:${color(x.slot)}` }));
      wrap.append(svg);
      hover(wrap, svg, time, X, M.t, bottom, (i) => [
        ...series.map((x) => ({ slot: x.slot, name: x.name, value: val(x, i), note: range(x, i) })),
        ...(ref ? [{ cls: 'dash', name: ref.name, value: fmt(ref.value) }] : [])]);
    },
    table() {
      const st = time.length > 72 ? 3 : 1;
      return simpleTable(['Time', ...series.map((x) => x.name + (x.lo ? ' (10th–90th)' : '')), ...(ref ? [ref.name] : [])],
        time.map((t, i) => i).filter((i) => i % st === 0).map((i) => [fmtFull(time[i]),
          ...series.map((x) => val(x, i) + (range(x, i) ? ` (${range(x, i)})` : '')), ...(ref ? [fmt(ref.value)] : [])]));
    },
  });
}

// rows: [{ name, level[], why[] }]; hours are merged into `block`-hour cells showing the worst hour.
export function impactChart({ title, sub, time, rows, block }) {
  const n = Math.ceil(time.length / block);
  const cells = rows.map((r) => ({ name: r.name, cells: Array.from({ length: n }, (_, b) => {
    let lv = null; const why = new Set();
    for (let i = b * block; i < Math.min(time.length, (b + 1) * block); i++) if (r.level[i] != null && (lv == null || r.level[i] > lv)) lv = r.level[i];
    for (let i = b * block; i < Math.min(time.length, (b + 1) * block); i++) if (lv && r.level[i] === lv) r.why[i].forEach((w) => why.add(w));
    return { lv, why: [...why].slice(0, 3).join(', ') };
  }) }));
  const starts = Array.from({ length: n }, (_, b) => time[b * block]);
  const RH = 34;
  return card({
    title, sub,
    legend: LEVELS.map((l) => h('span', {}, h('i', { class: `sw ${l.cls}` }), `${l.icon} ${l.name}`)),
    draw(wrap, width) {
      const height = M.t + rows.length * RH + M.b, bottom = height - M.b;
      const end = time.at(-1) + 3600;
      const X = (t) => M.l + ((t - time[0]) / (end - time[0])) * (width - M.l - M.r);
      const mid = (t) => X(t + block * 1800);
      const svg = s('svg', { width, height, tabindex: 0, role: 'img', 'aria-label': `${title}. Use the arrow keys to read values, or open the table below.` });
      timeAxis(svg, time, X, M.t, bottom, width);
      cells.forEach((r, k) => {
        const base = M.t + (k + 1) * RH - 5;
        svg.append(s('text', { x: M.l - 7, y: base - 8, class: 'tick', 'text-anchor': 'end' }, r.name),
          s('line', { x1: M.l, x2: width - M.r, y1: base, y2: base, class: 'axis' }));
        r.cells.forEach((c, b) => {
          if (c.lv == null) return;
          const x = X(starts[b]), w = Math.min(X(Math.min(starts[b] + block * 3600, end)), width - M.r) - x;
          const ht = [4, 11, 18, 26][c.lv];
          svg.append(s('rect', { x: x + 0.5, y: base - ht, width: Math.max(1, w - (w > 5 ? 2 : 0.5)), height: ht, rx: Math.min(2, w / 4), class: LEVELS[c.lv].cls }));
        });
      });
      wrap.append(svg);
      hover(wrap, svg, starts, mid, M.t, bottom, (b) => cells.filter((r) => r.cells[b].lv != null).map((r) => ({
        cls: LEVELS[r.cells[b].lv].cls, value: LEVELS[r.cells[b].lv].name, name: r.name, note: r.cells[b].why })));
    },
    table: () => simpleTable(['From', ...cells.map((r) => r.name)], starts.map((t, b) => [fmtFull(t),
      ...cells.map((r) => { const c = r.cells[b]; return c.lv == null ? '–' : LEVELS[c.lv].name + (c.why ? `: ${c.why}` : ''); })])),
  });
}
