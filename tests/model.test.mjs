import assert from 'node:assert/strict'
import test from 'node:test'
import { allocate, capacity, detect, normal, presets, reading, simulate, train, zones } from '../src/model.ts'
import { advance, initial, inject, repair, demonstration, restoreDemo } from '../src/operations.ts'
const model = train(42)
const epsilon = 1e-8
const close = (x, y) => assert.ok(Math.abs(x - y) < epsilon, x + ' differs from ' + y)
const input = (id, category, demand, loss = 0.1, limit = 40) => ({
  id,
  category,
  demand,
  loss,
  capacity: limit,
})
const simple = [input(1, 'Essential', 2), input(2, 'Residential', 5), input(3, 'Industrial', 4)]
test('normal operations cover next-day requirements', () =>
  assert.ok(simulate(model, normal, false).first.coverage > 0.98))
test('zero water delivers zero and preserves shortage', () => {
  const a = allocate(simple, 0, true)
  close(a.delivered, 0)
  close(a.shortage, 11)
})
test('constrained supply never overspends', () => {
  const a = allocate(simple, 3, false)
  close(a.withdrawal, 3)
  assert.ok(a.shortage > 0)
})
test('surplus supply is unused and delivery respects demand and capacity', () => {
  const a = allocate([input(1, 'Commercial', 5, 0, 1)], 10, true)
  close(a.delivered, 1)
  close(a.unused, 9)
})
test('severe drought has lower supply and coverage than normal', () => {
  const a = simulate(model, presets[3], false).first,
    b = simulate(model, normal, false).first
  assert.ok(a.gross < b.gross && a.coverage < b.coverage)
})
test('extreme valid distribution loss is charged once', () => {
  const a = allocate([input(1, 'Essential', 5, 0.99)], 10, true)
  close(a.delivered, 0.1)
  close(a.loss, 9.9)
})
test('empty storage and no inflow provide no release', () => {
  const a = simulate(model, { ...normal, storage: 0, inflow: 0, supply: 0 }, true)
  assert.equal(a.depletion, 1)
  assert.ok(a.daily.every((d) => d.storage === 0 && d.draw === 0 && d.delivered === 0))
})
test('full reservoir spills excess inflow', () => {
  const a = simulate(model, { ...normal, storage: 100, inflow: 20, supply: 30 }, true)
  close(a.first.storage, capacity)
  close(a.first.overflow, 20)
})
test('infeasible minima produce explicit shortfall while essential service takes priority', () => {
  const a = allocate(simple, 2.5, true, 100)
  close(a.rows[0].delivered, 2)
  assert.ok(a.floorGap > 4)
})
test('zero-demand zone consumes zero gross supply and has 100% requirement coverage', () => {
  const a = allocate([input(1, 'Essential', 0)], 10, true)
  close(a.coverage, 1)
  close(a.delivered, 0)
  close(a.unused, 10)
})
test('negative, nonfinite and out-of-range inputs are rejected', () => {
  assert.throws(() => allocate(simple, -1, false), RangeError)
  assert.throws(() => allocate([input(1, 'Essential', -1)], 10, true), RangeError)
  assert.throws(() => allocate(simple, NaN, true), RangeError)
  assert.throws(() => simulate(model, { ...normal, days: 30.5 }, true), RangeError)
  assert.throws(() => simulate(model, { ...normal, cut: 90 }, true), RangeError)
})
test('anomaly is detected only after sustained abnormal readings', () => {
  const state = initial()
  const run = simulate(model, normal, false, [4])
  assert.equal(advance({ ...state, leaks: [4] }, run, 2).incidents.length, 0)
  const after = inject(state, 4, model)
  assert.equal(after.incidents.length, 1)
  assert.equal(after.incidents[0].zone, 4)
  assert.equal(after.incidents[0].status, 'Open')
  assert.ok(detect(after.telemetry[3]))
})
test('repair resolves an injected incident and restores pipe losses', () => {
  const before = inject(initial(), 4, model)
  const after = repair(before, 4, model)
  assert.equal(after.state.incidents[0].status, 'Resolved')
  assert.equal(after.state.leaks.length, 0)
  assert.ok(after.recovered > 0)
  close(simulate(model, normal, false, after.state.leaks).first.rows[3].loss, zones[3].loss)
})
test('holdout starts after training and reported MAE matches held-out residuals', () => {
  assert.equal(model.history[0].length, 365)
  assert.equal(model.split, 292)
  assert.ok(model.models[0].held[0].date > model.history[0][291].date)
  assert.equal(model.models[0].held.length, 73)
  const held = model.models.flatMap((m) => m.held)
  close(model.model.mae, held.reduce((acc, r) => acc + Math.abs(r.predicted - r.actual), 0) / held.length)
  close(model.baseline.mae, held.reduce((acc, r) => acc + Math.abs(r.baseline - r.actual), 0) / held.length)
  assert.ok(model.forecast(normal).every((s) => s.length === 7 && s.every(Number.isFinite)))
})
test('reset generates the original telemetry and demand', () => {
  const base = initial(),
    evolved = inject(base, 4, model)
  assert.notDeepEqual(evolved, base)
  assert.deepEqual(initial(), base)
  assert.deepEqual(train(42).forecast(normal), model.forecast(normal))
  assert.notDeepEqual(train(43).forecast(normal), model.forecast(normal))
})
test('fairness raises eligible residential targets proportionally', () => {
  const inputs = [
    input(1, 'Residential', 1, 0.2),
    input(2, 'Residential', 5, 0.1),
    input(3, 'Industrial', 5, 0.2),
  ]
  const a = allocate(inputs, 1, true)
  close(a.rows[0].coverage, a.rows[1].coverage)
  close(a.rows[2].delivered, 0)
})
test('daily and distribution mass balance hold across every preset and zero-source runs', () => {
  for (const settings of [
    ...presets,
    { ...normal, supply: 0, storage: 0, inflow: 0 },
    { ...normal, days: 30, storage: 100, inflow: 20, extra: 30 },
  ]) {
    for (const optimised of [false, true]) {
      for (const day of simulate(model, settings, optimised, [4]).daily) {
        close(day.withdrawal, day.delivered + day.loss)
        close(
          day.source + day.opening + day.inflow,
          day.delivered + day.loss + day.storage + day.overflow + day.unusedSource,
        )
        assert.ok(day.withdrawal <= day.gross + epsilon && day.storage >= 0 && day.storage <= capacity)
        assert.ok(
          day.rows.every(
            (r) =>
              r.delivered >= 0 &&
              r.delivered <= r.demand + epsilon &&
              r.delivered <= r.capacity + epsilon &&
              r.coverage >= 0 &&
              r.coverage <= 1 + epsilon,
          ),
        )
      }
    }
  }
})
test('conservation, emergency supply and repair have independent effects', () => {
  const s = presets[3],
    a = simulate(model, s, true, [4]).first
  const conservation = simulate(model, { ...s, conserve: 10 }, true, [4]).first
  const emergency = simulate(model, { ...s, emergency: 2 }, true, [4]).first
  const fixed = simulate(model, { ...s, repair: true }, true, [4]).first
  close(conservation.rows[4].demand, a.rows[4].demand)
  close(conservation.rows[0].demand, a.rows[0].demand * 0.9)
  close(emergency.gross - a.gross, 2)
  close(a.rows[3].loss - fixed.rows[3].loss, 0.2)
  assert.ok(fixed.shortage < a.shortage)
})
test('meter readings preserve instantaneous flow balance and no false normal alert', () => {
  const history = Array.from({ length: 48 }, (_, i) => reading(1, i - 24, 42))
  for (const r of history) close(r.inletLps, r.outletLps + r.lossLps)
  assert.equal(detect(history), false)
})

test('synthetic history records preserve the daily storage and pipe balances', () => {
  for (const day of model.history.flat()) {
    close(
      day.sourceCapacity + day.opening + day.inflow,
      day.inlet + day.storage + day.overflow + day.unusedSource,
    )
    close(day.inlet, day.supplied + day.expectedLoss)
    assert.ok(day.storage >= 0 && day.storage <= capacity / zones.length)
  }
})
test('guided steps use real detections, protect essential service and resolve the pipe deficit', () => {
  const impact = demonstration(2, model)
  const incident = demonstration(3, model)
  const allocation = demonstration(4, model)
  const intervention = demonstration(5, model)
  const result = (state) => simulate(model, state.scenario, state.optimised, state.leaks).first
  assert.equal(impact.incidents.length, 0)
  assert.equal(incident.incidents[0].status, 'Open')
  assert.ok(detect(incident.telemetry[3]))
  assert.ok(result(incident).shortage > result(impact).shortage)
  close(result(allocation).essential, 1)
  close(result(allocation).gross, result(incident).gross)
  assert.equal(intervention.incidents[0].status, 'Resolved')
  assert.ok(intervention.incidents[0].recovered > 0)
  assert.ok(result(intervention).shortage < result(allocation).shortage)
  assert.deepEqual(demonstration(7, model), intervention)
})
test('invalid saved state recovers without breaking the dashboard', () => {
  const state = inject(initial(), 4, model)
  assert.deepEqual(restoreDemo(JSON.stringify(state)), state)
  for (const bad of [
    '{',
    null,
    JSON.stringify({ ...state, scenario: { ...normal, cut: 500 } }),
    JSON.stringify({ ...state, telemetry: zones.map(() => []) }),
  ]) {
    assert.deepEqual(restoreDemo(bad), initial())
  }
})
test('each meter tick is exactly an hour from the preceding sample', () => {
  const state = advance(initial(), simulate(model, normal, false), 4)
  const samples = state.telemetry[0]
  for (let i = 1; i < samples.length; i++)
    assert.equal(Date.parse(samples[i].timestamp) - Date.parse(samples[i - 1].timestamp), 3600000)
})
test('leakage after an extended zero-flow interval uses the calibrated reference', () => {
  const dry = simulate(model, { ...normal, supply: 0, storage: 0, inflow: 0 }, false)
  const outage = advance(initial(), dry, 52)
  assert.equal(outage.incidents.length, 0)
  assert.equal(inject(outage, 4, model).incidents.length, 1)
})
test('modelled repair can be committed using original flow without double-counting', () => {
  const state = inject(initial(), 4, model)
  const preview = { ...state, scenario: { ...normal, repair: true } }
  const fixed = repair(preview, 4, model)
  close(fixed.recovered, repair(state, 4, model).recovered)
  assert.equal(fixed.state.scenario.repair, false)
  close(repair(fixed.state, 4, model).recovered, 0)
})
