import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_LOCAL_PARAMS,
  DEFAULT_PREVENTIVE_POLICY,
  ESSENTIAL_DEMAND_SHARE,
  HISTORICAL_ENSO_DATA,
  NO_INTERVENTION_POLICY,
  VALIDATION_FIXTURE_PARAMS,
  calculateCostOfWaiting,
  calculateMinimumAction,
  getHistoricalEvent,
  runDailyWaterBalance,
  runHistoricalScenarioSuite,
  runParallelFutures,
} from '../src/ensoEngine.ts'
import { DEFAULT_PLANNER_THRESHOLDS, generateEarlyActionPlan } from '../src/ensoPlanner.ts'

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} differs from ${b}`)

test('Phase 1: bundled IMD historical dataset preserves all 7 published records verbatim', () => {
  assert.equal(HISTORICAL_ENSO_DATA.records.length, 7)
  assert.equal(HISTORICAL_ENSO_DATA.sourceUrl, 'https://mausam.imd.gov.in/responsive/el_nino_ismr.php')

  const r1997 = getHistoricalEvent(1997)
  assert.equal(r1997.classification, 'Strong')
  assert.equal(r1997.seasonal, 0.2)
  assert.deepEqual([r1997.june, r1997.july, r1997.august, r1997.september], [3.8, 1.5, 3.2, -10.2])

  const r2002 = getHistoricalEvent(2002)
  assert.equal(r2002.classification, 'Weak')
  assert.equal(r2002.seasonal, -20.9)
  assert.deepEqual([r2002.june, r2002.july, r2002.august, r2002.september], [2.3, -50.6, -4.4, -19.0])

  const r2023 = getHistoricalEvent(2023)
  assert.equal(r2023.seasonal, -5.3)
  assert.equal(r2023.august, -36.1)
})

test('Phase 5 & 6: deterministic Water Day Zero fixture computes 42 days, 60 days, and +18 days', () => {
  const baseline = runDailyWaterBalance({
    horizonDays: 90,
    capacityMl: 600,
    startingStorageMl: 550,
    minimumReserveMl: 130,
    schedule: () => ({
      inflowMld: 4,
      baselineWithdrawalMld: 14,
      distributionLossRate: 0,
      evaporationLossMld: 0,
      environmentalReleaseMld: 0,
    }),
  })
  assert.equal(baseline.usableWaterMl, 420)
  assert.equal(baseline.daysUntilReserve, 42)
  assert.equal(baseline.daysUntilDepletion, 55)
  close(baseline.firstDayNetDepletionMld, 10)

  const conserved = runDailyWaterBalance({
    horizonDays: 90,
    capacityMl: 600,
    startingStorageMl: 550,
    minimumReserveMl: 130,
    schedule: () => ({
      inflowMld: 4,
      baselineWithdrawalMld: 11,
      distributionLossRate: 0,
      evaporationLossMld: 0,
      environmentalReleaseMld: 0,
    }),
  })
  assert.equal(conserved.daysUntilReserve, 60)
  assert.equal(conserved.daysUntilReserve - baseline.daysUntilReserve, 18)
})

test('Phase 5: reserve not reached within horizon returns null (Beyond simulation horizon) and preserves mass balance', () => {
  const run = runDailyWaterBalance({
    horizonDays: 30,
    capacityMl: 600,
    startingStorageMl: 550,
    minimumReserveMl: 130,
    schedule: () => ({
      inflowMld: 4,
      baselineWithdrawalMld: 14,
      distributionLossRate: 0.1,
      evaporationLossMld: 0.3,
      environmentalReleaseMld: 0.2,
    }),
  })
  assert.equal(run.daysUntilReserve, null)
  assert.equal(run.daysUntilDepletion, null)
  for (const d of run.daily) {
    assert.ok(d.storage >= 0 && d.storage <= 600)
    close(
      d.openingStorage + d.inflow,
      d.withdrawal + d.evaporationLoss + d.environmentalRelease + d.overflow + d.storage,
    )
    close(d.withdrawal + d.externalSupply, d.deliveredWater + d.distributionLoss)
  }
})

test('Phase 8: Cost of Waiting deterministic validation fixture matches 60, 57, 54, 51, 45, 42 days', () => {
  const exactConservationPctFor11Mld = ((3 / 14) / (1 - ESSENTIAL_DEMAND_SHARE)) * 100
  const runWithDelay = (delayDays) =>
    calculateCostOfWaiting({
      localParams: VALIDATION_FIXTURE_PARAMS,
      preventivePolicy: {
        ...NO_INTERVENTION_POLICY,
        conservationPct: exactConservationPctFor11Mld,
        optimisedPriority: true,
      },
      delayDays,
    })

  const d0 = runWithDelay(0)
  assert.equal(d0.immediate.daysUntilReserve, 60)
  assert.equal(d0.noIntervention.daysUntilReserve, 42)
  assert.equal(runWithDelay(7).delayed.daysUntilReserve, 57)
  assert.equal(runWithDelay(14).delayed.daysUntilReserve, 54)
  assert.equal(runWithDelay(21).delayed.daysUntilReserve, 51)
  assert.equal(runWithDelay(35).delayed.daysUntilReserve, 45)
  assert.equal(runWithDelay(7).waterSecurityDaysLost, 3)
  assert.equal(runWithDelay(14).waterSecurityDaysLost, 6)
  assert.equal(runWithDelay(21).waterSecurityDaysLost, 9)
  assert.equal(runWithDelay(35).waterSecurityDaysLost, 15)
})

test('Phase 7: zero-effect policy produces zero improvement without manufacturing positive outcomes', () => {
  const sim = runParallelFutures({
    record: getHistoricalEvent(2002),
    localParams: DEFAULT_LOCAL_PARAMS,
    preventivePolicy: NO_INTERVENTION_POLICY,
  })
  assert.equal(sim.securityDaysGained, 0)
  close(sim.storageDifferenceMl, 0)
  close(sim.unmetDemandReductionMl, 0)
})

test('Phase 4: Historical Time Machine orders Lower >= Central >= Higher stress and preventive extends security', () => {
  const suite = runHistoricalScenarioSuite(2002, DEFAULT_LOCAL_PARAMS, DEFAULT_PREVENTIVE_POLICY)
  assert.ok(suite.lower.finalStorageMl >= suite.central.finalStorageMl)
  assert.ok(suite.central.finalStorageMl >= suite.higher.finalStorageMl)
  assert.ok((suite.lower.daysUntilReserve ?? 999) >= (suite.central.daysUntilReserve ?? 999))
  assert.ok((suite.central.daysUntilReserve ?? 999) >= (suite.higher.daysUntilReserve ?? 999))
  assert.ok(
    (suite.centralPreventive.daysUntilReserve ?? 999) > (suite.central.daysUntilReserve ?? 0),
  )
  assert.ok(suite.centralPreventive.totalDeliveredMl >= suite.central.totalDeliveredMl)
})

test('Phase 9: Minimum Action Calculator computes exact sustainable withdrawal and detects infeasibility', () => {
  const feasible = calculateMinimumAction({
    startingStorageMl: 550,
    minimumReserveMl: 130,
    expectedDailyInflowMld: 4,
    currentWithdrawalMld: 14,
    targetDurationDays: 60,
    essentialRequirementMld: 2.5,
    potentialLeakSavingsMld: 1.5,
  })
  close(feasible.usableStorageMl, 420)
  close(feasible.maxSustainableWithdrawalMld, 11)
  close(feasible.requiredDailyReductionMld, 3)
  close(feasible.waterRecoveredFromLeaksMld, 1.5)
  close(feasible.remainingConservationRequiredMld, 1.5)
  assert.equal(feasible.feasibleWithEssentialProtection, true)
  assert.equal(feasible.infeasibilityReason, null)

  const infeasible = calculateMinimumAction({
    startingStorageMl: 200,
    minimumReserveMl: 130,
    expectedDailyInflowMld: 1,
    currentWithdrawalMld: 14,
    targetDurationDays: 100,
    essentialRequirementMld: 3.0,
    potentialLeakSavingsMld: 1.5,
  })
  assert.equal(infeasible.feasibleWithEssentialProtection, false)
  assert.ok(infeasible.infeasibilityReason && infeasible.infeasibilityReason.length > 20)
  assert.ok(infeasible.alternativeSupplyRequiredMld > 1.2)

  // Variable daily mode matches constant mode when inflow schedule is constant
  const variableMatch = calculateMinimumAction({
    startingStorageMl: 550,
    minimumReserveMl: 130,
    expectedDailyInflowMld: 4,
    currentWithdrawalMld: 14,
    targetDurationDays: 60,
    essentialRequirementMld: 2.5,
    potentialLeakSavingsMld: 1.5,
    variableDailyMode: true,
    inflowSchedule: () => 4,
  })
  close(variableMatch.maxSustainableWithdrawalMld, 11, 1e-4)
})

test('Phase 10: Early Action Planner escalates stages based on simulation reserve days', () => {
  const sim = runParallelFutures({
    record: getHistoricalEvent(2002),
    localParams: { ...DEFAULT_LOCAL_PARAMS, startingStorageMl: 300, baselineInflowMld: 3.5 },
    preventivePolicy: DEFAULT_PREVENTIVE_POLICY,
  })
  const plan = generateEarlyActionPlan({
    baselineRun: sim.futureA,
    preventiveRun: sim.futureB,
    localParams: { ...DEFAULT_LOCAL_PARAMS, startingStorageMl: 300, baselineInflowMld: 3.5 },
    preventivePolicy: DEFAULT_PREVENTIVE_POLICY,
    thresholds: DEFAULT_PLANNER_THRESHOLDS,
    activeLeakCount: 1,
    record: getHistoricalEvent(2002),
  })
  assert.ok(plan.currentStage >= 3)
  assert.equal(plan.recommendations.length, 6)
  assert.match(plan.policyDisclaimer, /not official/i)
})
