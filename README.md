# SUNWAI — Civic Grievance & Accountability Platform

> *"Because you deserve an answer."*

A personal full-stack web project by **Devansh Pandey** designed to replace opaque, paper-heavy civic complaint workflows with a transparent, trackable, citizen-verified reporting system across India.

### Live Deployments
- **Render (Free):** https://sunwai-civic-portal.onrender.com
- **Railway:** https://sunwai-web-production.up.railway.app *(includes a `500 MB` persistent volume at `/app/data`)*

---

## Core Idea

Traditional civic complaints disappear into manual queues with no visibility and self-certified closures. **SUNWAI** closes that loop:

1. **Simple Citizen Filing (`report.html`)**: Submit a grievance without creating an account — upload a photo, auto-detect location and ward, verify identity safely, and receive a tracking ID in seconds.
2. **Duplicate Prevention**: Nearby matching issues are flagged so citizens can upvote existing reports instead of duplicating work orders.
3. **Structured Municipal Action**: Scoped staff workflows (`admin-dashboard.html`, `dispatch.html`, `fieldworker.html`) organize complaints by ward, overdue status, and batch routes.
4. **Citizen-Verified Closures (The Trust Loop)**: Before/after proof photos require citizen confirmation before a case is permanently closed — disputed fixes reopen automatically.

---

## Recent Improvements

### UI, Design & Accessibility
- **Citizen Civic Navy & Municipal Emerald Themes**: Rebuilt the entire portal with a refined frosted-glass aesthetic over blurred subtle textures, dedicated **Light** and **Dark** modes, and explicit high-contrast dropdown styling across all pages (including mobile navigation drawer contrast fixes).
- **Full Bilingual Support (EN / हिंदी)**: Live toggle translating navigation, forms, dynamic charts, modals, news prompts, and error messages.
- **16:9 Hand-Drawn Explainer Film**: Replaced the hero 3D canvas with a custom hand-drawn `1280×720` animated short film (`assets/video/sunwai_story.mp4`) with clean organic sound design and HTTP `206` byte-range streaming.
- **Pure Citizen Public Surface**: Removed internal workspace switchers and demo credentials from public pages; staff portals redirect to `login.html` when signed out.
- **Responsive Municipal Dashboard Grid**: Rebuilt KPI rings, ward rankings, hotspot cards, and overdue registers for clean zero-overflow layout across desktop and mobile viewports.

### All-India Geotagging, Geofencing & Civic News
- **All-India Location Search & Ward Geofencing**: Replaced Lucknow-only lookups with nationwide Nominatim search, reverse geocoding, OpenStreetMap Overpass ward boundary polygons (with graceful `500 m` area fence fallback), editable ward labels (e.g., `Ward 74`), 6-decimal coordinates, and direct `Open in Maps` links.
- **Permission-Based Locality Civic News (`news.html` & Home)**: Prompts citizens explicitly before requesting browser location (`Allow location` / `Not now` / `Near me`), resolves their Indian locality and city via `/api/geo/reverse`, and streams real live local headlines from Google News RSS in both English and Hindi with automatic city-level fallback.

### Hybrid AI Vision, Document Rejection & Letter Reading
- **Cloud-First Vision Pipeline**: Uses **Gemini (`gemini-3.5-flash-lite`)** first for photo category breakdown, handwritten Hindi/English letter reading, translation, and optional ward signage lookup — with automatic fallback to a persistent warm local CLIP worker (`scripts/image_classify.py`) when running offline locally.
- **Document & Unrelated Photo Detection**: Rejects notebooks, handwritten letters, IDs, and non-civic images instead of forcing misleading road-issue percentages, guiding citizens to the Letter Reader instead.
- **Upgraded Model Compatibility**: Switched default model configuration from `gemini-2.5-flash` to **`gemini-3.5-flash-lite`** for full compatibility with current Google AI Studio keys.

### Privacy-Safe Citizen Verification
- **Anti-Spam Identity Check**: Added citizen verification fields (`Full name`, `Aadhaar number`, optional `Mobile`) with **Verhoeff checksum validation** (`lib/security.js`).
- **Zero Raw ID Storage**: Raw 12-digit Aadhaar numbers are **never** stored in SQLite or returned publicly — only an HMAC-SHA256 hash and masked last 4 digits (`XXXX-XXXX-1234`) are saved for staff verification; the public ledger displays a `Verified Citizen` badge only.

### Security, Performance & Deployment
- **Production Hardening**: Argon2id password hashing, `HttpOnly` `SameSite=Lax` `Secure` cookies (proxy-aware via `X-Forwarded-Proto`), CSRF validation, strict ward-scoped RBAC, parameterized SQLite queries (`node:sqlite`), rate limiting, CSP headers, and idempotency keys.
- **Performance & Reliability**: Brotli/Gzip compression, Redis-ready caching with in-memory LRU+TTL fallback, circuit breakers for upstream APIs, structured logging, OpenTelemetry trace headers, Prometheus `/api/metrics`, automated gzip SQLite backups, and **`15/15` passing integration tests**.
- **Cloud Deployment Ready**: Updated `Dockerfile` (dynamic `${PORT}` healthcheck, `node:24-alpine`, non-root user), added `.dockerignore`, `railway.json`, and `render.yaml` (pinned to Render **Free** tier), and deployed live to both **Render** and **Railway**.

---

## Pages Overview

| Page | Purpose |
|---|---|
| `index.html` | Public citizen portal, explainer film, services, live civic news, stats & ward scoreboard |
| `report.html` | Grievance submission with hybrid photo triage, letter reader, India geofencing & citizen check |
| `track.html` | Public ledger with search, filters, Leaflet map view, `Open in Maps`, and Trust Loop verification |
| `news.html` | Live locality-based civic news & ward notices with explicit location permission prompt |
| `login.html` | Staff sign-in (RBAC-protected) |
| `admin-dashboard.html` | Municipal oversight dashboard (Emerald theme, ward rankings, overdue register, PDF export) |
| `dispatch.html` | Ward-scoped dispatch & route grouping hub |
| `fieldworker.html` | Low-bandwidth mobile interface for field crews |

---

## Running Locally

Requires **Node.js `>= 24.0.0`** (uses built-in `node:sqlite`, zero npm install required for the web server).

```bash
cp .env.example .env
# Optional: set GEMINI_API_KEY and SUNWAI_DEMO_SEED_PASSWORD inside .env

node server.js
```

Open `http://localhost:3000/`.

Run the integration test suite:
```bash
npm test
```

### Environment Variables
See [`.env.example`](.env.example) for the complete list:

| Variable | Description |
|---|---|
| `NODE_ENV` | `development` or `production` |
| `PORT` / `HOST` | Server listen port (default `3000`) and host (`0.0.0.0`) |
| `SESSION_SECRET` | Random 64-hex secret (required in production) |
| `COOKIE_SECURE` | `auto`, `true`, or `false` |
| `ALLOWED_ORIGINS` | Comma-separated allowed CORS origins |
| `DB_PATH` / `UPLOADS_DIR` / `BACKUPS_DIR` | SQLite, photo upload, and backup storage paths |
| `SUNWAI_DEMO_SEED_PASSWORD` | Server-side password used when seeding initial staff accounts on an empty DB |
| `GEMINI_API_KEY` | Optional server-only key for cloud vision categorization, OCR, and translation |
| `GEMINI_MODEL` | Defaults to `gemini-3.5-flash-lite` |
| `REDIS_URL` | Optional Redis cache URL (falls back to in-memory cache) |

> **Note:** Never commit `.env`, `data/*.db`, `uploads/`, or API keys.

---

## Author

- **Devansh Pandey**
- Personal Project · Maharana Pratap Engineering College, Kanpur
- GitHub: [SUNWAI-civic_problems](https://github.com/devanshpandeyofficial6-bit/SUNWAI-civic_problems)
