import { useMemo } from 'react'
import { ExternalLink, RotateCcw } from 'lucide-react'
import { Panel, fmt, pct } from '../visuals'
import {
  DEFAULT_LOCAL_PARAMS,
  HISTORICAL_ENSO_DATA,
  HORIZON_OPTIONS,
  STRESS_MULTIPLIERS,
  runHistoricalScenarioSuite,
  type EnsoHistoricalRecord,
  type HorizonOption,
  type InterventionPolicy,
  type LocalTranslationParams,
  type StressBand,
} from '../ensoEngine'

export function MonthlyDepartureChart({ record }: { record: EnsoHistoricalRecord }) {
  const bars = [
    { label: 'June', value: record.june },
    { label: 'July', value: record.july },
    { label: 'August', value: record.august },
    { label: 'September', value: record.september },
    { label: 'Seasonal', value: record.seasonal, seasonal: true },
  ]
  const width = 540
  const height = 216
  const left = 52
  const right = 20
  const top = 22
  const bottom = 36
  const maxAbs = Math.max(55, ...bars.map((b) => Math.abs(b.value) + 8))
  const zeroY = top + (height - top - bottom) / 2
  const scaleY = (height - top - bottom) / 2 / maxAbs
  const colWidth = (width - left - right) / bars.length

  return (
    <div className="departure-chart-wrap">
      <svg
        className="departure-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`IMD monthly rainfall departures for ${record.year}: June ${record.june}%, July ${record.july}%, August ${record.august}%, September ${record.september}%, Seasonal ${record.seasonal}%`}
      >
        {[-50, -25, 0, 25, 50].map((tick) => {
          const y = zeroY - tick * scaleY
          return (
            <g key={tick}>
              <line
                x1={left}
                x2={width - right}
                y1={y}
                y2={y}
                stroke={tick === 0 ? '#506A87' : 'var(--gridline, #1E324B)'}
                strokeWidth={tick === 0 ? 1.2 : 1}
                strokeDasharray={tick === 0 ? undefined : '3 4'}
              />
              <text
                x={left - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--secondary)"
                fontSize="10"
                fontFamily="var(--mono)"
              >
                {tick > 0 ? `+${tick}%` : `${tick}%`}
              </text>
            </g>
          )
        })}

        {bars.map((b, i) => {
          const barW = Math.min(44, colWidth * 0.56)
          const cx = left + i * colWidth + colWidth / 2
          const barH = Math.abs(b.value) * scaleY
          const y = b.value >= 0 ? zeroY - barH : zeroY
          const fill = b.seasonal
            ? b.value >= 0
              ? '#36D5E7'
              : '#F5B94C'
            : b.value >= 0
              ? '#38D6A0'
              : '#FF7043'
          const labelY = b.value >= 0 ? Math.max(13, y - 5) : Math.min(height - bottom - 3, y + barH + 12)
          return (
            <g key={b.label}>
              <rect
                x={cx - barW / 2}
                y={y}
                width={barW}
                height={Math.max(2, barH)}
                rx="3"
                fill={fill}
              />
              <text
                x={cx}
                y={labelY}
                textAnchor="middle"
                fill="var(--ink)"
                fontSize="10.5"
                fontWeight="500"
                fontFamily="var(--mono)"
              >
                {b.value > 0 ? `+${b.value.toFixed(1)}%` : `${b.value.toFixed(1)}%`}
              </text>
              <text
                x={cx}
                y={height - 12}
                textAnchor="middle"
                fill={b.seasonal ? 'var(--teal)' : 'var(--secondary)'}
                fontSize="11"
                fontWeight={b.seasonal ? '600' : '400'}
              >
                {b.label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function HistoricalReplay({
  selectedYear,
  onSelectYear,
  selectedBand,
  onSelectBand,
  localParams,
  onChangeParams,
  preventivePolicy,
  onChangePolicy,
  onOpenSimulator,
}: {
  selectedYear: number
  onSelectYear: (year: number) => void
  selectedBand: StressBand
  onSelectBand: (band: StressBand) => void
  localParams: LocalTranslationParams
  onChangeParams: (next: LocalTranslationParams) => void
  preventivePolicy: InterventionPolicy
  onChangePolicy: (next: InterventionPolicy) => void
  onOpenSimulator: () => void
}) {
  const suite = useMemo(
    () => runHistoricalScenarioSuite(selectedYear, localParams, preventivePolicy),
    [selectedYear, localParams, preventivePolicy],
  )
  const { record } = suite
  const activeBaseline = suite[selectedBand]

  const updateNum = (key: keyof LocalTranslationParams, val: number) => {
    if (!Number.isFinite(val)) return
    onChangeParams({ ...localParams, [key]: val })
  }

  return (
    <div className="enso-stack">
      <Panel
        title="Historical El Niño Time Machine"
        sub="Published IMD All-India SW Monsoon departures (national data, not Butibori local observations)"
        action={
          <a
            className="button small"
            href={HISTORICAL_ENSO_DATA.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            IMD Source
            <ExternalLink size={13} />
          </a>
        }
      >
        <div className="panel-body" style={{ display: 'grid', gap: 12 }}>
          <div className="year-tabs" role="group" aria-label="Historical El Niño years">
            {HISTORICAL_ENSO_DATA.records.map((item) => (
              <button
                key={item.year}
                className={'year-tab' + (item.year === selectedYear ? ' active' : '')}
                onClick={() => onSelectYear(item.year)}
              >
                <strong>{item.year}</strong>
                <span>
                  {item.classification} · {item.seasonal > 0 ? '+' : ''}
                  {item.seasonal.toFixed(1)}%
                </span>
              </button>
            ))}
          </div>

          <div className="contrast-strip">
            <div>
              <strong style={{ color: 'var(--teal)', fontSize: 13 }}>
                1997 · Strong El Niño (+0.2% seasonal)
              </strong>
              <p style={{ fontSize: 12, color: 'var(--secondary)', marginTop: 2 }}>
                Strong Pacific warming, yet national monsoon rainfall finished near normal.
              </p>
            </div>
            <div>
              <strong style={{ color: 'var(--warm)', fontSize: 13 }}>
                2002 · Weak El Niño (−20.9% seasonal)
              </strong>
              <p style={{ fontSize: 12, color: 'var(--secondary)', marginTop: 2 }}>
                Weak El Niño, yet July fell −50.6% with severe national deficit.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--copy)' }}>
                ENSO does not deterministically predict local drought.
              </span>
              <div className="row">
                <button className="button small" onClick={() => onSelectYear(1997)}>
                  Inspect 1997
                </button>
                <button className="button small" onClick={() => onSelectYear(2002)}>
                  Inspect 2002
                </button>
              </div>
            </div>
          </div>
        </div>
      </Panel>

      <div className="enso-grid-2">
        <Panel
          title={`Observed Historical Inputs · ${record.year} (${record.classification} El Niño)`}
          sub="Observed IMD national % departure from Long Period Average"
          action={
            <span className={'enso-pill mono ' + (record.seasonal < -10 ? 'warm' : record.seasonal < 0 ? 'warning' : 'success')}>
              Seasonal {record.seasonal > 0 ? '+' : ''}
              {record.seasonal.toFixed(1)}% LPA
            </span>
          }
        >
          <MonthlyDepartureChart record={record} />
          <div className="panel-body" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <p style={{ fontSize: 12.5, color: 'var(--secondary)' }}>{record.scientificNote}</p>
          </div>
        </Panel>

        <Panel
          title="Modelled Local Outcomes · Butibori Stress Bands"
          sub={`Illustrative ${localParams.horizonDays}-day scenarios (not calibrated weather forecasts)`}
          action={
            <button className="button primary small" onClick={onOpenSimulator}>
              Compare in Future Simulator
            </button>
          }
        >
          <div className="stress-cards" style={{ gridTemplateColumns: 'minmax(0, 1fr)', gap: 8 }}>
            {(['lower', 'central', 'higher'] as const).map((band) => {
              const res = suite[band]
              const meta = STRESS_MULTIPLIERS[band]
              return (
                <div
                  key={band}
                  className={'stress-card' + (selectedBand === band ? ' selected' : '')}
                >
                  <h3>
                    <span>{meta.label}</span>
                    <button
                      className={'button small' + (selectedBand === band ? ' primary' : '')}
                      onClick={() => onSelectBand(band)}
                    >
                      {selectedBand === band ? 'Active' : 'Select'}
                    </button>
                  </h3>
                  <div className="stress-metrics" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '4px 16px' }}>
                    <div>
                      <span>Reserve day</span>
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
                    <div>
                      <span>Essential / Res.</span>
                      <b>
                        {pct(res.meanEssentialCoverage)} / {pct(res.meanResidentialCoverage)}
                      </b>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="panel-body" style={{ borderTop: '1px solid var(--border)', paddingTop: 12, fontSize: 12.5 }}>
            Central stress ({activeBaseline.daysUntilReserve === null ? `>${localParams.horizonDays}d` : `Day ${activeBaseline.daysUntilReserve}`}) → With {preventivePolicy.conservationPct}% conservation &amp; {preventivePolicy.leakReductionPctPts} pp repair:{' '}
            <span className="mono" style={{ color: 'var(--success-token)' }}>
              {suite.centralPreventive.daysUntilReserve === null
                ? `Beyond ${localParams.horizonDays}d horizon`
                : `Day ${suite.centralPreventive.daysUntilReserve}`}
            </span>
          </div>
        </Panel>
      </div>

      <details className="panel" style={{ padding: '14px 20px' }}>
        <summary style={{ fontWeight: 500, fontSize: 14 }}>
          Hypothetical Local Translation Assumptions (illustrative parameters)
        </summary>
        <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="horizon-pills" role="group" aria-label="Simulation horizon">
              {HORIZON_OPTIONS.map((h) => (
                <button
                  key={h}
                  className={localParams.horizonDays === h ? 'active' : ''}
                  onClick={() => updateNum('horizonDays', h as HorizonOption)}
                >
                  {h}d
                </button>
              ))}
            </div>
            <div className="row">
              <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                Preventive conservation
                <input
                  type="number"
                  min={0}
                  max={40}
                  step={1}
                  style={{ width: 64 }}
                  value={preventivePolicy.conservationPct}
                  onChange={(e) =>
                    onChangePolicy({ ...preventivePolicy, conservationPct: Number(e.target.value) || 0 })
                  }
                />
                %
              </label>
              <button
                className="button small"
                onClick={() => onChangeParams({ ...DEFAULT_LOCAL_PARAMS })}
              >
                <RotateCcw size={13} />
                Reset Assumptions
              </button>
            </div>
          </div>

          <div className="param-grid" style={{ padding: 0 }}>
            <label className="param-field">
              <span>
                Local rainfall sensitivity (illustrative)
                <strong>{localParams.localRainfallSensitivity.toFixed(2)}×</strong>
              </span>
              <input
                type="number"
                min={0.1}
                max={1.5}
                step={0.05}
                value={localParams.localRainfallSensitivity}
                onChange={(e) => updateNum('localRainfallSensitivity', Number(e.target.value))}
              />
            </label>
            <label className="param-field">
              <span>
                Catchment response (illustrative)
                <strong>{localParams.catchmentResponse.toFixed(2)}×</strong>
              </span>
              <input
                type="number"
                min={0.2}
                max={2.0}
                step={0.05}
                value={localParams.catchmentResponse}
                onChange={(e) => updateNum('catchmentResponse', Number(e.target.value))}
              />
            </label>
            <label className="param-field">
              <span>
                Baseline reservoir inflow
                <strong>{localParams.baselineInflowMld.toFixed(1)} MLD</strong>
              </span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.1}
                value={localParams.baselineInflowMld}
                onChange={(e) => updateNum('baselineInflowMld', Number(e.target.value))}
              />
            </label>
            <label className="param-field">
              <span>
                Demand sensitivity (illustrative)
                <strong>{localParams.demandSensitivity.toFixed(2)}</strong>
              </span>
              <input
                type="number"
                min={0}
                max={0.8}
                step={0.05}
                value={localParams.demandSensitivity}
                onChange={(e) => updateNum('demandSensitivity', Number(e.target.value))}
              />
            </label>
            <label className="param-field">
              <span>
                Storage capacity
                <strong>{localParams.storageCapacityMl.toFixed(0)} ML</strong>
              </span>
              <input
                type="number"
                min={100}
                max={2000}
                step={10}
                value={localParams.storageCapacityMl}
                onChange={(e) => updateNum('storageCapacityMl', Number(e.target.value))}
              />
            </label>
            <label className="param-field">
              <span>
                Starting storage
                <strong>{localParams.startingStorageMl.toFixed(0)} ML</strong>
              </span>
              <input
                type="number"
                min={0}
                max={localParams.storageCapacityMl}
                step={10}
                value={localParams.startingStorageMl}
                onChange={(e) => updateNum('startingStorageMl', Number(e.target.value))}
              />
            </label>
            <label className="param-field">
              <span>
                Distribution loss
                <strong>{localParams.distributionLossPct.toFixed(1)}%</strong>
              </span>
              <input
                type="number"
                min={0}
                max={40}
                step={0.5}
                value={localParams.distributionLossPct}
                onChange={(e) => updateNum('distributionLossPct', Number(e.target.value))}
              />
            </label>
            <label className="param-field">
              <span>
                Inflow delay
                <strong>{localParams.inflowDelayDays} days</strong>
              </span>
              <input
                type="number"
                min={0}
                max={60}
                step={1}
                value={localParams.inflowDelayDays}
                onChange={(e) => updateNum('inflowDelayDays', Number(e.target.value))}
              />
            </label>
          </div>
        </div>
      </details>
    </div>
  )
}
