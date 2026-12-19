import { normal, presets, zones, reading, detect, simulate, zoneCode, validateScenario } from './model.ts'
import type { Scenario, Reading, Model, Run } from './model.ts'
export type IncidentStatus = 'Open' | 'Acknowledged' | 'Investigating' | 'Resolved'
export type Incident = {
  id: string
  zone: number
  timestamp: string
  type: 'Suspected leakage' | 'Abnormal flow'
  severity: 'Critical' | 'Warning'
  impact: number
  status: IncidentStatus
  recovered?: number
}
export type Demo = {
  scenario: Scenario
  optimised: boolean
  seed: number
  tick: number
  leaks: number[]
  incidents: Incident[]
  telemetry: Reading[][]
}
export const initial = (seed = 42): Demo => ({
  scenario: { ...normal },
  optimised: false,
  seed,
  tick: 0,
  leaks: [],
  incidents: [],
  telemetry: zones.map((z) => Array.from({ length: 24 }, (_, i) => reading(z.id, i - 23, seed))),
})
export function advance(demo: Demo, run: Run, steps = 1): Demo {
  let { tick, telemetry, incidents } = demo
  for (let step = 0; step < steps; step++) {
    tick++
    telemetry = telemetry.map((history, i) => [...history.slice(-47), reading(i + 1, tick, demo.seed, run)])
    for (const [i, history] of telemetry.entries()) {
      const zone = i + 1
      if (incidents.some((r) => r.zone === zone && r.status !== 'Resolved') || !detect(history)) continue
      const row = run.first.rows[i]
      const injected = demo.leaks.includes(zone) && !demo.scenario.repair
      const excess = Math.max(0, row.loss - zones[i].loss) * row.withdrawal
      incidents = [
        {
          id: 'INC-' + String(incidents.length + 1).padStart(3, '0'),
          zone,
          timestamp: history.at(-1)!.timestamp,
          type: injected ? 'Suspected leakage' : 'Abnormal flow',
          severity: excess >= 0.3 ? 'Critical' : 'Warning',
          impact: excess,
          status: 'Open',
        },
        ...incidents,
      ]
    }
  }
  return { ...demo, tick, telemetry, incidents }
}
export function inject(demo: Demo, zone: number, model: Model) {
  const next = {
    ...demo,
    scenario: { ...demo.scenario, repair: false },
    leaks: Array.from(new Set([...demo.leaks, zone])),
  }
  return advance(next, simulate(model, next.scenario, next.optimised, next.leaks), 3)
}
export function repair(demo: Demo, zone: number, model: Model) {
  const before = simulate(model, { ...demo.scenario, repair: false }, demo.optimised, demo.leaks).first.rows[
    zone - 1
  ]
  const leaks = demo.leaks.filter((id) => id !== zone)
  const scenario = leaks.length ? demo.scenario : { ...demo.scenario, repair: false }
  const next = simulate(model, scenario, demo.optimised, leaks)
  const recovered = before.withdrawal * Math.max(0, before.loss - next.first.rows[zone - 1].loss)
  const incidents = demo.incidents.map((i) =>
    i.zone === zone &&
    i.status !== 'Resolved' &&
    next.first.rows[zone - 1].loss - zones[zone - 1].loss <= 0.045
      ? { ...i, status: 'Resolved' as const, recovered }
      : i,
  )
  return { state: advance({ ...demo, scenario, leaks, incidents }, next), recovered }
}
export function recommendations(demo: Demo, run: Run) {
  const { first } = run
  const actions: {
    title: string
    reason: string
    action: string
    route: string
    tone: string
    zone?: number
  }[] = []
  const active = demo.incidents.filter((i) => i.status !== 'Resolved').sort((a, b) => b.impact - a.impact)[0]
  const excess = first.rows
    .map((row, i) => ({ zone: row.id, impact: Math.max(0, row.loss - zones[i].loss) * row.withdrawal }))
    .sort((a, b) => b.impact - a.impact)[0]
  if (active || excess.impact >= 0.06) {
    const zone = active?.zone ?? excess.zone
    const row = first.rows[zone - 1]
    const currentImpact = Math.max(0, row.loss - zones[zone - 1].loss) * row.withdrawal
    if (currentImpact < 0.001 && active) {
      actions.push({
        title: 'Verify recovery in ' + zoneCode(zone),
        reason: 'The plan now shows no excess loss. Check recent readings before closing the incident.',
        action: 'Review incident',
        route: 'incidents',
        tone: 'warning',
      })
    } else
      actions.push({
        title: 'Inspect ' + zoneCode(zone) + ' · ' + zones[zone - 1].name,
        reason:
          currentImpact.toFixed(2) + ' MLD above expected loss at current flow. Check the pipe and meters.',
        action: 'Inspect segment',
        route: 'network',
        tone: active?.severity === 'Critical' ? 'critical' : 'warning',
        zone,
      })
  }
  if (first.shortage > 0.000001) {
    actions.push({
      title: first.essential < 0.99 ? 'Protect essential demand' : 'Review unmet demand',
      reason:
        first.shortage.toFixed(2) +
        ' MLD unmet. ' +
        (first.floorGap > 0.01
          ? 'The residential service target has a ' + first.floorGap.toFixed(2) + ' MLD gap.'
          : 'Compare service coverage before changing priorities.'),
      action: 'Review allocation',
      route: 'allocation',
      tone: 'warning',
    })
  }
  if (run.depletion || first.opening - first.storage > 0.5) {
    actions.push({
      title: run.depletion ? 'Reservoir depletion on day ' + run.depletion : 'Reservoir storage is declining',
      reason: 'Test conservation or extra supply to slow the drawdown.',
      action: 'Open intervention lab',
      route: 'climate',
      tone: 'warning',
    })
  }
  if (!actions.length)
    actions.push({
      title: 'Maintain routine monitoring',
      reason:
        'All eight zones meet forecast demand. Check inlet and outlet readings for early signs of loss.',
      action: 'View water network',
      route: 'network',
      tone: 'healthy',
    })
  return actions
}

export function restoreDemo(raw: string | null): Demo {
  if (!raw) return initial()
  try {
    const d: Demo = JSON.parse(raw)
    validateScenario(d.scenario)
    const validZone = (id: number) => Number.isInteger(id) && id >= 1 && id <= zones.length
    if (
      !Number.isSafeInteger(d.seed) ||
      d.seed < 0 ||
      d.seed > 2147483647 ||
      !Number.isSafeInteger(d.tick) ||
      d.tick < 0 ||
      typeof d.optimised !== 'boolean' ||
      !Array.isArray(d.leaks) ||
      !d.leaks.every(validZone) ||
      !Array.isArray(d.incidents) ||
      !d.incidents.every(
        (i) =>
          validZone(i.zone) &&
          typeof i.id === 'string' &&
          typeof i.timestamp === 'string' &&
          Number.isFinite(i.impact) &&
          typeof i.severity === 'string' &&
          typeof i.status === 'string',
      ) ||
      !Array.isArray(d.telemetry) ||
      d.telemetry.length !== zones.length ||
      !d.telemetry.every(
        (series, i) =>
          Array.isArray(series) &&
          series.length >= 15 &&
          series.every(
            (r) =>
              r.zoneId === i + 1 &&
              Number.isFinite(Date.parse(r.timestamp)) &&
              [r.inletLps, r.outletLps, r.expectedLps, r.lossLps, r.expectedLossRate].every(
                (n) => Number.isFinite(n) && n >= 0,
              ),
          ),
      )
    )
      return initial()
    return d
  } catch {
    return initial()
  }
}

// Each guided step is a repeatable experiment, isolated from the operator's local session.
export function demonstration(step: number, model: Model) {
  let state = initial()
  if (step === 0) return state
  state.scenario = { ...presets[3] }
  state = advance(state, simulate(model, state.scenario, false), 12)
  if (step < 3) return state
  state = inject(state, 4, model)
  if (step < 4) return state
  state.optimised = true
  if (step === 4) return state
  const fixed = repair(state, 4, model)
  // Retain the damaged pipe in the counterfactual used by the comparison view.
  const scenario = { ...state.scenario, conserve: 10, repair: true }
  const intervention = { ...fixed.state, leaks: state.leaks, scenario }
  return advance(intervention, simulate(model, scenario, true, state.leaks), 3)
}
