# SUNWAI — Handoff Notes

This zip contains a **working, click-through prototype** of SUNWAI — every screen
functions, all 14 features are demonstrable (the original 13 from the pitch deck,
plus a new predictive-hotspot module described below), and everything is styled
in a consistent government-portal look. It runs entirely in the browser with
**no server, database, or real backend** — that's the main thing the next
AI/dev picking this up needs to build.

## What's new in this pass

Building on the original prototype, this update closes a gap between the
homepage's promises and what was actually built, and adds one new capability
pulled from the companion "Smart City Waste & Crowd Prediction" concept doc:

- **A real, working map view on the Track page** (`track.html`), using
  Leaflet.js + OpenStreetMap tiles (loaded from a CDN — needs internet access
  to render, same as the Google Fonts already in use). The homepage always
  promised a "public issue map," but the original build only had the filtered
  list. List and Map are now a toggle on the same page, sharing the same
  ward/category/status filters, with pins colored by status and a red ring
  for SLA breaches. Every complaint (seed data and new submissions) now
  carries `lat`/`lng`.
- **Predictive hotspot forecasting**, on the ward admin dashboard. This is a
  genuine (not mocked) trend calculation over the demo dataset's own
  timestamps — it compares each category's report volume in the last 14 days
  against the 14 days before that and flags High/Medium/Low risk with a
  suggested proactive action, e.g. "garbage reports up sharply — add an extra
  collection run." It is a simple heuristic, not a trained model, and is
  labeled as an estimate on-screen. The idea is lifted directly from the
  waste/crowd prediction concept doc supplied alongside this project: SUNWAI's
  core problem is citizen reporting, but pairing that reactive stream with a
  lightweight predictive layer is exactly the kind of "don't just monitor,
  predict" differentiator that doc argues for, adapted to real report data
  SUNWAI already has instead of external sensor feeds.
- Feature numbering across the site was bumped accordingly (Intelligence
  Layer now 07–10, Municipal Ops Layer now 11–14).

## How to run it right now

No build step. Just open `index.html` in a browser, or serve the folder:

```
cd sunwai
python3 -m http.server 8000
```
Then visit `http://localhost:8000`.

## What's real vs. what's mocked

| Feature | Status in this build |
|---|---|
| 30-second report form, live status pipeline, public map + list (toggle on Track page), Trust Loop confirm/dispute, Civic Health Score, Hindi/English toggle | **Fully working**, backed by `localStorage` instead of a database |
| Ward-scoped admin login + dashboard (each ward only sees its own issues) | **Fully working** — but auth is a plaintext client-side check, see below |
| Field-worker mobile view | **Fully working** UI flow; "upload proof photo" is a `confirm()` dialog stand-in |
| AI auto-triage (photo → category) | **Mocked** — `sunwaiMockClassify()` in `js/data.js` does keyword matching on the text description, not real image classification |
| Duplicate/cluster detection | **Mocked** — `sunwaiFindNearbyDuplicates()` checks same ward + category within 14 days, not real GPS radius + image embeddings |
| Ward auto-detection (reverse geocoding) | **Mocked** — `sunwaiMockReverseGeocode()` hashes the coordinate to one of the 6 demo wards; there's no real ward-boundary GeoJSON loaded |
| Geo-clustered batch dispatch | **Mocked** — `sunwaiSuggestDispatchClusters()` groups by category only, not real ~200m proximity |
| SLA tracking + auto-escalation | **Working logic** (deadline math + red flag), but "escalate to a senior officer" doesn't actually notify anyone |
| Monthly report generation | **Working** on-screen summary; doesn't export to PDF or actually send anywhere |
| Predictive hotspot forecasting (admin dashboard) | **Real trend calculation** over the demo data's own timestamps (14-day-over-14-day growth by ward + category) — not mocked, but a simple heuristic rather than a trained model. Doesn't yet fold in weather, events, or IoT sensor data the way the reference concept doc describes |

## Highest-priority next steps, in order

1. **Real backend + database.** Everything currently lives in the browser's
   `localStorage`, which is per-device and not shared between users — two
   people testing on different phones will not see each other's reports.
   Stand up a real API (Node/Express, Django, or similar) with a Postgres
   database, and replace the `sunwaiLoadComplaints` / `sunwaiAddComplaint` /
   `sunwaiUpdateComplaint` functions in `js/data.js` with `fetch()` calls to it.

2. **Real authentication.** `js/auth.js` currently checks a hardcoded,
   plaintext array (`SUNWAI_ADMINS` in `js/data.js`) entirely on the client —
   anyone can read the passwords by viewing page source. Replace with
   server-side auth (hashed passwords, sessions or JWTs). Keep the same
   *behavior* (each admin is tied to exactly one `wardId`, and the dashboard
   query is always scoped to it) — that access-control shape is correct,
   just needs to move server-side so it can't be bypassed from devtools.

3. **Real ward-boundary geocoding.** Download real municipal ward boundary
   GeoJSON — DataMeet's open-data project covers 28 Indian cities and is
   available via bharatlas.com. Do a point-in-polygon check (Turf.js
   client-side, or PostGIS server-side) in place of `sunwaiMockReverseGeocode()`.

4. **Real AI image classification.** Replace `sunwaiMockClassify()` with an
   actual call to a vision model/API (even a zero-shot call to a hosted
   vision-language model is enough for a hackathon demo) across the 5
   categories already defined in `SUNWAI_CATEGORIES`.

5. **Real duplicate detection.** Once a backend exists, do this properly:
   query reports within ~50m using lat/lng, and compare image embeddings
   for similarity, instead of the current same-ward/same-category stub.

6. **Fill out Hindi translation coverage.** `js/i18n.js` covers the full
   citizen-facing shell and both admin flows, but any new UI text added
   later needs a matching `_hi` key — search that file for the pattern.

7. **Strengthen the predictive model.** `sunwaiPredictHotspots()` in
   `js/data.js` currently only looks at each ward/category's own report
   history. Per the reference concept doc, a stronger version would fold in
   weather, public event calendars, day-of-week/seasonal patterns, and (once
   available) IoT bin-sensor fill levels — likely as a proper time-series or
   gradient-boosted model (e.g. XGBoost) run server-side once a backend
   exists, rather than a client-side heuristic.

8. **Screenshots for the PPT.** Every screen in this prototype (report form,
   status pipeline, trust loop, ward leaderboard, admin dashboard, dispatch
   clusters, field-worker view) is fully click-through — take real
   screenshots directly from this site instead of mocking them for the
   NotebookLM-generated deck.

## File map

```
sunwai/
├── index.html            landing page — problem, 14 features, ward leaderboard
├── report.html            citizen report form (photo, GPS, AI category, dup check)
├── track.html              public tracking — List/Map toggle, Trust Loop confirm/dispute
├── login.html               ward staff login (demo creds shown on-page)
├── admin-dashboard.html      ward dashboard, predicted hotspots, SLA flags, dispatch, monthly report
├── fieldworker.html           mobile-first ticket view for repair crews
├── css/styles.css              full design system
├── js/data.js                   seed data + AI/geo mocks + predictive hotspot trend calc (see table above)
├── js/i18n.js                    Hindi/English dictionary + toggle
├── js/auth.js                     demo login/session logic
└── js/app.js                       shared render helpers
```

Map tiles come from OpenStreetMap and the Leaflet library loads from a CDN
(`cdnjs.cloudflare.com`), so an internet connection is needed for the map to
render — everything else works fully offline once the page is loaded.

## Demo ward logins (also shown on the login page itself)

| Ward | Username | Password |
|---|---|---|
| Ward 4 — Chowk | chowk_admin | chowk@123 |
| Ward 7 — Hazratganj | hazratganj_admin | hzg@123 |
| Ward 9 — Charbagh | charbagh_admin | cbg@123 |
| Ward 12 — Gomti Nagar | gomtinagar_admin | gn@123 |
| Ward 15 — Alambagh | alambagh_admin | alb@123 |
| Ward 21 — Aliganj | aliganj_admin | alg@123 |

Log into two different wards in two different browser tabs to see the
ward-scoping working live — each dashboard only ever shows its own issues.
