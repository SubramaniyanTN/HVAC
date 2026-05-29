# HVAC Monitor — AI-Powered Anomaly Detection

A production-grade React Native (Expo) application for monitoring industrial HVAC systems, built to solve the real problem of alert fatigue in manufacturing facilities.

---

## The Problem

A manufacturing facility runs 5 HVAC systems around the clock. Their maintenance team faces a critical challenge: **90% of alerts are false positives**. Real problems get buried under noise, and the team has developed alert fatigue — they stop paying close attention. Last quarter, two expensive equipment failures occurred because alerts were ignored.

The root issue isn't the equipment — it's the monitoring system. Simple threshold-based alerts fire constantly for normal operating fluctuations, and there's no way to distinguish "this has been slowly getting worse for 2 hours" from "this just spiked and recovered."

---

## My Approach

Rather than just raising the alert thresholds (which would cause missed failures), I built a multi-layered detection system that understands **context** and assigns **confidence scores** to every alert.

**The key insight**: A single out-of-range reading is noise. A sustained trend, multiple correlated sensors moving together, or a gradual drift that's accelerating — those are signals worth acting on.

### What the app does differently:

1. **Confidence-scored alerts** — Every alert shows a 0-100% confidence score. Technicians immediately know whether to drop everything (93% confidence) or keep an eye on it (57% confidence).

2. **AI-powered explanations** — Instead of "Temperature high: 27°C," technicians get "Temperature has been drifting upward for 30 minutes — this pattern is consistent with a refrigerant leak. Check refrigerant levels and inspect expansion valve."

3. **Smart deduplication** — One alert per sensor per unit, sorted by severity then confidence. No alert storms.

4. **Cross-sensor correlation** — When two sensors on the same unit simultaneously show anomalies, both get a confidence boost. A simultaneous temperature + vibration anomaly is far more concerning than either alone.

---

## Technical Architecture

```
src/
├── types/hvac.ts              # TypeScript types for all domain models
├── data/sensor-dataset.ts     # Deterministic mock sensor data (5 units, 96 readings each)
├── lib/
│   ├── anomaly-detector.ts    # Statistical detection engine
│   ├── alert-engine.ts        # Alert scoring, dedup, sorting
│   └── claude-service.ts      # Claude AI API integration
├── hooks/use-hvac-store.ts    # React Context + useReducer state management
├── components/
│   ├── hvac/                  # Domain-specific components
│   └── ui/                    # Reusable UI primitives
└── app/
    ├── _layout.tsx            # Root Stack layout
    ├── (tabs)/                # Tab navigation (Dashboard, Alerts, Settings)
    └── unit/[id].tsx          # Unit detail with AI analysis
```

### Data Layer

Five HVAC units, each with 96 sensor readings across 4 sensor types (temperature, airflow, vibration, pressure), generated from a **seeded pseudo-random number generator** for full determinism. Each unit has a carefully crafted failure scenario:

- **HVAC-01 Chiller Alpha** — All normal (baseline reference)
- **HVAC-02 Air Handler Bravo** — Temperature drift in last 30 readings (refrigerant leak pattern)
- **HVAC-03 Cooling Tower Charlie** — Vibration bearing failure with gradual escalation + 3 large spikes, plus frequent false-alarm spikes on other sensors (tests the system's noise resistance)
- **HVAC-04 Fan Coil Delta** — Airflow degradation from 1000 to 450 CFM + 12 intentional null readings during the worst period
- **HVAC-05 Chiller Echo** — Noisy pressure with self-resolving spikes (the "cry wolf" unit) but with a real slow temperature rise embedded in the noise

### Detection Layer (`anomaly-detector.ts`)

**Z-score analysis**: For each new reading, compare against a 30-reading rolling window. |z| > 2.0 triggers anomaly detection. Confidence scales linearly with z-score: `confidence = min(100, |z| * 25)`.

**Trend detection**: Linear regression over the last 15 readings. If the recent slope exceeds 2x the historical slope standard deviation, the trend is flagged — this catches gradual deterioration before it crosses absolute thresholds.

**Cross-sensor correlation**: When 2+ sensors on the same unit simultaneously show anomalies with >50% confidence, each gets a +15 confidence bonus. This reflects real-world physics — failing bearings raise both vibration AND temperature; a clogged filter drops both airflow AND raises pressure.

**Null handling**: Missing data points get confidence 70, severity 'medium'. Data gaps during a known-bad period (like HVAC-04) are suspicious by themselves.

### Alert Engine (`alert-engine.ts`)

- Minimum confidence threshold: 55% (filters out marginal anomalies)
- Deduplication: one alert per unit per sensor (highest confidence wins)
- Sorting: severity first, then confidence, then recency
- Human-readable messages with sensor context

### AI Layer (`claude-service.ts`)

When a technician taps "Analyze with AI" on a unit detail screen, the app sends:
- Last 10 readings per sensor formatted as a timestamped table
- Active alerts with confidence scores and z-scores
- Normal ranges for reference context

Claude responds with a JSON object containing:
- `summary` — one sentence health assessment
- `rootCause` — most likely explanation for the anomaly pattern
- `recommendation` — specific actionable steps for the technician
- `urgency` — `immediate`, `scheduled`, or `monitor`

The app gracefully handles missing API keys — all statistical detection and UI remains fully functional, with a clear prompt to add the key in Settings.

---

## How AI is Used

### Layer 1: Statistical AI (always on)
The z-score + trend + cross-sensor correlation engine runs on every data load. This is the primary defense against alert fatigue — it ensures only statistically significant deviations surface, with quantified confidence.

### Layer 2: Claude for Root Cause (on demand)
Humans are good at pattern recognition but bad at explaining it. Claude is the reverse — given the numbers, it can articulate *why* the pattern is concerning and *what to do about it*. A technician seeing "Temperature trending upward" is less useful than "This 2°C/hour rise combined with normal airflow strongly suggests refrigerant loss rather than a load increase — check refrigerant levels before the next 2-hour shift."

### Layer 3: Confidence visualization (always visible)
Every alert shows a colored confidence bar. Red >80%, orange >60%, yellow >40%, green below. Technicians develop intuition for what confidence levels mean in practice, reducing cognitive load over time.

---

## Trade-offs Made

**Deterministic mock data over live sensor simulation**: A seeded PRNG ensures the app always shows the same realistic scenarios. In production, this layer would connect to a SCADA system or MQTT broker. The architecture (dataset → detector → alert engine) cleanly separates concerns for that swap.

**On-demand AI analysis vs. automatic**: Claude analysis only runs when the technician explicitly requests it. Automatic analysis on every refresh would burn API costs and might feel intrusive. The right balance in production would be automatic analysis only when confidence crosses a high threshold (>85%).

**Statistical anomaly detection vs. ML model**: Z-score with trend detection is interpretable, requires no training data, and works well for the domain. A trained ML model might catch more subtle patterns but would be a black box and require labeled failure data we don't have.

**No real-time streaming**: The app simulates 8 hours of history loaded at startup. Real-time would require WebSocket connections and a sliding window approach — the architecture supports this (just swap `generateSensorDataset()` for a stream subscriber).

---

## What I'd Do Differently With More Time

1. **Automated alert correlation across units** — If HVAC-02 and HVAC-03 both show temperature anomalies, that might indicate a chilled water supply issue rather than two independent failures. Cross-unit correlation would be powerful.

2. **Historical failure pattern matching** — Store past confirmed failures and their sensor signatures. When new data matches a historical pattern, surface that context: "This vibration signature is similar to the bearing failure on HVAC-03 in March."

3. **Configurable alert rules** — Let facility managers define custom thresholds and sensor importance weights per unit. A mission-critical unit might warrant alerting at 45% confidence; a redundant unit might only need attention at 80%.

4. **Push notifications** — Critical alerts (>85% confidence) should send push notifications. The architecture (alert engine → storage → notification) is already there.

5. **Technician feedback loop** — When a technician acknowledges an alert and later confirms it was a real issue, that data trains the system to weight similar patterns higher in the future.

---

## Setup

```bash
# Install dependencies
npm install

# Start the development server
npx expo start

# For iOS simulator
npx expo run:ios

# For Android emulator
npx expo run:android
```

### OpenAI Integration (optional)

To enable AI-powered analysis:

1. Get an API key from [platform.openai.com](https://platform.openai.com/api-keys)

2. Either set it in `.env.local`:
```
EXPO_PUBLIC_OPENAI_API_KEY=sk-...
```

3. Or enter it at runtime in the **Settings** tab of the app.

The app works fully without an API key — statistical anomaly detection, all 5 unit scenarios, and the complete alert system remain active.

---

## Screenshots

_Coming soon — run the app with `npx expo start` to see it live._

**Dashboard** — 5 HVAC system cards with status indicators, sensor readings, and alert counts

**Alerts** — Sorted by severity with confidence percentages, filterable by severity level

**Unit Detail** — Full sensor history sparklines, active alerts, and AI analysis panel

---

## Tech Stack

- **Expo SDK 56** / **React Native 0.85.3**
- **Expo Router v4** with file-based routing and NativeTabs
- **React Native Reanimated 4.3.1** — animated confidence bars and status pulses
- **AsyncStorage** — persists API key and acknowledged alert state
- **TypeScript** (strict mode, zero `any`)
- **Claude claude-haiku-4-5-20251001** — fast, cost-effective AI analysis
