# Aqua Sentinel

WORKING LINK : [elnino.websm.workers.dev](https://elnino.websm.workers.dev/)


**Every Drop. Intelligently Distributed.**

A software-only municipal water planning prototype for PS 1.2, *Smart Water supply System for a City*, focused on Butibori Nagar Parishad. Aqua Sentinel monitors simulated water flow, forecasts demand and compares distribution policies during shortages. The supplied text brief contains the PS 1.2 wording used here.

## Run on Windows

Install Node.js 22.18 or newer. From this directory in PowerShell:

```powershell
.\setup.bat
.\start.bat
```

Open **http://127.0.0.1:4173/**. Setup installs locked dependencies and builds the app. Internet is needed during a fresh dependency installation and for the optional geographic tiles. After setup, the local app and network schematic work without internet. The production service worker also supports reloading a previously opened build offline after its cache has finished installing.

Use `npm run dev` for development at http://127.0.0.1:5173/. Use `npm run build` to build production files under `dist`. To host the built app, serve the entire `dist` directory using a static HTTPS host. Localhost is suitable for the offline demo. The application uses hash navigation.

## Display and motion

Use the sparkle icon in the dashboard or presentation toolbar to open **Display settings**. Turn off **Cinematic theme** for the original light palette. Turn off **Motion effects** to stop visual animation while simulated meter readings continue. Device reduced-motion settings take priority. Both preferences are saved in this browser independently of the scenario.

The [reservoir panorama](src/reservoir-dusk.png) is an AI-generated illustration of a fictional dam. It is bundled for offline use. The [image prompt](src/reservoir-dusk.prompt.txt) records how it was made.

## What the prototype does

- Shares the current scenario across the dashboard, eight distribution zones, forecasts, allocation, incident register and reports. The guided presentation runs a separate repeatable scenario, then returns to your saved workspace.
- Generates 365 days of daily consumption per zone and 24 starting hourly readings. Telemetry starts automatically and advances by one simulated hour every four seconds at 1×. Pause it from the sidebar or Water Network. The planning date stays fixed while simulated meter time advances.
- Compares a regularised regression model against the same weekday from the previous week. Scores use 73 held-out days. Forecasts use weather assumptions and recursively updated demand lags.
- Compares proportional allocation with a staged priority and fairness policy. Both use the same zone capacity, transport loss and source withdrawal constraints. Essential and residential targets are illustrative policy inputs.
- Models independent temperature, rain, source supply, inflow, storage, loss and growth assumptions. The intervention lab adds conservation, emergency source supply and a simulated repair.
- Detects three consecutive excess-loss readings against a median/MAD reference. Incidents can be inspected, acknowledged, investigated, repaired and resolved.
- Exports a PDF and CSV and provides a print layout. The guided demo replays eight steps with deterministic conditions.

## Architecture and data

React, Vite and TypeScript run the complete prototype in the browser. Leaflet supplies the optional geographic view, and the schematic and charts are rendered locally. Local storage holds a single browser's demo state and incidents. The app uses a TypeScript forecasting and allocation implementation with no Python, cloud database, paid API or sensor hardware dependency.

Butibori is centred at approximately 20.93185° N, 79.00131° E using the OpenStreetMap place reference. All pipes, reservoir positions, service zones, consumer counts, weather and water values are synthetic. See [Butibori place reference](https://mapcarta.com/W150340951) and [OpenStreetMap attribution](https://www.openstreetmap.org/copyright).

For an allocated zone, gross withdrawal equals delivered volume divided by one minus the loss fraction. The reservoir releases up to the user-set limit when source water is insufficient. Daily water balance includes opening storage, dedicated inflow, withdrawals, unused source, overflow and closing storage. MLD means million litres per day. Storage uses ML and telemetry uses litres per second.

## Validation

```powershell
npm test
npm run build
# With the production preview running in a second terminal:
npm run test:browser
```

The browser suite uses installed Chrome or Edge on Windows. Set `CHROME_PATH` to use a different Chromium executable, or install Playwright Chromium. Optional `AQUA_URL` overrides the preview origin. Test screenshots and downloads are generated under `test-results`.

## Deployment scope

This prototype uses simulated municipal data and a simplified daily volume balance. There is no authenticated ingestion API, hydraulic model, real sensor connection or live weather feed. The pressure estimate is illustrative. Production work would require verified GIS and demand history, field calibration, service rules agreed with the municipality, a persistent data pipeline and engineering review.

See [Architecture](ARCHITECTURE.md), [Demo script](DEMO_SCRIPT.md), [Judge Q&A](JUDGE_QA.md) and [Project abstract](PROJECT_ABSTRACT.md).
