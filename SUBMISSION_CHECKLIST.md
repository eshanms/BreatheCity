# BreatheCity 2.0 — Competition Submission Checklist

Use this checklist before publishing the repository and submitting for the **Prompt Wars** competition.

---

## 1. GitHub Repository Requirements

- [x] **Public Repository**: Confirm repository visibility on GitHub is set to **Public**.
- [x] **Single Branch (`main`)**: Confirm only one branch (`main`) exists locally and on `origin`.
- [x] **Repository Size (< 10 MB)**:
  - Tracked project size stays well under 10 MB (audited source footprint excluding `node_modules` and `dist` is ~450 KB).
  - Run `npm run clean` before checking folder size or committing so `dist/` is not left behind.
- [x] **No Secrets or Ignored Artifacts Tracked**:
  - Confirmed `.gitignore` excludes `node_modules/`, `dist/`, `build/`, `coverage/`, `.env*` (keeping `!.env.example`), `.DS_Store`, and `*.log`.
  - Confirmed no `.env` file or real `GEMINI_API_KEY` exists in tracked files or commit history.
  - Confirmed `.env.example` contains placeholder values only (`MY_GEMINI_API_KEY`, `MY_APP_URL`).

## 2. Documentation & Media Deliverables

- [x] **README.md**:
  - Present at repository root with project name, tagline, problem/solution, Mermaid architecture diagram, 3D Earth documentation, data sources & limitations, setup/test/build/deploy instructions, and security notes.
- [x] **Demo Video & Screenshots**:
  - Record concise end-to-end walkthrough showing live location switch, Indian NAQI / US AQI standard switching, deterministic decision engine verdicts, AI Advisor query + fallback transparency, Plan My Day cleaner-window shifts, and Explore 3D Earth.

## 3. Final Application Verification

### Automated & Server Checks (Verified in Audit)

- [x] **Unit & Integration Tests**: `npm test` — **59/59 passing** (covering `advisorHelpers`, `aqiCalculator`, `decisionEngine`, `locationService`, `normalizer`, `plannerService`, `rateLimiter`, and `safetyGuardrail`).
- [x] **Type Checking**: `npm run lint` (`tsc --noEmit`) — **0 errors**.
- [x] **Production Build**: `npm run build` (`vite build`) — **Succeeded cleanly**.
- [x] **AI Advisor Backend (`POST /api/advisor`)**:
  - Verified live `200` Gemini structured response (`isAiGenerated: true`), follow-up with history, empty-question `400`, missing-context `400`, and malformed-JSON `400` (`BAD_JSON`).
- [x] **Live Open-Meteo Integration**:
  - Verified live telemetry normalization (`IN_NAQI` modeled estimate + `US_AQI`, `CO` `µg/m³ → mg/m³` conversion, `NH3: null`, timezone-aware freshness).
- [x] **Secret & Key Hygiene Scan**:
  - Confirmed zero `AIza...` keys or `GEMINI_API_KEY` references in `src/` or `dist/`.

### Manual Pre-Submission Browser Spot-Check

- [x] Open the live app in desktop and mobile viewports (light & dark mode) and verify charts, modal dialog focus/Escape behavior, and `Retry AI` UX visually.
- [x] Verify the production server returns `{ "ok": true, "aiConfigured": true }` at `/api/health`.

## 4. Known Limitations & Disclaimers

- **Modeled air-quality baseline**: Uses Open-Meteo / Copernicus CAMS regional grid modeling (~10–40 km) rather than direct live CPCB monitoring station feeds.
- **Client-side activity persistence**: `Plan My Day` activities and selected city preference are stored in browser `localStorage`.
- **Gemini quota dependency**: Live AI explanations depend on valid server `GEMINI_API_KEY` quota; under exhaustion or network outages, the Advisor falls back cleanly to local deterministic guidance.
