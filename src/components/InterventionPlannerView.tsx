import { useMemo } from 'react'
import { ArrowRight, Info, RotateCcw } from 'lucide-react'
import { Panel } from '../visuals'
import { Interventions } from '../views'
import type { Run, Scenario } from '../model'
import type { Demo } from '../operations'
import {
  getHistoricalEvent,
  runParallelFutures,
  type InterventionPolicy,
  type LocalTranslationParams,
  type StressBand,
} from '../ensoEngine'
import {
  DEFAULT_PLANNER_THRESHOLDS,
  generateEarlyActionPlan,
  type PlannerThresholds,
} from '../ensoPlanner'

export function InterventionPlannerView({
  selectedYear,
  selectedBand,
  localParams,
  preventivePolicy,
  thresholds,
  onChangeThresholds,
  demo,
  run,
  crisis,
  updateScenario,
  onNavigate,
}: {
  selectedYear: number
  selectedBand: StressBand
  localParams: LocalTranslationParams
  preventivePolicy: InterventionPolicy
  thresholds: PlannerThresholds
  onChangeThresholds: (next: PlannerThresholds) => void
  demo: Demo
  run: Run
  crisis: Run
  updateScenario: (s: Scenario) => void
  onNavigate: (route: string) => void
}) {
  const record = getHistoricalEvent(selectedYear)
  const sim = useMemo(
    () =>
      runParallelFutures({
        record,
        band: selectedBand,
        localParams,
        preventivePolicy,
      }),
    [record, selectedBand, localParams, preventivePolicy],
  )

  const activeLeakCount = demo.incidents.filter((i) => i.status !== 'Resolved').length

  const plan = useMemo(
    () =>
      generateEarlyActionPlan({
        baselineRun: sim.futureA,
        preventiveRun: sim.futureB,
        localParams,
        preventivePolicy,
        thresholds,
        activeLeakCount,
        record,
        band: selectedBand,
      }),
    [sim, localParams, preventivePolicy, thresholds, activeLeakCount, record, selectedBand],
  )

  return (
    <div className="enso-stack">
      <Panel
        title="Early Action Planner · Staged Adaptation Response"
        sub={`Active stage: ${plan.currentStageLabel} · Linked to ${record.year} (${record.classification} El Niño) ${selectedBand} stress simulation`}
        action={
          <button
            className="button small"
            onClick={() => onChangeThresholds({ ...DEFAULT_PLANNER_THRESHOLDS })}
          >
            <RotateCcw size={13} />
            Reset Thresholds
          </button>
        }
      >
        <div className="panel-body" style={{ display: 'grid', gap: 14 }}>
          <div className="enso-alert info">
            <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{plan.policyDisclaimer}</span>
          </div>

          <div className="stage-track">
            {plan.stageSummaries.map((stage) => (
              <div
                key={stage.stage}
                className={
                  'stage-node' +
                  (stage.status === 'Triggered' ? ' triggered' : '') +
                  (plan.currentStage === stage.stage ? ' current' : '')
                }
              >
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--secondary)' }}>
                    STAGE 0{stage.stage}
                  </span>
                  <span className={'enso-pill ' + (stage.status === 'Triggered' ? 'warning' : 'cyan')}>
                    {stage.status}
                  </span>
                </div>
                <strong style={{ fontSize: 13.5 }}>{stage.name.replace(/^Stage \d — /, '')}</strong>
                <span className="mono" style={{ fontSize: 11.5, color: 'var(--secondary)' }}>
                  {stage.thresholdLabel}
                </span>
              </div>
            ))}
          </div>

          <details>
            <summary style={{ fontSize: 13, fontWeight: 500 }}>
              Configure stage trigger thresholds
            </summary>
            <div className="param-grid" style={{ padding: '12px 0 0' }}>
              <label className="slider">
                <span>
                  Stage 2 Preparedness trigger (days to reserve)
                  <strong>≤ {thresholds.preparednessReserveDays} days</strong>
                </span>
                <input
                  type="range"
                  min={35}
                  max={150}
                  value={thresholds.preparednessReserveDays}
                  onChange={(e) =>
                    onChangeThresholds({ ...thresholds, preparednessReserveDays: Number(e.target.value) })
                  }
                />
              </label>
              <label className="slider">
                <span>
                  Stage 3 Conservation trigger (days to reserve)
                  <strong>≤ {thresholds.conservationReserveDays} days</strong>
                </span>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={thresholds.conservationReserveDays}
                  onChange={(e) =>
                    onChangeThresholds({ ...thresholds, conservationReserveDays: Number(e.target.value) })
                  }
                />
              </label>
              <label className="slider">
                <span>
                  Stage 4 Emergency trigger (days to reserve)
                  <strong>≤ {thresholds.emergencyReserveDays} days</strong>
                </span>
                <input
                  type="range"
                  min={7}
                  max={60}
                  value={thresholds.emergencyReserveDays}
                  onChange={(e) =>
                    onChangeThresholds({ ...thresholds, emergencyReserveDays: Number(e.target.value) })
                  }
                />
              </label>
              <label className="slider">
                <span>
                  Excess distribution loss trigger
                  <strong>≥ {thresholds.excessLossPctThreshold}%</strong>
                </span>
                <input
                  type="range"
                  min={5}
                  max={25}
                  step={0.5}
                  value={thresholds.excessLossPctThreshold}
                  onChange={(e) =>
                    onChangeThresholds({ ...thresholds, excessLossPctThreshold: Number(e.target.value) })
                  }
                />
              </label>
            </div>
          </details>
        </div>

        <div className="rec-grid">
          {plan.recommendations.map((rec) => (
            <article key={rec.id} className={'rec-card' + (rec.active ? ' active' : '')}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className={'enso-pill ' + (rec.active ? 'warning' : 'cyan')}>
                  Stage {rec.stage} · {rec.stageName}
                </span>
                <span className={'enso-pill ' + (rec.active ? 'warm' : 'success')}>
                  {rec.active ? 'Triggered' : 'Standby'}
                </span>
              </div>
              <h3 style={{ fontSize: 14.5 }}>{rec.title}</h3>
              <dl className="rec-meta">
                <div>
                  <dt>Why it was triggered</dt>
                  <dd>{rec.whyTriggered}</dd>
                </div>
                <div>
                  <dt>When it should be reviewed</dt>
                  <dd>{rec.reviewCadence}</dd>
                </div>
                <div>
                  <dt>Estimated improvement (computed)</dt>
                  <dd className="mono">{rec.estimatedImprovement}</dd>
                </div>
                <div>
                  <dt>Underlying assumptions</dt>
                  <dd>{rec.underlyingAssumptions}</dd>
                </div>
                <div>
                  <dt>Relevant simulation data</dt>
                  <dd className="mono">{rec.relevantSimulationData}</dd>
                </div>
              </dl>
              {rec.suggestedRoute && (
                <button className="link-button" onClick={() => onNavigate(rec.suggestedRoute!)}>
                  Inspect in module <ArrowRight size={14} />
                </button>
              )}
            </article>
          ))}
        </div>
      </Panel>

      {/* Preserved existing Aqua Sentinel network-level intervention lab */}
      <Interventions
        demo={demo}
        run={run}
        crisis={crisis}
        update={updateScenario}
        openIncidents={() => onNavigate('incidents')}
      />
    </div>
  )
}
