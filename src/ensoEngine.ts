import ensoDataset from './data/ensoHistorical.json' with { type: 'json' }
import { clamp, zones, sum } from './model.ts'

export type EnsoClassification = 'Weak' | 'Moderate' | 'Strong'

export type EnsoHistoricalRecord = {
  year: number
  june: number
  july: number
  august: number
  september: number
  seasonal: number
  classification: EnsoClassification
  scientificNote: string
}

export type EnsoDatasetMeta = {
  dataset: string
  sourceName: string
  sourceUrl: string
  geographicScope: string
  disclaimer: string
  localObservedRainfallNote: string
  records: EnsoHistoricalRecord[]
}

export const HISTORICAL_ENSO_DATA = ensoDataset as EnsoDatasetMeta

export const HISTORICAL_YEARS = HISTORICAL_ENSO_DATA.records.map((r) => r.year)

export type StressBand = 'lower' | 'central' | 'higher'

export type HorizonOption = 30 | 60 | 90 | 120 | 180

export const HORIZON_OPTIONS: HorizonOption[] = [30, 60, 90, 120, 180]

// Proportions derived from the existing Butibori 8-zone municipal network definition.
const TOTAL_ZONE_BASE = sum(zones.map((z) => z.base))
export const ESSENTIAL_DEMAND_SHARE =
  sum(zones.filter((z) => z.category === 'Essential').map((z) => z.base)) / TOTAL_ZONE_BASE
export const RESIDENTIAL_DEMAND_SHARE =
  sum(zones.filter((z) => z.category === 'Residential').map((z) => z.base)) / TOTAL_ZONE_BASE

export type LocalTranslationParams = {
  localRainfallSensitivity: number
  catchmentResponse: number
  baselineInflowMld: number
  demandSensitivity: number
  storageCapacityMl: number
  startingStorageMl: number
  minimumReserveMl: number
  distributionLossPct: number
  inflowDelayDays: number
  baselineWithdrawalMld: number
  evaporationLossMld: number
  environmentalReleaseMld: number
  horizonDays: HorizonOption
}

export const DEFAULT_LOCAL_PARAMS: LocalTranslationParams = {
  localRainfallSensitivity: 0.75,
  catchmentResponse: 1.15,
  baselineInflowMld: 5.5,
  demandSensitivity: 0.25,
  storageCapacityMl: 600,
  startingStorageMl: 480,
  minimumReserveMl: 130,
  distributionLossPct: 11,
  inflowDelayDays: 14,
  baselineWithdrawalMld: 14,
  evaporationLossMld: 0.25,
  environmentalReleaseMld: 0.2,
  horizonDays: 90,
}

// Deterministic test fixture matching Phase 6 & Phase 8 specification.
export const VALIDATION_FIXTURE_PARAMS: LocalTranslationParams = {
  localRainfallSensitivity: 0.75,
  catchmentResponse: 1.0,
  baselineInflowMld: 4,
  demandSensitivity: 0,
  storageCapacityMl: 600,
  startingStorageMl: 550,
  minimumReserveMl: 130,
  distributionLossPct: 0,
  inflowDelayDays: 0,
  baselineWithdrawalMld: 14,
  evaporationLossMld: 0,
  environmentalReleaseMld: 0,
  horizonDays: 90,
}

export type InterventionPolicy = {
  conservationPct: number
  leakReductionPctPts: number
  externalSupplyMld: number
  optimisedPriority: boolean
  startDay: number
}

export const NO_INTERVENTION_POLICY: InterventionPolicy = {
  conservationPct: 0,
  leakReductionPctPts: 0,
  externalSupplyMld: 0,
  optimisedPriority: false,
  startDay: 1,
}

export const DEFAULT_PREVENTIVE_POLICY: InterventionPolicy = {
  conservationPct: 15,
  leakReductionPctPts: 3.5,
  externalSupplyMld: 1.0,
  optimisedPriority: true,
  startDay: 1,
}

export const VALIDATION_CONSERVATION_PCT_FOR_11_MLD =
  ((3 / 14) / (1 - ESSENTIAL_DEMAND_SHARE)) * 100

export type DailyBalanceDay = {
  day: number
  openingStorage: number
  inflow: number
  externalSupply: number
  available: number
  requestedWithdrawal: number
  withdrawal: number
  deliveredWater: number
  distributionLoss: number
  unmetDemand: number
  evaporationLoss: number
  environmentalRelease: number
  overflow: number
  storage: number
  essentialCoverage: number
  residentialCoverage: number
  interventionActive: boolean
  waterConserved: number
  waterRecovered: number
}

export type WaterBalanceResult = {
  daily: DailyBalanceDay[]
  horizonDays: number
  capacityMl: number
  startingStorageMl: number
  minimumReserveMl: number
  usableWaterMl: number
  finalStorageMl: number
  daysUntilReserve: number | null
  daysUntilDepletion: number | null
  totalInflowMl: number
  totalWithdrawalMl: number
  totalDeliveredMl: number
  totalDistributionLossMl: number
  totalUnmetDemandMl: number
  totalOverflowMl: number
  totalWaterConservedMl: number
  totalWaterRecoveredMl: number
  totalExternalSupplyMl: number
  meanEssentialCoverage: number
  meanResidentialCoverage: number
  firstDayNetDepletionMld: number
}

export type DailyScheduleInput = {
  inflowMld: number
  baselineWithdrawalMld: number
  distributionLossRate: number
  evaporationLossMld: number
  environmentalReleaseMld: number
  policy?: InterventionPolicy
}

function assertNonNegativeFinite(value: number, label: string) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`Invalid ${label}: ${value}`)
  }
}

function allocateSectorCoverage(
  delivered: number,
  targetTapDemand: number,
  essentialShare: number,
  residentialShare: number,
  optimisedPriority: boolean,
) {
  if (targetTapDemand <= 1e-9) {
    return { essentialCoverage: 1, residentialCoverage: 1 }
  }
  const essentialDemand = targetTapDemand * essentialShare
  const residentialDemand = targetTapDemand * residentialShare
  if (!optimisedPriority) {
    const ratio = clamp(delivered / targetTapDemand, 0, 1)
    return { essentialCoverage: ratio, residentialCoverage: ratio }
  }
  let remaining = Math.max(0, delivered)
  const essentialDelivered = Math.min(essentialDemand, remaining)
  remaining -= essentialDelivered
  const residentialDelivered = Math.min(residentialDemand, remaining)
  return {
    essentialCoverage: essentialDemand > 0 ? clamp(essentialDelivered / essentialDemand, 0, 1) : 1,
    residentialCoverage: residentialDemand > 0 ? clamp(residentialDelivered / residentialDemand, 0, 1) : 1,
  }
}

/**
 * Executes the deterministic day-by-day reservoir water balance simulation.
 * Storage is tracked in ML and daily flows in MLD, keeping minimum operating reserve
 * distinct from empty storage (0 ML).
 */
export function runDailyWaterBalance(params: {
  horizonDays: number
  capacityMl: number
  startingStorageMl: number
  minimumReserveMl: number
  schedule: (dayIndex: number) => DailyScheduleInput
}): WaterBalanceResult {
  const { horizonDays, capacityMl, startingStorageMl, minimumReserveMl, schedule } = params
  if (!Number.isInteger(horizonDays) || horizonDays < 1 || horizonDays > 730) {
    throw new RangeError(`Invalid horizonDays: ${horizonDays}`)
  }
  assertNonNegativeFinite(capacityMl, 'capacityMl')
  assertNonNegativeFinite(startingStorageMl, 'startingStorageMl')
  assertNonNegativeFinite(minimumReserveMl, 'minimumReserveMl')
  if (capacityMl <= 0) throw new RangeError('capacityMl must be positive')

  let storage = clamp(startingStorageMl, 0, capacityMl)
  const clampedStart = storage
  const reserve = clamp(minimumReserveMl, 0, capacityMl)

  let daysUntilReserve: number | null = clampedStart <= reserve ? 0 : null
  let daysUntilDepletion: number | null = clampedStart <= 1e-9 ? 0 : null

  const daily: DailyBalanceDay[] = []

  for (let day = 1; day <= horizonDays; day++) {
    const step = schedule(day)
    const inflow = Math.max(0, step.inflowMld)
    const baseWithdrawal = Math.max(0, step.baselineWithdrawalMld)
    const baseLossRate = clamp(step.distributionLossRate, 0, 0.95)
    const policy = step.policy
    const interventionActive = !!policy && day >= Math.max(1, Math.round(policy.startDay))

    const baseTapDemand = baseWithdrawal * (1 - baseLossRate)
    const conserveFraction = interventionActive ? clamp(policy.conservationPct / 100, 0, 0.8) : 0
    const eligibleShare = 1 - ESSENTIAL_DEMAND_SHARE
    const waterConserved = baseTapDemand * eligibleShare * conserveFraction
    const targetTapDemand = Math.max(0, baseTapDemand - waterConserved)

    const effectiveLossRate = interventionActive
      ? clamp(baseLossRate - clamp(policy.leakReductionPctPts / 100, 0, baseLossRate), 0, 0.95)
      : baseLossRate

    const grossDemandAfterConservationAndLoss =
      effectiveLossRate < 1 ? targetTapDemand / (1 - effectiveLossRate) : targetTapDemand
    const grossWithoutRepair = baseLossRate < 1 ? targetTapDemand / (1 - baseLossRate) : targetTapDemand
    const waterRecovered = Math.max(0, grossWithoutRepair - grossDemandAfterConservationAndLoss)

    const externalSupplyAvailable = interventionActive ? Math.max(0, policy.externalSupplyMld) : 0
    const externalUsed = Math.min(grossDemandAfterConservationAndLoss, externalSupplyAvailable)
    const requestedWithdrawal = Math.max(0, grossDemandAfterConservationAndLoss - externalUsed)

    const openingStorage = storage
    const available = openingStorage + inflow
    const actualWithdrawal = Math.min(requestedWithdrawal, available)

    const requestedEvap = Math.max(0, step.evaporationLossMld)
    const requestedEnv = Math.max(0, step.environmentalReleaseMld)
    const totalRequestedOtherLoss = requestedEvap + requestedEnv
    const feasibleOtherLosses = Math.min(Math.max(0, available - actualWithdrawal), totalRequestedOtherLoss)
    const evaporationLoss =
      totalRequestedOtherLoss > 0 ? feasibleOtherLosses * (requestedEvap / totalRequestedOtherLoss) : 0
    const environmentalRelease = feasibleOtherLosses - evaporationLoss

    const rawStorage = available - actualWithdrawal - feasibleOtherLosses
    const overflow = Math.max(0, rawStorage - capacityMl)
    const nextStorage = clamp(rawStorage, 0, capacityMl)

    const totalSupplied = actualWithdrawal + externalUsed
    const distributionLoss = totalSupplied * effectiveLossRate
    const deliveredWater = totalSupplied - distributionLoss
    const unmetDemand = Math.max(0, targetTapDemand - deliveredWater)

    const { essentialCoverage, residentialCoverage } = allocateSectorCoverage(
      deliveredWater,
      targetTapDemand,
      ESSENTIAL_DEMAND_SHARE,
      RESIDENTIAL_DEMAND_SHARE,
      interventionActive && !!policy?.optimisedPriority,
    )

    if (daysUntilReserve === null && nextStorage <= reserve + 1e-9) {
      daysUntilReserve = day
    }
    if (daysUntilDepletion === null && nextStorage <= 1e-9) {
      daysUntilDepletion = day
    }

    storage = nextStorage
    daily.push({
      day,
      openingStorage,
      inflow,
      externalSupply: externalUsed,
      available,
      requestedWithdrawal,
      withdrawal: actualWithdrawal,
      deliveredWater,
      distributionLoss,
      unmetDemand,
      evaporationLoss,
      environmentalRelease,
      overflow,
      storage: nextStorage,
      essentialCoverage,
      residentialCoverage,
      interventionActive,
      waterConserved,
      waterRecovered,
    })
  }

  return {
    daily,
    horizonDays,
    capacityMl,
    startingStorageMl: clampedStart,
    minimumReserveMl: reserve,
    usableWaterMl: Math.max(0, clampedStart - reserve),
    finalStorageMl: storage,
    daysUntilReserve,
    daysUntilDepletion,
    totalInflowMl: sum(daily.map((d) => d.inflow)),
    totalWithdrawalMl: sum(daily.map((d) => d.withdrawal)),
    totalDeliveredMl: sum(daily.map((d) => d.deliveredWater)),
    totalDistributionLossMl: sum(daily.map((d) => d.distributionLoss)),
    totalUnmetDemandMl: sum(daily.map((d) => d.unmetDemand)),
    totalOverflowMl: sum(daily.map((d) => d.overflow)),
    totalWaterConservedMl: sum(daily.map((d) => d.waterConserved)),
    totalWaterRecoveredMl: sum(daily.map((d) => d.waterRecovered)),
    totalExternalSupplyMl: sum(daily.map((d) => d.externalSupply)),
    meanEssentialCoverage: sum(daily.map((d) => d.essentialCoverage)) / daily.length,
    meanResidentialCoverage: sum(daily.map((d) => d.residentialCoverage)) / daily.length,
    firstDayNetDepletionMld: daily[0].withdrawal + daily[0].evaporationLoss + daily[0].environmentalRelease - daily[0].inflow,
  }
}

export function getHistoricalEvent(year: number): EnsoHistoricalRecord {
  return (
    HISTORICAL_ENSO_DATA.records.find((r) => r.year === year) ??
    HISTORICAL_ENSO_DATA.records.find((r) => r.year === 2002)!
  )
}

export const STRESS_MULTIPLIERS: Record<StressBand, { label: string; factor: number; description: string }> = {
  lower: {
    label: 'Lower stress',
    factor: 0.65,
    description: 'Illustrative buffered catchment response (0.65× anomaly translation).',
  },
  central: {
    label: 'Central stress',
    factor: 1.0,
    description: 'Illustrative baseline translation of national departure (1.00×).',
  },
  higher: {
    label: 'Higher stress',
    factor: 1.35,
    description: 'Illustrative compounded dry-spell & soil-moisture deficit (1.35×).',
  },
}

function monthlyDepartureForDay(record: EnsoHistoricalRecord, day: number): number {
  if (day <= 30) return record.june
  if (day <= 60) return record.july
  if (day <= 90) return record.august
  if (day <= 120) return record.september
  // Post-monsoon recession uses seasonal anomaly carryover (illustrative assumption).
  return record.seasonal
}

/**
 * Translates an observed historical IMD El Niño year into a hypothetical Butibori
 * municipal reservoir stress schedule. All uncalibrated translation coefficients are
 * illustrative assumptions, not weather forecasts.
 */
export function buildHistoricalDayInputs(
  record: EnsoHistoricalRecord,
  params: LocalTranslationParams,
  band: StressBand,
  day: number,
): Omit<DailyScheduleInput, 'policy'> {
  const bandFactor = STRESS_MULTIPLIERS[band].factor
  const rawMonthDeparture = monthlyDepartureForDay(record, day)
  const localDeparturePct = rawMonthDeparture * params.localRainfallSensitivity
  const delayed = day <= params.inflowDelayDays

  const inflowMultiplier = delayed
    ? 1
    : clamp(1 + (localDeparturePct / 100) * params.catchmentResponse * bandFactor, 0.08, 2.2)

  const demandUplift = delayed
    ? 0
    : Math.max(0, -localDeparturePct / 100) * params.demandSensitivity * bandFactor

  return {
    inflowMld: params.baselineInflowMld * inflowMultiplier,
    baselineWithdrawalMld: params.baselineWithdrawalMld * (1 + demandUplift),
    distributionLossRate: clamp(params.distributionLossPct / 100, 0, 0.95),
    evaporationLossMld: params.evaporationLossMld * (1 + demandUplift * 0.5),
    environmentalReleaseMld: params.environmentalReleaseMld,
  }
}

export function runHistoricalScenarioSuite(
  year: number,
  params: LocalTranslationParams,
  preventivePolicy: InterventionPolicy,
) {
  const record = getHistoricalEvent(year)
  const runBand = (band: StressBand, policy?: InterventionPolicy) =>
    runDailyWaterBalance({
      horizonDays: params.horizonDays,
      capacityMl: params.storageCapacityMl,
      startingStorageMl: params.startingStorageMl,
      minimumReserveMl: params.minimumReserveMl,
      schedule: (day) => ({
        ...buildHistoricalDayInputs(record, params, band, day),
        policy,
      }),
    })

  return {
    record,
    lower: runBand('lower'),
    central: runBand('central'),
    higher: runBand('higher'),
    centralPreventive: runBand('central', preventivePolicy),
  }
}

/**
 * Runs synchronised Future A (baseline/delayed) and Future B (preventive adaptation)
 * under identical climate, initial storage, demand, and infrastructure assumptions.
 */
export function runParallelFutures(params: {
  record?: EnsoHistoricalRecord
  band?: StressBand
  localParams: LocalTranslationParams
  preventivePolicy: InterventionPolicy
  baselinePolicy?: InterventionPolicy
}) {
  const { record, band = 'central', localParams, preventivePolicy, baselinePolicy = NO_INTERVENTION_POLICY } =
    params

  const baseSchedule = (day: number) =>
    record
      ? buildHistoricalDayInputs(record, localParams, band, day)
      : {
          inflowMld: localParams.baselineInflowMld,
          baselineWithdrawalMld: localParams.baselineWithdrawalMld,
          distributionLossRate: clamp(localParams.distributionLossPct / 100, 0, 0.95),
          evaporationLossMld: localParams.evaporationLossMld,
          environmentalReleaseMld: localParams.environmentalReleaseMld,
        }

  const futureA = runDailyWaterBalance({
    horizonDays: localParams.horizonDays,
    capacityMl: localParams.storageCapacityMl,
    startingStorageMl: localParams.startingStorageMl,
    minimumReserveMl: localParams.minimumReserveMl,
    schedule: (day) => ({ ...baseSchedule(day), policy: baselinePolicy }),
  })

  const futureB = runDailyWaterBalance({
    horizonDays: localParams.horizonDays,
    capacityMl: localParams.storageCapacityMl,
    startingStorageMl: localParams.startingStorageMl,
    minimumReserveMl: localParams.minimumReserveMl,
    schedule: (day) => ({ ...baseSchedule(day), policy: preventivePolicy }),
  })

  let securityDaysGained: number | null = null
  let securityGainLabel = 'Identical horizon outlook'

  if (futureA.daysUntilReserve !== null && futureB.daysUntilReserve !== null) {
    securityDaysGained = futureB.daysUntilReserve - futureA.daysUntilReserve
    securityGainLabel =
      securityDaysGained === 0
        ? '0 days (no reserve timing change)'
        : `${securityDaysGained > 0 ? '+' : ''}${securityDaysGained} days`
  } else if (futureA.daysUntilReserve !== null && futureB.daysUntilReserve === null) {
    const minimumFloorGain = localParams.horizonDays - futureA.daysUntilReserve
    securityDaysGained = minimumFloorGain
    securityGainLabel = `>${minimumFloorGain} days (reserve preserved beyond ${localParams.horizonDays}d horizon)`
  } else if (futureA.daysUntilReserve === null && futureB.daysUntilReserve !== null) {
    const loss = futureB.daysUntilReserve - localParams.horizonDays
    securityDaysGained = loss
    securityGainLabel = `${loss} days`
  } else {
    securityDaysGained = 0
    securityGainLabel = `Both beyond ${localParams.horizonDays}d horizon (+${(
      futureB.finalStorageMl - futureA.finalStorageMl
    ).toFixed(1)} ML retained)`
  }

  return {
    futureA,
    futureB,
    securityDaysGained,
    securityGainLabel,
    storageDifferenceMl: futureB.finalStorageMl - futureA.finalStorageMl,
    unmetDemandReductionMl: futureA.totalUnmetDemandMl - futureB.totalUnmetDemandMl,
  }
}

/**
 * Evaluates the measurable Cost of Waiting ("What if we wait?") for delayDays in [0, 90].
 * Compares delayed intervention (starting at day delayDays + 1) against immediate intervention (day 1).
 */
export function calculateCostOfWaiting(params: {
  localParams: LocalTranslationParams
  preventivePolicy: InterventionPolicy
  delayDays: number
  record?: EnsoHistoricalRecord
  band?: StressBand
}) {
  const { localParams, preventivePolicy, record, band = 'central' } = params
  const delayDays = clamp(Math.round(params.delayDays), 0, 90)

  const immediate = runParallelFutures({
    record,
    band,
    localParams,
    preventivePolicy: { ...preventivePolicy, startDay: 1 },
  })

  const delayed = runParallelFutures({
    record,
    band,
    localParams,
    preventivePolicy: { ...preventivePolicy, startDay: delayDays + 1 },
  })

  const immediateRun = immediate.futureB
  const delayedRun = delayed.futureB
  const noInterventionRun = immediate.futureA

  const additionalWaterConsumedBeforeInterventionMl = Math.max(
    0,
    delayedRun.totalWithdrawalMl - immediateRun.totalWithdrawalMl,
  )

  const waterSecurityDaysLost =
    immediateRun.daysUntilReserve !== null && delayedRun.daysUntilReserve !== null
      ? Math.max(0, immediateRun.daysUntilReserve - delayedRun.daysUntilReserve)
      : immediateRun.daysUntilReserve === null && delayedRun.daysUntilReserve !== null
        ? localParams.horizonDays - delayedRun.daysUntilReserve
        : 0

  return {
    delayDays,
    immediate: immediateRun,
    delayed: delayedRun,
    noIntervention: noInterventionRun,
    additionalWaterConsumedBeforeInterventionMl,
    remainingStorageDifferenceMl: delayedRun.finalStorageMl - immediateRun.finalStorageMl,
    waterSecurityDaysLost,
    unmetDemandDeltaMl: delayedRun.totalUnmetDemandMl - immediateRun.totalUnmetDemandMl,
    essentialCoverageDeltaPp:
      (delayedRun.meanEssentialCoverage - immediateRun.meanEssentialCoverage) * 100,
  }
}

export type MinimumActionInput = {
  startingStorageMl: number
  minimumReserveMl: number
  expectedDailyInflowMld: number
  currentWithdrawalMld: number
  targetDurationDays: number
  essentialRequirementMld: number
  potentialLeakSavingsMld: number
  variableDailyMode?: boolean
  inflowSchedule?: (day: number) => number
}

export type MinimumActionResult = {
  usableStorageMl: number
  maxSustainableWithdrawalMld: number
  requiredDailyReductionMld: number
  requiredPercentageReduction: number
  waterRecoveredFromLeaksMld: number
  remainingConservationRequiredMld: number
  alternativeSupplyRequiredMld: number
  feasibleWithEssentialProtection: boolean
  alreadyBelowReserve: boolean
  infeasibilityReason: string | null
  projectedEndStorageMl: number
}

/**
 * Inverse planning calculator: determines the minimum daily demand/loss reduction
 * required to sustain water above minimum operating reserve for targetDurationDays.
 * Never recommends an intervention that violates essential service requirements.
 */
export function calculateMinimumAction(input: MinimumActionInput): MinimumActionResult {
  const startingStorageMl = Math.max(0, input.startingStorageMl)
  const minimumReserveMl = Math.max(0, input.minimumReserveMl)
  const expectedDailyInflowMld = Math.max(0, input.expectedDailyInflowMld)
  const currentWithdrawalMld = Math.max(0, input.currentWithdrawalMld)
  const targetDurationDays = Math.max(1, Math.round(input.targetDurationDays))
  const essentialRequirementMld = Math.max(0, input.essentialRequirementMld)
  const potentialLeakSavingsMld = Math.max(0, input.potentialLeakSavingsMld)

  const alreadyBelowReserve = startingStorageMl < minimumReserveMl
  const usableStorageMl = Math.max(0, startingStorageMl - minimumReserveMl)

  let maxSustainableWithdrawalMld: number
  if (input.variableDailyMode && input.inflowSchedule) {
    // Numerical binary search on daily simulation to find maximum sustainable withdrawal.
    let low = 0
    let high = Math.max(currentWithdrawalMld * 2, expectedDailyInflowMld + usableStorageMl, 100)
    const capacityMl = Math.max(startingStorageMl, minimumReserveMl, 1) * 2
    for (let iter = 0; iter < 60; iter++) {
      const mid = (low + high) / 2
      const testRun = runDailyWaterBalance({
        horizonDays: targetDurationDays,
        capacityMl,
        startingStorageMl,
        minimumReserveMl,
        schedule: (day) => ({
          inflowMld: input.inflowSchedule!(day),
          baselineWithdrawalMld: mid,
          distributionLossRate: 0,
          evaporationLossMld: 0,
          environmentalReleaseMld: 0,
        }),
      })
      const stayedAboveReserve = testRun.daysUntilReserve === null || testRun.daysUntilReserve >= targetDurationDays
      if (stayedAboveReserve && testRun.finalStorageMl >= minimumReserveMl - 1e-6) {
        low = mid
      } else {
        high = mid
      }
    }
    maxSustainableWithdrawalMld = low
  } else {
    maxSustainableWithdrawalMld = expectedDailyInflowMld + usableStorageMl / targetDurationDays
  }

  const requiredDailyReductionMld = Math.max(0, currentWithdrawalMld - maxSustainableWithdrawalMld)
  const requiredPercentageReduction =
    currentWithdrawalMld > 0 ? clamp((requiredDailyReductionMld / currentWithdrawalMld) * 100, 0, 100) : 0

  const waterRecoveredFromLeaksMld = Math.min(potentialLeakSavingsMld, requiredDailyReductionMld)
  const remainingConservationRequiredMld = Math.max(
    0,
    requiredDailyReductionMld - waterRecoveredFromLeaksMld,
  )

  const alternativeSupplyRequiredMld = Math.max(
    0,
    essentialRequirementMld - maxSustainableWithdrawalMld,
  )
  const feasibleWithEssentialProtection =
    !alreadyBelowReserve && maxSustainableWithdrawalMld + 1e-6 >= essentialRequirementMld

  let infeasibilityReason: string | null = null
  if (alreadyBelowReserve) {
    infeasibilityReason = `Starting storage (${startingStorageMl.toFixed(1)} ML) is already below minimum operating reserve (${minimumReserveMl.toFixed(1)} ML). Immediate supply augmentation or emergency reserve drawdown policy review is required.`
  } else if (!feasibleWithEssentialProtection) {
    infeasibilityReason = `Target of ${targetDurationDays} days allows at most ${maxSustainableWithdrawalMld.toFixed(2)} MLD withdrawal, which is below essential service demand (${essentialRequirementMld.toFixed(2)} MLD). Demand cuts alone cannot reach this duration without violating essential services; ${alternativeSupplyRequiredMld.toFixed(2)} MLD of alternative supply is needed.`
  }

  const plannedWithdrawal = Math.min(currentWithdrawalMld, maxSustainableWithdrawalMld)
  const projectedEndStorageMl = Math.max(
    0,
    startingStorageMl + (expectedDailyInflowMld - plannedWithdrawal) * targetDurationDays,
  )

  return {
    usableStorageMl,
    maxSustainableWithdrawalMld,
    requiredDailyReductionMld,
    requiredPercentageReduction,
    waterRecoveredFromLeaksMld,
    remainingConservationRequiredMld,
    alternativeSupplyRequiredMld,
    feasibleWithEssentialProtection,
    alreadyBelowReserve,
    infeasibilityReason,
    projectedEndStorageMl,
  }
}
