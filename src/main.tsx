import { useEffect, useMemo, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  PanelLeft,
  Radio,
  Clock3,
  Download,
  CloudSun,
  Droplets,
  FileText,
  FlaskConical,
  LayoutDashboard,
  MapPin,
  Menu,
  MonitorPlay,
  Network,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import './network.css'
import './cinema.css'
import { DisplayControls, DisplayProvider, useMotion } from './Display'
import { Panel, fmt, pct } from './visuals'
import { NetworkMap } from './network'
import { Presentation } from './Presentation'
import type { Selection } from './network'
import { normal, simulate, train, zones, zoneCode } from './model'
import type { Scenario } from './model'
import { advance, initial, inject, repair, restoreDemo } from './operations'
import type { Demo, IncidentStatus } from './operations'
import {
  Actions,
  AllocationView,
  ClimateResults,
  DemandSupply,
  Distribution,
  ForecastView,
  Heading,
  Inspection,
  Interventions,
  Metric,
  OverviewMetrics,
  ScenarioControls,
  Telemetry,
  ZoneTable,
} from './views'
import { disclosure, exportReport } from './reports'
import { ReportView } from './ReportView'

const routes = [
  ['overview', 'Overview', LayoutDashboard],
  ['network', 'Water Network', Network],
  ['forecast', 'Demand Forecast', Activity],
  ['allocation', 'Smart Allocation', Droplets],
  ['climate', 'Climate Simulator', CloudSun],
  ['incidents', 'Incidents', TriangleAlert],
  ['reports', 'Reports', FileText],
  ['settings', 'Data & Settings', Settings2],
  ['methodology', 'Methodology', BookOpen],
] as const
const descriptions = {
  overview: ['Water Intelligence Overview', 'Butibori Nagar Parishad · Municipal water planning'],
  network: ['Water Network', 'Flow monitoring and inspection across eight demonstration zones'],
  forecast: ['Demand Forecast', 'Next-day and seven-day demand under the current scenario'],
  allocation: ['Smart Allocation', 'Compare proportional distribution with a priority and fairness policy'],
  climate: ['Climate Simulator', 'Test the effect of heat, source cuts and storage limits on water service'],
  incidents: ['Incidents', 'Investigate sustained flow deviations in the simulated network'],
  reports: ['Planning Report', 'Export the current scenario and its supporting evidence'],
  settings: ['Data & Settings', 'Configure the deterministic demonstration and simulated metering'],
  methodology: ['Methodology', 'Data provenance, modelling assumptions and deployment requirements'],
}
type Route = keyof typeof descriptions
const getRoute = (): Route => {
  const hash = location.hash.slice(1)
  return routes.some(([key]) => key === hash) ? (hash as Route) : 'overview'
}
const storageKey = 'aqua-sentinel-demo-v1'
function restore(): Demo {
  try {
    return restoreDemo(localStorage.getItem(storageKey))
  } catch {
    return initial()
  }
}
const method = [
  [
    'Project objective',
    'PS 1.2 asks for flow monitoring and demand forecasting to optimise allocation in Butibori Nagar Parishad. The prototype connects these decisions in a repeatable simulation.',
  ],
  [
    'Simulated network',
    'One intake, a treatment plant, two illustrative reservoirs and eight service zones. Reservoirs are modelled as an aggregated 36 ML store. Pipes and points on the map are illustrative.',
  ],
  [
    'Data sources',
    '365 daily records per zone and 24 initial hourly readings per zone are generated from the chosen seed. The geographic view uses OpenStreetMap only for orientation.',
  ],
  [
    'Forecasting model',
    'A regularised linear model per zone learns temperature, rainfall, humidity, season, month, weekend and lag features. The first 292 days train the evaluation model, with lags drawn solely from prior days. The final 73 days are held out. The comparison uses same-day-last-week predictions and chooses the lower MAE. If the weekly baseline wins, its scenario forecast is adjusted by the fitted model’s weather delta.',
  ],
  [
    'Allocation algorithm',
    'The proportional strategy raises capped zone targets together. The priority policy first raises essential service, then the residential service floor, then common and category-specific targets, and finally full demand. Each stage prorates unmet goals by gross water cost if supply runs out.',
  ],
  [
    'Water balance',
    'Delivered + distribution loss = withdrawal. Gross source plus opening storage and reservoir inflow equals withdrawal plus closing storage, reservoir overflow and unused source. The daily reserve release is limited by pool volume and the release setting.',
  ],
  [
    'Anomaly detection',
    'For each simplified pipe, inlet minus outlet is the loss because intermediate authorised offtake and local storage change are zero. Three consecutive deviations above the median reference rate plus max(4.5 percentage points, 6 × median absolute deviation) raise an incident.',
  ],
  [
    'Climate assumptions',
    'Heat and rainfall alter forecast inputs. Source cuts, reservoir inflow and storage are independently controlled. El Niño is a climate risk context. Scenario settings are illustrative stress tests.',
  ],
  [
    'Prototype limitations',
    'Synthetic measurements and synthetic model evaluation. No pressure hydraulics, pipe topology records, official operating priorities, live weather, or connected meters. Simulated pressure is a coverage-based indicator.',
  ],
  [
    'Deployment roadmap',
    'Obtain municipal approval and verified GIS, historical demand and water balance records. Calibrate inlet and outlet meters, validate by zone, review service policies with engineers, then pilot ingestion and track model drift.',
  ],
]
function App() {
  const motion = useMotion()
  const [route, setRoute] = useState<Route>(getRoute)
  const [demo, setDemo] = useState<Demo>(restore)
  const [draft, setDraft] = useState<Scenario>(demo.scenario)
  const [running, setRunning] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [injectZone, setInjectZone] = useState(4)
  const [meter, setMeter] = useState(4)
  const [notice, setMessage] = useState('')
  const [updated, setUpdated] = useState(new Date())
  const [resetDialog, setResetDialog] = useState(false)
  const [showLocation, setShowLocation] = useState(false)
  const resetBox = useRef<HTMLDialogElement>(null)
  const [presenting, setPresenting] = useState(false)
  const previousScroll = useRef(0)
  const [pendingSeed, setPendingSeed] = useState<number | null>(null)
  const [noticeVersion, setNoticeVersion] = useState(0)
  function setNotice(message: string) {
    setMessage(message)
    setNoticeVersion((v) => v + 1)
  }
  const [incidentId, setIncidentId] = useState('')
  const [seedInput, setSeedInput] = useState(String(demo.seed))
  const [filter, setFilter] = useState({ zone: 'All', severity: 'All', status: 'All', type: 'All' })
  const model = useMemo(() => train(demo.seed), [demo.seed])
  const base = useMemo(
    () => simulate(model, demo.scenario, false, demo.leaks),
    [model, demo.scenario, demo.leaks],
  )
  const best = useMemo(
    () => simulate(model, demo.scenario, true, demo.leaks),
    [model, demo.scenario, demo.leaks],
  )
  const run = demo.optimised ? best : base
  const overviewRun = useMemo(
    () =>
      demo.scenario.days >= 7
        ? run
        : simulate(model, { ...demo.scenario, days: 7 }, demo.optimised, demo.leaks),
    [run, model, demo.scenario, demo.optimised, demo.leaks],
  )
  const crisis = useMemo(
    () => simulate(model, { ...demo.scenario, repair: false, conserve: 0, emergency: 0 }, false, demo.leaks),
    [model, demo.scenario, demo.leaks],
  )
  const reference = useMemo(
    () => simulate(model, { ...normal, days: demo.scenario.days }, false),
    [model, demo.scenario.days],
  )
  const active = demo.incidents.filter((i) => i.status !== 'Resolved')
  const chartMeter = selection?.id ?? meter
  const incident = demo.incidents.find((i) => i.id === incidentId)
  const residualLoss = incident ? run.first.rows[incident.zone - 1].loss - zones[incident.zone - 1].loss : 0
  const [title, sub] = descriptions[route]

  useEffect(() => {
    if (resetDialog) resetBox.current?.showModal()
  }, [resetDialog])
  useEffect(() => {
    if (!showLocation) return
    const dismiss = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.location-wrap')) setShowLocation(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [showLocation])
  useEffect(() => {
    const onHash = () => {
      setRoute(getRoute())
      setSelection(null)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(demo))
    } catch {
      /* In-memory simulation stays available. */
    }
    setUpdated(new Date())
  }, [demo])
  useEffect(() => {
    if (!running || presenting || resetDialog) return
    const timer = window.setInterval(() => setDemo((current) => advance(current, run)), 4000 / speed)
    return () => window.clearInterval(timer)
  }, [running, run, speed, presenting, resetDialog])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4200)
    return () => window.clearTimeout(timer)
  }, [notice, noticeVersion])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !presenting && !document.querySelector('.map-expanded')) {
        if (!resetDialog) setSelection(null)
        setResetDialog(false)
        setShowLocation(false)
        setMobileNav(false)
        setPendingSeed(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [presenting, resetDialog])
  function go(page: string, select?: Selection) {
    const next = page as Route
    if (next !== route) {
      history.pushState(null, '', '#' + next)
      setRoute(next)
      window.scrollTo(0, 0)
    }
    setSelection(select ?? null)
    if (select && window.innerWidth < 1000)
      requestAnimationFrame(() =>
        document.querySelector('.inspection-panel')?.scrollIntoView({ block: 'nearest' }),
      )
    setMobileNav(false)
    setShowLocation(false)
  }
  const update = (scenario: Scenario) => {
    setDraft((previous) => ({
      ...previous,
      floor: scenario.floor,
      industry: scenario.industry,
      repair: scenario.repair,
      conserve: scenario.conserve,
      emergency: scenario.emergency,
    }))
    setDemo((d) => ({ ...d, scenario }))
  }
  function applyScenario(scenario: Scenario, optimised: boolean) {
    setDraft(scenario)
    setDemo((d) => advance({ ...d, scenario, optimised }, simulate(model, scenario, optimised, d.leaks)))
    setNotice(optimised ? 'Priority and fairness allocation applied.' : scenario.name + ' applied.')
  }
  function reset(seed = 42) {
    const data = initial(seed)
    setDemo(data)
    setDraft(data.scenario)
    setRunning(true)
    setSpeed(1)
    setSeedInput(String(seed))
    setInjectZone(4)
    setMeter(4)
    setSelection(null)
    setIncidentId('')
    setFilter({ zone: 'All', severity: 'All', status: 'All', type: 'All' })
    setResetDialog(false)
    setNotice('Demonstration reset.')
    setPendingSeed(null)
    go('overview')
  }
  function togglePolicy() {
    setDemo((d) => ({ ...d, optimised: !d.optimised }))
    setNotice(
      demo.optimised ? 'Proportional allocation applied.' : 'Priority and fairness allocation applied.',
    )
  }
  function injectLoss() {
    if (demo.scenario.repair && demo.leaks.length) {
      setNotice('Turn off the repair preview in the intervention lab before injecting another anomaly.')
      return
    }
    if (demo.leaks.includes(injectZone)) {
      setNotice('An anomaly is already active on this pipe.')
      return
    }
    if (run.first.rows[injectZone - 1].withdrawal < 0.001) {
      setNotice('This pipe has no flow. Select a zone receiving water.')
      return
    }
    const next = inject(demo, injectZone, model)
    setDemo(next)
    setMeter(injectZone)
    setDraft((s) => ({ ...s, repair: false }))
    setSelection(null)
    setFilter({ zone: 'All', severity: 'All', status: 'All', type: 'All' })
    setNotice(
      next.incidents.length > demo.incidents.length
        ? 'Sustained abnormal flow detected. Incident opened.'
        : 'Three samples added. Check the meter flow and incident status.',
    )
  }
  function repairLoss(id: number) {
    const result = repair(demo, id, model)
    setDemo(result.state)
    if (!result.state.leaks.length) setDraft((s) => ({ ...s, repair: false }))
    setNotice(fmt(result.recovered) + ' MLD recovered at the pre-repair flow.')
  }
  function changeStatus(id: string, status: IncidentStatus) {
    setDemo((d) => ({ ...d, incidents: d.incidents.map((i) => (i.id === id ? { ...i, status } : i)) }))
    setNotice('Incident marked ' + status.toLowerCase() + '.')
  }
  function enterPresentation() {
    previousScroll.current = window.scrollY
    setNotice('')
    setPresenting(true)
    window.scrollTo(0, 0)
  }
  function exitPresentation() {
    setPresenting(false)
    requestAnimationFrame(() => window.scrollTo(0, previousScroll.current))
  }
  async function download(format: 'csv' | 'pdf') {
    try {
      await exportReport(format, demo, run, base.first, best.first, model)
      setNotice(format.toUpperCase() + ' report generated.')
    } catch {
      setNotice('Report export failed. Try the print option.')
    }
  }
  if (presenting) return <Presentation close={exitPresentation} />
  const pending = JSON.stringify(demo.scenario) !== JSON.stringify(draft)
  const filteredIncidents = demo.incidents.filter((i) =>
    (Object.entries(filter) as [keyof typeof filter, string][]).every(
      ([key, value]) => value === 'All' || (key === 'zone' ? zoneCode(i.zone) : i[key]) === value,
    ),
  )
  function inspect(value: Selection) {
    setSelection(value)
    if (window.innerWidth < 1000)
      requestAnimationFrame(() =>
        document.querySelector('.inspection-panel')?.scrollIntoView({ block: 'nearest' }),
      )
  }
  const network = (
    <NetworkMap allocation={run.first} selection={selection} onSelect={inspect} running={running} />
  )
  const telemetryControls = (
    <div className="row">
      <button className="button small" onClick={() => setRunning((v) => !v)}>
        {running ? <Pause size={15} /> : <Play size={15} />}{' '}
        {running ? 'Pause' : demo.tick ? 'Resume' : 'Start'}
      </button>
      <select aria-label="Simulation speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
        <option value={1}>1× speed</option>
        <option value={2}>2× speed</option>
        <option value={4}>4× speed</option>
      </select>
    </div>
  )
  const injector = (
    <div className="row">
      <select
        aria-label="Anomaly target"
        value={injectZone}
        onChange={(e) => setInjectZone(Number(e.target.value))}
      >
        {zones.map((z) => (
          <option key={z.id} value={z.id}>
            {zoneCode(z.id)} · {z.name}
          </option>
        ))}
      </select>
      <button className="button" onClick={injectLoss}>
        <TriangleAlert size={15} />
        Inject Flow Anomaly
      </button>
    </div>
  )
  const inspection = selection && (
    <Inspection
      selection={selection}
      demo={demo}
      run={run}
      onRepair={repairLoss}
      close={() => setSelection(null)}
      onDetails={route !== 'network' ? () => go('network', selection) : undefined}
    />
  )
  return (
    <div className={'app' + (collapsed ? ' collapsed' : '')}>
      <aside className={'sidebar' + (mobileNav ? ' mobile-open' : '')}>
        <div className="brand">
          <img src="./mark.svg" alt="" width="37" height="42" />
          <div>
            <strong>
              AQUA<span>SENTINEL</span>
            </strong>
            <small>Water intelligence</small>
          </div>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Workspace">
          {routes.slice(0, 7).map(([page, label, Icon]) => (
            <button
              key={page}
              title={label}
              aria-current={route === page ? 'page' : undefined}
              aria-label={label}
              className={route === page ? 'active' : ''}
              onClick={() => go(page)}
            >
              <Icon size={18} />
              <span>{label}</span>
              {page === 'incidents' && active.length > 0 && <b>{active.length}</b>}
            </button>
          ))}
        </nav>
        <div className="sim-control">
          <button
            aria-label={running ? 'Pause simulated telemetry' : 'Resume simulated telemetry'}
            title={running ? 'Pause simulation' : 'Resume simulation'}
            onClick={() => setRunning((v) => !v)}
          >
            <span className={running ? 'pulse-icon' : 'pulse-icon paused'}>
              <Radio size={17} />
            </span>
            <div>
              <strong>{running ? 'Simulation running' : 'Simulation paused'}</strong>
              <small>
                {demo.telemetry[0].at(-1)!.timestamp.slice(11, 16)} UTC · {speed}×
              </small>
            </div>
            {running ? <Pause size={13} /> : <Play size={13} />}
          </button>
        </div>
        <div className="sidebar-bottom">
          <div className="nav-label">RESOURCES</div>
          <nav aria-label="Resources">
            {routes.slice(7).map(([page, label, Icon]) => (
              <button
                key={page}
                title={label}
                aria-current={route === page ? 'page' : undefined}
                aria-label={label}
                className={route === page ? 'active' : ''}
                onClick={() => go(page)}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-footer">
            <FlaskConical size={17} />
            <div>
              <strong>Hackathon prototype</strong>
              <span>El Niño · PS 1.2</span>
            </div>
          </div>
        </div>
      </aside>
      {mobileNav && (
        <button className="mobile-shade" aria-label="Close navigation" onClick={() => setMobileNav(false)} />
      )}
      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-button mobile-toggle"
            aria-label="Open navigation"
            onClick={() => setMobileNav((v) => !v)}
          >
            <Menu size={20} />
          </button>
          <button
            className="bare-icon collapse-toggle"
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            onClick={() => setCollapsed((v) => !v)}
          >
            <PanelLeft size={19} />
          </button>
          <div className="location-wrap">
            <button
              className="location"
              aria-expanded={showLocation}
              onClick={() => setShowLocation((v) => !v)}
            >
              <MapPin size={16} />
              <span>
                Butibori<span className="region">, Maharashtra</span>
              </span>
              <ChevronDown size={14} />
            </button>
            {showLocation && (
              <div className="location-menu">
                <strong>Butibori Nagar Parishad</strong>
                <span>Nagpur district · Maharashtra</span>
                <button className="link-button" onClick={() => go('network')}>
                  Explore service zones <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
          <span className="data-badge">SIMULATED DATA</span>
          <div className="top-tools">
            <span className="updated" title="Wall-clock time of most recent update">
              <Clock3 size={14} />
              Updated{' '}
              {updated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
            <DisplayControls />
            <button
              className="bare-icon top-alerts"
              aria-label="Notifications"
              title="Notifications"
              onClick={() => go('incidents')}
            >
              <Bell size={18} />
              {active.length > 0 && <i />}
            </button>
            <button
              className="bare-icon"
              title="Reset demo"
              aria-label="Reset demo"
              onClick={() => setResetDialog(true)}
            >
              <RotateCcw size={17} />
            </button>
            <button
              className="button present-button"
              title="Presentation mode"
              aria-label="Presentation mode"
              onClick={enterPresentation}
            >
              <MonitorPlay size={17} />
              <span>Present</span>
            </button>
          </div>
        </header>
        <main key={route} className={'page page-' + route}>
          <Heading
            title={title}
            sub={sub}
            action={
              route === 'overview' ? (
                <button className="button primary" onClick={() => go('climate')}>
                  <CloudSun size={18} />
                  Run Climate Simulation
                  <ArrowRight className="run-arrow" size={16} />
                </button>
              ) : route === 'network' ? (
                telemetryControls
              ) : route === 'incidents' ? (
                injector
              ) : route === 'reports' ? (
                <div className="row">
                  <button className="button" onClick={() => window.print()}>
                    Print Report
                  </button>
                  <button className="button" onClick={() => download('csv')}>
                    Export CSV
                  </button>
                  <button className="button primary" onClick={() => download('pdf')}>
                    <Download size={15} />
                    Export PDF
                  </button>
                </div>
              ) : undefined
            }
          />
          {route === 'overview' && (
            <>
              <OverviewMetrics run={run} model={model} go={go} />
              <div className="overview-grid">
                {network}
                {inspection ?? <Actions demo={demo} run={run} go={go} />}
              </div>
              <div className="overview-grid">
                {<DemandSupply run={overviewRun} />}
                <Distribution allocation={run.first} />
              </div>
              <Panel title="Zone performance" sub="Current allocation across demonstration zones">
                <ZoneTable allocation={run.first} onSelect={(s) => go('network', s)} />
              </Panel>
            </>
          )}
          {route === 'network' && (
            <>
              <div className={selection ? 'overview-grid' : 'single-network'}>
                {network}
                {inspection}
              </div>
              <Panel
                title="Meter telemetry"
                sub={
                  (running ? 'Simulation running' : 'Simulation paused') +
                  ' · ' +
                  demo.telemetry[chartMeter - 1].at(-1)!.timestamp.slice(0, 16).replace('T', ' ') +
                  ' UTC simulation time'
                }
                action={
                  <select
                    aria-label="Telemetry zone"
                    value={chartMeter}
                    onChange={(e) => {
                      setMeter(Number(e.target.value))
                      setSelection(null)
                    }}
                  >
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {zoneCode(z.id)} · {z.name}
                      </option>
                    ))}
                  </select>
                }
              >
                <Telemetry readings={demo.telemetry[chartMeter - 1]} />
                <div className="panel-body row">
                  {injector}
                  {!selection && demo.leaks.includes(chartMeter) && !demo.scenario.repair && (
                    <button className="button" onClick={() => repairLoss(chartMeter)}>
                      Simulate Repair
                    </button>
                  )}
                </div>
              </Panel>
              <Panel title="Distribution zones">
                <ZoneTable
                  allocation={run.first}
                  onSelect={(s) => {
                    inspect(s)
                    if (window.innerWidth >= 1000) window.scrollTo(0, 0)
                  }}
                />
              </Panel>
            </>
          )}
          {route === 'forecast' && <ForecastView model={model} scenario={demo.scenario} />}
          {route === 'allocation' && (
            <AllocationView
              baseline={base.first}
              optimised={best.first}
              run={run}
              demo={demo}
              apply={togglePolicy}
              update={update}
            />
          )}

          {route === 'climate' && (
            <>
              <div className="climate-grid">
                <ScenarioControls
                  draft={draft}
                  set={setDraft}
                  pending={pending}
                  run={() => applyScenario(draft, false)}
                  reset={() => applyScenario({ ...normal }, false)}
                  compare={() =>
                    document
                      .getElementById('scenario-comparison')
                      ?.scrollIntoView({ behavior: motion ? 'smooth' : 'auto' })
                  }
                  optimise={() => applyScenario(draft, true)}
                />
                <div className="stack">
                  {network}
                  {inspection}
                  <div className="metrics two-metrics">
                    <Metric
                      label="Unmet demand"
                      value={fmt(run.first.shortage)}
                      unit="MLD"
                      note={demo.scenario.name}
                      icon={Droplets}
                    />
                    <Metric
                      label="Service coverage"
                      value={pct(run.first.coverage)}
                      note={pct(run.first.essential) + ' essential coverage'}
                      icon={ShieldCheck}
                    />
                  </div>
                </div>
                <Actions demo={demo} run={run} go={go} />
              </div>
              <ClimateResults run={run} crisis={crisis} reference={reference} optimised={best} />
              <Interventions
                openIncidents={() => go('incidents')}
                demo={demo}
                run={run}
                crisis={crisis}
                update={update}
              />
            </>
          )}
          {route === 'incidents' && (
            <>
              <Panel title="Incident register" sub={active.length + ' open · simulated events'}>
                <div className="panel-body row filters">
                  {(
                    [
                      ['severity', ['Critical', 'Warning']],
                      ['zone', zones.map((z) => zoneCode(z.id))],
                      ['status', ['Open', 'Acknowledged', 'Investigating', 'Resolved']],
                      ['type', ['Suspected leakage', 'Abnormal flow']],
                    ] as const
                  ).map(([key, options]) => (
                    <label className="field" key={key}>
                      {key}
                      <select
                        aria-label={'Filter by ' + key}
                        value={filter[key]}
                        onChange={(e) => {
                          setIncidentId('')
                          setFilter({ ...filter, [key]: e.target.value })
                        }}
                      >
                        <option>All</option>
                        {options.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Incident</th>
                        <th>Detected (UTC)</th>
                        <th>Zone</th>
                        <th>Type</th>
                        <th>Severity</th>
                        <th>Impact (MLD)</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredIncidents.map((i) => (
                        <tr key={i.id}>
                          <td>
                            <button
                              className="link-button"
                              onClick={() => {
                                setIncidentId(i.id)
                                requestAnimationFrame(() =>
                                  document
                                    .querySelector('.incident-detail')
                                    ?.scrollIntoView({ block: 'nearest' }),
                                )
                              }}
                            >
                              {i.id}
                            </button>
                          </td>
                          <td>{i.timestamp.slice(0, 16).replace('T', ' ')}</td>
                          <td>{zones[i.zone - 1].name}</td>
                          <td>{i.type}</td>
                          <td>
                            <span className={'badge ' + i.severity.toLowerCase()}>{i.severity}</span>
                          </td>
                          <td>{fmt(i.impact)}</td>
                          <td>{i.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!filteredIncidents.length && (
                  <div className="empty">
                    <CheckCircle2 size={24} />
                    <strong>
                      {demo.incidents.length ? 'No incidents match these filters' : 'No incidents recorded'}
                    </strong>
                    <p>
                      {demo.incidents.length
                        ? 'Adjust the filters to see more events.'
                        : 'Inject an anomaly to generate three elevated meter samples.'}
                    </p>
                  </div>
                )}
              </Panel>
              {incident && (
                <Panel
                  className="incident-detail"
                  title={incident.id + ' · ' + incident.type}
                  sub={incident.timestamp.replace('T', ' ').slice(0, 16) + ' UTC simulation time'}
                  action={
                    <button
                      className="icon-button"
                      aria-label="Close incident detail"
                      onClick={() => setIncidentId('')}
                    >
                      <X size={16} />
                    </button>
                  }
                >
                  <div className="panel-body prose">
                    <p>
                      {zones[incident.zone - 1].name} · {incident.status} · Estimated excess loss{' '}
                      {fmt(incident.impact)} MLD. Inspect the pipe and verify inlet and outlet readings.
                    </p>
                    {incident.recovered !== undefined && (
                      <p>Estimated volume recovered at previous flow: {fmt(incident.recovered)} MLD.</p>
                    )}
                    <div className="row">
                      <button
                        className="button"
                        onClick={() => go('network', { id: incident.zone, pipe: true })}
                      >
                        Open Network Location
                      </button>
                      {incident.status === 'Open' && (
                        <button className="button" onClick={() => changeStatus(incident.id, 'Acknowledged')}>
                          Acknowledge
                        </button>
                      )}
                      {['Open', 'Acknowledged'].includes(incident.status) && (
                        <button className="button" onClick={() => changeStatus(incident.id, 'Investigating')}>
                          Investigate
                        </button>
                      )}
                      {incident.status !== 'Resolved' && demo.leaks.includes(incident.zone) && (
                        <button className="button primary" onClick={() => repairLoss(incident.zone)}>
                          Simulate Repair
                        </button>
                      )}
                      {incident.status !== 'Resolved' &&
                        !demo.leaks.includes(incident.zone) &&
                        (residualLoss > 0.045 ? (
                          <button className="button" onClick={() => go('climate')}>
                            Review excess loss
                          </button>
                        ) : (
                          <button className="button" onClick={() => changeStatus(incident.id, 'Resolved')}>
                            Mark Resolved
                          </button>
                        ))}
                    </div>
                  </div>
                </Panel>
              )}
            </>
          )}
          {route === 'reports' && (
            <ReportView demo={demo} run={run} model={model} baseline={base.first} optimised={best.first} />
          )}
          {route === 'settings' && (
            <>
              <div className="two">
                <Panel
                  title="Deterministic data"
                  sub="The seed controls synthetic demand, weather and meter variation"
                >
                  <form
                    className="panel-body row"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const seed = Number(seedInput)
                      if (!Number.isSafeInteger(seed) || seed < 0 || seed > 2147483647) {
                        setNotice('Enter a whole seed from 0 to 2,147,483,647.')
                        return
                      }
                      setPendingSeed(seed)
                      setResetDialog(true)
                    }}
                  >
                    <label className="field">
                      Random seed
                      <input
                        type="number"
                        min="0"
                        max="2147483647"
                        required
                        value={seedInput}
                        onChange={(e) => setSeedInput(e.target.value)}
                      />
                    </label>
                    <button className="button primary">Regenerate and Reset</button>
                  </form>
                </Panel>
                <Panel title="Telemetry controls" sub="Each sample advances one simulated hour">
                  <div className="panel-body row">
                    {telemetryControls}
                    <button className="button" onClick={() => setResetDialog(true)}>
                      Reset Demo
                    </button>
                  </div>
                  <p className="panel-note">
                    {running ? 'Simulation running' : 'Simulation paused'} · {demo.tick} hours advanced
                  </p>
                </Panel>
              </div>
              <Panel
                title="Sensor integration payload"
                sub="Documented contract for a future ingestion service"
              >
                <pre>{JSON.stringify(demo.telemetry[0].at(-1), null, 2)}</pre>
              </Panel>
            </>
          )}
          {route === 'methodology' && (
            <>
              <Panel title="Data provenance">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Dataset</th>
                        <th>Source</th>
                        <th>Type</th>
                        <th>Timestamp / range</th>
                        <th>Purpose</th>
                      </tr>
                    </thead>
                    <tbody>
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
                        <td>Synthetic</td>
                        <td>Prototype definition</td>
                        <td>Flow and zone inspection</td>
                      </tr>
                      <tr>
                        <td>Weather and demand</td>
                        <td>Seed {demo.seed}</td>
                        <td>Synthetic</td>
                        <td>
                          {model.history[0][0].date} to {model.history[0].at(-1)!.date}
                        </td>
                        <td>Forecast training</td>
                      </tr>
                      <tr>
                        <td>Meter readings</td>
                        <td>Hourly generator</td>
                        <td>Synthetic</td>
                        <td>{demo.telemetry[0].at(-1)!.timestamp.slice(0, 16)} UTC</td>
                        <td>Anomaly detection</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Panel>
              <Panel title="Technical methodology">
                <div className="panel-body prose methodology">
                  {method.map(([a, b], i) => (
                    <details key={a} open={i === 0}>
                      <summary>{a}</summary>
                      <p>{b}</p>
                    </details>
                  ))}
                </div>
              </Panel>
            </>
          )}
          <footer className="app-footer">
            <span>Aqua Sentinel · Every Drop. Intelligently Distributed.</span>
            <span>{disclosure}</span>
          </footer>
        </main>
      </div>
      {notice && (
        <div className="toast" key={noticeVersion} role="status">
          <CheckCircle2 size={17} />
          {notice}
          <button aria-label="Dismiss notification" onClick={() => setNotice('')}>
            <X size={15} />
          </button>
        </div>
      )}
      {resetDialog && (
        <dialog
          className="modal panel"
          ref={resetBox}
          aria-labelledby="reset-title"
          onCancel={() => {
            setResetDialog(false)
            setPendingSeed(null)
          }}
        >
          <h2 id="reset-title">Reset demonstration?</h2>
          <p>
            {pendingSeed !== null
              ? 'Regenerate with seed ' +
                pendingSeed +
                '? This clears the current scenario, readings and incidents.'
              : 'Restore the original seed, scenario, meter history and incident register.'}
          </p>
          <div className="row">
            <button
              className="button"
              autoFocus
              onClick={() => {
                setResetDialog(false)
                setPendingSeed(null)
              }}
            >
              Cancel
            </button>
            <button
              className="button primary"
              onClick={() => {
                reset(pendingSeed ?? 42)
                if (pendingSeed !== null) go('settings')
              }}
            >
              Reset Demo
            </button>
          </div>
        </dialog>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(
  <DisplayProvider>
    <App />
  </DisplayProvider>,
)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => undefined)
  })
