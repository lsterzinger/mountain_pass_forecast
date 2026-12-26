// Every number here is read from impact.js, so this page always matches the ratings.
import { LEVELS, SLR, T } from './impact.js?v=3';
import { CLOSURE_MILES, MODELS } from './api.js?v=3';
import { PASSES } from './passes.js?v=3';
import { h, simpleTable } from './charts.js?v=3';

const card = (title, ...kids) => h('section', { class: 'card' }, h('h3', {}, title), ...kids);
const list = (...items) => h('ul', {}, items.map((x) => h('li', {}, x)));
const table = (head, rows) => h('div', { class: 'scroll', style: 'max-height:none', tabindex: 0 }, simpleTable(head, rows));
const badge = (i) => h('span', { class: 'badge' }, h('i', { class: LEVELS[i].cls }), `${LEVELS[i].icon} ${LEVELS[i].name}`);
const row = (name, t, f) => [name, ...t.map((v) => (Number.isFinite(v) ? f(v) : '–'))];
const link = (t, u) => h('a', { href: u }, t);
const month = (m) => new Date(2000, m - 1, 1).toLocaleString('en-US', { month: 'long' });
const closed = PASSES.filter((p) => p.closed);

document.getElementById('doc').append(
  h('div', {}, h('h2', {}, 'How ratings work'),
    h('p', { class: 'sub' }, 'What Low, Caution, Difficult and Severe mean, and the exact numbers behind them.')),
  h('div', { class: 'note' }, h('strong', {}, 'These thresholds are judgment calls. '),
    'They are not a National Weather Service or DOT standard, and they have not been tested against past closures or chain controls. Always check the state DOT before you drive.'),

  card('Impact thresholds',
    h('p', {}, 'Each model is rated for every hour. The worst single factor sets the level, and anything below Caution is Low.'),
    table(['Factor', badge(1), badge(2), badge(3)], [
      row('Snow rate', T.snowRate, (v) => `${v}" per hour or more`),
      row('Snow in the past 6 hours', T.snow6h, (v) => `${v}" or more`),
      row('Wind gusts', T.gust, (v) => `${v} mph or more`),
      row('Rain rate', T.rainRate, (v) => `${v}" per hour or more`),
      ['Visibility', `${T.visMiles[0]} mile or less`, `${T.visMiles[1]} mile or less, with snow of at least ${T.visSnowRate}" per hour`, '–'],
      ['Icy patches', `${T.ice.temp}°F or colder, at least ${T.ice.precip12h}" of precipitation in 12 hours, and under ${T.ice.maxSnow6h}" of snow in 6 hours`, '–', '–'],
      ['Blowing snow', '–', `Gusts of ${T.blowing.gust} mph or more, ${T.blowing.temp}°F or colder, and at least ${T.blowing.snow24h}" of snow in 24 hours`, '–'],
      ['Freezing rain or drizzle', '–', '–', 'Any amount'],
    ]),
    h('p', { class: 'sub' }, `Visibility only counts for the first ${T.visHours / 24} days, because long-range visibility forecasts are unreliable.`)),

  card('Snow estimate',
    h('p', {}, 'Snow is worked out the same way for every model, so totals can differ from the model’s own snowfall: precipitation × share falling as snow × snow ratio.'),
    list(`Rain or snow: all snow at ${T.mix.allSnow}°F or colder, all rain at ${T.mix.allRain}°F or warmer, and a sliding mix between.`,
      'Temperature is adjusted to the elevation of the summit.',
      'Snow ratio: inches of snow from one inch of water. Values between these points are interpolated.'),
    table(['Summit temperature', 'Snow ratio'], SLR.map(([f, r], i) => [`${f}°F${i === 0 ? ' or colder' : i === SLR.length - 1 ? ' or warmer' : ''}`, `${r}:1`]))),

  card('How the summaries are chosen', list(
    `Headline level: the highest level HRRR holds for at least ${T.headlineHours} hours in a row over the next 48 hours, or as far as its latest run reaches. Shorter spikes are listed separately. If HRRR is missing, GFS, ECMWF, then NBM is used.`,
    'Models agree: the other model reaches exactly the same headline level over the same hours.',
    'Best window: the longest unbroken stretch at the lowest level.',
    'Daily impact: the middle of the selected models’ worst hours. An even split goes to the worse level. Unless only one model is selected, a day needs at least two.',
    'Snow chances: the share of 82 ensemble members (31 GEFS, 51 ECMWF) that reach each amount that day.',
    `Pass list: the highest level held for at least ${T.headlineHours} hours in a row over the next 48 hours, from a combined HRRR and GFS feed.`,
    `Chain controls: the strictest Caltrans status on the same route within 15 miles of the summit. A closure only counts within ${CLOSURE_MILES} miles; farther ones are listed separately.`)),

  card('What the ratings leave out', list(
    'Pavement temperature, plowing, road treatment, traffic, crashes and closures.',
    'How long bad conditions last beyond that two-hour minimum. Daily and 6-hour ratings still use the worst single hour.',
    'Conditions away from the summit. Every forecast is for the summit point only.')),

  card('Data sources',
    table(['Model', 'Source and range', 'Used in'], MODELS.map((m) => [m.name, m.about, [m.short && '48 hours', m.long && '15 days'].filter(Boolean).join(', ')])),
    list(h('span', {}, 'Forecasts and ensembles: ', link('Open-Meteo', 'https://open-meteo.com/')),
      h('span', {}, 'Alerts: ', link('National Weather Service', 'https://www.weather.gov/')),
      h('span', {}, 'California chain controls and cameras: ', link('Caltrans', 'https://cwwp2.dot.ca.gov/')),
      'Washington and Oregon road conditions are linked, not shown, because those feeds need a private key.')),

  card('Seasonal closures',
    h('p', {}, 'These passes are marked “Usually closed” during the months below. The months are approximate and change every year.'),
    table(['Pass', 'Usually closed'], closed.map((p) => [`${p.name} (${p.route})`, `${month(p.closed[0])} to ${month(p.closed[1])}`]))),
);
