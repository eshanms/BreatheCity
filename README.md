# BreatheCity

> **"Don't just know the air. Know what to do about it."**

BreatheCity is an India-first, globally capable urban air-quality intelligence web application that turns raw atmospheric telemetry and hourly forecasts into clear, everyday activity decisions.

---

## Problem Statement

Urban residents—especially across high-pollution Indian cities—regularly check an AQI number before stepping outside for a commute, morning walk, run, school drop-off, or outdoor work. Yet most consumer AQI apps stop at showing a single color-coded index and generic health slogans.

## Why Existing AQI Information Often Isn't Actionable

1. **Raw indices lack context**: Knowing AQI is `165` does not tell a runner, parent, or asthmatic commuter whether a 20-minute walk is reasonable, whether shifting to 3 PM helps, or whether wearing an N95 mask is sufficient.
2. **Inconsistent standards and units**: Indian National AQI (CPCB), US EPA AQI, and European AQI use different scales, breakpoints, and averaging periods—creating confusion when tools mix hourly model values with official 24-hour station formulas without disclosure.
3. **Missing modeled-vs-measured transparency**: Regional atmospheric forecasts (~10–40 km grid resolution) differ from roadside CPCB monitoring stations, and unavailable pollutants are sometimes silently replaced with `0` or estimates.
4. **No timing guidance**: Users rarely see whether conditions are worsening over the next 6 hours or when the cleanest upcoming window occurs.

## Our Solution

BreatheCity combines **live Open-Meteo environmental telemetry**, **transparent AQI normalization**, a **pure deterministic decision engine**, an **hourly activity planner**, and a **grounded Gemini AI Advisor** in a responsive React + Express application:

- **Deterministic safety first**: Activity verdicts (`GO`, `CAUTION`, `MODIFY`, `POSTPONE`) are always calculated deterministically from pollutant levels, exertion intensity, duration, sensitivity profile, wind speed, and forecast direction.
- **Grounded AI explanation**: When asked a natural-language question, the server-side Gemini AI Advisor explains the current telemetry, forecast windows, and deterministic verdict without fabricating numbers or overriding safety outcomes.
- **Graceful resilience**: If the Gemini API is unconfigured, rate-limited, or temporarily unavailable, BreatheCity transparently falls back to structured deterministic guidance clearly labeled as non-AI.

---

## Key Features

- **Home Intelligence Dashboard**:
  - Interactive AQI gauge with standard switching (**Indian NAQI 24h Modeled Estimate**, **US EPA AQI**, and **European AQI**).
  - Live **What Should I Do Now?** deterministic verdict card tailored to 7 activities (`Daily Commute`, `Walking`, `Running / Jogging`, `Cycling`, `Outdoor Sports`, `School or College`, `Outdoor Work`) and 3 sensitivity profiles (`General Adult`, `Sensitive`, `Children or Older Adults`).
  - Weather & dispersion strip (temperature, humidity, wind speed, compass direction) and 7-pollutant breakdown (`PM2.5`, `PM10`, `NO2`, `O3`, `CO`, `SO2`, `NH3`) with CPCB/WHO guideline comparisons.
  - Upcoming 24-hour interactive trajectory chart across `US AQI`, `PM2.5`, `PM10`, `NO2`, and `O3`.
- **AI Air-Quality Advisor**:
  - Grounded conversational Q&A backed by a server-side `/api/advisor` endpoint and structured JSON schema responses (`Recommendation`, `Why`, `What you can do`, `Better timing`, caution factors, grounding note, follow-up questions).
  - Inspectable grounding payload toggle and explicit **AI-Assisted Guidance** vs **Deterministic Fallback** attribution.
- **Plan My Day**:
  - Visual 18-hour (5 AM–10 PM) hourly strip for **Today** and **Tomorrow** highlighting the cleanest available window.
  - Schedule activities, inspect projected peak AQI and PM2.5, and shift activities to cleaner forecast windows with one click.
- **Forecast Outlook**:
  - 48-hour trajectory chart, near-term 6-hour direction summary, tomorrow's projected range, fine vs. coarse particulate (`PM2.5` vs `PM10`) comparison chart, and 24-hour breakdown table/cards.
- **Explore & Compare Cities**:
  - Live multi-city dashboard across major Indian metros (`New Delhi`, `Mumbai`, `Bengaluru`, `Chennai`, `Kolkata`, `Hyderabad`, `Pune`, `Ahmedabad`) and global benchmarks (`Singapore`, `Tokyo`, `London`), plus global Open-Meteo city search and head-to-head city comparison.
- **Accessibility & Theme Support**:
  - Light and dark modes, `prefers-reduced-motion` support across gauges and charts, keyboard-accessible modal focus management, and mobile-first navigation.

---

## Screenshots

> Add final submission screenshots or captured UI frames under `docs/screenshots/` before recording or submitting, or link directly from your demo assets.

| Dashboard (Home) | AI Air-Quality Advisor |
| --- | --- |
| *Placeholder: `docs/screenshots/home-dashboard.png` — AQI Gauge, Decision Card, and Pollutant Grid* | *Placeholder: `docs/screenshots/ai-advisor.png` — Grounded Gemini response & attribution banner* |

| Plan My Day | Forecast & Explore |
| --- | --- |
| *Placeholder: `docs/screenshots/plan-my-day.png` — 18h selector & cleaner window shift* | *Placeholder: `docs/screenshots/explore-compare.png` — Multi-city feed & head-to-head view* |

---

## Architecture Overview

BreatheCity keeps environmental data normalization and behavioral safety rules **deterministic on the client**, while isolating Gemini API credentials and LLM orchestration **strictly on the Express backend**.

```mermaid
flowchart LR
    UI["User Interface<br/>(Dashboard, Planner, Forecast, Explore, Advisor)"]
    ReactApp["React Application<br/>(Hooks, Context Builder, State)"]
    DataSvc["Environmental Data Services<br/>(Cache, In-Flight Dedup, Location Search)"]
    OpenMeteo["Open-Meteo APIs<br/>(Air Quality CAMS, Weather, Geocoding)"]
    NormCalc["AQI Normalization & Calculation<br/>(Unit Conversion, Freshness, IN/US/EU Scales)"]
    Decision["Deterministic Decision Engine<br/>(GO / CAUTION / MODIFY / POSTPONE)"]
    Backend["AI Advisor Backend<br/>(Express POST /api/advisor · Server API Key)"]
    Gemini["Gemini API<br/>(Structured JSON · Model Failover)"]

    UI <--> ReactApp
    ReactApp --> DataSvc
    DataSvc <--> OpenMeteo
    DataSvc --> NormCalc
    NormCalc -->|Modeled data labeled<br/>vs. station data| Decision
    Decision -->|Primary safety verdict| ReactApp
    ReactApp -->|Grounded EnvironmentalContext| Backend
    Backend <-->|Server-side key only| Gemini
    Backend -->|Contextual explanation<br/>or deterministic fallback| UI
```

### Key Architectural Principles

1. **Deterministic core**: `evaluateActivityDecision` (`src/services/decision/decisionEngine.ts`) computes `GO`, `CAUTION`, `MODIFY`, or `POSTPONE` without any LLM dependency.
2. **AI as an explainer, not an authority**: `POST /api/advisor` (`server.ts`) sends a sanitized `EnvironmentalContext` snapshot (including `decision.outcome`) to Gemini with strict system instructions never to invent readings or contradict deterministic safety guidance.
3. **Server-side secret isolation**: `GEMINI_API_KEY` is read exclusively in `server.ts` and is never exposed in Vite client bundles, client state, or API error payloads.
4. **Honest provenance**: Every index and reading carries `dataType: 'modeled'` and `isOfficialStationCalculation: false` when computed from Open-Meteo/Copernicus CAMS grids, explicitly distinguishing modeled estimates from street-level CPCB monitoring stations.

---

## Data Flow

1. **Location selection**: Defaults to New Delhi or loads the user's saved city from `localStorage`; supports Open-Meteo geocoding search and optional on-demand browser geolocation.
2. **Telemetry fetch**: `openMeteoProvider.ts` fetches current + 3-day hourly + 1 past-day air-quality and weather feeds in parallel (12s timeout, request deduplication, 10-minute bounded cache). Weather outages degrade gracefully without breaking AQI display.
3. **Normalization (`normalizer.ts`)**:
   - Converts `carbon_monoxide` from `µg/m³` to `mg/m³`.
   - Leaves missing/unsupported pollutants (such as `NH3`) explicitly `null`—never `0`.
   - Computes reading freshness (`fresh` ≤ 90m, `aging` ≤ 240m, `stale` > 240m) using the API's `utc_offset_seconds`.
   - Calculates trailing 24h/8h modeled **Indian NAQI** only when ≥ 18 trailing hours and ≥ 3 pollutants (including PM2.5 or PM10) exist; otherwise falls back to **US EPA AQI**.
4. **Decision & planning**: `decisionEngine.ts` and `plannerService.ts` score current exposure and forecast slots in the city's local ISO timezone.
5. **Advisor request**: `AdvisorView.tsx` builds a compact `EnvironmentalContext` via `contextBuilder.ts` and calls `/api/advisor` with the user's question and up to 4 prior non-error conversation turns.

---

## AI Integration and Reliability

The `/api/advisor` endpoint in `server.ts` uses `@google/genai` with schema-constrained JSON output (`responseMimeType: 'application/json'`, `responseSchema`) and multiple reliability safeguards:

- **Model failover chain**: `gemini-3.5-flash-lite` → `gemini-3.5-flash` → `gemini-3.6-flash`.
- **Bounded timeouts**: 10-second per-attempt server timeout; 32-second client `AbortController` timeout.
- **Smart retry & quota protection**:
  - `429` (rate limit / quota), `400`, `401`/`403`, `404`, and `504` timeouts are marked non-retryable to avoid infinite loops or unnecessary quota burn.
  - Auth/bad-request errors stop model failover immediately.
  - Transient capacity errors (`503`/empty response) allow at most one calm jittered retry after the candidate chain.
- **Input validation & error hygiene**: Empty/oversized questions, missing context, malformed JSON (`400 BAD_JSON`), and oversized payloads (`413 PAYLOAD_TOO_LARGE`) return structured JSON errors without stack traces, and API key patterns are redacted from internal error details.
- **Deterministic fallback**: Whenever live AI is unavailable, `AdvisorView` displays rule-based local guidance labeled **Local Environmental Guidance (Deterministic Fallback — Not AI)** alongside a **Retry AI** button that retries in place without duplicating the user's message.

---

## Deterministic Decision Engine

`src/services/decision/decisionEngine.ts` normalizes the active AQI standard (`IN_NAQI`, `US_AQI`, or `EU_EAQI` mapped onto a unified internal reference score, with a PM2.5 fallback if AQI is missing) and applies additive deterministic risk modifiers for:

- **Sensitivity group**: `+35` for respiratory sensitivity; `+25` for children or older adults.
- **Exertion intensity**: `+30` for vigorous (`running`, `cycling`, `outdoor_sports`); `+12` for moderate.
- **Exposure duration**: `+20` for `>= 90` minutes; `+8` for `>= 45` minutes.
- **Pollutant & weather triggers**: `+12` for elevated `NO2 >= 80 µg/m³` during commutes/cycling; `+12` for `O3 >= 100 µg/m³` during non-low intensity; `+10` for calm wind (`< 5 km/h`) above moderate AQI; `+10` when the 6-hour forecast trend is worsening.

Outputs map to `GO` (`<= 75`), `CAUTION` (`<= 135`), `MODIFY` (`<= 215`), or `POSTPONE` (`> 215`), with tailored protective framing (such as fitted N95/FFP2 masks and enclosed transit) for essential travel (`commute`, `school_college`).

---

## Data Sources

| Data Category | Provider | Endpoints / Notes |
| --- | --- | --- |
| Air Quality & Hourly Forecast | [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) (Copernicus CAMS) | `pm2_5`, `pm10`, `carbon_monoxide`, `nitrogen_dioxide`, `sulphur_dioxide`, `ozone`, `us_aqi`, `european_aqi` (`past_days=1`, `forecast_days=3`) |
| Weather Telemetry | [Open-Meteo Weather Forecast API](https://open-meteo.com/en/docs) | `temperature_2m`, `relative_humidity_2m`, `wind_speed_10m`, `wind_direction_10m` |
| City Geocoding Search | [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) | Global city search sorted India-first when Indian matches appear |
| Device Coordinates (Optional) | Browser Geolocation API | Requested only on explicit user click |

---

## AQI Standards Supported

1. **Indian National AQI (`IN_NAQI` — 24h Modeled Estimate)**: Computed from trailing 24-hour (`PM2.5`, `PM10`, `NO2`, `SO2`) and 8-hour (`CO`, `O3`) modeled rolling averages using official CPCB 6-tier breakpoints (`Good`, `Satisfactory`, `Moderate`, `Poor`, `Very Poor`, `Severe`). Requires valid rolling history and at least 3 pollutants including `PM2.5` or `PM10`.
2. **US EPA AQI (`US_AQI`)**: Hourly modeled US EPA AQI provided by Open-Meteo (`Good`, `Moderate`, `Unhealthy for Sensitive Groups`, `Unhealthy`, `Very Unhealthy`, `Hazardous`).
3. **European AQI (`EU_EAQI`)**: Modeled European Air Quality Index (`Good`, `Fair`, `Moderate`, `Poor`, `Very Poor`, `Extremely Poor`).

---

## Environmental Data Limitations

- **Modeled grid vs. ground station**: Open-Meteo uses Copernicus CAMS atmospheric grids (~10–40 km resolution). It reflects regional ambient patterns rather than street-level CPCB continuous ambient air quality monitoring station (CAAQMS) readings, so roadside exhaust, construction dust, or local waste burning can be higher.
- **`NH3` availability**: Ammonia (`NH3`) is included in the CPCB NAQI schema for completeness, but is not supplied by the Open-Meteo global feed and is consistently reported as `Unavailable` (`null`).
- **No fabricated values**: Missing fields stay `null` across normalization, charts, and AI context payloads.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Recharts 3, Motion
- **Backend**: Node.js (v22+), Express 4, `@google/genai`, `dotenv`, `tsx`
- **Testing & Quality**: Node built-in test runner (`tsx --test`), TypeScript compiler (`tsc --noEmit`)

---

## Local Setup Instructions

### Prerequisites

- **Node.js 22+** (required for `npm start` running `node server.ts`, as well as Vite 8 / `tsx`)
- **npm** (or compatible Node package manager)
- A **Gemini API key** from Google AI Studio (optional if testing only the deterministic dashboard and fallback mode)

### Installation

```bash
git clone <your-repo-url>
cd <repo-folder>
npm install
```

### Environment Variable Setup

Copy `.env.example` to `.env` for local development and set your key:

```bash
cp .env.example .env
```

Edit `.env`:

```env
GEMINI_API_KEY="your_actual_gemini_api_key"
APP_URL="http://localhost:3000"
```

- `GEMINI_API_KEY`: Server-side secret used exclusively by `server.ts` for `POST /api/advisor`. Never prefix it with `VITE_` and never commit `.env`.
- `APP_URL`: Optional host URL metadata (injected automatically in Cloud Run / AI Studio environments).
- `PORT`: Optional server port (defaults to `3000`).

---

## Development Commands

```bash
# Start full-stack dev server (Express + Vite middleware on port 3000)
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Testing

```bash
# Run all unit & integration tests (20 tests across AQI math, normalizer, decision engine, planner, location, AI helpers)
npm test

# Run TypeScript typechecking
npm run lint
```

---

## Production Build

```bash
# Build static client assets into dist/
npm run build

# Start production Express server serving dist/ and /api/*
NODE_ENV=production npm start
```

To remove build artifacts before committing or archiving:

```bash
npm run clean
```

---

## Deployment Instructions

BreatheCity runs as a single Node.js + Express web service (`server.ts`) that serves both the compiled Vite SPA (`dist/`) and the `/api/*` backend routes:

1. Build the frontend bundle:
   ```bash
   npm ci
   npm run build
   ```
2. Configure environment variables on your hosting platform (Cloud Run, Render, Railway, Fly.io, etc.):
   - `NODE_ENV=production`
   - `PORT=3000` (or platform-provided port)
   - `GEMINI_API_KEY=<your-server-secret>`
3. Start the server:
   ```bash
   npm start
   ```
4. Verify health with `GET /api/health` (`{ "ok": true, "aiConfigured": true }`).

---

## Security Considerations

- **No client-side secrets**: `GEMINI_API_KEY` stays strictly on the Node/Express server (`server.ts`).
- **Context & request validation**: `/api/advisor` enforces a `64kb` JSON payload limit, validates question length (`1–600` chars) and structured context presence, bounds object depth/keys/strings in `sanitizeEnvironmentalContext`, and returns structured JSON errors on malformed JSON (`400`) or oversized payloads (`413`).
- **Log hygiene**: Development diagnostics log only non-sensitive metadata (model name, latency, status code, location name) and redact `AIza...` key patterns in error classifiers.
- **Secret exclusion**: `.gitignore` excludes `.env*` (while retaining `.env.example`), `node_modules/`, `dist/`, and log files.

---

## Known Limitations

- **Modeled air-quality baseline**: Uses Open-Meteo / Copernicus CAMS regional grid modeling rather than direct live CPCB station feeds; local micro-environments (traffic intersections, indoor smoke, construction sites) may have higher concentrations.
- **Client-side activity persistence**: `Plan My Day` activities and selected city preference are stored in browser `localStorage` (no user accounts or cloud sync).
- **Gemini quota dependency**: Live AI explanations depend on valid server `GEMINI_API_KEY` quota; under `429` exhaustion or network outages, the Advisor falls back cleanly to local deterministic guidance.
