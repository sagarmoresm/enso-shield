import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react'
import { Panel, fmt, pct } from '../visuals'
import {
  DEFAULT_LOCAL_PARAMS,
  DEFAULT_PREVENTIVE_POLICY,
  HORIZON_OPTIONS,
  VALIDATION_FIXTURE_PARAMS,
  calculateCostOfWaiting,
  calculateMinimumAction,
  getHistoricalEvent,
  runParallelFutures,
  type EnsoHistoricalRecord,
  type HorizonOption,
  type InterventionPolicy,
  type LocalTranslationParams,
  type StressBand,
  type WaterBalanceResult,
} from '../ensoEngine'

export function ParallelTrajectoriesChart({
  futureA,
  futureB,
  selectedDay,
  interventionStartDay,
}: {
  futureA: WaterBalanceResult
  futureB: WaterBalanceResult
  selectedDay: number
  interventionStartDay: number
}) {
  const days = futureA.daily.length
  const width = 760
  const height = 260
  const left = 52
  const right = 20
  const top = 16
  const bottom = 32
  const maxVal = Math.max(futureA.capacityMl, futureA.startingStorageMl, 100)

  const x = (day: number) =>
    left + ((day - 1) / Math.max(1, days - 1)) * (width - left - right)
  const y = (storage: number) =>
    height - bottom - (storage / maxVal) * (height - top - bottom)

  const pathA = futureA.daily
    .map((d, i) => `${i === 0 ? 'M' : 'L'}${x(d.day).toFixed(1)},${y(d.storage).toFixed(1)}`)
    .join(' ')
  const pathB = futureB.daily
    .map((d, i) => `${i === 0 ? 'M' : 'L'}${x(d.day).toFixed(1)},${y(d.storage).toFixed(1)}`)
    .join(' ')

  const reserveY = y(futureA.minimumReserveMl)
  const clampedDay = Math.min(days, Math.max(1, selectedDay))
  const dayA = futureA.daily[clampedDay - 1]
  const dayB = futureB.daily[clampedDay - 1]
  const cursorX = x(clampedDay)
  const startMarkerDay = Math.min(days, Math.max(1, interventionStartDay))
  const startX = x(startMarkerDay)

  const tickStep = days <= 30 ? 5 : days <= 90 ? 15 : 30
  const xTicks: number[] = [1]
  for (let t = tickStep; t < days; t += tickStep) xTicks.push(t)
  if (xTicks.at(-1) !== days) xTicks.push(days)

  return (
    <div style={{ padding: '8px 20px 4px' }}>
      <div className="chartkey" style={{ marginBottom: 8 }}>
        <span>
          <i style={{ borderColor: '#FF7043' }} />
          Future A · Delayed / No Action
        </span>
        <span>
          <i style={{ borderColor: '#38D6A0' }} />
          Future B · Early Adaptation
        </span>
        <span>
          <i className="dashed" style={{ borderColor: '#F5B94C' }} />
          Min Reserve ({fmt(futureA.minimumReserveMl, 0)} ML)
        </span>
        <span>
          <i className="dashed" style={{ borderColor: '#36D5E7' }} />
          Start (Day {startMarkerDay})
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Comparison chart of reservoir storage trajectories for Future A baseline and Future B preventive adaptation"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const val = maxVal * f
          const yy = y(val)
          return (
            <g key={f}>
              <line
                x1={left}
                x2={width - right}
                y1={yy}
                y2={yy}
                stroke="var(--gridline, #1E324B)"
                strokeDasharray={f === 0 ? undefined : '3 4'}
              />
              <text
                x={left - 8}
                y={yy + 3.5}
                textAnchor="end"
                fill="var(--secondary)"
                fontSize="10"
                fontFamily="var(--mono)"
              >
                {Math.round(val)}
              </text>
            </g>
          )
        })}

        {xTicks.map((t) => (
          <text
            key={t}
            x={x(t)}
            y={height - 10}
            textAnchor="middle"
            fill="var(--secondary)"
            fontSize="10"
            fontFamily="var(--mono)"
          >
            D{t}
          </text>
        ))}

        <line
          x1={left}
          x2={width - right}
          y1={reserveY}
          y2={reserveY}
          stroke="#F5B94C"
          strokeWidth="1.4"
          strokeDasharray="6 4"
        />

        <line
          x1={startX}
          x2={startX}
          y1={top}
          y2={height - bottom}
          stroke="#36D5E7"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        <path d={pathA} fill="none" stroke="#FF7043" strokeWidth="2.2" strokeLinecap="round" />
        <path d={pathB} fill="none" stroke="#38D6A0" strokeWidth="2.4" strokeLinecap="round" />

        <line
          x1={cursorX}
          x2={cursorX}
          y1={top}
          y2={height - bottom}
          stroke="#F1F5F9"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        <circle cx={cursorX} cy={y(dayA.storage)} r="4" fill="#FF7043" stroke="#07111F" strokeWidth="1.5" />
        <circle cx={cursorX} cy={y(dayB.storage)} r="4" fill="#38D6A0" stroke="#07111F" strokeWidth="1.5" />
      </svg>
    </div>
  )
}

export function FutureSimulator({
  selectedYear,
  selectedBand,
  localParams,
  onChangeParams,
  preventivePolicy,
  onChangePolicy,
  delayDays,
  onChangeDelay,
  validationMode,
  onToggleValidationMode,
  useHistoricalContext,
  onToggleHistoricalContext,
  stressLabSlot,
}: {
  selectedYear: number
  selectedBand: StressBand
  localParams: LocalTranslationParams
  onChangeParams: (next: LocalTranslationParams) => void
  preventivePolicy: InterventionPolicy
  onChangePolicy: (next: InterventionPolicy) => void
  delayDays: number
  onChangeDelay: (days: number) => void
  validationMode: boolean
  onToggleValidationMode: () => void
  useHistoricalContext: boolean
  onToggleHistoricalContext: (val: boolean) => void
  stressLabSlot?: ReactNode
}) {
  const [tab, setTab] = useState<'parallel' | 'waiting' | 'inverse' | 'zones'>('parallel')
  const [selectedDay, setSelectedDay] = useState(1)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(2)

  // Minimum Action Calculator state (Phase 9)
  const [invTargetDays, setInvTargetDays] = useState(60)
  const [invStartStorage, setInvStartStorage] = useState(localParams.startingStorageMl)
  const [invReserve, setInvReserve] = useState(localParams.minimumReserveMl)
  const [invInflow, setInvInflow] = useState(4)
  const [invWithdrawal, setInvWithdrawal] = useState(14)
  const [invEssentialMld, setInvEssentialMld] = useState(2.2)
  const [invLeakSavings, setInvLeakSavings] = useState(1.5)
  const [invVariableMode, setInvVariableMode] = useState(false)

  const record: EnsoHistoricalRecord | undefined = useHistoricalContext
    ? getHistoricalEvent(selectedYear)
    : undefined

  const parallel = useMemo(
    () =>
      runParallelFutures({
        record,
        band: selectedBand,
        localParams,
        preventivePolicy,
      }),
    [record, selectedBand, localParams, preventivePolicy],
  )

  const waiting = useMemo(
    () =>
      calculateCostOfWaiting({
        localParams,
        preventivePolicy,
        delayDays,
        record,
        band: selectedBand,
      }),
    [localParams, preventivePolicy, delayDays, record, selectedBand],
  )

  const waitingMilestones = useMemo(() => {
    const delays = [0, 7, 14, 21, 35]
    return delays.map((d) =>
      calculateCostOfWaiting({
        localParams,
        preventivePolicy,
        delayDays: d,
        record,
        band: selectedBand,
      }),
    )
  }, [localParams, preventivePolicy, record, selectedBand])

  const minAction = useMemo(
    () =>
      calculateMinimumAction({
        startingStorageMl: invStartStorage,
        minimumReserveMl: invReserve,
        expectedDailyInflowMld: invInflow,
        currentWithdrawalMld: invWithdrawal,
        targetDurationDays: invTargetDays,
        essentialRequirementMld: invEssentialMld,
        potentialLeakSavingsMld: invLeakSavings,
        variableDailyMode: invVariableMode,
        inflowSchedule: invVariableMode
          ? (day) => invInflow * (day <= 30 ? 1 : 0.78)
          : undefined,
      }),
    [
      invStartStorage,
      invReserve,
      invInflow,
      invWithdrawal,
      invTargetDays,
      invEssentialMld,
      invLeakSavings,
      invVariableMode,
    ],
  )

  useEffect(() => {
    if (selectedDay > localParams.horizonDays) {
      setSelectedDay(localParams.horizonDays)
    }
  }, [localParams.horizonDays, selectedDay])

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      setSelectedDay((d) => {
        if (d >= localParams.horizonDays) {
          setPlaying(false)
          return localParams.horizonDays
        }
        return d + 1
      })
    }, 360 / speed)
    return () => window.clearInterval(timer)
  }, [playing, speed, localParams.horizonDays])

  const clampedDay = Math.min(localParams.horizonDays, Math.max(1, selectedDay))
  const daySnapA = parallel.futureA.daily[clampedDay - 1]
  const daySnapB = parallel.futureB.daily[clampedDay - 1]
  const noImprovement = parallel.securityDaysGained === 0 && Math.abs(parallel.storageDifferenceMl) < 0.05

  const reserveLabelA =
    parallel.futureA.daysUntilReserve === null
      ? 'Beyond simulation horizon'
      : `${parallel.futureA.daysUntilReserve} days`
  const reserveLabelB =
    parallel.futureB.daysUntilReserve === null
      ? 'Beyond simulation horizon'
      : `${parallel.futureB.daysUntilReserve} days`

  return (
    <div className="enso-stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="enso-tabs" role="tablist" aria-label="Simulator modules">
          <button
            role="tab"
            aria-selected={tab === 'parallel'}
            className={tab === 'parallel' ? 'active' : ''}
            onClick={() => setTab('parallel')}
          >
            Parallel Futures
          </button>
          <button
            role="tab"
            aria-selected={tab === 'waiting'}
            className={tab === 'waiting' ? 'active' : ''}
            onClick={() => setTab('waiting')}
          >
            Cost of Waiting (0–90d)
          </button>
          <button
            role="tab"
            aria-selected={tab === 'inverse'}
            className={tab === 'inverse' ? 'active' : ''}
            onClick={() => setTab('inverse')}
          >
            Minimum Action
          </button>
          {stressLabSlot && (
            <button
              role="tab"
              aria-selected={tab === 'zones'}
              className={tab === 'zones' ? 'active' : ''}
              onClick={() => setTab('zones')}
            >
              8-Zone Stress Lab
            </button>
          )}
        </div>

        <div className="row">
          <button
            className={'button small' + (validationMode ? ' primary' : '')}
            onClick={onToggleValidationMode}
            title="Load deterministic 550 ML / 130 ML reserve / 14→11 MLD / 4 MLD inflow fixture"
          >
            <FlaskConical size={14} />
            {validationMode ? 'Validation Fixture Active' : 'Load Validation Fixture'}
          </button>
          <div className="horizon-pills" role="group" aria-label="Simulation duration">
            {HORIZON_OPTIONS.map((h) => (
              <button
                key={h}
                className={localParams.horizonDays === h ? 'active' : ''}
                onClick={() => onChangeParams({ ...localParams, horizonDays: h as HorizonOption })}
              >
                {h}d
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'parallel' && (
        <>
          <Panel
            title="Parallel Future Simulator · Future A vs. Future B"
            sub={
              record
                ? `Identical ${record.year} (${record.classification}) climate, ${fmt(localParams.startingStorageMl, 0)} ML start, demand & losses — differing only in intervention policy`
                : `Identical ${fmt(localParams.startingStorageMl, 0)} ML start, ${fmt(localParams.baselineInflowMld, 1)} MLD inflow & ${fmt(localParams.baselineWithdrawalMld, 1)} MLD withdrawal`
            }
            action={
              <button
                className="button small"
                onClick={() => {
                  onToggleHistoricalContext(true)
                  onChangeParams({ ...DEFAULT_LOCAL_PARAMS })
                  onChangePolicy({ ...DEFAULT_PREVENTIVE_POLICY })
                  setSelectedDay(1)
                }}
              >
                <RotateCcw size={13} />
                Reset
              </button>
            }
          >
            <div className="panel-body" style={{ display: 'grid', gap: 12 }}>
              <div className={'outcome-banner' + (noImprovement ? ' neutral' : '')}>
                <div>
                  <span style={{ fontSize: 12, color: 'var(--secondary)', display: 'block' }}>
                    Additional days of water security gained
                  </span>
                  <div className="outcome-big">{parallel.securityGainLabel}</div>
                </div>
                <div className="row">
                  <span className="enso-pill mono">
                    Future A: {reserveLabelA}
                  </span>
                  <span className="enso-pill success mono">
                    Future B: {reserveLabelB}
                  </span>
                  <span className="enso-pill mono">
                    Day {clampedDay}: {fmt(daySnapA.storage, 1)} vs {fmt(daySnapB.storage, 1)} ML
                  </span>
                </div>
              </div>

              <div className="row" style={{ justifyContent: 'space-between' }}>
                <label className="check-field">
                  <input
                    type="checkbox"
                    checked={useHistoricalContext}
                    onChange={(e) => onToggleHistoricalContext(e.target.checked)}
                  />
                  Couple to {selectedYear} IMD pattern ({selectedBand} stress)
                </label>
              </div>

              <div className="param-grid" style={{ padding: 0 }}>
                <label className="slider">
                  <span>
                    Conservation cut (eligible demand)
                    <strong>{preventivePolicy.conservationPct.toFixed(1)}%</strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={35}
                    step={0.5}
                    value={preventivePolicy.conservationPct}
                    onChange={(e) =>
                      onChangePolicy({ ...preventivePolicy, conservationPct: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="slider">
                  <span>
                    Leak repair reduction
                    <strong>{preventivePolicy.leakReductionPctPts.toFixed(1)} pp</strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, localParams.distributionLossPct)}
                    step={0.5}
                    value={preventivePolicy.leakReductionPctPts}
                    onChange={(e) =>
                      onChangePolicy({ ...preventivePolicy, leakReductionPctPts: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="slider">
                  <span>
                    External supply added
                    <strong>{preventivePolicy.externalSupplyMld.toFixed(1)} MLD</strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={0.2}
                    value={preventivePolicy.externalSupplyMld}
                    onChange={(e) =>
                      onChangePolicy({ ...preventivePolicy, externalSupplyMld: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="slider">
                  <span>
                    Intervention start day
                    <strong>Day {preventivePolicy.startDay}</strong>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={localParams.horizonDays}
                    step={1}
                    value={preventivePolicy.startDay}
                    onChange={(e) =>
                      onChangePolicy({ ...preventivePolicy, startDay: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
            </div>

            <ParallelTrajectoriesChart
              futureA={parallel.futureA}
              futureB={parallel.futureB}
              selectedDay={clampedDay}
              interventionStartDay={preventivePolicy.startDay}
            />

            <div className="timeline-bar">
              <button
                className="button small primary"
                onClick={() => {
                  if (clampedDay >= localParams.horizonDays) setSelectedDay(1)
                  setPlaying((v) => !v)
                }}
              >
                {playing ? <Pause size={14} /> : <Play size={14} />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                className="button small"
                onClick={() => {
                  setPlaying(false)
                  setSelectedDay(1)
                }}
              >
                <RotateCcw size={14} />
                Restart
              </button>
              <select
                aria-label="Timeline playback speed"
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
              >
                <option value={1}>1× speed</option>
                <option value={2}>2× speed</option>
                <option value={4}>4× speed</option>
                <option value={8}>8× speed</option>
              </select>
              <label className="timeline-scrub">
                <span className="mono" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                  Day {clampedDay} / {localParams.horizonDays}
                </span>
                <input
                  aria-label="Scrub simulation day"
                  type="range"
                  min={1}
                  max={localParams.horizonDays}
                  value={clampedDay}
                  onChange={(e) => {
                    setPlaying(false)
                    setSelectedDay(Number(e.target.value))
                  }}
                />
              </label>
            </div>
          </Panel>

          <Panel
            title="Future A vs. Future B · Side-by-Side Outcomes"
            sub={`Full ${localParams.horizonDays}-day balance comparison`}
          >
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>Future A (Delayed / No Action)</th>
                    <th>Future B (Early Preventive)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>Remaining water (Day {localParams.horizonDays})</th>
                    <td className="mono">{fmt(parallel.futureA.finalStorageMl, 1)} ML</td>
                    <td className="mono">{fmt(parallel.futureB.finalStorageMl, 1)} ML</td>
                  </tr>
                  <tr>
                    <th>Days of water security (to {fmt(localParams.minimumReserveMl, 0)} ML reserve)</th>
                    <td className="mono">{reserveLabelA}</td>
                    <td className="mono">{reserveLabelB}</td>
                  </tr>
                  <tr>
                    <th>Essential demand coverage</th>
                    <td className="mono">{pct(parallel.futureA.meanEssentialCoverage)}</td>
                    <td className="mono">{pct(parallel.futureB.meanEssentialCoverage)}</td>
                  </tr>
                  <tr>
                    <th>Residential coverage</th>
                    <td className="mono">{pct(parallel.futureA.meanResidentialCoverage)}</td>
                    <td className="mono">{pct(parallel.futureB.meanResidentialCoverage)}</td>
                  </tr>
                  <tr>
                    <th>Unmet demand</th>
                    <td className="mono">{fmt(parallel.futureA.totalUnmetDemandMl, 1)} ML</td>
                    <td className="mono">{fmt(parallel.futureB.totalUnmetDemandMl, 1)} ML</td>
                  </tr>
                  <tr>
                    <th>Water recovered (leak repair)</th>
                    <td className="mono">{fmt(parallel.futureA.totalWaterRecoveredMl, 1)} ML</td>
                    <td className="mono">{fmt(parallel.futureB.totalWaterRecoveredMl, 1)} ML</td>
                  </tr>
                  <tr>
                    <th>Water conserved</th>
                    <td className="mono">{fmt(parallel.futureA.totalWaterConservedMl, 1)} ML</td>
                    <td className="mono">{fmt(parallel.futureB.totalWaterConservedMl, 1)} ML</td>
                  </tr>
                  <tr>
                    <th>Additional water introduced</th>
                    <td className="mono">{fmt(parallel.futureA.totalExternalSupplyMl, 1)} ML</td>
                    <td className="mono">{fmt(parallel.futureB.totalExternalSupplyMl, 1)} ML</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}

      {tab === 'waiting' && (
        <Panel
          title="What if we wait? · Cost of Waiting"
          sub="Interactive 0–90 day intervention delay compared against Day-1 adaptation"
          action={
            <button
              className="button small"
              onClick={() => {
                if (!validationMode) onToggleValidationMode()
                onChangeDelay(21)
              }}
            >
              Verify Delay Fixture (60/57/54/51/45/42)
            </button>
          }
        >
          <div className="panel-body" style={{ display: 'grid', gap: 16 }}>
            <label className="slider">
              <span>
                Intervention delay
                <strong>{delayDays} days</strong>
              </span>
              <input
                aria-label="Intervention delay days"
                type="range"
                min={0}
                max={90}
                step={1}
                value={delayDays}
                onChange={(e) => onChangeDelay(Number(e.target.value))}
              />
            </label>

            <div className="dayzero-stats" style={{ borderTop: 0, paddingTop: 0 }}>
              <div className="dayzero-stat">
                <span>Extra water drawn before action</span>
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
                <strong style={{ color: waiting.waterSecurityDaysLost > 0 ? 'var(--warm)' : undefined }}>
                  {waiting.waterSecurityDaysLost} days
                </strong>
              </div>
              <div className="dayzero-stat">
                <span>Remaining storage delta</span>
                <strong>
                  {waiting.remainingStorageDifferenceMl >= 0 ? '+' : ''}
                  {fmt(waiting.remainingStorageDifferenceMl, 1)} ML
                </strong>
              </div>
              <div className="dayzero-stat">
                <span>Change in unmet demand</span>
                <strong>
                  {waiting.unmetDemandDeltaMl >= 0 ? '+' : ''}
                  {fmt(waiting.unmetDemandDeltaMl, 1)} ML
                </strong>
              </div>
              <div className="dayzero-stat">
                <span>Essential coverage effect</span>
                <strong>
                  {waiting.essentialCoverageDeltaPp >= 0 ? '+' : ''}
                  {fmt(waiting.essentialCoverageDeltaPp, 2)} pp
                </strong>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Delay</th>
                    <th>Min Reserve Day</th>
                    <th>Days Lost</th>
                    <th>End Storage</th>
                  </tr>
                </thead>
                <tbody>
                  {waitingMilestones.map((m) => (
                    <tr key={m.delayDays}>
                      <td className="mono">{m.delayDays === 0 ? 'Immediate (0d)' : `${m.delayDays} days`}</td>
                      <td className="mono">
                        {m.delayed.daysUntilReserve === null
                          ? 'Beyond horizon'
                          : `${m.delayed.daysUntilReserve} days`}
                      </td>
                      <td className="mono">{m.waterSecurityDaysLost} d</td>
                      <td className="mono">{fmt(m.delayed.finalStorageMl, 1)} ML</td>
                    </tr>
                  ))}
                  <tr>
                    <td className="mono">No intervention</td>
                    <td className="mono">
                      {waiting.noIntervention.daysUntilReserve === null
                        ? 'Beyond horizon'
                        : `${waiting.noIntervention.daysUntilReserve} days`}
                    </td>
                    <td className="mono">
                      {waiting.immediate.daysUntilReserve !== null &&
                      waiting.noIntervention.daysUntilReserve !== null
                        ? `${waiting.immediate.daysUntilReserve - waiting.noIntervention.daysUntilReserve} d`
                        : '—'}
                    </td>
                    <td className="mono">{fmt(waiting.noIntervention.finalStorageMl, 1)} ML</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      )}

      {tab === 'inverse' && (
        <Panel
          title="Minimum Action Calculator · Inverse Planning"
          sub="How many days must available water last? Computes maximum sustainable withdrawal and essential-service feasibility."
          action={
            <div className="row">
              <button
                className="button small"
                onClick={() => {
                  setInvStartStorage(VALIDATION_FIXTURE_PARAMS.startingStorageMl)
                  setInvReserve(VALIDATION_FIXTURE_PARAMS.minimumReserveMl)
                  setInvInflow(VALIDATION_FIXTURE_PARAMS.baselineInflowMld)
                  setInvWithdrawal(VALIDATION_FIXTURE_PARAMS.baselineWithdrawalMld)
                  setInvTargetDays(60)
                  setInvEssentialMld(2.2)
                  setInvLeakSavings(1.5)
                }}
              >
                Load 60-Day Fixture
              </button>
              <label className="check-field">
                <input
                  type="checkbox"
                  checked={invVariableMode}
                  onChange={(e) => setInvVariableMode(e.target.checked)}
                />
                Variable inflow search
              </label>
            </div>
          }
        >
          <div className="enso-grid-2" style={{ padding: '16px 20px', gap: 20 }}>
            <div className="param-grid" style={{ padding: 0 }}>
              <label className="param-field">
                <span>
                  Target duration
                  <strong>{invTargetDays} days</strong>
                </span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={invTargetDays}
                  onChange={(e) => setInvTargetDays(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>
              <label className="param-field">
                <span>
                  Starting storage
                  <strong>{invStartStorage} ML</strong>
                </span>
                <input
                  type="number"
                  min={0}
                  max={2000}
                  step={5}
                  value={invStartStorage}
                  onChange={(e) => setInvStartStorage(Math.max(0, Number(e.target.value) || 0))}
                />
              </label>
              <label className="param-field">
                <span>
                  Minimum operating reserve
                  <strong>{invReserve} ML</strong>
                </span>
                <input
                  type="number"
                  min={0}
                  max={2000}
                  step={5}
                  value={invReserve}
                  onChange={(e) => setInvReserve(Math.max(0, Number(e.target.value) || 0))}
                />
              </label>
              <label className="param-field">
                <span>
                  Expected daily inflow
                  <strong>{invInflow} MLD</strong>
                </span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  step={0.1}
                  value={invInflow}
                  onChange={(e) => setInvInflow(Math.max(0, Number(e.target.value) || 0))}
                />
              </label>
              <label className="param-field">
                <span>
                  Current daily withdrawal
                  <strong>{invWithdrawal} MLD</strong>
                </span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.1}
                  value={invWithdrawal}
                  onChange={(e) => setInvWithdrawal(Math.max(0, Number(e.target.value) || 0))}
                />
              </label>
              <label className="param-field">
                <span>
                  Essential service requirement
                  <strong>{invEssentialMld} MLD</strong>
                </span>
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.1}
                  value={invEssentialMld}
                  onChange={(e) => setInvEssentialMld(Math.max(0, Number(e.target.value) || 0))}
                />
              </label>
              <label className="param-field">
                <span>
                  Potential leak repair savings
                  <strong>{invLeakSavings} MLD</strong>
                </span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.1}
                  value={invLeakSavings}
                  onChange={(e) => setInvLeakSavings(Math.max(0, Number(e.target.value) || 0))}
                />
              </label>
            </div>

            <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
              {minAction.infeasibilityReason ? (
                <div className="enso-alert" role="alert">
                  <AlertTriangle size={18} style={{ flexShrink: 0, color: 'var(--warm)' }} />
                  <div>
                    <strong>Essential Service Infeasibility Warning</strong>
                    <p style={{ marginTop: 4 }}>{minAction.infeasibilityReason}</p>
                  </div>
                </div>
              ) : (
                <div className="enso-alert success">
                  <CheckCircle2 size={18} style={{ flexShrink: 0, color: 'var(--success-token)' }} />
                  <div>
                    <strong>Feasible with Essential Service Protection</strong>
                    <p style={{ marginTop: 4 }}>
                      {invTargetDays}-day target is feasible while protecting {fmt(invEssentialMld, 2)} MLD essential demand.
                    </p>
                  </div>
                </div>
              )}

              <div className="dayzero-stats" style={{ borderTop: 0, paddingTop: 0 }}>
                <div className="dayzero-stat">
                  <span>Max sustainable withdrawal</span>
                  <strong>{fmt(minAction.maxSustainableWithdrawalMld, 2)} MLD</strong>
                </div>
                <div className="dayzero-stat">
                  <span>Required daily reduction</span>
                  <strong>{fmt(minAction.requiredDailyReductionMld, 2)} MLD</strong>
                </div>
                <div className="dayzero-stat">
                  <span>Required % reduction</span>
                  <strong>{fmt(minAction.requiredPercentageReduction, 1)}%</strong>
                </div>
                <div className="dayzero-stat">
                  <span>Recovered via leak repair</span>
                  <strong>{fmt(minAction.waterRecoveredFromLeaksMld, 2)} MLD</strong>
                </div>
                <div className="dayzero-stat">
                  <span>Remaining conservation</span>
                  <strong>{fmt(minAction.remainingConservationRequiredMld, 2)} MLD</strong>
                </div>
                <div className="dayzero-stat">
                  <span>Alternative supply needed</span>
                  <strong style={{ color: minAction.alternativeSupplyRequiredMld > 0 ? 'var(--warm)' : undefined }}>
                    {fmt(minAction.alternativeSupplyRequiredMld, 2)} MLD
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </Panel>
      )}

      {tab === 'zones' && stressLabSlot}
    </div>
  )
}
