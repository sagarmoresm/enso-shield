import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  CloudSun,
  Droplet,
  Gauge,
  X,
  ShieldCheck,
  TriangleAlert,
  Waves,
} from 'lucide-react'
import { categories, capacity, dateAt, mean, sum, zones, zoneCode, mldToLps } from './model'
import type { Allocation, Model, Run, Scenario, ScenarioKey, Category, Reading } from './model'
import { ranges, presets, normal } from './model'
import { AnimatedValue, Panel, Plot, Spark, colors, fmt, pct, status } from './visuals'
import { CardRidge, type RidgeTone } from './components/AtlasArtwork'
import type { Selection } from './network'
import { recommendations } from './operations'
import type { Demo } from './operations'

export const shortDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export function Heading({ title, sub, action }: { title: string; sub: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {action}
    </div>
  )
}
export function Metric({
  label,
  value,
  unit,
  note,
  icon: Icon = Activity,
  spark,
  tone = '',
  ridge,
  onClick,
  coverage,
}: {
  label: string
  value: string
  unit?: string
  note: ReactNode
  icon?: typeof Activity
  spark?: number[]
  tone?: string
  ridge?: RidgeTone
  onClick?: () => void
  coverage?: number
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className={'metric panel ' + tone} onClick={onClick}>
      <span className="metric-label">
        <span className="metric-icon">
          <Icon size={17} />
        </span>
        {label}
        {onClick && <ArrowUpRight className="metric-arrow" size={15} />}
      </span>
      <span className="value-row">
        <span className="metric-main">
          <AnimatedValue value={value} />
          {unit && (
            <small
              title={
                unit === 'MLD' ? 'MLD = Million Litres per Day. 1 MLD = 1,000,000 litres per day.' : undefined
              }
            >
              {unit}
            </small>
          )}
        </span>
        {spark && <Spark values={spark} color="var(--sign)" />}
        {coverage !== undefined && (
          <svg className="coverage-ring" viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="19.5" fill="none" stroke="#e4edf4" strokeWidth="4.3" />
            <circle
              className="arc"
              cx="24"
              cy="24"
              r="19.5"
              pathLength="100"
              fill="none"
              stroke="currentColor"
              strokeWidth="4.3"
              strokeDasharray={coverage * 100 + ' 100'}
              transform="rotate(-90 24 24)"
              strokeLinecap="round"
            />
            {coverage >= 0.999 ? (
              <path
                d="m16.5 24 5 5 10-10"
                stroke="currentColor"
                strokeWidth="2.7"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path d="M24 16V26M24 31V32" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            )}
          </svg>
        )}
      </span>
      <span className="metric-note">{note}</span>
      {ridge && <CardRidge tone={ridge} />}
    </Tag>
  )
}
const signed = (n: number, digits = 2) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n), digits)
function Change({ value, unit = 'MLD' }: { value: number; unit?: string }) {
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight
  return (
    <strong className="change">
      {Math.abs(value) < 0.005 ? (
        'Stable'
      ) : (
        <>
          <Icon size={14} />
          {fmt(Math.abs(value))} {unit}
        </>
      )}
    </strong>
  )
}
export function OverviewMetrics({
  run,
  model,
  go,
}: {
  run: Run
  model: Model
  go?: (route: string) => void
}) {
  const a = run.first
  const history = Array.from({ length: 13 }, (_, i) => {
    const rows = model.history.map((series) => series.at(i - 13)!)
    const inlet = sum(rows.map((r) => r.inlet))
    return {
      supply: sum(rows.map((r) => r.sourceCapacity)),
      demand: sum(rows.map((r) => r.demand)),
      loss: sum(rows.map((r) => r.expectedLoss)) / inlet,
    }
  })
  const last = history.at(-1)!
  const loss = a.withdrawal ? a.loss / a.withdrawal : 0
  return (
    <div className="metrics four overview-metrics">
      <Metric
        label="Available supply"
        value={fmt(a.gross)}
        unit="MLD"
        note={
          <>
            <Change value={a.gross - last.supply} /> vs. previous day
          </>
        }
        icon={Droplet}
        spark={[...history.map((r) => r.supply), a.gross]}
        onClick={go ? () => go('network') : undefined}
      />
      <Metric
        label="Forecast demand"
        value={fmt(a.demand)}
        unit="MLD"
        note={
          <>
            <Change value={a.demand - last.demand} /> vs. today
          </>
        }
        icon={Activity}
        tone="teal"
        spark={[...history.map((r) => r.demand), a.demand]}
        onClick={go ? () => go('forecast') : undefined}
      />
      <Metric
        label="Distribution loss"
        value={fmt(loss * 100, 1)}
        unit="%"
        note={
          <>
            {fmt(a.loss)} MLD lost <span>·</span> <Change value={(loss - last.loss) * 100} unit="pp" />
          </>
        }
        icon={Waves}
        tone="loss"
        spark={[...history.map((r) => r.loss), loss]}
        onClick={go ? () => go('incidents') : undefined}
      />
      <Metric
        label="Demand coverage"
        value={fmt(a.coverage * 100, a.coverage === 1 ? 0 : 1)}
        unit="%"
        note={a.shortage > 0.005 ? fmt(a.shortage) + ' MLD unmet demand' : 'All forecast demand covered'}
        icon={ShieldCheck}
        tone={a.coverage < 0.7 ? 'alert' : a.coverage < 0.91 ? 'caution' : 'good'}
        coverage={a.coverage}
        onClick={go ? () => go('allocation') : undefined}
      />
    </div>
  )
}
function WaterLevel({ volume }: { volume: number }) {
  const id = useId()
  const fraction = volume / capacity
  const height = 100 - fraction * 100
  return (
    <svg
      viewBox="-7 -7 114 114"
      className="level-tank"
      role="img"
      aria-label={pct(fraction) + ' of storage capacity'}
    >
      <defs>
        <clipPath id={id}>
          <circle cx="50" cy="50" r="49" />
        </clipPath>
        <linearGradient id={id + 'water'} x1=".2" x2=".5" y2="1">
          <stop stopColor="#349ff7" />
          <stop offset="1" stopColor="#0753ce" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="54" fill="#edf7ff" stroke="#bdddfa" strokeWidth="1.2" />
      <g clipPath={'url(#' + id + ')'}>
        <circle cx="50" cy="50" r="49" fill="#deefff" />
        <g className="water-height" style={{ transform: 'translateY(' + height + 'px)' }}>
          {fraction > 0 && (
            <>
              <path
                className="wave back"
                d="M-100 0 q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 v110 h-300Z"
                fill="#7bc9ff"
              />
              <path
                className="wave front"
                d="M-100 2 q25 10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 v110 h-300Z"
                fill={'url(#' + id + 'water)'}
              />
            </>
          )}
        </g>
        <path
          d="M1 35h9M1 50h12M1 65h9M99 35h-9M99 50H87M99 65h-9"
          stroke="#fff"
          opacity=".7"
          strokeWidth="1.5"
        />
      </g>
      <text x="50" y="56" textAnchor="middle" fill={fraction >= 0.63 ? 'white' : '#0c305d'}>
        {fmt(fraction * 100, 0)}%
      </text>
    </svg>
  )
}
export function Actions({
  demo,
  run,
  go,
}: {
  demo: Demo
  run: Run
  go: (route: string, select?: Selection) => void
}) {
  const actions = recommendations(demo, run)
  const [current, setCurrent] = useState(0)
  const index = Math.min(current, actions.length - 1)
  const action = actions[index]
  const count = demo.incidents.filter((i) => i.status !== 'Resolved').length
  const { first } = run
  const delta = first.storage - first.opening
  const DeltaIcon = delta >= 0 ? ArrowUp : ArrowDown
  const openLab = () => {
    go('climate')
    requestAnimationFrame(() =>
      document.getElementById('intervention-lab')?.scrollIntoView({ block: 'center' }),
    )
  }
  return (
    <div className="priorities">
      <Panel
        title="Reservoir storage"
        className="storage"
        action={
          <button
            className="bare-icon"
            aria-label="View storage trajectory"
            onClick={() => {
              go('climate')
              requestAnimationFrame(() =>
                document.getElementById('scenario-comparison')?.scrollIntoView({ block: 'center' }),
              )
            }}
          >
            <ArrowUpRight size={17} />
          </button>
        }
      >
        <div className="reservoir-row">
          <div>
            <div className="stored">
              <AnimatedValue value={fmt(first.storage, 1)} /> <small>/ {capacity} ML</small>
            </div>
            <div className="net-change">
              <DeltaIcon size={14} />
              {fmt(Math.abs(delta))} ML on day 1
            </div>
          </div>
          <WaterLevel volume={first.storage} />
        </div>
        <div className="storage-rates">
          <span>
            Inflow <b>{fmt(first.inflow, 1)} MLD</b>
          </span>
          <span>
            Release <b>{fmt(first.draw, 1)} MLD</b>
          </span>
        </div>
      </Panel>
      <Panel
        title="Recommended actions"
        className="action-panel"
        action={
          <button
            className={'incident-count' + (count ? ' has-alerts' : '')}
            aria-label="View incidents"
            onClick={go ? () => go('incidents') : undefined}
          >
            {count} open
          </button>
        }
      >
        <div className="action-item" key={action.title}>
          <div className={'action-icon ' + action.tone}>
            {action.tone === 'healthy' ? <CheckCircle2 size={18} /> : <TriangleAlert size={18} />}
          </div>
          <div>
            <strong>{action.title}</strong>
            <p>{action.reason}</p>
          </div>
        </div>
        <div className="action-footer">
          <button
            className="link-button"
            onClick={() =>
              action.route === 'climate'
                ? openLab()
                : go(action.route, action.zone ? { id: action.zone, pipe: true } : undefined)
            }
          >
            {action.action}
            <ArrowRight size={14} />
          </button>
          {actions.length > 1 && (
            <div className="action-pager">
              {actions.map((a, i) => (
                <button
                  className={i === index ? 'current' : ''}
                  key={a.title}
                  aria-label={'Show action ' + (i + 1) + ' · ' + a.title}
                  aria-pressed={i === index}
                  onClick={() => setCurrent(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      </Panel>
    </div>
  )
}
export function ZoneTable({
  allocation,
  onSelect,
}: {
  allocation: Allocation
  onSelect: (s: Selection) => void
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Distribution zone</th>
            <th>Category</th>
            <th>Demand (MLD)</th>
            <th>Delivered (MLD)</th>
            <th>Coverage</th>
            <th>Condition</th>
          </tr>
        </thead>
        <tbody>
          {allocation.rows.map((r, i) => (
            <tr key={r.id}>
              <td>
                <button className="zone-link" onClick={() => onSelect({ id: r.id, pipe: false })}>
                  <span>{zoneCode(r.id)}</span>
                  {zones[i].name}
                </button>
              </td>
              <td>{r.category}</td>
              <td>{fmt(r.demand)}</td>
              <td>{fmt(r.delivered)}</td>
              <td>
                <div className="zone-progress">
                  <progress max={1} value={r.coverage} aria-label={zones[i].name + ' coverage'} />
                  {pct(r.coverage)}
                </div>
              </td>
              <td>
                <span className={'badge ' + status(r.coverage).toLowerCase()}>{status(r.coverage)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function Distribution({ allocation }: { allocation: Allocation }) {
  const values = categories.map((c) =>
    sum(allocation.rows.filter((r) => r.category === c).map((r) => r.delivered)),
  )
  let start = 0
  const stops = values.flatMap((v, i) => {
    const end = start + (allocation.delivered ? (v / allocation.delivered) * 100 : 0)
    const stop = [colors[i] + ' ' + start + '%', colors[i] + ' ' + end + '%']
    start = end
    return stop
  })
  return (
    <Panel title="Distribution by consumer" sub="Delivered share by consumer category">
      <div className="distribution">
        <div
          className="donut"
          style={{ background: allocation.delivered ? 'conic-gradient(' + stops.join(',') + ')' : '#e0e7ef' }}
        >
          <div>
            <strong>{fmt(allocation.delivered, 1)}</strong>
            <span>MLD delivered</span>
          </div>
        </div>
        <div className="distribution-key">
          {categories.map((c, i) => (
            <div key={c}>
              <span>
                <i style={{ background: colors[i] }} />
                {c}
              </span>
              <strong>{fmt(values[i], 1)}</strong>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  )
}
export function DemandSupply({ run }: { run: Run }) {
  const forecast = run.daily.slice(0, 7)
  const days = Array.from({ length: 7 }, (_, i) => shortDate(dateAt(365 + i)))
  return (
    <Panel title="Demand vs. supply" sub="Next seven simulated days">
      <Plot
        unit="MLD"
        labels={days}
        series={[
          { name: 'Forecast demand', values: forecast.map((r) => r.demand) },
          { name: 'Gross available', values: forecast.map((r) => r.gross) },
          {
            name: 'Delivered',
            values: run.daily.slice(0, 7).map((r) => r.delivered),
            color: 'var(--reference, #4e6583)',
            dashed: true,
          },
        ]}
      />
    </Panel>
  )
}
export function ForecastView({ model, scenario }: { model: Model; scenario: Scenario }) {
  const [category, setCategory] = useState<Category | 'All'>('All')
  const ids = zones.flatMap((z, i) => (category === 'All' || z.category === category ? [i] : []))
  const forecast = model.forecast(scenario)
  const days = Array.from({ length: 7 }, (_, i) => shortDate(dateAt(365 + i)))
  const held = Array.from({ length: 21 }, (_, i) => -21 + i)
  const fields = ['mae', 'rmse', 'mape'] as const
  return (
    <>
      <div className="metrics three">
        <Metric
          label="Next-day demand"
          value={fmt(sum(ids.map((i) => forecast[i][0])))}
          unit="MLD"
          note="Selected consumer groups"
          icon={Droplet}
        />
        <Metric
          label="Seven-day average"
          value={fmt(sum(ids.map((i) => mean(forecast[i]))))}
          unit="MLD"
          note="Recursive daily forecast"
          icon={Activity}
        />
        <Metric
          label="Selected model"
          value={model.useModel ? 'Ridge' : 'Weekly'}
          note={'Held-out MAE ' + fmt(Math.min(model.model.mae, model.baseline.mae), 3) + ' MLD per zone'}
          icon={Gauge}
        />
      </div>
      <div className="two">
        <Panel
          title="Seven-day demand forecast"
          sub="Scenario weather and lagged daily demand"
          action={
            <select
              aria-label="Consumer category"
              value={category}
              onChange={(e) => setCategory(e.target.value as Category | 'All')}
            >
              <option>All</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          }
        >
          <Plot
            labels={days}
            unit="MLD"
            series={[
              { name: 'Predicted demand', values: days.map((_, d) => sum(ids.map((i) => forecast[i][d]))) },
            ]}
          />
        </Panel>
        <Panel title="Held-out validation" sub="Final 21 days of the 73-day evaluation window">
          <Plot
            labels={held.map((i) => shortDate(model.models[0].held.at(i)!.date))}
            unit="MLD"
            series={[
              {
                name: 'Observed synthetic',
                values: held.map((d) => sum(ids.map((i) => model.models[i].held.at(d)!.actual))),
              },
              {
                name: 'Ridge prediction',
                values: held.map((d) => sum(ids.map((i) => model.models[i].held.at(d)!.predicted))),
              },
              {
                name: 'Weekly baseline',
                values: held.map((d) => sum(ids.map((i) => model.models[i].held.at(d)!.baseline))),
                dashed: true,
              },
            ]}
          />
        </Panel>
      </div>
      <div className="two">
        <Panel title="Forecast by zone" sub="Next day and seven-day daily average">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Zone</th>
                  <th>Next day (MLD)</th>
                  <th>7-day avg. (MLD)</th>
                </tr>
              </thead>
              <tbody>
                {ids.map((i) => (
                  <tr key={i}>
                    <td>{zones[i].name}</td>
                    <td>{fmt(forecast[i][0])}</td>
                    <td>{fmt(mean(forecast[i]))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Model performance" sub="All zones · chronological 80/20 holdout · one-step predictions">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>Ridge regression</th>
                  <th>Weekly baseline</th>
                </tr>
              </thead>
              <tbody>
                {fields.map((f) => (
                  <tr key={f}>
                    <th>
                      {f.toUpperCase()} ({f === 'mape' ? '%' : 'MLD'})
                    </th>
                    <td>{fmt(model.model[f], 3)}</td>
                    <td>{fmt(model.baseline[f], 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel-body">
            <details open>
              <summary>Weather and model assumptions</summary>
              <p>
                Temperature +{scenario.heat} °C, rainfall deficit {scenario.rain}%, and demand growth{' '}
                {scenario.growth}%. The model uses synthetic seasonal weather and observed demand lags in
                validation. The seven-day forecast feeds earlier predictions into later lags. Scores measure
                fit to simulated data.
              </p>
            </details>
          </div>
        </Panel>
      </div>
    </>
  )
}
export function Comparison({
  baseline,
  optimised,
  chartOnly = false,
}: {
  baseline: Allocation
  optimised: Allocation
  chartOnly?: boolean
}) {
  return (
    <Panel
      title="Allocation by distribution zone"
      sub="Proportional baseline versus priority and fairness policy"
    >
      <div className="compare-bars">
        <div className="chartkey">
          <span>
            <i style={{ borderColor: '#a5b9d0' }} />
            Proportional
          </span>
          <span>
            <i style={{ borderColor: colors[0] }} />
            Optimised
          </span>
          <small>Percent of required demand</small>
        </div>
        {zones.map((z, i) => (
          <div className="bar-row" key={z.id}>
            <span>{z.name}</span>
            <div>
              <i style={{ width: pct(baseline.rows[i].coverage), background: '#a5b9d0' }} />
              <i style={{ width: pct(optimised.rows[i].coverage), background: colors[0] }} />
            </div>
            <strong>{signed((optimised.rows[i].coverage - baseline.rows[i].coverage) * 100, 1)} pp</strong>
          </div>
        ))}
      </div>
      {!chartOnly && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Zone</th>
                <th>Demand</th>
                <th>Baseline</th>
                <th>Optimised</th>
                <th>Before</th>
                <th>After</th>
                <th>Change (MLD)</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z, i) => {
                const a = baseline.rows[i],
                  b = optimised.rows[i]
                return (
                  <tr key={z.id}>
                    <td>{z.name}</td>
                    <td>{fmt(b.demand)}</td>
                    <td>{fmt(a.delivered)}</td>
                    <td>{fmt(b.delivered)}</td>
                    <td>{pct(a.coverage)}</td>
                    <td>{pct(b.coverage)}</td>
                    <td>{signed(b.delivered - a.delivered)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}
export function AllocationView({
  baseline,
  optimised,
  run,
  demo,
  apply,
  update,
}: {
  baseline: Allocation
  optimised: Allocation
  run: Run
  demo: Demo
  apply: () => void
  update: (s: Scenario) => void
}) {
  const a = run.first
  return (
    <>
      <div className="metrics four">
        <Metric
          label="Gross available"
          value={fmt(a.gross)}
          unit="MLD"
          note={fmt(a.unused) + ' MLD unused'}
          icon={Droplet}
        />
        <Metric
          label="Delivered supply"
          value={fmt(a.delivered)}
          unit="MLD"
          note={fmt(a.shortage) + ' MLD unmet · ' + fmt(a.loss) + ' MLD lost'}
          icon={Waves}
        />
        <Metric
          label="Essential coverage"
          value={pct(a.essential)}
          note={signed((optimised.essential - baseline.essential) * 100, 1) + ' pp optimised vs. baseline'}
          icon={ShieldCheck}
        />
        <Metric
          label="Residential coverage"
          value={pct(a.residential)}
          note={pct(a.worst) + ' in worst-served residential zone'}
          icon={Gauge}
        />
      </div>
      <Panel
        title="Distribution policy"
        sub={demo.optimised ? 'Optimised allocation is active' : 'Proportional allocation is active'}
        action={
          <button className="button primary" onClick={apply}>
            <Activity size={16} />
            {demo.optimised ? 'Use Proportional Allocation' : 'Optimise Distribution'}
          </button>
        }
      >
        <div className="policy-controls">
          <Slider field="floor" s={demo.scenario} set={update} label="Residential minimum service" unit="%" />
          <Slider field="industry" s={demo.scenario} set={update} label="Industrial priority" unit="/ 5" />
        </div>
      </Panel>
      <Comparison baseline={baseline} optimised={optimised} />
      <Panel title="Why this allocation?">
        <div className="panel-body prose">
          <p>
            For every zone the engine caps delivered water at demand and capacity. Each delivered litre costs
            1 ÷ (1 − loss rate) litres at the source. The policy funds essential demand first, then raises
            residential coverage toward {demo.scenario.floor}%, before filling other policy targets and
            distributing any remainder.
          </p>
          <p>
            Under the optimised plan {fmt(optimised.shortage)} MLD of {fmt(optimised.demand)} MLD demand
            remains unmet. The residential target gap is {fmt(optimised.floorGap)} MLD. The comparison table
            shows which zones gain or give up water.
          </p>
        </div>
      </Panel>
    </>
  )
}
const sliderLabels: Partial<Record<ScenarioKey, [string, string]>> = {
  heat: ['Temperature change', '°C'],
  rain: ['Rainfall deficit', '%'],
  cut: ['Source availability reduction', '%'],
  extra: ['Additional distribution loss', ' pp'],
  growth: ['Demand growth', '%'],
  storage: ['Starting reservoir storage', '%'],
  days: ['Simulation duration', ' days'],
  supply: ['Base source supply', ' MLD'],
  inflow: ['Reservoir inflow', ' MLD'],
  draw: ['Reservoir release limit', ' MLD'],
}
export function Slider({
  field,
  s,
  set,
  label,
  unit,
}: {
  field: ScenarioKey
  s: Scenario
  set: (s: Scenario) => void
  label?: string
  unit?: string
}) {
  const [min, max] = ranges[field]
  const [caption, suffix] = sliderLabels[field] ?? [field, '']
  return (
    <label className="slider">
      <span>
        {label ?? caption}
        <strong>
          {s[field]}
          {unit ?? suffix}
        </strong>
      </span>
      <input
        style={{
          background:
            'linear-gradient(to right, var(--blue) ' +
            ((s[field] - min) / (max - min)) * 100 +
            '%, var(--track, #dee7f1) 0%)',
        }}
        aria-label={label ?? caption}
        type="range"
        min={min}
        max={max}
        step={['inflow', 'draw', 'supply', 'emergency'].includes(field) ? 0.1 : 1}
        value={s[field]}
        onChange={(e) => set({ ...s, [field]: Number(e.target.value) })}
      />
    </label>
  )
}
export function ScenarioControls({
  draft,
  set,
  run,
  reset,
  compare,
  optimise,
  pending,
}: {
  pending: boolean
  draft: Scenario
  set: (s: Scenario) => void
  run: () => void
  reset: () => void
  compare: () => void
  optimise: () => void
}) {
  const custom = (s: Scenario) => set({ ...s, name: 'Custom Scenario' })
  return (
    <Panel
      title="Scenario controls"
      sub={pending ? 'Changes pending · run to apply' : 'Applied to the network'}
    >
      <div className="panel-body controls-body">
        <label className="field">
          Scenario preset
          <select
            value={draft.name}
            onChange={(e) =>
              set(
                e.target.value === 'Custom Scenario'
                  ? { ...draft, name: e.target.value }
                  : { ...(presets.find((p) => p.name === e.target.value) ?? normal) },
              )
            }
          >
            {presets.map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
          </select>
        </label>
        {(['heat', 'rain', 'cut', 'extra', 'growth', 'storage', 'days'] as const).map((field) => (
          <Slider key={field} field={field} s={draft} set={custom} />
        ))}
        <details>
          <summary>Source and storage settings</summary>
          {(['supply', 'inflow', 'draw'] as const).map((field) => (
            <Slider key={field} field={field} s={draft} set={custom} />
          ))}
        </details>
        <button className="button primary" onClick={run}>
          <CloudSun size={16} />
          Run Scenario
        </button>
        <button className="button" onClick={optimise}>
          Optimise Allocation
        </button>
        <div className="row">
          <button className="link-button" onClick={compare}>
            Compare Results
          </button>
          <button className="link-button" onClick={reset}>
            Reset Scenario
          </button>
        </div>
      </div>
    </Panel>
  )
}
export function Interventions({
  demo,
  run,
  crisis,
  update,
  openIncidents,
}: {
  demo: Demo
  run: Run
  crisis: Run
  update: (s: Scenario) => void
  openIncidents: () => void
}) {
  const s = demo.scenario
  const policy = demo.optimised ? 'Optimised' : 'Proportional'
  const recovery = sum(
    crisis.first.rows.map((r, i) => r.withdrawal * Math.max(0, r.loss - run.first.rows[i].loss)),
  )
  return (
    <Panel title="What if we act now?" sub={policy + ' plan · changes below take effect immediately'}>
      <div className="intervention-grid panel-body" id="intervention-lab">
        <div>
          {demo.leaks.length ? (
            <label className="check-field">
              <input
                type="checkbox"
                checked={s.repair}
                onChange={(e) => update({ ...s, repair: e.target.checked })}
              />
              Model repair of injected pipeline leaks
            </label>
          ) : (
            <button className="link-button" onClick={openIncidents}>
              Inject a flow anomaly to test repair <ArrowRight size={14} />
            </button>
          )}
          <Slider field="conserve" s={s} set={update} label="Non-essential conservation" unit="%" />
          <Slider field="emergency" s={s} set={update} label="Emergency source supply" unit=" MLD" />
        </div>
        <dl className="facts">
          <div>
            <dt>Loss reduction at original flow</dt>
            <dd>{fmt(recovery)} MLD</dd>
          </div>
          <div>
            <dt>Demand reduced</dt>
            <dd>{fmt(crisis.first.demand - run.first.demand)} MLD</dd>
          </div>
          <div>
            <dt>Emergency source volume</dt>
            <dd>{fmt(s.emergency)} MLD</dd>
          </div>
          <div>
            <dt>Remaining shortage</dt>
            <dd>{fmt(run.first.shortage)} MLD</dd>
          </div>
          <div>
            <dt>Essential / residential coverage change</dt>
            <dd>
              {signed((run.first.essential - crisis.first.essential) * 100, 1)} /{' '}
              {signed((run.first.residential - crisis.first.residential) * 100, 1)} pp
            </dd>
          </div>
          <div>
            <dt>Depletion vs. no intervention</dt>
            <dd>
              {crisis.depletion ? 'Day ' + crisis.depletion : 'Beyond horizon'} →{' '}
              {run.depletion ? 'Day ' + run.depletion : 'Beyond horizon'}
            </dd>
          </div>
        </dl>
      </div>
    </Panel>
  )
}
export function ClimateResults({
  run,
  crisis,
  reference,
  optimised,
}: {
  run: Run
  crisis: Run
  reference: Run
  optimised: Run
}) {
  const index = run.daily.map((_, i) => 'D' + (i + 1))
  return (
    <div className="two" id="scenario-comparison">
      <Panel
        title="Reservoir storage trajectory"
        sub={
          'Opening storage ' + fmt(run.start, 1) + ' ML · daily inflow ' + fmt(run.first.inflow, 1) + ' MLD'
        }
      >
        <Plot
          labels={['Start', ...index]}
          unit="ML"
          max={capacity}
          series={[
            {
              name: 'Normal',
              values: [
                reference.start,
                ...index.map((_, i) => reference.daily[i]?.storage ?? reference.daily.at(-1)!.storage),
              ],
              color: 'var(--healthy, #16865c)',
            },
            {
              name: 'Optimised intervention',
              values: [optimised.start, ...optimised.daily.map((r) => r.storage)],
              color: 'var(--blue)',
            },
            {
              name: 'Crisis baseline',
              values: [crisis.start, ...crisis.daily.map((r) => r.storage)],
              color: 'var(--gold, #cc810b)',
              dashed: true,
            },
          ]}
        />
        <p className="panel-note">
          {run.depletion
            ? 'Active plan first reaches empty storage on day ' + run.depletion + '.'
            : 'Active plan does not deplete storage within the simulated period.'}
        </p>
      </Panel>
      <Panel title="Scenario comparison" sub="First-day results across the three strategies">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Normal</th>
                <th>Crisis</th>
                <th>Optimised</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Available (MLD)', 'gross'],
                  ['Demand (MLD)', 'demand'],
                  ['Shortage (MLD)', 'shortage'],
                  ['Loss (MLD)', 'loss'],
                  ['Essential coverage', 'essential'],
                  ['Residential coverage', 'residential'],
                ] as const
              ).map(([label, key]) => (
                <tr key={key}>
                  <th>{label}</th>
                  {[reference, crisis, optimised].map((r, i) => (
                    <td key={i}>
                      {key === 'essential' || key === 'residential' ? pct(r.first[key]) : fmt(r.first[key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
export function Telemetry({ readings }: { readings: Reading[] }) {
  const data = readings.slice(-18)
  return (
    <Plot
      labels={data.map((r) => r.timestamp.slice(11, 16))}
      unit="L/s"
      series={[
        { name: 'Inlet', values: data.map((r) => r.inletLps) },
        { name: 'Outlet', values: data.map((r) => r.outletLps) },
        { name: 'Expected inlet', values: data.map((r) => r.expectedLps), dashed: true },
      ]}
    />
  )
}
export function Inspection({
  selection,
  demo,
  run,
  onDetails,
  onRepair,
  close,
}: {
  selection: Selection
  demo: Demo
  run: Run
  onDetails?: () => void
  onRepair?: (id: number) => void
  close?: () => void
}) {
  const z = zones[selection.id - 1],
    r = run.first.rows[selection.id - 1]
  const incidents = demo.incidents.filter((i) => i.zone === z.id && i.status !== 'Resolved')
  const displayName = selection.pipe ? 'Pipeline P-' + zoneCode(z.id) : z.name
  const facts = selection.pipe
    ? [
        ['Mean inlet flow', fmt(mldToLps(r.withdrawal), 1) + ' L/s'],
        ['Mean outlet flow', fmt(mldToLps(r.delivered), 1) + ' L/s'],
        ['Expected loss', fmt(r.withdrawal * z.loss) + ' MLD'],
        ['Estimated excess loss', fmt(r.withdrawal * Math.max(0, r.loss - z.loss)) + ' MLD'],
      ]
    : [
        ['Consumer category', z.category],
        [
          'Illustrative ' + (z.category === 'Residential' ? 'population' : 'connections'),
          z.population.toLocaleString('en-IN'),
        ],
        ['Delivered supply', fmt(r.delivered) + ' MLD'],
        ['Forecast demand', fmt(r.demand) + ' MLD'],
        ['Demand coverage', pct(r.coverage)],
        ['Estimated loss', fmt(r.lost) + ' MLD'],
        ['Estimated pressure', fmt(3.2 * r.coverage, 1) + ' bar'],
      ]
  const condition = incidents.length
    ? 'Inspection needed'
    : selection.pipe && r.loss > z.loss + 0.045
      ? 'Elevated loss'
      : status(r.coverage)
  return (
    <Panel
      className="inspection-panel"
      title={displayName}
      sub={(selection.pipe ? z.name : zoneCode(z.id)) + ' · Demonstration segment'}
      action={
        close && (
          <button className="icon-button" aria-label="Close inspection" onClick={close}>
            <X size={17} />
          </button>
        )
      }
    >
      <div className="panel-body inspection">
        <span className={'badge ' + (condition === status(r.coverage) ? condition.toLowerCase() : 'warning')}>
          {condition}
        </span>
        <dl className="facts">
          {facts.map(([a, b]) => (
            <div key={a}>
              <dt>{a}</dt>
              <dd>{b}</dd>
            </div>
          ))}
        </dl>
        <p>
          {incidents.length
            ? incidents.map((i) => i.id + ' ' + i.type).join(', ') + '. Inspection recommended.'
            : r.loss > z.loss + 0.045
              ? 'Elevated estimated loss. Review metered flow.'
              : 'Monitor flow against the simulated reference.'}
        </p>
        <Telemetry readings={demo.telemetry[z.id - 1]} />
        <div className="row">
          {onRepair && demo.leaks.includes(z.id) && !demo.scenario.repair && (
            <button className="button small" onClick={() => onRepair(z.id)}>
              Simulate Repair
            </button>
          )}
          {onDetails && (
            <button className="link-button" onClick={onDetails}>
              View detailed analysis <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </Panel>
  )
}
