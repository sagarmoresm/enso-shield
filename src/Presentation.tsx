import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Droplets,
  Expand,
  House,
  Minimize,
  RotateCcw,
  ShieldCheck,
  Waves,
  X,
} from 'lucide-react'
import { normal, simulate, train, zones } from './model'
import { demonstration } from './operations'
import { exportReport } from './reports'
import { ReportView } from './ReportView'
import { DisplayControls } from './Display'
import { NetworkMap } from './network'
import type { Selection } from './network'
import { Metric, Inspection, ClimateResults, Comparison, OverviewMetrics, ZoneTable } from './views'
import { fmt, pct, Panel } from './visuals'

const steps = [
  ['Normal City', 'Follow the simulated water supply from the intake to eight service zones.'],
  ['Climate Shock', 'A 40% cut in raw supply and a 5 °C temperature rise put pressure on stored water.'],
  ['Identify Impact', 'Compare the unmet demand across zones under proportional distribution.'],
  [
    'Detect Water Loss',
    'Three elevated readings on the industrial line trigger a suspected leakage incident.',
  ],
  [
    'Optimise Distribution',
    'See which zones gain or give up supply when essential and residential needs take priority.',
  ],
  ['Apply Intervention', 'Repair the industrial line and cut eligible demand by 10%.'],
  [
    'Show Results',
    'Compare the same crisis before and after intervention, including the remaining shortage.',
  ],
  ['Export Report', 'Download the planning assumptions, allocations and recommended actions.'],
]

export function Presentation({ close }: { close: () => void }) {
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState<Selection | null>(null)
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [error, setError] = useState('')
  const model = useMemo(() => train(42), [])
  const demo = useMemo(() => demonstration(step, model), [model, step])
  const { scenario, leaks } = demo
  const baseline = useMemo(() => simulate(model, scenario, false, leaks), [model, scenario, leaks])
  const best = useMemo(() => simulate(model, scenario, true, leaks), [model, scenario, leaks])
  const run = demo.optimised ? best : baseline
  const a = run.first
  const crisis = useMemo(
    () => simulate(model, { ...scenario, repair: false, conserve: 0 }, false, leaks),
    [model, scenario, leaks],
  )
  const reference = useMemo(() => simulate(model, normal, false), [model])
  const [title, description] = steps[step]
  function move(next: number) {
    if (next < 0 || next >= steps.length) return
    setStep(next)
    setChoice(next === 3 ? { id: 4, pipe: true } : null)
    setError('')
    window.scrollTo(0, 0)
  }
  function exit() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    close()
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (document.querySelector('.map-expanded, .display-options')) return
      if (e.key !== 'Escape' && (e.target as HTMLElement).closest('select,input,[role="img"]')) return
      if (e.key === 'Escape') exit()
      if (e.key === 'ArrowRight') move(step + 1)
      if (e.key === 'ArrowLeft') move(step - 1)
    }
    const changed = () => setFull(!!document.fullscreenElement)
    document.addEventListener('keydown', keys)
    document.addEventListener('fullscreenchange', changed)
    return () => {
      document.removeEventListener('keydown', keys)
      document.removeEventListener('fullscreenchange', changed)
    }
  })
  async function download(format: 'csv' | 'pdf') {
    try {
      await exportReport(format, demo, run, baseline.first, best.first, model)
    } catch {
      setError('Export failed. Use Print Report to save a local copy.')
    }
  }
  const comparison = step === 2 ? reference.first : step >= 5 ? crisis.first : baseline.first
  const comparator = step === 2 ? 'Normal ' : 'Baseline '
  return (
    <div className="showcase">
      <header className="show-head">
        <div className="show-brand">
          <img src="./mark.svg" width="33" alt="Aqua Sentinel" /> AQUA SENTINEL
        </div>
        <div className="row">
          <span className="data-badge">SIMULATED DATA</span>
          <DisplayControls />
          <button className="button" onClick={() => move(0)} aria-label="Restart Demonstration">
            <RotateCcw size={15} />
            <span>Restart Demonstration</span>
          </button>
          {document.fullscreenEnabled && (
            <button
              className="icon-button"
              aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
              onClick={() => {
                const request = full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
                void request.catch(() => setError('Fullscreen is unavailable.'))
              }}
            >
              {full ? <Minimize size={17} /> : <Expand size={17} />}
            </button>
          )}
          <button className="icon-button" aria-label="Exit presentation mode" onClick={exit}>
            <X size={19} />
          </button>
        </div>
      </header>
      <div className="show-progress">
        {steps.map(([name], i) => (
          <button
            className={i <= step ? 'filled' : ''}
            key={name}
            aria-current={i === step ? 'step' : undefined}
            aria-label={'Go to ' + name}
            title={name}
            onClick={() => move(i)}
          />
        ))}
      </div>
      <main className={'stage-' + step}>
        <div className="show-intro" key={step}>
          <span>
            Step {step + 1} of {steps.length} · Butibori
          </span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {error && <p role="alert">{error}</p>}
        {step <= 1 && <OverviewMetrics model={model} run={run} />}
        {step >= 2 && step < 7 && step !== 3 && (
          <div className="metrics four">
            <Metric
              icon={Droplets}
              label="Unmet demand"
              value={fmt(a.shortage)}
              unit="MLD"
              note={fmt(a.delivered) + ' MLD delivered'}
              tone={a.shortage > 0.01 ? 'caution' : 'good'}
            />
            <Metric
              icon={ShieldCheck}
              label="Essential coverage"
              value={pct(a.essential)}
              note={comparator + pct(comparison.essential)}
              tone="teal"
            />
            <Metric
              icon={House}
              label="Residential coverage"
              value={pct(a.residential)}
              note={comparator + pct(comparison.residential)}
            />
            <Metric
              icon={Waves}
              label="Distribution loss"
              value={fmt(a.loss)}
              unit="MLD"
              note={comparator + fmt(comparison.loss) + ' MLD'}
            />
          </div>
        )}
        {[0, 1, 3, 5].includes(step) && (
          <div className="overview-grid">
            <NetworkMap
              key={step === 3 ? 'leak' : 'coverage'}
              allocation={a}
              selection={choice}
              onSelect={setChoice}
              running={true}
            />
            {choice ? (
              <Inspection selection={choice} demo={demo} run={run} close={() => setChoice(null)} />
            ) : (
              <Panel title={step === 5 ? 'Intervention effects' : 'Water balance'} className="show-facts">
                <dl className="facts panel-body">
                  {step === 5 ? (
                    <>
                      <div>
                        <dt>Pipe repaired</dt>
                        <dd>{zones[3].name}</dd>
                      </div>
                      <div>
                        <dt>Loss avoided at prior flow</dt>
                        <dd>{fmt(demo.incidents[0]?.recovered ?? 0)} MLD</dd>
                      </div>
                      <div>
                        <dt>Demand reduction</dt>
                        <dd>{fmt(crisis.first.demand - a.demand)} MLD</dd>
                      </div>
                      <div>
                        <dt>Shortage reduction</dt>
                        <dd>{fmt(crisis.first.shortage - a.shortage)} MLD</dd>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <dt>Raw water supply</dt>
                        <dd>{fmt(a.source)} MLD</dd>
                      </div>
                      <div>
                        <dt>Reservoir release</dt>
                        <dd>{fmt(a.draw)} MLD</dd>
                      </div>
                      <div>
                        <dt>Forecast demand</dt>
                        <dd>{fmt(a.demand)} MLD</dd>
                      </div>
                      <div>
                        <dt>Unmet demand</dt>
                        <dd>{fmt(a.shortage)} MLD</dd>
                      </div>
                    </>
                  )}
                  <div>
                    <dt>End-of-day storage</dt>
                    <dd>{fmt(a.storage)} ML</dd>
                  </div>
                  <div>
                    <dt>Depletion</dt>
                    <dd>{run.depletion ? 'Day ' + run.depletion : 'Beyond ' + scenario.days + ' days'}</dd>
                  </div>
                </dl>
              </Panel>
            )}
          </div>
        )}
        {step === 2 && (
          <div className={choice ? 'overview-grid' : 'stack'}>
            <Panel title="Service by zone">
              <ZoneTable allocation={a} onSelect={setChoice} />
            </Panel>
            {choice && <Inspection selection={choice} demo={demo} run={run} close={() => setChoice(null)} />}
          </div>
        )}
        {step === 4 && <Comparison chartOnly baseline={baseline.first} optimised={best.first} />}
        {step === 6 && <ClimateResults run={run} crisis={crisis} reference={reference} optimised={best} />}
        {step === 7 && (
          <ReportView
            demo={demo}
            run={run}
            model={model}
            baseline={baseline.first}
            optimised={best.first}
            actions={
              <div className="row">
                <button className="button" onClick={() => window.print()}>
                  Print Report
                </button>
                <button className="button" onClick={() => download('csv')}>
                  Export CSV
                </button>
                <button className="button primary" onClick={() => download('pdf')}>
                  <Download size={16} />
                  Export PDF
                </button>
              </div>
            }
          />
        )}
      </main>
      <div className="show-controls">
        <button className="button" disabled={step === 0} onClick={() => move(step - 1)}>
          <ArrowLeft size={16} />
          Previous
        </button>
        <span>
          {step + 1} / {steps.length}
        </span>
        {step === 7 ? (
          <button className="button primary" onClick={exit}>
            Finish
            <ArrowRight size={16} />
          </button>
        ) : (
          <button className="button primary" onClick={() => move(step + 1)}>
            Next
            <ArrowRight size={16} />
          </button>
        )}
      </div>
    </div>
  )
}
