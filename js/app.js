import { PASSES, STATES, roadLinks, normallyClosed } from './passes.js?v=3';
import * as api from './api.js?v=3';
import { LEVELS, T, consensus, cumulative, longestRun, maxOf, minOf, quantile, sumOf, sustained, topReasons } from './impact.js?v=3';
import { h, fmtHour, fmtDay, impactChart, lineChart, simpleTable } from './charts.js?v=3';

const $ = (id) => document.getElementById(id);
const main = $('main');
const inch = (v) => `${v < 10 ? +v.toFixed(1) : Math.round(v)}"`;
const deg = (v) => `${Math.round(v)}°`;
const mph = (v) => `${Math.round(v)}`;
const feet = (v) => Math.round(v).toLocaleString('en-US');
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const badge = (lv) => (lv == null ? '–' : h('span', { class: 'badge' }, h('i', { class: LEVELS[lv].cls }), `${LEVELS[lv].icon} ${LEVELS[lv].name}`));
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

const state = { pass: null, view: store.get('view') === 'long' ? 'long' : 'short', off: new Set(), data: null, ens: null, runs: {}, token: 0 };

// --- pass list -------------------------------------------------------------
const slots = {};
for (const [st, label] of Object.entries(STATES)) {
  const group = h('optgroup', { label });
  $('list').append(h('h3', {}, label));
  for (const p of PASSES.filter((x) => x.state === st)) {
    group.append(h('option', { value: p.id }, `${p.name} (${p.route})`));
    slots[p.id] = h('span', {});
    $('list').append(h('a', { href: `#${p.id}`, 'data-id': p.id }, h('span', {}, p.name), slots[p.id],
      h('small', {}, `${p.route} · ${feet(p.elev)} ft`), h('small', {})));
  }
  $('pick').append(group);
}
$('list').prepend(h('p', { class: 'sub', style: 'padding:0 10px' }, 'Travel impact and new snow, next 48 hours'));
$('pick').addEventListener('change', (e) => { location.hash = e.target.value; });

async function loadOverview() {
  try {
    const all = await api.fetchOverview(PASSES);
    all.forEach((a, k) => {
      const p = PASSES[k], i = nowIndex(a.time), cut = (x) => x.slice(i, i + 48);
      const closed = normallyClosed(p);
      slots[p.id].replaceChildren(closed ? h('small', {}, 'Usually closed') : badge(sustained(cut(a.level))));
      slots[p.id].parentElement.lastChild.textContent = inch(sumOf(cut(a.snow)) ?? 0);
    });
  } catch (e) { console.warn('Overview failed:', e.message); }
}

function nowIndex(time) {
  const now = Date.now() / 1000;
  const i = time.findIndex((t) => t + 3600 > now);
  return i < 0 ? 0 : i;
}

// --- loading ---------------------------------------------------------------
async function select(id) {
  const p = PASSES.find((x) => x.id === id) ?? PASSES.find((x) => x.id === 'donner');
  const token = ++state.token;
  Object.assign(state, { pass: p, ens: null });
  store.set('pass', p.id);
  $('pick').value = p.id;
  document.querySelectorAll('#list a').forEach((a) => (a.dataset.id === p.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  document.title = `${p.name} | West Coast Pass Forecast`;
  main.classList.add('busy');
  try {
    const [data, runs] = await Promise.all([api.fetchForecast(p), api.fetchRuns()]);
    if (token !== state.token) return;
    Object.assign(state, { data, runs });
    renderPage();
    loadEnsemble();
  } catch (e) {
    if (token !== state.token) return;
    state.data = null;
    main.replaceChildren(header(p), h('div', { class: 'note l3' }, h('strong', {}, 'The forecast did not load. '), e.message, ' ',
      h('button', { onclick: () => select(p.id) }, 'Try again')), h('div', { id: 'live' }));
    loadLive(p, token);
  } finally {
    if (token === state.token) main.classList.remove('busy');
  }
}

async function loadEnsemble() {
  if (state.view !== 'long' || state.ens) return;
  const token = state.token;
  try { state.ens = await api.fetchEnsemble(state.pass); } catch (e) { state.ens = { error: e.message }; }
  if (token === state.token && state.view === 'long') renderCharts();
  else if (token !== state.token) state.ens = null;
}

// --- page ------------------------------------------------------------------
function header(p) {
  return h('div', { class: 'head' },
    h('div', {}, h('h2', {}, p.name), h('p', { class: 'sub' }, `${p.route}, ${STATES[p.state]} · ${feet(p.elev)} ft`)),
    h('div', { class: 'links' }, roadLinks(p).map(([t, u]) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t))));
}

function renderPage() {
  const p = state.pass;
  main.replaceChildren(header(p),
    normallyClosed(p) ? h('div', { class: 'note' }, h('strong', {}, 'This road is usually closed in winter. '), 'Dates change every year, so check the DOT link. The forecast below is for the summit itself.') : '',
    h('div', { id: 'alerts', style: 'display:contents' }), hero(), h('div', { id: 'live', style: 'display:contents' }),
    h('div', { class: 'filters', id: 'filters' }), h('div', { id: 'charts', style: 'display:contents' }), method());
  renderFilters();
  renderCharts();
  loadLive(p, state.token);
}

const slice = (n) => {
  const { time, models } = state.data, i = nowIndex(time);
  const out = {};
  for (const [k, m] of Object.entries(models)) out[k] = Object.fromEntries(Object.entries(m).map(([v, a]) => [v, a.slice(i, i + n)]));
  return { time: time.slice(i, i + n), models: out };
};
const span = (time, [a, b]) => `${fmtHour(time[a])} to ${fmtHour(time[Math.min(b, time.length - 1)])}`;

function hero() {
  const { time, models } = slice(48);
  const key = ['hrrr', 'gfs', 'ecmwf', 'nbm'].find((k) => models[k]?.level.some((x) => x != null));
  if (!key) return h('div', { class: 'note' }, 'No short-range model data is available right now.');
  const m = models[key], info = api.MODELS.find((x) => x.key === key);
  const hours = m.level.filter((x) => x != null).length;
  const worst = sustained(m.level), peak = maxOf(m.level), best = minOf(m.level);
  const others = api.MODELS.filter((x) => x.short && x.key !== key && models[x.key]).map((x) => ({ name: x.name, lv: sustained(models[x.key].level.slice(0, hours)) }));
  const agree = others.filter((o) => o.lv === worst).length;
  const worstRun = longestRun(m.level, (x) => x != null && x >= worst), bestRun = longestRun(m.level, (x) => x === best);
  const spike = peak > worst ? longestRun(m.level, (x) => x === peak) : null;
  const tile = (label, v) => h('div', {}, h('span', {}, label), h('b', {}, v));
  const fz = minOf(m.fz), g = maxOf(m.gust), vis = minOf(m.vis);
  return h('section', { class: 'card hero' },
    h('div', {}, h('p', { class: 'sub' }, `Travel impact, next ${hours} hours (${info.name})`),
      h('div', { class: 'big' }, h('i', { class: LEVELS[worst].cls }), LEVELS[worst].name),
      h('ul', { class: 'why' },
        worst > 0 && h('li', {}, `${cap(topReasons(m, 0, m.level.length, worst).join(', '))}: ${span(time, worstRun)}`),
        spike && h('li', {}, `Brief spike to ${LEVELS[peak].name.toLowerCase()} around ${fmtHour(time[spike[0]])}: ${topReasons(m, spike[0], spike[1], peak).join(', ')}`),
        worst !== best && h('li', {}, `Best window: ${span(time, bestRun)} (${LEVELS[best].name.toLowerCase()})`),
        worst === best && !spike && h('li', {}, 'No better or worse window in this period'),
        others.length > 0 && h('li', {}, `${agree} of ${others.length} other models agree (${others.map((o) => `${o.name}: ${LEVELS[o.lv]?.name.toLowerCase() ?? 'no data'}`).join(', ')})`))),
    h('div', { class: 'tiles' },
      tile('New snow', inch(sumOf(m.snow) ?? 0)), tile('Rain', `${(sumOf(m.rain) ?? 0).toFixed(2)}"`),
      tile('Peak gust', g == null ? '–' : `${mph(g)} mph`), tile('Temperature', `${deg(minOf(m.temp))} to ${deg(maxOf(m.temp))}F`),
      tile('Lowest freezing level', fz == null ? '–' : `${feet(fz)} ft`), tile('Lowest visibility', vis == null ? '–' : vis >= 52800 ? '10+ mi' : `${(vis / 5280).toFixed(1)} mi`)));
}

function renderFilters() {
  const btn = (v, label) => h('button', { 'aria-pressed': String(state.view === v), onclick: () => {
    state.view = v; store.set('view', v); renderFilters(); renderCharts(); loadEnsemble();
  } }, label);
  const list = api.MODELS.filter((m) => m[state.view] && state.data.models[m.key]);
  $('filters').replaceChildren(
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Forecast range' }, btn('short', 'Next 48 hours'), btn('long', 'Next 15 days')),
    h('div', { class: 'chips' }, list.map((m) => {
      const run = state.runs[m.key];
      const title = m.about + (run ? `. Latest run: ${new Date(run * 1000).toISOString().slice(0, 13).replace('T', ' ')}Z` : '');
      return h('label', { title }, h('input', { type: 'checkbox', checked: !state.off.has(m.key), onchange: (e) => {
        if (e.target.checked) state.off.delete(m.key); else state.off.add(m.key);
        renderCharts();
      } }), h('i', { class: 'key', style: `background:var(--s${m.slot})` }), m.name + (run ? ` ${String(new Date(run * 1000).getUTCHours()).padStart(2, '0')}Z` : ''));
    })));
}

function renderCharts() {
  const long = state.view === 'long';
  const { time, models } = slice(long ? 360 : 48);
  const on = api.MODELS.filter((m) => m[state.view] && models[m.key] && !state.off.has(m.key));
  const box = $('charts');
  if (!on.length) return box.replaceChildren(h('p', { class: 'note' }, 'Select at least one model.'));
  const series = (f) => on.map((m) => ({ name: m.name, slot: m.slot, values: f(models[m.key]) }));
  const p = state.pass;
  box.replaceChildren(
    impactChart({
      title: 'Travel impact by model', time, block: long ? 6 : 1,
      sub: long ? 'Worst hour in each 6-hour block. Taller bars mean worse conditions.' : 'Hour by hour. Taller bars mean worse conditions.',
      rows: on.map((m) => ({ name: m.name, level: models[m.key].level, why: models[m.key].why })),
    }),
    ...(long ? [dailyTable(time, models, on)] : []),
    h('div', { class: 'grid2' },
      ...(long ? [ensembleChart()] : []),
      lineChart({ title: 'Snow accumulation', sub: 'Total new snow at the summit from now, inches', time, series: series((m) => cumulative(m.snow)), fmt: inch, zero: true, minTop: 1 }),
      lineChart({ title: 'Temperature', sub: 'At summit elevation, °F', time, series: series((m) => m.temp), fmt: deg, ref: { value: 32, name: 'Freezing', label: 'Freezing, 32°' } }),
      lineChart({ title: 'Wind gusts', sub: 'mph', time, series: series((m) => m.gust), fmt: mph, zero: true, ref: { value: T.gust[0], name: 'Caution level', label: `Caution level, ${T.gust[0]} mph` } }),
      lineChart({ title: 'Freezing level', sub: 'Feet above sea level. Snow usually reaches about 1,000 ft lower.', time, series: series((m) => m.fz), fmt: feet, zero: true, ref: { value: p.elev, name: 'Summit', label: `Summit, ${feet(p.elev)} ft` } }),
      lineChart({ title: 'Rain accumulation', sub: 'Total rain from now, inches', time, series: series((m) => cumulative(m.rain)), fmt: (v) => `${+v.toFixed(2)}"`, zero: true, minTop: 0.2 }),
      ...(long ? [] : [lineChart({ title: 'Visibility', sub: 'Miles, capped at 10', time, series: series((m) => m.vis.map((v) => (v == null ? null : Math.min(10, v / 5280)))), fmt: (v) => String(+v.toFixed(1)), zero: true })])));
}

function byDay(time) {
  const days = new Map();
  time.forEach((t, i) => { const k = fmtDay(t); if (!days.has(k)) days.set(k, []); days.get(k).push(i); });
  return [...days];
}

function dailyTable(time, models, on) {
  const ens = state.ens && !state.ens.error ? state.ens : null;
  const members = ens ? [...ens.gefs, ...ens.ecens] : [];
  const at = ens ? new Map(ens.time.map((t, i) => [t, i])) : null;
  const rows = byDay(time).map(([day, idx]) => {
    const has = on.filter((m) => idx.filter((i) => models[m.key].level[i] != null).length >= idx.length * 0.75);
    if (has.length < Math.min(2, on.length)) return null;
    const per = (f) => has.map((m) => f(idx.map((i) => i), models[m.key]));
    const levels = per((ii, m) => maxOf(ii.map((i) => m.level[i])));
    const lv = consensus(levels);
    const snow = per((ii, m) => sumOf(ii.map((i) => m.snow[i])) ?? 0);
    const lo = per((ii, m) => minOf(ii.map((i) => m.temp[i]))), hi = per((ii, m) => maxOf(ii.map((i) => m.temp[i])));
    const gust = per((ii, m) => maxOf(ii.map((i) => m.gust[i])));
    const sums = members.map((mem) => { const v = idx.map((i) => mem[at.get(time[i])]).filter((x) => x != null); return v.length >= idx.length * 0.75 ? sumOf(v) : null; }).filter((x) => x != null);
    const prob = (n) => (sums.length ? `${Math.round((100 * sums.filter((x) => x >= n).length) / sums.length)}%` : state.ens ? '–' : '…');
    const [a, b] = [minOf(snow), maxOf(snow)];
    return [day, badge(lv), `${levels.filter((x) => x >= lv).length} of ${has.length}`, inch(a) === inch(b) ? inch(a) : `${inch(a)} – ${inch(b)}`,
      prob(1), prob(6), prob(12), `${deg(minOf(lo))} to ${deg(maxOf(hi))}`, maxOf(gust) == null ? '–' : `${mph(maxOf(gust))} mph`];
  }).filter(Boolean);
  return h('section', { class: 'card' }, h('h3', {}, 'Day by day'),
    h('p', { class: 'sub' }, 'Impact is the middle of the selected models. Snow chances come from 82 GEFS and ECMWF ensemble members. Past about day 7, read this as a trend and not a schedule.'),
    h('div', { class: 'scroll', style: 'max-height:none;margin-top:8px', tabindex: 0 },
      simpleTable(['Day', 'Impact', 'Models at or above', 'Snow range', '≥1" chance', '≥6" chance', '≥12" chance', 'Temp °F', 'Peak gust'], rows)));
}

function ensembleChart() {
  const title = 'Snow accumulation: range of outcomes';
  if (!state.ens) return h('section', { class: 'card' }, h('h3', {}, title), h('p', { class: 'sub' }, 'Loading 82 ensemble members…'));
  if (state.ens.error) return h('section', { class: 'card' }, h('h3', {}, title), h('p', { class: 'sub' }, `Ensemble data did not load: ${state.ens.error}`));
  const i0 = nowIndex(state.ens.time), time = state.ens.time.slice(i0);
  const mk = (name, slot, mem) => {
    const c = mem.map((m) => cumulative(m.slice(i0)));
    const q = (f) => time.map((_, i) => { const v = c.map((m) => m[i]).filter((x) => x != null).sort((a, b) => a - b); return v.length ? quantile(v, f) : null; });
    return { name, slot, values: q(0.5), lo: q(0.1), hi: q(0.9) };
  };
  return lineChart({ title, sub: 'Line: median, inches. Shading: 10th to 90th percentile of members.', time, fmt: inch, zero: true, minTop: 1,
    series: [mk('ECMWF ensemble', 2, state.ens.ecens), mk('GEFS (GFS ensemble)', 3, state.ens.gefs)] });
}

// --- live conditions -------------------------------------------------------
function loadLive(p, token) {
  const ok = () => token === state.token;
  api.fetchAlerts(p).then((list) => ok() && $('alerts')?.replaceChildren(...list.map((a) => {
    const end = a.ends ?? a.expires;
    return h('details', { class: `note ${{ Extreme: 'l3', Severe: 'l3', Moderate: 'l2' }[a.severity] ?? ''}` },
      h('summary', {}, h('strong', {}, a.event), end ? ` until ${fmtHour(Date.parse(end) / 1000)}, ${fmtDay(Date.parse(end) / 1000).split(', ')[1]}` : ''),
      h('pre', {}, [a.description, a.instruction].filter(Boolean).join('\n\n')));
  }))).catch(() => ok() && $('alerts')?.replaceChildren(h('p', { class: 'sub' }, 'National Weather Service alerts did not load. Check weather.gov.')));
  if (!p.ct) return;
  const chains = h('div', { style: 'display:contents' }), cams = h('div', { style: 'display:contents' });
  $('live').replaceChildren(chains, cams);
  api.fetchChains(p).then((list) => {
    if (!ok()) return;
    if (!list.length) return chains.replaceChildren(h('p', { class: 'sub' }, `Caltrans has no chain control points on ${p.route} within 15 miles.`));
    const far = list.filter((x) => x.rank === 4 && x.mi > api.CLOSURE_MILES);
    const near = list.filter((x) => !far.includes(x));
    const w = (near.length ? near : [{ rank: 0 }]).reduce((a, b) => (b.rank > a.rank ? b : a));
    const lv = w.rank === 0 && normallyClosed(p) ? 1 : [0, 1, 2, 3, 3][w.rank];
    chains.replaceChildren(h('details', { class: `note l${lv}` },
      h('summary', {}, h('strong', {}, w.rank ? `${w.rank === 4 ? 'Road closed' : `Chain control ${w.status}`} on ${p.route} near the pass` : normallyClosed(p) ? `No chain controls listed on ${p.route}, but the road may be closed for the season` : `No chain controls reported on ${p.route} near the pass`),
        w.rank ? ` at ${w.name}, ${w.mi < 0.5 ? 'at the summit' : `${w.mi.toFixed(1)} mi from the summit`}` : '', ' (Caltrans, live)'),
      far.length ? h('p', { class: 'sub' }, `Closures elsewhere on ${p.route}: ${far.map((x) => `${x.name} (${Math.round(x.mi)} mi)`).join(', ')}`) : '',
      w.rank && w.text ? h('p', { class: 'sub' }, w.text) : '',
      h('div', { class: 'scroll' }, simpleTable(['Location', 'Direction', 'From summit', 'Status', 'Since'], list.slice(0, 14).map((x) => [x.name, x.dir, `${x.mi.toFixed(1)} mi`, x.status, x.at])))));
  }).catch(() => ok() && chains.replaceChildren(h('p', { class: 'sub' }, 'Caltrans chain controls did not load. Use the links above.')));
  api.fetchCameras(p).then((list) => ok() && list.length && cams.replaceChildren(h('section', { class: 'card' }, h('h3', {}, 'Road cameras'),
    h('div', { class: 'cams' }, list.map((c) => {
      const fig = h('figure', {}, h('img', { src: c.url, alt: `Caltrans camera: ${c.name}`, referrerpolicy: 'no-referrer' }),
        h('figcaption', {}, `${c.name} · ${c.mi.toFixed(1)} mi from the summit`));
      fig.firstChild.addEventListener('error', () => fig.remove());
      return fig;
    }))))).catch(() => { /* cameras are a bonus */ });
}

function method() {
  return h('p', { class: 'sub' }, 'Impact levels are estimates based on thresholds chosen for this site. ', h('a', { href: 'methods.html' }, 'See every threshold and how the ratings work'));
}

// --- start -----------------------------------------------------------------
const wanted = () => location.hash.slice(1) || store.get('pass') || 'donner';
window.addEventListener('hashchange', () => select(wanted()));
select(wanted());
loadOverview();
let loadedAt = Date.now();
const refresh = () => {
  if (document.hidden || Date.now() - loadedAt < 20 * 60e3) return;
  loadedAt = Date.now(); select(state.pass.id); loadOverview();
};
setInterval(refresh, 60e3);
document.addEventListener('visibilitychange', refresh);
