import { useEffect, useMemo, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  CheckCircle2,
  PanelLeft,
  Radio,
  Droplets,
  GitCompareArrows,
  Globe2,
  History,
  MapPin,
  Menu,
  Network,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import './network.css'
import './cinema.css'
import './enso.css'
import './atlas.css'
import './buttons.css'
import atlasHorizon from './assets/atlas-horizon.jpg'
import { AtlasFooterValley, AtlasLotusMotif } from './components/AtlasArtwork'
import { DisplayControls, DisplayProvider, useMotion } from './Display'
import { Panel, fmt, pct } from './visuals'
import { NetworkMap } from './network'
import type { Selection } from './network'
import { normal, simulate, train, zones, zoneCode } from './model'
import type { Scenario } from './model'
import { advance, initial, inject, repair, restoreDemo } from './operations'
import type { Demo, IncidentStatus } from './operations'
import {
  Actions,
  AllocationView,
  ClimateResults,
  ForecastView,
  Heading,
  Inspection,
  Metric,
  ScenarioControls,
  Telemetry,
  ZoneTable,
} from './views'
import { disclosure, exportReport } from './reports'
import {
  DEFAULT_LOCAL_PARAMS,
  DEFAULT_PREVENTIVE_POLICY,
  NO_INTERVENTION_POLICY,
  VALIDATION_CONSERVATION_PCT_FOR_11_MLD,
  VALIDATION_FIXTURE_PARAMS,
  getHistoricalEvent,
  runParallelFutures,
  type InterventionPolicy,
  type LocalTranslationParams,
  type StressBand,
} from './ensoEngine'
import {
  DEFAULT_PLANNER_THRESHOLDS,
  generateEarlyActionPlan,
} from './ensoPlanner'
import { ClimateOverview } from './components/ClimateOverview'
import { HistoricalReplay } from './components/HistoricalReplay'
import { FutureSimulator } from './components/FutureSimulator'
import { ClimateDemo } from './components/ClimateDemo'
import { CitizenBoard, type CitizenReport } from './components/CitizenBoard'

const routes = [
  ['climate-overview', 'Climate Overview', Globe2],
  ['historical-replay', 'Historical Replay', History],
  ['future-simulator', 'Future Simulator', GitCompareArrows],
  ['network', 'Water Network', Network],
  ['forecast', 'Demand Forecast', Activity],
  ['allocation', 'Smart Allocation', Droplets],
] as const
const descriptions = {
  'climate-overview': [
    'Climate Overview',
    'ENSO SHIELD · El Niño Early Warning & Municipal Water Resilience · Butibori Nagar Parishad',
  ],
  'historical-replay': [
    'Historical Replay',
    'Historical El Niño Time Machine · Published IMD national departures & local stress scenarios',
  ],
  'future-simulator': [
    'Future Simulator',
    'Parallel Future A vs. Future B, Cost of Waiting & Minimum Action Calculator',
  ],
  network: ['Water Network', 'Flow monitoring, zone telemetry and incident register across eight zones'],
  forecast: ['Demand Forecast', 'Next-day and seven-day demand under the current scenario'],
  allocation: ['Smart Allocation', 'Compare proportional distribution with a priority and fairness policy'],
}
type Route = keyof typeof descriptions
const getRoute = (): Route => {
  const hash = location.hash.slice(1)
  if (
    hash === 'overview' ||
    hash === 'water-dashboard' ||
    hash === 'methodology' ||
    hash === 'settings' ||
    hash === 'reports' ||
    hash === 'planner'
  )
    return 'climate-overview'
  if (hash === 'climate') return 'future-simulator'
  if (hash === 'incidents') return 'network'
  return routes.some(([key]) => key === hash) ? (hash as Route) : 'climate-overview'
}
const storageKey = 'aqua-sentinel-demo-v1'
function restore(): Demo {
  try {
    return restoreDemo(localStorage.getItem(storageKey))
  } catch {
    return initial()
  }
}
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
  const [resetDialog, setResetDialog] = useState(false)
  const resetBox = useRef<HTMLDialogElement>(null)
  const [presenting, setPresenting] = useState(false)
  const previousScroll = useRef(0)
  const [noticeVersion, setNoticeVersion] = useState(0)
  function setNotice(message: string) {
    setMessage(message)
    setNoticeVersion((v) => v + 1)
  }
  const [incidentId, setIncidentId] = useState('')
  const [filter, setFilter] = useState({ zone: 'All', severity: 'All', status: 'All', type: 'All' })

  // ENSO Shield climate decision state
  const [selectedYear, setSelectedYear] = useState(2002)
  const [selectedBand, setSelectedBand] = useState<StressBand>('central')
  const [localParams, setLocalParams] = useState<LocalTranslationParams>(DEFAULT_LOCAL_PARAMS)
  const [preventivePolicy, setPreventivePolicy] = useState<InterventionPolicy>(DEFAULT_PREVENTIVE_POLICY)
  const [delayDays, setDelayDays] = useState(14)
  const [validationMode, setValidationMode] = useState(false)
  const [useHistoricalContext, setUseHistoricalContext] = useState(true)
  const [board, setBoard] = useState<'government' | 'citizen'>('government')
  const [citizenReports, setCitizenReports] = useState<CitizenReport[]>([])
  const [networkTab, setNetworkTab] = useState<'map' | 'incidents'>(() =>
    location.hash.slice(1) === 'incidents' ? 'incidents' : 'map',
  )

  const activeRecord = useMemo(() => getHistoricalEvent(selectedYear), [selectedYear])
  const ensoParallel = useMemo(
    () =>
      runParallelFutures({
        record: useHistoricalContext ? activeRecord : undefined,
        band: selectedBand,
        localParams,
        preventivePolicy,
      }),
    [useHistoricalContext, activeRecord, selectedBand, localParams, preventivePolicy],
  )

  function toggleValidationMode() {
    if (!validationMode) {
      setValidationMode(true)
      setUseHistoricalContext(false)
      setLocalParams({ ...VALIDATION_FIXTURE_PARAMS })
      setPreventivePolicy({
        ...NO_INTERVENTION_POLICY,
        conservationPct: VALIDATION_CONSERVATION_PCT_FOR_11_MLD,
        optimisedPriority: true,
        startDay: 1,
      })
      setNotice('Deterministic validation fixture loaded (550 ML / 130 ML reserve / 14→11 MLD / 4 MLD inflow).')
    } else {
      setValidationMode(false)
      setUseHistoricalContext(true)
      setLocalParams({ ...DEFAULT_LOCAL_PARAMS })
      setPreventivePolicy({ ...DEFAULT_PREVENTIVE_POLICY })
      setNotice('Restored default Butibori climate scenario.')
    }
  }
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
  const citizenPlan = useMemo(
    () =>
      generateEarlyActionPlan({
        baselineRun: ensoParallel.futureA,
        preventiveRun: ensoParallel.futureB,
        localParams,
        preventivePolicy,
        thresholds: DEFAULT_PLANNER_THRESHOLDS,
        activeLeakCount: active.length,
        record: useHistoricalContext ? activeRecord : undefined,
        band: selectedBand,
      }),
    [
      ensoParallel,
      localParams,
      preventivePolicy,
      active.length,
      useHistoricalContext,
      activeRecord,
      selectedBand,
    ],
  )
  function handleCitizenReport(zoneId: number, issue: CitizenReport['issue'], note: string) {
    const newReport: CitizenReport = {
      id: 'CR-' + String(citizenReports.length + 1).padStart(3, '0'),
      zoneId,
      issue,
      note,
      timestamp: demo.telemetry[zoneId - 1].at(-1)!.timestamp,
    }
    setCitizenReports((prev) => [newReport, ...prev])
    if (issue === 'Pipeline leak' && !demo.leaks.includes(zoneId) && !demo.scenario.repair) {
      setDemo((d) => inject(d, zoneId, model))
    }
    setNotice(`Citizen report ${newReport.id} logged for ${zoneCode(zoneId)}.`)
  }
  const chartMeter = selection?.id ?? meter
  const incident = demo.incidents.find((i) => i.id === incidentId)
  const residualLoss = incident ? run.first.rows[incident.zone - 1].loss - zones[incident.zone - 1].loss : 0
  const [title, sub] = descriptions[route]

  useEffect(() => {
    if (resetDialog) resetBox.current?.showModal()
  }, [resetDialog])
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
        setMobileNav(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [presenting, resetDialog])
  function go(page: string, select?: Selection) {
    if (page === 'incidents') {
      setNetworkTab('incidents')
      page = 'network'
    } else if (page === 'settings' || page === 'methodology') {
      page = 'climate-overview'
    } else if (page === 'network') {
      setNetworkTab('map')
    }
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
    setInjectZone(4)
    setMeter(4)
    setSelection(null)
    setIncidentId('')
    setFilter({ zone: 'All', severity: 'All', status: 'All', type: 'All' })
    setSelectedYear(2002)
    setSelectedBand('central')
    setLocalParams({ ...DEFAULT_LOCAL_PARAMS })
    setPreventivePolicy({ ...DEFAULT_PREVENTIVE_POLICY })
    setDelayDays(14)
    setValidationMode(false)
    setUseHistoricalContext(true)
    setCitizenReports([])
    setResetDialog(false)
    setNotice('Demonstration reset.')
    go('climate-overview')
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
  const ensoContext = {
    selectedYear,
    selectedBand,
    localParams,
    preventivePolicy,
    delayDays,
  }
  async function download(format: 'csv' | 'pdf') {
    try {
      await exportReport(format, demo, run, base.first, best.first, model, ensoContext)
      setNotice(format.toUpperCase() + ' report generated.')
    } catch {
      setNotice('Report export failed. Try the print option.')
    }
  }
  if (presenting)
    return (
      <ClimateDemo
        onClose={exitPresentation}
        onExportCsv={() => void download('csv')}
        onExportPdf={() => void download('pdf')}
      />
    )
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
    <div className={'app' + (collapsed ? ' collapsed' : '') + (board === 'citizen' ? ' citizen-mode' : '')}>
      <div className="atlas-horizon-layer" aria-hidden="true">
        <img className="atlas-horizon-photo" src={atlasHorizon} alt="" />
      </div>
      {board === 'government' && (
        <aside className={'sidebar' + (mobileNav ? ' mobile-open' : '')}>
          <div className="brand">
            <img src="./mark.svg" alt="" width="34" height="38" />
            <div>
              <strong>
                ENSO<span>SHIELD</span>
              </strong>
              <small>Government board</small>
            </div>
          </div>
          <nav aria-label="Workspace">
            {routes.map(([page, label, Icon]) => (
              <button
                key={page}
                title={label}
                aria-current={route === page ? 'page' : undefined}
                aria-label={label}
                className={route === page ? 'active' : ''}
                onClick={() => go(page)}
              >
                <Icon size={17} />
                <span>{label}</span>
                {page === 'network' && active.length > 0 && <b>{active.length}</b>}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="atlas-sidebar-motto">
              <span>
                Predict the risk,
                <br />
                prepare the city.
              </span>
              <AtlasLotusMotif />
            </div>
            <div className="sim-control">
              <button
                aria-label={running ? 'Pause simulated telemetry' : 'Resume simulated telemetry'}
                title={running ? 'Pause simulation' : 'Resume simulation'}
                onClick={() => setRunning((v) => !v)}
              >
                <span className={running ? 'pulse-icon' : 'pulse-icon paused'}>
                  <Radio size={16} />
                </span>
                <div>
                  <strong>{running ? 'Telemetry live' : 'Telemetry paused'}</strong>
                  <small>
                    {demo.telemetry[0].at(-1)!.timestamp.slice(11, 16)} UTC · {speed}×
                  </small>
                </div>
                {running ? <Pause size={13} /> : <Play size={13} />}
              </button>
            </div>
          </div>
        </aside>
      )}
      {board === 'government' && mobileNav && (
        <button className="mobile-shade" aria-label="Close navigation" onClick={() => setMobileNav(false)} />
      )}
      <div className="workspace">
        <header className="topbar">
          {board === 'government' && (
            <>
              <button
                className="icon-button mobile-toggle"
                aria-label="Open navigation"
                onClick={() => setMobileNav((v) => !v)}
              >
                <Menu size={18} />
              </button>
              <button
                className="bare-icon collapse-toggle"
                aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
                onClick={() => setCollapsed((v) => !v)}
              >
                <PanelLeft size={18} />
              </button>
            </>
          )}
          <div className="location" style={{ cursor: 'default' }}>
            <MapPin size={15} />
            <span>
              Butibori<span className="region">, Maharashtra</span>
            </span>
          </div>
          <div className="enso-tabs" role="tablist" aria-label="User board">
            <button
              role="tab"
              aria-selected={board === 'government'}
              className={board === 'government' ? 'active' : ''}
              onClick={() => setBoard('government')}
            >
              Government Board
            </button>
            <button
              role="tab"
              aria-selected={board === 'citizen'}
              className={board === 'citizen' ? 'active' : ''}
              onClick={() => setBoard('citizen')}
            >
              Citizen Board
            </button>
          </div>
          <div className="top-tools">
            <DisplayControls />
            <button
              className="bare-icon"
              title="Reset demo"
              aria-label="Reset demo"
              onClick={() => setResetDialog(true)}
            >
              <RotateCcw size={16} />
            </button>
            {board === 'government' && (
              <button
                className="button present-button"
                title="Start Climate Demonstration"
                aria-label="Start Climate Demonstration"
                onClick={enterPresentation}
              >
                <PlayCircle size={16} />
                <span>Start Climate Demonstration</span>
              </button>
            )}
          </div>
        </header>
        {board === 'citizen' ? (
          <main className="page page-citizen">
            <CitizenBoard
              networkRun={run}
              baselineBalance={ensoParallel.futureA}
              localParams={localParams}
              plan={citizenPlan}
              demo={demo}
              citizenReports={citizenReports}
              onSubmitReport={handleCitizenReport}
              onSwitchToGov={() => setBoard('government')}
            />
            <footer className="app-footer">
              <span>ENSO SHIELD · Butibori Public Water Portal</span>
              <span>{disclosure}</span>
            </footer>
            <AtlasFooterValley motto="Predict the risk. Prepare the city. Protect every drop." />
          </main>
        ) : (
        <main key={route} className={'page page-' + route}>
          {route !== 'climate-overview' && (
            <Heading
              title={title}
              sub={sub}
              action={
                route === 'network'
                  ? networkTab === 'map'
                    ? telemetryControls
                    : injector
                  : undefined
              }
            />
          )}
          {route === 'climate-overview' && (
            <ClimateOverview
              selectedYear={selectedYear}
              onSelectYear={setSelectedYear}
              record={activeRecord}
              localParams={localParams}
              baselineRun={ensoParallel.futureA}
              preventiveRun={ensoParallel.futureB}
              securityGainLabel={ensoParallel.securityGainLabel}
              networkRun={run}
              activeIncidentCount={active.length}
              onStartDemo={enterPresentation}
              onNavigate={(p) => go(p)}
            />
          )}
          {route === 'historical-replay' && (
            <HistoricalReplay
              selectedYear={selectedYear}
              onSelectYear={setSelectedYear}
              selectedBand={selectedBand}
              onSelectBand={setSelectedBand}
              localParams={localParams}
              onChangeParams={(next) => {
                setValidationMode(false)
                setLocalParams(next)
              }}
              preventivePolicy={preventivePolicy}
              onChangePolicy={(next) => {
                setValidationMode(false)
                setPreventivePolicy(next)
              }}
              onOpenSimulator={() => go('future-simulator')}
            />
          )}
          {route === 'future-simulator' && (
            <FutureSimulator
              selectedYear={selectedYear}
              selectedBand={selectedBand}
              localParams={localParams}
              onChangeParams={(next) => {
                setValidationMode(false)
                setLocalParams(next)
              }}
              preventivePolicy={preventivePolicy}
              onChangePolicy={(next) => {
                setValidationMode(false)
                setPreventivePolicy(next)
              }}
              delayDays={delayDays}
              onChangeDelay={setDelayDays}
              validationMode={validationMode}
              onToggleValidationMode={toggleValidationMode}
              useHistoricalContext={useHistoricalContext}
              onToggleHistoricalContext={setUseHistoricalContext}
              stressLabSlot={
                <div style={{ display: 'grid', gap: 'var(--gap)' }}>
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
                </div>
              }
            />
          )}
          {route === 'network' && (
            <div className="enso-stack">
              <div className="enso-tabs" role="tablist" aria-label="Water network views">
                <button
                  role="tab"
                  aria-selected={networkTab === 'map'}
                  className={networkTab === 'map' ? 'active' : ''}
                  onClick={() => setNetworkTab('map')}
                >
                  Network &amp; Telemetry
                </button>
                <button
                  role="tab"
                  aria-selected={networkTab === 'incidents'}
                  className={networkTab === 'incidents' ? 'active' : ''}
                  onClick={() => setNetworkTab('incidents')}
                >
                  Incidents ({active.length} open)
                </button>
              </div>
              {networkTab === 'map' ? (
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
              ) : (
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
                            onClick={() => {
                              setNetworkTab('map')
                              inspect({ id: incident.zone, pipe: true })
                            }}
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
                              <button className="button" onClick={() => go('future-simulator')}>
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
            </div>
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
          <footer className="app-footer">
            <span>ENSO SHIELD · Government Command Board</span>
            <span>{disclosure}</span>
          </footer>
          <AtlasFooterValley motto="Predict the risk. Prepare the city. Protect every drop." />
        </main>
        )}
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
          onCancel={() => setResetDialog(false)}
        >
          <h2 id="reset-title">Reset demonstration?</h2>
          <p>Restore the original seed, scenario, meter history and incident register.</p>
          <div className="row">
            <button
              className="button"
              autoFocus
              onClick={() => setResetDialog(false)}
            >
              Cancel
            </button>
            <button
              className="button primary"
              onClick={() => reset(42)}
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
