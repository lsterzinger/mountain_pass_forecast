// Turns raw model output into road-snow estimates and a 0-3 travel impact level.
// Every threshold lives in this file so it is easy to tune.

export const LEVELS = [
  { name: 'Low', icon: '✓', cls: 'l0' },
  { name: 'Caution', icon: '!', cls: 'l1' },
  { name: 'Difficult', icon: '▲', cls: 'l2' },
  { name: 'Severe', icon: '✕', cls: 'l3' },
];

export const T = {
  snowRate: [0.05, 0.5, 1.5],   // in/hr
  snow6h: [1, 4, 9],            // in over the previous 6 h
  gust: [40, 55, 70],           // mph
  rainRate: [0.25, 0.5, Infinity], // in/hr
  visMiles: [1, 0.25],          // at or below
  visSnowRate: 0.02,            // in/hr of snow needed for low visibility to reach Difficult
  visHours: 72,                 // visibility is ignored beyond this lead time
  blowing: { gust: 35, temp: 32, snow24h: 2 },
  ice: { temp: 30, precip12h: 0.05, maxSnow6h: 1 },
  headlineHours: 2,             // consecutive hours needed at a level to set the headline
  mix: { allSnow: 32, allRain: 36 }, // °F
};
const FREEZING = new Set([56, 57, 66, 67]); // WMO freezing drizzle / rain
const step = (v, t) => (v >= t[2] ? 3 : v >= t[1] ? 2 : v >= t[0] ? 1 : 0);

// Fraction of precipitation falling as snow: all at 32°F and below, none at 36°F and above.
export const snowFraction = (f) => Math.min(1, Math.max(0, (T.mix.allRain - f) / (T.mix.allRain - T.mix.allSnow)));

// Snow-to-liquid ratio by temperature, interpolated. Maritime West Coast snow is dense.
export const SLR = [[10, 15], [20, 12], [27, 10], [32, 8], [36, 6]];
export function snowRatio(f) {
  if (f <= SLR[0][0]) return SLR[0][1];
  for (let i = 1; i < SLR.length; i++) {
    const [x1, y1] = SLR[i], [x0, y0] = SLR[i - 1];
    if (f <= x1) return y0 + ((f - x0) / (x1 - x0)) * (y1 - y0);
  }
  return SLR.at(-1)[1];
}
export function snowInches(precip, temp, code) {
  if (precip == null || temp == null) return null;
  if (FREEZING.has(code)) return 0;
  return precip * snowFraction(temp) * snowRatio(temp);
}

const sumBack = (a, i, n) => {
  let s = 0;
  for (let j = Math.max(0, i - n + 1); j <= i; j++) s += a[j] ?? 0;
  return s;
};

// m: { temp, precip, gust, vis, code } hourly arrays (°F, in, mph, ft, WMO)
export function assess(m) {
  const n = m.temp.length;
  const snow = m.temp.map((t, i) => snowInches(m.precip[i], t, m.code?.[i]));
  const rain = m.temp.map((t, i) =>
    m.precip[i] == null || t == null ? null : FREEZING.has(m.code?.[i]) ? m.precip[i] : m.precip[i] * (1 - snowFraction(t)));
  const level = new Array(n).fill(null);
  const why = new Array(n).fill(null);
  for (let i = 0; i < n; i++) {
    const t = m.temp[i], p = m.precip[i];
    if (t == null || p == null) continue;
    const hits = [];
    const hit = (lv, text) => { if (lv > 0) hits.push([lv, text]); };
    const s6 = sumBack(snow, i, 6);
    const gust = m.gust?.[i];
    if (FREEZING.has(m.code?.[i]) && p > 0) hit(3, 'freezing rain');
    hit(step(snow[i], T.snowRate), snow[i] >= T.snowRate[1] ? 'heavy snow' : 'snow falling');
    hit(step(s6, T.snow6h), 'fresh snow on the road');
    if (t <= T.ice.temp && s6 < T.ice.maxSnow6h && sumBack(m.precip, i, 12) >= T.ice.precip12h) hit(1, 'icy patches');
    if (gust != null) {
      hit(step(gust, T.gust), 'strong gusts');
      if (gust >= T.blowing.gust && t <= T.blowing.temp && sumBack(snow, i, 24) >= T.blowing.snow24h) hit(2, 'blowing snow');
    }
    hit(step(rain[i], T.rainRate), 'heavy rain');
    const vis = m.vis?.[i];
    // Fog alone is Caution; it only reaches Difficult when snow is falling too.
    if (vis != null) hit(vis / 5280 <= T.visMiles[1] && snow[i] >= T.visSnowRate ? 2 : vis / 5280 <= T.visMiles[0] ? 1 : 0, 'low visibility');
    hits.sort((a, b) => b[0] - a[0]);
    level[i] = hits[0]?.[0] ?? 0;
    why[i] = hits.map((h) => h[1]);
  }
  return { ...m, snow, rain, level, why };
}

// Upper median, so an even split between models leans toward the worse outcome.
export function consensus(levels) {
  const v = levels.filter((x) => x != null).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
}

export const maxOf = (a) => a.reduce((m, x) => (x != null && (m == null || x > m) ? x : m), null);
export const minOf = (a) => a.reduce((m, x) => (x != null && (m == null || x < m) ? x : m), null);
export const sumOf = (a) => a.reduce((m, x) => (x == null ? m : (m ?? 0) + x), null);

// Running total that stops where the model's data stops.
export function cumulative(a) {
  let s = 0, done = false;
  return a.map((x) => { if (x == null) done = true; return done ? null : (s += x); });
}
export function quantile(sorted, q) {
  const k = (sorted.length - 1) * q, i = Math.floor(k);
  return sorted[i] + ((sorted[i + 1] ?? sorted[i]) - sorted[i]) * (k - i);
}
export function topReasons(a, from, to, level) {
  const c = new Map();
  for (let i = from; i < to; i++) if (a.level[i] >= level) for (const w of a.why[i]) c.set(w, (c.get(w) ?? 0) + 1);
  return [...c].sort((x, y) => y[1] - x[1]).slice(0, 3).map((x) => x[0]);
}
// Highest level held for at least `hours` consecutive hours. Shorter spikes are reported separately.
export function sustained(levels, hours = T.headlineHours) {
  for (let lv = 3; lv > 0; lv--) {
    const run = longestRun(levels, (x) => x != null && x >= lv);
    if (run && run[1] - run[0] >= hours) return lv;
  }
  return levels.some((x) => x != null) ? 0 : null;
}
// Longest unbroken stretch that passes `test`, as [start, end).
export function longestRun(levels, test) {
  let best = null, s = -1;
  for (let i = 0; i <= levels.length; i++) {
    if (i < levels.length && test(levels[i])) { if (s < 0) s = i; }
    else if (s >= 0) { if (!best || i - s > best[1] - best[0]) best = [s, i]; s = -1; }
  }
  return best;
}
