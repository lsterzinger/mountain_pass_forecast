// Summit points checked against OpenStreetMap; elevations in feet.
// `closed` = [firstMonth, lastMonth] of the usual winter closure (varies every year).
// `ct` = Caltrans districts whose chain-control and camera feeds cover the pass.
const ws = (slug) => `https://wsdot.com/travel/real-time/mountainpasses/${slug}`;
const P = (id, name, route, state, lat, lon, elev, extra = {}) => ({ id, name, route, state, lat, lon, elev, ...extra });

export const PASSES = [
  P('snoqualmie', 'Snoqualmie Pass', 'I-90', 'WA', 47.4252, -121.4121, 3015, { dot: ws('snoqualmie') }),
  P('stevens', 'Stevens Pass', 'US-2', 'WA', 47.7456, -121.0892, 4061, { dot: ws('stevens') }),
  P('white', 'White Pass', 'US-12', 'WA', 46.6387, -121.3893, 4500, { dot: ws('white') }),
  P('blewett', 'Blewett Pass', 'US-97', 'WA', 47.3349, -120.5783, 4102, { dot: ws('blewett') }),
  P('satus', 'Satus Pass', 'US-97', 'WA', 45.985, -120.6532, 3107, { dot: ws('satus') }),
  P('sherman', 'Sherman Pass', 'SR-20', 'WA', 48.6072, -118.4784, 5575, { dot: ws('sherman') }),
  P('washington', 'Washington Pass', 'SR-20', 'WA', 48.5236, -120.6542, 5477, { dot: ws('north-cascade-highway'), closed: [11, 5] }),
  P('chinook', 'Chinook Pass', 'SR-410', 'WA', 46.8721, -121.5157, 5430, { dot: ws('chinook'), closed: [11, 5] }),

  P('government-camp', 'Government Camp', 'US-26', 'OR', 45.3024, -121.7584, 3980),
  P('santiam', 'Santiam Pass', 'US-20', 'OR', 44.4248, -121.8455, 4817),
  P('mckenzie', 'McKenzie Pass', 'OR-242', 'OR', 44.2602, -121.8005, 5325, { closed: [11, 6] }),
  P('willamette', 'Willamette Pass', 'OR-58', 'OR', 43.6006, -122.0379, 5128),
  P('deadman-or', 'Deadman Pass (Blue Mtns)', 'I-84', 'OR', 45.6005, -118.504, 3609),
  P('siskiyou', 'Siskiyou Summit', 'I-5', 'OR', 42.0619, -122.6058, 4310),

  P('black-butte', 'Black Butte Summit', 'I-5', 'CA', 41.3557, -122.3566, 3917, { ct: [2] }),
  P('fredonyer', 'Fredonyer Pass', 'SR-36', 'CA', 40.36, -120.8664, 5748, { ct: [2] }),
  P('yuba', 'Yuba Pass', 'SR-49', 'CA', 39.6172, -120.4897, 6701, { ct: [3] }),
  P('donner', 'Donner Summit', 'I-80', 'CA', 39.3416, -120.3399, 7239, { ct: [3] }),
  P('echo', 'Echo Summit', 'US-50', 'CA', 38.813, -120.0304, 7382, { ct: [3] }),
  P('luther', 'Luther Pass', 'SR-89', 'CA', 38.7876, -119.9456, 7740, { ct: [3] }),
  P('carson', 'Carson Pass', 'SR-88', 'CA', 38.6943, -119.9886, 8574, { ct: [10] }),
  P('monitor', 'Monitor Pass', 'SR-89', 'CA', 38.6754, -119.6215, 8314, { ct: [10], closed: [11, 5] }),
  P('ebbetts', 'Ebbetts Pass', 'SR-4', 'CA', 38.5443, -119.8119, 8730, { ct: [10], closed: [11, 5] }),
  P('sonora', 'Sonora Pass', 'SR-108', 'CA', 38.3279, -119.6372, 9624, { ct: [10], closed: [11, 5] }),
  P('conway', 'Conway Summit', 'US-395', 'CA', 38.0877, -119.1822, 8143, { ct: [9] }),
  P('tioga', 'Tioga Pass', 'SR-120', 'CA', 37.9109, -119.2579, 9943, { ct: [9], closed: [11, 5] }),
  P('deadman-ca', 'Deadman Summit', 'US-395', 'CA', 37.771, -119.0082, 8036, { ct: [9] }),
  P('walker', 'Walker Pass', 'SR-178', 'CA', 35.6629, -118.0268, 5250, { ct: [9] }),
  P('tehachapi', 'Tehachapi Pass', 'SR-58', 'CA', 35.1015, -118.2829, 3771, { ct: [6, 9] }),
  P('tejon', 'Tejon Pass (Grapevine)', 'I-5', 'CA', 34.8028, -118.8768, 4144, { ct: [7, 6] }),
  P('cajon', 'Cajon Summit', 'I-15', 'CA', 34.3522, -117.4385, 4190, { ct: [8] }),
];

export const STATES = { WA: 'Washington', OR: 'Oregon', CA: 'California' };

export function roadLinks(p) {
  if (p.state === 'WA') return [['WSDOT pass report', p.dot]];
  if (p.state === 'OR') return [['ODOT TripCheck', 'https://www.tripcheck.com']];
  return [
    [`Caltrans ${p.route} conditions`, `https://roads.dot.ca.gov/?roadnumber=${p.route.split('-')[1]}`],
    ['Caltrans QuickMap', 'https://quickmap.dot.ca.gov'],
  ];
}

export function normallyClosed(p, date = new Date()) {
  if (!p.closed) return false;
  const m = date.getMonth() + 1;
  return m >= p.closed[0] || m <= p.closed[1];
}
