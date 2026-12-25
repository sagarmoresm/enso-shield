import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Pause,
  Play,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react'
import { Panel, fmt, pct } from '../visuals'
import { DisplayControls } from '../Display'
import {
  DEFAULT_LOCAL_PARAMS,
  DEFAULT_PREVENTIVE_POLICY,
  HISTORICAL_ENSO_DATA,
  STRESS_MULTIPLIERS,
  calculateCostOfWaiting,
  calculateMinimumAction,
  getHistoricalEvent,
  runHistoricalScenarioSuite,
  runParallelFutures,
  type StressBand,
} from '../ensoEngine'
import { DEFAULT_PLANNER_THRESHOLDS, generateEarlyActionPlan } from '../ensoPlanner'
import { PacificMechanism } from './PacificMechanism'
import { MonthlyDepartureChart } from './HistoricalReplay'
import { WaterDayZero } from './WaterDayZero'
import { ParallelTrajectoriesChart } from './FutureSimulator'
import atlasHorizon from '../assets/atlas-horizon.jpg'

const DEMO_STEPS = [
  ['1. How El Niño develops', 'Equatorial Pacific SST warming weakens trade winds and shifts the Walker Circulation.'],
  ['2. Indian monsoon variability', 'Atmospheric teleconnections modulate monsoon rainfall, while local factors still govern regional rain.'],
  ['3. 1997 vs. 2002 contrast', 'Strong El Niño (1997: +0.2%) vs. Weak El Niño (2002: −20.9%) shows ENSO is non-deterministic.'],
  ['4. Select a historical event', 'Choose any published IMD El Niño year (1972–2023) to drive the replay.'],
  ['5. Load monthly rainfall pattern', 'Inspect June–September All-India percentage departures from Long Period Average.'],
  ['6. Hypothetical Butibori simulation', 'Run Lower, Central, and Higher catchment stress bands through the daily water balance engine.'],
  ['7. Water security countdown', 'Track days until minimum operating reserve (kept distinct from 0 ML empty storage).'],
  ['8. Parallel Future Simulator', 'Compare Future A (delayed/no action) against Future B (early adaptation) under identical climate inputs.'],
  ['9. Adjust intervention delay', 'Test how waiting 0–90 days erodes reservoir storage before action begins.'],
  ['10. Consequences of waiting', 'Measure water security days lost, extra water drawn, and essential service impact.'],
  ['11. Generate adaptation plan', 'Produce an illustrative 4-stage municipal action plan triggered by simulation thresholds.'],
  ['12. Final resilience comparison', 'Review end-to-end Future A vs. Future B outcomes and minimum sustainable withdrawal.'],
  ['13. Export summary report', 'Download or print the ENSO Shield climate decision summary.'],
] as const

export function ClimateDemo({
  onClose,
  onExportCsv,
  onExportPdf,
}: {
  onClose: () => void
  onExportCsv: () => void
  onExportPdf: () => void
}) {
  const [step, setStep] = useState(0)
  const [year, setYear] = useState(2002)
  const [band, setBand] = useState<StressBand>('central')
  const [delayDays, setDelayDays] = useState(14)
  const [scrubDay, setScrubDay] = useState(1)
  const [playing, setPlaying] = useState(false)

  const localParams = DEFAULT_LOCAL_PARAMS
  const preventivePolicy = DEFAULT_PREVENTIVE_POLICY
  const record = getHistoricalEvent(year)

  const suite = useMemo(
    () => runHistoricalScenarioSuite(year, localParams, preventivePolicy),
    [year, localParams, preventivePolicy],
  )
  const parallel = useMemo(
    () =>
      runParallelFutures({
        record,
        band,
        localParams,
        preventivePolicy,
      }),
    [record, band, localParams, preventivePolicy],
  )
  const waiting = useMemo(
    () =>
      calculateCostOfWaiting({
        localParams,
        preventivePolicy,
        delayDays,
        record,
        band,
      }),
    [localParams, preventivePolicy, delayDays, record, band],
  )
  const plan = useMemo(
    () =>
      generateEarlyActionPlan({
        baselineRun: parallel.futureA,
        preventiveRun: parallel.futureB,
        localParams,
        preventivePolicy,
        thresholds: DEFAULT_PLANNER_THRESHOLDS,
        activeLeakCount: 0,
        record,
        band,
      }),
    [parallel, localParams, preventivePolicy, record, band],
  )
  const minAction = useMemo(
    () =>
      calculateMinimumAction({
        startingStorageMl: localParams.startingStorageMl,
        minimumReserveMl: localParams.minimumReserveMl,
        expectedDailyInflowMld: parallel.futureA.totalInflowMl / localParams.horizonDays,
        currentWithdrawalMld: localParams.baselineWithdrawalMld,
        targetDurationDays: localParams.horizonDays,
        essentialRequirementMld: 2.2,
        potentialLeakSavingsMld: 1.5,
      }),
    [localParams, parallel],
  )

  function restart() {
    setStep(0)
    setYear(2002)
    setBand('central')
    setDelayDays(14)
    setScrubDay(1)
    setPlaying(false)
  }

  useEffect(() => {
    if (!playing || step !== 7) return
    const timer = window.setInterval(() => {
      setScrubDay((d) => {
        if (d >= localParams.horizonDays) {
          setPlaying(false)
          return localParams.horizonDays
        }
        return d + 1
      })
    }, 140)
    return () => window.clearInterval(timer)
  }, [playing, step, localParams.horizonDays])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,select,button')) {
        if (e.key !== 'Escape') return
      }
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setStep((s) => Math.min(DEMO_STEPS.length - 1, s + 1))
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const [title, subtitle] = DEMO_STEPS[step]

  return (
    <div className="demo-shell" style={{ position: 'relative' }}>
      <div className="atlas-horizon-layer" aria-hidden="true" style={{ height: 220, opacity: 0.72 }}>
        <img className="atlas-horizon-photo" src={atlasHorizon} alt="" />
      </div>
      <header className="demo-topbar" style={{ position: 'relative', zIndex: 2 }}>
        <div className="row">
          <img src="./mark.svg" alt="" width="30" height="34" />
          <div>
            <strong style={{ letterSpacing: '-0.02em' }}>ENSO SHIELD · Judge Climate Demonstration</strong>
            <div style={{ fontSize: 12, color: 'var(--secondary)' }}>
              Predict the risk. Prepare the city. Protect every drop.
            </div>
          </div>
        </div>
        <div className="row">
          <span className="enso-pill cyan mono">
            Event: {record.year} ({record.classification}) · {STRESS_MULTIPLIERS[band].label}
          </span>
          <DisplayControls />
          <button className="button small" onClick={restart}>
            <RotateCcw size={14} />
            Restart Demonstration
          </button>
          <button className="icon-button" aria-label="Exit demonstration" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </header>

      <div className="demo-progress" role="tablist" aria-label="Demonstration steps" style={{ position: 'relative', zIndex: 2 }}>
        {DEMO_STEPS.map(([label], i) => (
          <button
            key={label}
            title={label}
            aria-label={`Go to ${label}`}
            className={i === step ? 'current' : i < step ? 'done' : ''}
            onClick={() => setStep(i)}
          />
        ))}
      </div>

      <main className="demo-stage" style={{ position: 'relative', zIndex: 2 }}>
        <div>
          <span className="enso-pill mono" style={{ marginBottom: 6 }}>
            Step {step + 1} of {DEMO_STEPS.length} · Butibori Nagar Parishad
          </span>
          <h1>{title}</h1>
          <p style={{ color: 'var(--secondary)', marginTop: 4 }}>{subtitle}</p>
        </div>

        {(step === 0 || step === 1) && <PacificMechanism />}

        {step === 2 && (
          <div className="enso-grid-2">
            <Panel title="1997 · Strong El Niño (+0.2% national seasonal)" sub="IMD observed All-India monsoon departure">
              <MonthlyDepartureChart record={getHistoricalEvent(1997)} />
              <div className="panel-body" style={{ fontSize: 13, color: 'var(--copy)' }}>
                Despite Strong equatorial Pacific warming, national southwest monsoon rainfall finished near normal (+0.2% LPA).
              </div>
            </Panel>
            <Panel title="2002 · Weak El Niño (−20.9% national seasonal)" sub="IMD observed All-India monsoon departure">
              <MonthlyDepartureChart record={getHistoricalEvent(2002)} />
              <div className="panel-body" style={{ fontSize: 13, color: 'var(--copy)' }}>
                Classified as Weak El Niño, yet suffered a −50.6% July deficit and −20.9% seasonal shortfall. <strong>ENSO does not deterministically predict local drought.</strong>
              </div>
            </Panel>
          </div>
        )}

        {step === 3 && (
          <Panel title="Select a Historical El Niño Event" sub="Published IMD national records (offline bundled dataset)">
            <div className="panel-body" style={{ display: 'grid', gap: 14 }}>
              <div className="year-tabs">
                {HISTORICAL_ENSO_DATA.records.map((r) => (
                  <button
                    key={r.year}
                    className={'year-tab' + (r.year === year ? ' active' : '')}
                    onClick={() => setYear(r.year)}
                  >
                    <strong>{r.year}</strong>
                    <span>
                      {r.classification} · {r.seasonal > 0 ? '+' : ''}
                      {r.seasonal}%
                    </span>
                  </button>
                ))}
              </div>
              <p style={{ fontSize: 13, color: 'var(--copy)' }}>
                Selected: <strong>{record.year} ({record.classification} El Niño)</strong> — {record.scientificNote}
              </p>
            </div>
          </Panel>
        )}

        {step === 4 && (
          <Panel
            title={`Observed IMD Monthly Departures · ${record.year}`}
            sub={`Published Seasonal Departure: ${record.seasonal > 0 ? '+' : ''}${record.seasonal.toFixed(1)}% LPA (National average, not Butibori gauge data)`}
          >
            <MonthlyDepartureChart record={record} />
          </Panel>
        )}

        {step === 5 && (
          <Panel title={`Hypothetical Butibori Stress Bands · ${record.year}`} sub="Illustrative catchment translation over 90 days">
            <div className="stress-cards">
              {(['lower', 'central', 'higher'] as const).map((b) => {
                const res = suite[b]
                return (
                  <div key={b} className={'stress-card' + (band === b ? ' selected' : '')}>
                    <h3>
                      <span>{STRESS_MULTIPLIERS[b].label}</span>
                      <button
                        className={'button small' + (band === b ? ' primary' : '')}
                        onClick={() => setBand(b)}
                      >
                        {band === b ? 'Active' : 'Use'}
                      </button>
                    </h3>
                    <div className="stress-metrics">
                      <div>
                        <span>Days to min reserve</span>
                        <b>
                          {res.daysUntilReserve === null
                            ? 'Beyond horizon'
                            : `${res.daysUntilReserve} days`}
                        </b>
                      </div>
                      <div>
                        <span>End storage</span>
                        <b>{fmt(res.finalStorageMl, 1)} ML</b>
                      </div>
                      <div>
                        <span>Unmet demand</span>
                        <b>{fmt(res.totalUnmetDemandMl, 1)} ML</b>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </Panel>
        )}

        {step === 6 && (
          <WaterDayZero
            result={parallel.futureA}
            comparisonResult={parallel.futureB}
            subtitle={`${record.year} · ${STRESS_MULTIPLIERS[band].label} · ${localParams.horizonDays}-day simulation`}
          />
        )}

        {step === 7 && (
          <Panel
            title="Parallel Future Simulator · Future A vs. Future B"
            sub={`Calculated gain: ${parallel.securityGainLabel}`}
          >
            <ParallelTrajectoriesChart
              futureA={parallel.futureA}
              futureB={parallel.futureB}
              selectedDay={scrubDay}
              interventionStartDay={preventivePolicy.startDay}
            />
            <div className="timeline-bar">
              <button
                className="button small primary"
                onClick={() => {
                  if (scrubDay >= localParams.horizonDays) setScrubDay(1)
                  setPlaying((v) => !v)
                }}
              >
                {playing ? <Pause size={14} /> : <Play size={14} />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <label className="timeline-scrub">
                <span className="mono" style={{ fontSize: 12 }}>
                  Day {scrubDay} / {localParams.horizonDays}
                </span>
                <input
                  type="range"
                  min={1}
                  max={localParams.horizonDays}
                  value={scrubDay}
                  onChange={(e) => {
                    setPlaying(false)
                    setScrubDay(Number(e.target.value))
                  }}
                />
              </label>
            </div>
          </Panel>
        )}

        {(step === 8 || step === 9) && (
          <Panel
            title="What if we wait? · Interactive Intervention Delay"
            sub={`Testing a ${delayDays}-day delay against immediate Day-1 adaptation (${record.year} ${STRESS_MULTIPLIERS[band].label})`}
          >
            <div className="panel-body" style={{ display: 'grid', gap: 14 }}>
              <label className="slider">
                <span>
                  Intervention delay slider
                  <strong>{delayDays} days</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={90}
                  value={delayDays}
                  onChange={(e) => setDelayDays(Number(e.target.value))}
                />
              </label>
              <div className="dayzero-stats" style={{ borderTop: 0, paddingTop: 0 }}>
                <div className="dayzero-stat">
                  <span>Additional water consumed</span>
                  <strong>{fmt(waiting.additionalWaterConsumedBeforeInterventionMl, 1)} ML</strong>
                </div>
                <div className="dayzero-stat">
                  <span>Revised min reserve day</span>
                  <strong>
                    {waiting.delayed.daysUntilReserve === null
                      ? 'Beyond horizon'
                      : `Day ${waiting.delayed.daysUntilReserve}`}
                  </strong>
                </div>
                <div className="dayzero-stat">
                  <span>Water security days lost</span>
                  <strong style={{ color: 'var(--warm)' }}>{waiting.waterSecurityDaysLost} days</strong>
                </div>
                <div className="dayzero-stat">
                  <span>Remaining storage delta</span>
                  <strong>
                    {waiting.remainingStorageDifferenceMl >= 0 ? '+' : ''}
                    {fmt(waiting.remainingStorageDifferenceMl, 1)} ML
                  </strong>
                </div>
                <div className="dayzero-stat">
                  <span>Unmet demand delta</span>
                  <strong>+{fmt(waiting.unmetDemandDeltaMl, 1)} ML</strong>
                </div>
                <div className="dayzero-stat">
                  <span>Essential coverage delta</span>
                  <strong>{fmt(waiting.essentialCoverageDeltaPp, 2)} pp</strong>
                </div>
              </div>
            </div>
          </Panel>
        )}

        {step === 10 && (
          <Panel title={`Early Action Adaptation Plan · ${plan.currentStageLabel}`} sub={plan.policyDisclaimer}>
            <div className="stage-track">
              {plan.stageSummaries.map((s) => (
                <div key={s.stage} className={'stage-node' + (s.status === 'Triggered' ? ' triggered' : '')}>
                  <span className="mono" style={{ fontSize: 11 }}>{s.status}</span>
                  <strong>{s.name}</strong>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--secondary)' }}>{s.thresholdLabel}</span>
                </div>
              ))}
            </div>
            <div className="rec-grid">
              {plan.recommendations.filter((r) => r.active).map((r) => (
                <div key={r.id} className="rec-card active">
                  <strong>{r.title}</strong>
                  <p style={{ fontSize: 12.5, color: 'var(--copy)' }}>{r.whyTriggered}</p>
                  <p className="mono" style={{ fontSize: 12, color: 'var(--success-token)' }}>{r.estimatedImprovement}</p>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {step === 11 && (
          <div className="enso-grid-2">
            <Panel title="Final Parallel Future Comparison" sub={`${record.year} · ${STRESS_MULTIPLIERS[band].label}`}>
              <div className="panel-body">
                <div className="outcome-big" style={{ marginBottom: 10 }}>
                  {parallel.securityGainLabel}
                </div>
                <div className="dayzero-stats" style={{ borderTop: 0, paddingTop: 0 }}>
                  <div className="dayzero-stat">
                    <span>Future A end storage</span>
                    <strong>{fmt(parallel.futureA.finalStorageMl, 1)} ML</strong>
                  </div>
                  <div className="dayzero-stat">
                    <span>Future B end storage</span>
                    <strong>{fmt(parallel.futureB.finalStorageMl, 1)} ML</strong>
                  </div>
                  <div className="dayzero-stat">
                    <span>Essential A → B</span>
                    <strong>
                      {pct(parallel.futureA.meanEssentialCoverage)} → {pct(parallel.futureB.meanEssentialCoverage)}
                    </strong>
                  </div>
                </div>
              </div>
            </Panel>
            <Panel title="90-Day Minimum Sustainable Withdrawal" sub="Inverse planning summary">
              <div className="panel-body">
                <div className="dayzero-stats" style={{ borderTop: 0, paddingTop: 0 }}>
                  <div className="dayzero-stat">
                    <span>Max sustainable withdrawal</span>
                    <strong>{fmt(minAction.maxSustainableWithdrawalMld, 2)} MLD</strong>
                  </div>
                  <div className="dayzero-stat">
                    <span>Required daily cut</span>
                    <strong>{fmt(minAction.requiredDailyReductionMld, 2)} MLD</strong>
                  </div>
                  <div className="dayzero-stat">
                    <span>Essential protection</span>
                    <strong>{minAction.feasibleWithEssentialProtection ? 'Feasible' : 'Needs extra supply'}</strong>
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        )}

        {step === 12 && (
          <Panel title="Export Summary Report" sub="Includes IMD historical context, Water Day Zero, Parallel Futures, Cost of Waiting & 8-zone allocations">
            <div className="panel-body row">
              <button className="button primary" onClick={onExportPdf}>
                <Download size={15} />
                Export PDF Report
              </button>
              <button className="button" onClick={onExportCsv}>
                <Download size={15} />
                Export CSV Data
              </button>
              <button className="button" onClick={() => window.print()}>
                <Printer size={15} />
                Print Report
              </button>
            </div>
          </Panel>
        )}
      </main>

      <footer className="demo-footer">
        <button
          className="button"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          <ArrowLeft size={15} />
          Previous
        </button>
        <span className="mono" style={{ fontSize: 12, color: 'var(--secondary)' }}>
          ENSO SHIELD · Deterministic Offline Simulation
        </span>
        {step < DEMO_STEPS.length - 1 ? (
          <button
            className="button primary"
            onClick={() => setStep((s) => Math.min(DEMO_STEPS.length - 1, s + 1))}
          >
            Next
            <ArrowRight size={15} />
          </button>
        ) : (
          <button className="button primary" onClick={onClose}>
            Finish Demonstration
          </button>
        )}
      </footer>
    </div>
  )
}
