import { T, assess, snowInches } from './impact.js?v=3';

export const TZ = 'America/Los_Angeles';
// Colour slot belongs to the model and never changes when others are hidden.
export const MODELS = [
  { id: 'ncep_hrrr_conus', key: 'hrrr', name: 'HRRR', slot: 1, short: true, meta: 'ncep_hrrr_conus', about: 'NOAA, 3 km, up to 48 h' },
  { id: 'ecmwf_ifs', key: 'ecmwf', name: 'ECMWF', slot: 2, short: true, long: true, meta: 'ecmwf_ifs', about: 'ECMWF IFS, 9 km, 15 days' },
  { id: 'gfs_global', key: 'gfs', name: 'GFS', slot: 3, short: true, long: true, meta: 'ncep_gfs013', about: 'NOAA, 13-25 km, 16 days' },
  { id: 'ncep_nbm_conus', key: 'nbm', name: 'NBM', slot: 4, short: true, long: true, meta: 'ncep_nbm_conus', about: 'NOAA National Blend of Models, 11 days' },
  { id: 'gem_seamless', key: 'gem', name: 'GEM', slot: 5, long: true, about: 'Environment Canada, 10 days' },
  { id: 'icon_seamless', key: 'icon', name: 'ICON', slot: 6, long: true, about: 'DWD Germany, 7.5 days' },
];
const VARS = { temp: 'temperature_2m', precip: 'precipitation', gust: 'wind_gusts_10m', vis: 'visibility', code: 'weather_code', fz: 'freezing_level_height' };
const UNITS = { temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch', timeformat: 'unixtime', timezone: TZ };
const meters = (ft) => Math.round(ft * 0.3048);

// Open-Meteo stamps precipitation, gusts and the precipitation part of weather codes at the END of
// the hour they cover. Move them back so index i always means the hour starting at time[i].
const hourStart = (a) => [...a.slice(1), null];
const ENDS = new Set(['precip', 'gust', 'code']);
const cache = new Map();
async function getJSON(url, ttlMin = 10) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttlMin * 60e3) return hit.p;
  const p = (async () => {
    const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      throw new Error(body.reason || `${new URL(url).host} returned ${r.status}`);
    }
    return r.json();
  })();
  cache.set(url, { at: Date.now(), p });
  p.catch(() => cache.delete(url));
  return p;
}
export const clearCache = () => cache.clear();

export async function fetchForecast(p) {
  const q = new URLSearchParams({
    latitude: p.lat, longitude: p.lon, elevation: meters(p.elev),
    hourly: Object.values(VARS), models: MODELS.map((m) => m.id), past_days: 1, forecast_days: 16, ...UNITS,
  });
  const { hourly } = await getJSON(`https://api.open-meteo.com/v1/forecast?${q}`);
  const models = {};
  // Visibility is too noisy to use at longer range.
  const visEnd = Date.now() / 1000 + T.visHours * 3600;
  for (const m of MODELS) {
    const raw = {};
    for (const [k, v] of Object.entries(VARS)) {
      const a = hourly[`${v}_${m.id}`] ?? hourly.time.map(() => null);
      raw[k] = ENDS.has(k) ? hourStart(a) : a;
    }
    raw.vis = raw.vis.map((v, i) => (hourly.time[i] <= visEnd ? v : null));
    if (raw.temp.some((x) => x != null)) models[m.key] = assess(raw);
  }
  return { time: hourly.time, models };
}

export async function fetchOverview(passes) {
  const q = new URLSearchParams({
    latitude: passes.map((p) => p.lat), longitude: passes.map((p) => p.lon), elevation: passes.map((p) => meters(p.elev)),
    hourly: [VARS.temp, VARS.precip, VARS.gust, VARS.vis, VARS.code], models: 'gfs_seamless', past_days: 1, forecast_days: 3, ...UNITS,
  });
  const all = await getJSON(`https://api.open-meteo.com/v1/forecast?${q}`, 30);
  return all.map(({ hourly: h }) => ({
    time: h.time,
    ...assess({ temp: h[VARS.temp], precip: hourStart(h[VARS.precip]), gust: hourStart(h[VARS.gust]), vis: h[VARS.vis], code: hourStart(h[VARS.code]) }),
  }));
}

// Snowfall for every ensemble member: 31 GEFS + 51 ECMWF.
export async function fetchEnsemble(p) {
  const q = new URLSearchParams({
    latitude: p.lat, longitude: p.lon, elevation: meters(p.elev),
    hourly: ['precipitation', 'temperature_2m'], models: ['gfs_seamless', 'ecmwf_ifs025'], forecast_days: 15, ...UNITS,
  });
  const { hourly } = await getJSON(`https://ensemble-api.open-meteo.com/v1/ensemble?${q}`, 30);
  const out = { time: hourly.time, gefs: [], ecens: [] };
  for (const [k, pr] of Object.entries(hourly)) {
    if (!k.startsWith('precipitation')) continue;
    const t = hourly[k.replace('precipitation', 'temperature_2m')];
    if (t) out[k.includes('ecmwf') ? 'ecens' : 'gefs'].push(hourStart(pr).map((x, i) => snowInches(x, t[i])));
  }
  return out;
}

export async function fetchRuns() {
  const out = {};
  await Promise.all(MODELS.filter((m) => m.meta).map(async (m) => {
    try { out[m.key] = (await getJSON(`https://api.open-meteo.com/data/${m.meta}/static/meta.json`)).last_run_initialisation_time; } catch { /* optional */ }
  }));
  return out;
}

export async function fetchAlerts(p) {
  const d = await getJSON(`https://api.weather.gov/alerts/active?point=${p.lat},${p.lon}`, 5);
  const rank = { Extreme: 0, Severe: 1, Moderate: 2, Minor: 3 };
  return d.features.map((f) => f.properties).sort((a, b) => (rank[a.severity] ?? 4) - (rank[b.severity] ?? 4));
}

const miles = (p, l) => {
  const la = parseFloat(l.latitude), lo = parseFloat(l.longitude);
  return Math.hypot((la - p.lat) * 69, (lo - p.lon) * 69 * Math.cos((p.lat * Math.PI) / 180));
};
// A closure farther away than this is on another stretch of the route.
export const CLOSURE_MILES = 6;
const KNOWN = { 'R-0': 0, 'R-1': 1, 'R-2': 2, 'R-3': 3, RC: 4, 'ROAD CLOSED': 4 };
async function district(p, kind, prop, file) {
  const res = await Promise.allSettled(p.ct.map((d) =>
    getJSON(`https://cwwp2.dot.ca.gov/data/d${d}/${kind}/${file}D${String(d).padStart(2, '0')}.json`, 5)));
  const ok = res.filter((r) => r.status === 'fulfilled');
  if (!ok.length) throw new Error('Caltrans feed unavailable');
  return ok.flatMap((r) => r.value.data.map((x) => x[prop]))
    .filter((x) => x.location.route === p.route && x.inService === 'true')
    .map((x) => ({ ...x, mi: miles(p, x.location) }))
    .sort((a, b) => a.mi - b.mi);
}
export async function fetchChains(p) {
  return (await district(p, 'cc', 'cc', 'ccStatus'))
    .filter((x) => x.mi <= 15 && x.statusData.status in KNOWN)
    .map((x) => ({
      name: x.location.locationName.replace(/\s*_[_\s].*$/, '').replace(/,?\s*\([^)]*holding only\)/i, '').trim(), dir: x.location.direction, mi: x.mi,
      status: x.statusData.status, rank: KNOWN[x.statusData.status], text: x.statusData.statusDescription,
      at: `${x.statusData.statusTimestamp.statusDate} ${x.statusData.statusTimestamp.statusTime.slice(0, 5)}`,
    }));
}
export async function fetchCameras(p) {
  return (await district(p, 'cctv', 'cctv', 'cctvStatus'))
    .filter((x) => x.mi <= 10 && /^https:\/\/cwwp2\.dot\.ca\.gov\//.test(x.imageData.static.currentImageURL))
    .slice(0, 3)
    .map((x) => ({ name: x.location.locationName, mi: x.mi, url: x.imageData.static.currentImageURL }));
}
