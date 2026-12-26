# Validation report, December 26, 2026

**Update, later the same day:** problems A, B and C below are fixed (recommendations 1 to 3). After the fixes, an independent recheck matched the headline level and snow total on all 31 passes. The two-hour rule lowered 11 headlines, and each now lists its brief spike separately. The findings below describe the site before the fixes.

## Bottom line

- **The ratings are calculated correctly.** An independent rewrite of the rules matched the app on every hour checked.
- **Three display or logic problems need fixing.** Times run one hour late, closures on other stretches of a route can be shown as closures at the pass, and one hour of heavy snow can set a Severe headline.
- **The forecasts are realistic but lean snowy.** Precipitation and temperature track mountain sensors well. Snow totals run above both the sensors and the National Weather Service (NWS).
- **The thresholds themselves remain unproven.** They lined up well with today's chain controls, but that is one storm at one moment.

## 1. Are the ratings calculated correctly? Yes

| Check | Result |
|---|---|
| Independent rewrite of the published rules vs the app's code | 50,623 pass-model-hours, 0 mismatches in level or snow |
| Live site vs independent calculation (headline level, new snow, peak gust) | 31 of 31 passes match |
| Units, re-requested in metric and converted | Match within rounding |

This shows the code follows the published rules. It does not show that the rules are the right ones.

## 2. Problems found

**A. Precipitation and gusts are shown one hour late (bug).** Open-Meteo stamps them at the end of the hour they cover. The app treats the stamp as the start. Fixing this would change 179 of 1,302 hourly HRRR ratings (14%) in the 48-hour view. No headline level would change today. Snow totals also include up to an hour that has already passed: 0.6" too much on average, 1.8" at most.

**B. Closures elsewhere on the route are reported as near the pass (bug).** Luther Pass currently shows "Road closed on SR-89 near the pass". The closures are at Emerald Bay (13.6 miles away) and Monitor Pass (14.7 miles). The station at Luther Pass itself reports R-2. The 15-mile search is too loose for closures.

**C. One hour can set the headline (design weakness).** Satus Pass, Government Camp and Conway Summit are rated Severe because of a single HRRR hour. At Government Camp, HRRR has 8.1" of snow, against 2.7" from NWS and 2.8" from NBM.

## 3. Ratings vs chain controls right now

HRRR rating for the current hour against Caltrans at 10:05 AM, for the 12 California passes that are normally open and have control points. Luther uses its own station because of problem B.

| Result | Passes |
|---|---|
| Match (9) | Fredonyer, Yuba, Donner, Echo and Luther (R-2, Difficult); Deadman Summit (R-1, Caution); Walker, Tejon and Cajon (none, Low) |
| Rated too high (3) | Carson (R-2, rated Severe); Black Butte and Conway (no controls, rated Difficult) |
| Rated too low (0) | None |

"Match" treats R-1 as Caution and R-2 as Difficult, which is my own mapping.

## 4. Forecasts vs NWS, next 42 hours, all 31 passes

| Model | Snow vs NWS | Liquid precipitation vs NWS | Average hourly temperature difference |
|---|---|---|---|
| HRRR (headline) | 1.62x | 1.73x | 2.7°F |
| GFS | 1.54x | 1.63x | 3.5°F |
| NBM | 1.35x | 1.53x | 1.4°F |
| ECMWF | 1.30x | 1.39x | 2.4°F |

- The models and NWS agree on which passes get the most snow (correlation 0.90 to 0.97).
- The extra snow comes from the models' heavier precipitation, not the app's snow conversion, which is close to the ratio NWS implies.
- Donner: NWS 15.0", HRRR 17.9", ECMWF 13.5".
- Peak gusts are mixed. HRRR is higher than NWS at most passes (Siskiyou 55 vs 30 mph) but lower at some exposed ones (Monitor 63 vs 86, Sonora 50 vs 67).

NWS forecasters use some of these same models, so this is not a fully independent check. This storm has not finished, so it is also not yet known which is right.

## 5. Forecasts vs SNOTEL mountain sensors

This is the most independent check. It uses 19 USDA SNOTEL stations within 10 miles and 1,000 ft of a pass, for December 2025 to March 2026 and December 1 to 25, 2026: 2,590 station-days. Forecasts are archived short-range runs for the station's own location.

| Model | Precipitation total vs observed | Daily correlation | Temperature bias / average error | Snow vs observed depth gain |
|---|---|---|---|---|
| HRRR | 0.80x | 0.88 | -0.9 / 2.6°F | 1.22x |
| ECMWF | 0.93x | 0.92 | -1.6 / 2.8°F | 1.44x |
| GFS | 1.03x | 0.89 | -1.5 / 2.8°F | 1.83x |
| NBM | 1.16x | 0.91 | -0.2 / 1.9°F | 1.64x |

Days with 6" or more of new snow (155 observed):

| Model | Caught | Forecast 6"+ days that fell short |
|---|---|---|
| HRRR | 112 (72%) | 56 of 168 (33%) |
| ECMWF | 123 (79%) | 72 of 195 (37%) |
| GFS | 142 (92%) | 122 of 264 (46%) |
| NBM | 134 (86%) | 101 of 235 (43%) |

**Why snow runs high:** sensors gained a median of 5" to 6" of depth per inch of water at 20 to 35°F. The app assumes about 8" to 11". Part of the gap is expected, because snow settles before the daily reading, so sensors understate fresh snowfall. The true ratio is probably somewhere between.

**Lead time:** ECMWF's daily precipitation correlation falls from 0.88 one day ahead to 0.75 at five days and 0.58 at seven. That supports the site's advice to treat days past 7 as a trend.

## 6. Not verified

- Thresholds against past closures, crashes or chain controls
- Washington and Oregon road conditions
- Gusts, visibility and freezing rain against observations
- Whether the 15-day snow chances are accurate (a 40% chance happening 40% of the time)
- Passes with no nearby SNOTEL station: Sherman, Siskiyou, Black Butte, Fredonyer, Yuba, Conway, Tioga, Deadman Summit, Walker, Tehachapi, Tejon and Cajon

## 7. Recommended changes, in order

1. Shift precipitation, gusts and weather codes back one hour.
2. Only report a closure "near the pass" within about 5 miles, and name the location for anything farther away.
3. Require at least two hours at a level before it sets the headline, and show brief spikes separately.
4. Base the headline on agreement between models instead of HRRR alone.
5. Consider lowering the snow ratio slightly, after checking against measured 24-hour snowfall and not just depth sensors.

## Sources

Open-Meteo (live, historical and previous-run forecasts), NWS gridpoint forecasts (api.weather.gov), USDA NRCS SNOTEL (AWDB), and Caltrans chain control feeds. Data was collected around 10:05 AM PST on December 26, 2026.
