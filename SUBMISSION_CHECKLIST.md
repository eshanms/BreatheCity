# BreatheCity — Competition Submission Checklist

Use this checklist before publishing the repository and submitting for the **Prompt Wars** deadline (November 29).

---

## 1. GitHub Repository Requirements

- [ ] **Public Repository**: Confirm repository visibility on GitHub is set to **Public**.
- [ ] **Single Branch (`main`)**: Confirm only one branch (`main`) exists locally and on `origin` (no feature, `dev`, or `gh-pages` branches).
- [ ] **Repository Size (< 10 MB)**:
  - Verify tracked project size stays well under 10 MB (current audited source footprint excluding `node_modules` and `dist` is ~400 KB).
  - Run `npm run clean` before checking folder size or committing so `dist/` is not left behind.
- [ ] **No Secrets or Ignored Artifacts Tracked**:
  - Confirm `.gitignore` excludes `node_modules/`, `dist/`, `build/`, `coverage/`, `.env*` (keeping `!.env.example`), `.DS_Store`, and `*.log`.
  - Confirm no `.env` file or real `GEMINI_API_KEY` exists in tracked files or commit history.
  - Confirm `.env.example` contains placeholder values only (`MY_GEMINI_API_KEY`, `MY_APP_URL`).

## 2. Documentation & Media Deliverables

- [ ] **README.md**:
  - Present at repository root with project name, tagline, problem/solution, Mermaid architecture diagram, data sources & limitations, setup/test/build/deploy instructions, and security notes.
  - [ ] Capture and commit final UI screenshots to `docs/screenshots/` and replace the screenshot placeholders in `README.md` (keep image sizes lightweight so repo stays well under 10 MB).
- [ ] **Demo Video**:
  - Record concise end-to-end walkthrough showing:
    1. Live location switch (e.g., New Delhi vs. global benchmark) and Indian NAQI / US AQI switching.
    2. Deterministic Decision Engine verdicts across activities and sensitivity profiles.
    3. Grounded AI Air-Quality Advisor query + follow-up question + deterministic fallback transparency.
    4. Plan My Day hourly window selection and cleaner-window shift.
    5. Forecast & Explore city comparison.
- [ ] **Instagram Reel**:
  - Export vertical short-form reel highlighting the problem ("Don't just know the air. Know what to do about it.") and live product demo, and verify link/visibility per submission guidelines.

## 3. Final Application Verification

### Automated & Server Checks (Verified in Audit)

- [x] **Unit & Integration Tests**: `npm test` — **20/20 passing** (`advisorHelpers`, `aqiCalculator`, `decisionEngine`, `locationService`, `normalizer`, `plannerService`).
- [x] **Type Checking**: `npm run lint` (`tsc --noEmit`) — **0 errors**.
- [x] **Production Build**: `npm run build` (`vite build`) — **Succeeded cleanly**.
- [x] **AI Advisor Backend (`POST /api/advisor`)**:
  - Verified live `200` Gemini structured response (`isAiGenerated: true`), follow-up with history, empty-question `400`, missing-context `400`, and malformed-JSON `400` (`BAD_JSON`).
- [x] **Live Open-Meteo Integration**:
  - Verified live telemetry normalization (`IN_NAQI` modeled estimate + `US_AQI`, `CO` `µg/m³ → mg/m³` conversion, `NH3: null`, timezone-aware freshness).
- [x] **Secret & Key Hygiene Scan**:
  - Confirmed zero `AIza...` keys or `GEMINI_API_KEY` references in `src/` or `dist/`.

### Manual Pre-Submission Browser Spot-Check (Recommended Before Recording)

- [ ] Open the live app in desktop and mobile viewports (light & dark mode) and verify charts, modal dialog focus/Escape behavior, and `Retry AI` UX visually.
- [ ] Verify the deployed production URL returns `{ "ok": true, "aiConfigured": true }` at `/api/health`.
