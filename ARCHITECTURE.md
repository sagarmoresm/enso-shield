# System architecture

```mermaid
flowchart TD
    A[Seeded demand and meter generator] --> B[Flow monitoring]
    A --> C[Historical daily records]
    H[Future calibrated sensor gateway] -.-> B
    B --> D[Reading validation and anomaly detection]
    C --> E[Chronological training and holdout]
    E --> F[Demand forecast]
    D --> G[Incident register]
    F --> I[Climate and reservoir scenarios]
    G --> I
    I --> J[Constrained source and zone allocation]
    J --> K[Intervention comparison and recommendations]
    J --> L[Dashboard and network]
    K --> L
    K --> M[PDF, CSV and print reports]
    G --> L
    N[Browser local storage] <--> G
    N <--> I
```

- `src/model.ts` owns demand generation, regression, scenario validation, flow readings and water balance.
- `src/operations.ts` advances time, persists the incident lifecycle through app state and derives recommendations.
- `src/main.tsx` shares one active scenario and strategy. Views receive computed rows and the map never creates independent water metrics.
- `src/reports.ts` exports the same allocations and recommendation rules that the UI consumes.
- The production service worker caches local app assets and filters requests to the app origin. It does not cache third-party basemap tiles.

## Future sensor record

A gateway should populate physical measurements and measurement time. Expected values and status are derived fields. The sample below uses litres per second. A future ingestion service would validate device identity, timestamps, numeric bounds, units, authorised withdrawal and storage terms, and meter calibration before running detection.

```json
{
  "meterId": "FM-Z04",
  "zoneId": 4,
  "timestamp": "2027-05-25T13:00:00.000Z",
  "inletLps": 42.5,
  "outletLps": 37.8,
  "expectedLps": 42.3,
  "expectedLossRate": 0.112,
  "lossLps": 4.7,
  "status": "Normal"
}
```

The suggested ingestion endpoint is `POST /api/telemetry`. A deployed service would store raw samples separately from analysis and expose validated readings, forecast versions, scenario results and actor-attributed incident transitions through typed endpoints.

