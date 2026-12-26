# West Coast Pass Forecast

**Live site:** https://lucassterzinger.com/mountain_pass_forecast/

Weather travel impacts for 31 highway mountain passes in Washington, Oregon and California. It is a static site with no build step, no API keys and no dependencies.

- **Next 48 hours:** HRRR, NBM, GFS and ECMWF, hour by hour
- **Next 15 days:** GFS, ECMWF, NBM, GEM and ICON, plus snow odds from 82 GEFS and ECMWF ensemble members
- **Live:** National Weather Service alerts everywhere; Caltrans chain controls and cameras in California

## Run locally

    python3 -m http.server 8000

Then open http://localhost:8000. Opening `index.html` directly does not work, because browsers block ES modules on `file://`.

## Publish on GitHub Pages

Push to GitHub, then go to **Settings > Pages**, choose **Deploy from a branch**, and pick `main` and `/ (root)`.

## Where things are

| File | Contents |
| --- | --- |
| `js/passes.js` | Pass list: coordinates, elevation, DOT links, usual closures |
| `js/impact.js` | Snow estimate and all impact thresholds |
| `js/api.js` | Open-Meteo, NWS and Caltrans requests |
| `js/charts.js` | SVG charts |
| `js/app.js` | Page layout and state |
| `methods.html`, `js/methods.js` | Public page listing the thresholds, built from the values in `js/impact.js` |

Link to a pass with its id, for example `#snoqualmie`.

## Limits

- Impact levels are a heuristic, not an official scale, and have not been checked against past closures.
- WSDOT and ODOT live data need API keys, which can't be kept secret on a static site. Those passes link to the DOT page instead.
- Open-Meteo's free tier is for non-commercial use, with a daily request limit per visitor IP address.

## Updating the live site

The custom domain caches CSS and JavaScript for 4 hours. After changing `css/style.css`, `js/app.js` or `js/methods.js`, raise the `?v=` number in `index.html` and `methods.html` so visitors get the new file right away. Changes to the other `js/` files can take up to 4 hours to appear.
