import type { ReactNode } from 'react'
import { ExternalLink, ShieldAlert } from 'lucide-react'
import { Panel } from '../visuals'
import type { Model } from '../model'
import type { Demo } from '../operations'
import { HISTORICAL_ENSO_DATA } from '../ensoEngine'

const limitations = [
  'Historical replay does not predict the next El Niño.',
  'National rainfall does not directly represent Butibori.',
  'Hydrological assumptions require local calibration.',
  'Modelled outcomes depend on scenario inputs.',
  'Actual deployment needs municipal data and validation.',
]

export function ScientificMethodologyView({
  demo,
  model,
  technicalMethod,
  settingsSlot,
}: {
  demo: Demo
  model: Model
  technicalMethod: string[][]
  settingsSlot?: ReactNode
}) {
  return (
    <div className="enso-stack">
      <section className="provenance-grid" aria-label="Three-tier scientific data separation">
        <article className="provenance-card observed">
          <span className="enso-pill cyan">Observed historical data</span>
          <h2>Published National Climate Records</h2>
          <ul>
            <li>
              <strong>IMD All-India SW Monsoon departures:</strong> 7 historical El Niño years (1972, 1987, 1994, 1997, 2002, 2015, 2023) with monthly June–September &amp; published seasonal % departures from Long Period Average.
            </li>
            <li>
              <strong>Verified ENSO classifications:</strong> Weak, Moderate, and Strong categorisations from the official IMD table.
            </li>
            <li>
              <strong>Geographic boundary:</strong> National All-India aggregates — NOT Butibori local rainfall measurements.
            </li>
          </ul>
          <a
            className="link-button"
            href={HISTORICAL_ENSO_DATA.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            IMD El Niño &amp; ISMR Source <ExternalLink size={13} />
          </a>
        </article>

        <article className="provenance-card simulated">
          <span className="enso-pill">Simulated municipal data</span>
          <h2>Synthetic Butibori Infrastructure &amp; Stress</h2>
          <ul>
            <li>
              <strong>Reservoir storage &amp; inflows:</strong> Hypothetical 600 ML municipal storage buffer and 36 ML distribution service pool (non-calibrated illustrative capacities).
            </li>
            <li>
              <strong>Consumer demand &amp; network:</strong> 8 synthetic distribution zones (Residential, Essential, Commercial, Industrial, Institutions) generated from seed {demo.seed}.
            </li>
            <li>
              <strong>Pipeline &amp; meter readings:</strong> Illustrative pipe network and hourly synthetic flow samples (inlet/outlet L/s) for anomaly detection demonstration.
            </li>
          </ul>
          <a
            className="link-button"
            href="https://mapcarta.com/W150340951"
            target="_blank"
            rel="noreferrer"
          >
            Butibori Place Reference (20.93°N, 79.00°E) <ExternalLink size={13} />
          </a>
        </article>

        <article className="provenance-card calculated">
          <span className="enso-pill success">Calculated outputs</span>
          <h2>Deterministic Engine Computations</h2>
          <ul>
            <li>
              <strong>Water security days:</strong> Day-by-day reservoir balance computing days until minimum operating reserve (distinct from 0 ML empty storage).
            </li>
            <li>
              <strong>Distribution allocations:</strong> Proportional vs. priority-and-fairness zone allocations respecting transport losses and zone capacity caps.
            </li>
            <li>
              <strong>Shortage &amp; intervention benefits:</strong> Parallel Future A vs. B deltas, Cost of Waiting (0–90d delay), Minimum Action conservation targets, and staged adaptation triggers.
            </li>
          </ul>
          <span className="mono" style={{ fontSize: 11.5, color: 'var(--secondary)' }}>
            All outputs computed deterministically offline in TypeScript.
          </span>
        </article>
      </section>

      <Panel
        title="Scientific Limitations &amp; Responsible Interpretation"
        sub="Mandatory disclosures for hackathon evaluation and municipal decision review"
      >
        <div className="panel-body" style={{ display: 'grid', gap: 10 }}>
          <div className="enso-alert">
            <ShieldAlert size={18} style={{ flexShrink: 0, color: 'var(--warm)' }} />
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 5 }}>
              {limitations.map((item) => (
                <li key={item}>
                  <strong>{item}</strong>
                </li>
              ))}
            </ul>
          </div>
          <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
            <a
              className="link-button"
              href={HISTORICAL_ENSO_DATA.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              IMD El Niño &amp; ISMR Table <ExternalLink size={13} />
            </a>
            <a
              className="link-button"
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              OpenStreetMap Attribution <ExternalLink size={13} />
            </a>
            <a
              className="link-button"
              href="https://mapcarta.com/W150340951"
              target="_blank"
              rel="noreferrer"
            >
              Butibori Reference Coordinates <ExternalLink size={13} />
            </a>
          </div>
        </div>
      </Panel>

      <Panel title="Data provenance">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Dataset</th>
                <th>Source</th>
                <th>Category</th>
                <th>Timestamp / range</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Historical El Niño ISMR</td>
                <td>
                  <a href={HISTORICAL_ENSO_DATA.sourceUrl} target="_blank" rel="noreferrer">
                    India Meteorological Department
                  </a>
                </td>
                <td>Observed National Data</td>
                <td>1972–2023 (7 El Niño events)</td>
                <td>Historical monsoon departure replay</td>
              </tr>
              <tr>
                <td>Street basemap</td>
                <td>
                  <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                    OpenStreetMap
                  </a>
                </td>
                <td>Geographic reference</td>
                <td>Provider tile revision</td>
                <td>Orientation</td>
              </tr>
              <tr>
                <td>Infrastructure</td>
                <td>Illustrative network</td>
                <td>Simulated Municipal Data</td>
                <td>Prototype definition</td>
                <td>Flow and zone inspection</td>
              </tr>
              <tr>
                <td>Weather and demand</td>
                <td>Seed {demo.seed}</td>
                <td>Simulated Municipal Data</td>
                <td>
                  {model.history[0][0].date} to {model.history[0].at(-1)!.date}
                </td>
                <td>Forecast training &amp; validation</td>
              </tr>
              <tr>
                <td>Meter readings</td>
                <td>Hourly generator</td>
                <td>Simulated Municipal Data</td>
                <td>{demo.telemetry[0].at(-1)!.timestamp.slice(0, 16)} UTC</td>
                <td>Anomaly detection</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Technical methodology">
        <div className="panel-body prose methodology">
          {technicalMethod.map(([a, b], i) => (
            <details key={a} open={i === 0}>
              <summary>{a}</summary>
              <p>{b}</p>
            </details>
          ))}
        </div>
      </Panel>

      {settingsSlot}
    </div>
  )
}
