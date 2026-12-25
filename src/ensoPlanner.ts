import {
  NO_INTERVENTION_POLICY,
  runParallelFutures,
  type EnsoHistoricalRecord,
  type InterventionPolicy,
  type LocalTranslationParams,
  type StressBand,
  type WaterBalanceResult,
} from './ensoEngine.ts'

export type PlannerStageId = 1 | 2 | 3 | 4

export type PlannerThresholds = {
  watchReserveDays: number
  preparednessReserveDays: number
  conservationReserveDays: number
  emergencyReserveDays: number
  excessLossPctThreshold: number
}

export const DEFAULT_PLANNER_THRESHOLDS: PlannerThresholds = {
  watchReserveDays: 120,
  preparednessReserveDays: 75,
  conservationReserveDays: 50,
  emergencyReserveDays: 30,
  excessLossPctThreshold: 12,
}

export type EarlyActionRecommendation = {
  id: string
  stage: PlannerStageId
  stageName: string
  title: string
  active: boolean
  whyTriggered: string
  reviewCadence: string
  estimatedImprovement: string
  underlyingAssumptions: string
  relevantSimulationData: string
  suggestedRoute?: string
}

export type EarlyActionPlan = {
  currentStage: PlannerStageId
  currentStageLabel: string
  policyDisclaimer: string
  recommendations: EarlyActionRecommendation[]
  stageSummaries: {
    stage: PlannerStageId
    name: string
    status: 'Triggered' | 'Standby'
    thresholdLabel: string
  }[]
}

/**
 * Generates an illustrative staged municipal adaptation plan directly from the
 * active water balance simulation, network leak state, and configurable thresholds.
 */
export function generateEarlyActionPlan(params: {
  baselineRun: WaterBalanceResult
  preventiveRun: WaterBalanceResult
  localParams: LocalTranslationParams
  preventivePolicy: InterventionPolicy
  thresholds: PlannerThresholds
  activeLeakCount: number
  record?: EnsoHistoricalRecord
  band?: StressBand
}): EarlyActionPlan {
  const {
    baselineRun,
    preventiveRun,
    localParams,
    preventivePolicy,
    thresholds,
    activeLeakCount,
    record,
    band = 'central',
  } = params

  const daysToReserve = baselineRun.daysUntilReserve
  const effectiveReserveDays = daysToReserve ?? localParams.horizonDays + 1
  const lossPct = localParams.distributionLossPct
  const storagePct =
    localParams.storageCapacityMl > 0
      ? (localParams.startingStorageMl / localParams.storageCapacityMl) * 100
      : 0

  const stage4Active =
    effectiveReserveDays <= thresholds.emergencyReserveDays ||
    baselineRun.meanEssentialCoverage < 0.98
  const stage3Active =
    !stage4Active &&
    (effectiveReserveDays <= thresholds.conservationReserveDays ||
      baselineRun.totalUnmetDemandMl > 1)
  const stage2Active =
    !stage4Active &&
    !stage3Active &&
    (effectiveReserveDays <= thresholds.preparednessReserveDays ||
      lossPct >= thresholds.excessLossPctThreshold ||
      activeLeakCount > 0)
  const currentStage: PlannerStageId = stage4Active
    ? 4
    : stage3Active
      ? 3
      : stage2Active
        ? 2
        : 1

  const stageLabels: Record<PlannerStageId, string> = {
    1: 'Stage 1 — Climate watch',
    2: 'Stage 2 — Preparedness',
    3: 'Stage 3 — Conservation',
    4: 'Stage 4 — Emergency response',
  }

  // Compute exact isolated simulation deltas for each policy lever.
  const leakRepairComparison = runParallelFutures({
    record,
    band,
    localParams,
    baselinePolicy: NO_INTERVENTION_POLICY,
    preventivePolicy: {
      ...NO_INTERVENTION_POLICY,
      leakReductionPctPts: Math.max(2.5, preventivePolicy.leakReductionPctPts),
    },
  })

  const conservationComparison = runParallelFutures({
    record,
    band,
    localParams,
    baselinePolicy: NO_INTERVENTION_POLICY,
    preventivePolicy: {
      ...NO_INTERVENTION_POLICY,
      conservationPct: Math.max(10, preventivePolicy.conservationPct),
    },
  })

  const priorityComparison = runParallelFutures({
    record,
    band,
    localParams,
    baselinePolicy: NO_INTERVENTION_POLICY,
    preventivePolicy: {
      ...NO_INTERVENTION_POLICY,
      optimisedPriority: true,
    },
  })

  const emergencySupplyComparison = runParallelFutures({
    record,
    band,
    localParams,
    baselinePolicy: NO_INTERVENTION_POLICY,
    preventivePolicy: {
      ...NO_INTERVENTION_POLICY,
      externalSupplyMld: Math.max(1.5, preventivePolicy.externalSupplyMld),
    },
  })

  const reserveLabel =
    daysToReserve !== null ? `Day ${daysToReserve}` : `Beyond ${localParams.horizonDays} days`

  const recommendations: EarlyActionRecommendation[] = [
    {
      id: 'watch-monitoring',
      stage: 1,
      stageName: 'Climate watch',
      title: 'Increase intake & flow monitoring frequency',
      active: true,
      whyTriggered: record
        ? `Historical replay context (${record.year} ${record.classification} El Niño, ${record.seasonal > 0 ? '+' : ''}${record.seasonal}% national seasonal departure) places reservoir tracking at ${storagePct.toFixed(0)}% of capacity.`
        : `Baseline monitoring active at ${storagePct.toFixed(0)}% opening reservoir storage (${localParams.startingStorageMl.toFixed(0)} ML).`,
      reviewCadence: 'Review weekly alongside IMD seasonal updates and reservoir gauge logs.',
      estimatedImprovement: `Establishes early baseline before reserve threshold (${reserveLabel}); combined preventive policy yields ${preventiveRun.finalStorageMl - baselineRun.finalStorageMl >= 0 ? '+' : ''}${(preventiveRun.finalStorageMl - baselineRun.finalStorageMl).toFixed(1)} ML retained.`,
      underlyingAssumptions:
        'Illustrative policy assuming daily inflow telemetry and zone meter logging are verified by operators.',
      relevantSimulationData: `Opening ${localParams.startingStorageMl.toFixed(0)} ML · Reserve ${localParams.minimumReserveMl.toFixed(0)} ML · Day-1 net depletion ${baselineRun.firstDayNetDepletionMld.toFixed(2)} MLD`,
      suggestedRoute: 'network',
    },
    {
      id: 'prep-leaks',
      stage: 2,
      stageName: 'Preparedness',
      title: 'Inspect abnormal pipeline losses & test leak repair savings',
      active:
        currentStage >= 2 ||
        lossPct >= thresholds.excessLossPctThreshold ||
        activeLeakCount > 0,
      whyTriggered:
        activeLeakCount > 0
          ? `${activeLeakCount} active network anomaly alert(s) and ${lossPct.toFixed(1)}% modelled distribution loss.`
          : lossPct >= thresholds.excessLossPctThreshold
            ? `Modelled distribution loss (${lossPct.toFixed(1)}%) meets or exceeds illustrative threshold (${thresholds.excessLossPctThreshold}%).`
            : `Standby check: reserve horizon is ${reserveLabel} (preparedness threshold: ${thresholds.preparednessReserveDays} days).`,
      reviewCadence: 'Review every 48–72 hours until distribution loss drops below trigger threshold.',
      estimatedImprovement: `Reducing distribution loss by ${Math.max(2.5, preventivePolicy.leakReductionPctPts).toFixed(1)} pp recovers ${leakRepairComparison.futureB.totalWaterRecoveredMl.toFixed(1)} ML over ${localParams.horizonDays} days (${leakRepairComparison.securityGainLabel}).`,
      underlyingAssumptions: `Assumes ${Math.max(2.5, preventivePolicy.leakReductionPctPts).toFixed(1)} percentage points of pipe loss are repairable without supply interruption.`,
      relevantSimulationData: `Total baseline distribution loss: ${baselineRun.totalDistributionLossMl.toFixed(1)} ML · Active leaks: ${activeLeakCount}`,
      suggestedRoute: 'incidents',
    },
    {
      id: 'prep-release',
      stage: 2,
      stageName: 'Preparedness',
      title: 'Review reservoir release & evaporation assumptions',
      active: currentStage >= 2,
      whyTriggered:
        currentStage >= 2
          ? `Baseline reserve countdown (${reserveLabel}) crossed Stage 2 preparedness threshold (${thresholds.preparednessReserveDays} days).`
          : `Standby: triggers if simulated days to minimum reserve fall to or below ${thresholds.preparednessReserveDays} days.`,
      reviewCadence: 'Review bi-weekly with municipal water works engineers.',
      estimatedImprovement: `Testing conservation + release calibration shifts end-of-horizon storage from ${baselineRun.finalStorageMl.toFixed(1)} ML to ${preventiveRun.finalStorageMl.toFixed(1)} ML.`,
      underlyingAssumptions: `Uses illustrative evaporation (${localParams.evaporationLossMld.toFixed(2)} MLD) and environmental release (${localParams.environmentalReleaseMld.toFixed(2)} MLD).`,
      relevantSimulationData: `Baseline inflow ${localParams.baselineInflowMld.toFixed(1)} MLD · Inflow delay ${localParams.inflowDelayDays} days`,
      suggestedRoute: 'future-simulator',
    },
    {
      id: 'cons-demand',
      stage: 3,
      stageName: 'Conservation',
      title: 'Review non-essential demand & test staged conservation',
      active: currentStage >= 3,
      whyTriggered:
        currentStage >= 3
          ? `Baseline reserve countdown (${reserveLabel}) reached Stage 3 conservation threshold (${thresholds.conservationReserveDays} days) or unmet demand emerged.`
          : `Standby: triggers when days to minimum reserve reach ≤ ${thresholds.conservationReserveDays} days.`,
      reviewCadence: 'Review every 7 days and adjust conservation tier based on observed reservoir level.',
      estimatedImprovement: `A ${Math.max(10, preventivePolicy.conservationPct).toFixed(0)}% non-essential demand cut conserves ${conservationComparison.futureB.totalWaterConservedMl.toFixed(1)} ML (${conservationComparison.securityGainLabel}).`,
      underlyingAssumptions:
        'Essential services remain 100% exempt from demand curtailment; reduction applies to eligible non-essential share.',
      relevantSimulationData: `Baseline unmet demand: ${baselineRun.totalUnmetDemandMl.toFixed(1)} ML · Mean residential coverage: ${(baselineRun.meanResidentialCoverage * 100).toFixed(1)}%`,
      suggestedRoute: 'future-simulator',
    },
    {
      id: 'emerg-essential',
      stage: 4,
      stageName: 'Emergency response',
      title: 'Protect essential service requirements via priority allocation',
      active: currentStage >= 4 || baselineRun.meanEssentialCoverage < 0.999,
      whyTriggered:
        currentStage >= 4
          ? `Critical threshold: reserve reached at ${reserveLabel} (≤ ${thresholds.emergencyReserveDays} days) or essential coverage fell to ${(baselineRun.meanEssentialCoverage * 100).toFixed(1)}%.`
          : `Standby: triggers at ≤ ${thresholds.emergencyReserveDays} days to reserve or any essential service shortfall.`,
      reviewCadence: 'Daily operational review by municipal control room.',
      estimatedImprovement: `Priority staging raises mean essential coverage from ${(priorityComparison.futureA.meanEssentialCoverage * 100).toFixed(1)}% to ${(priorityComparison.futureB.meanEssentialCoverage * 100).toFixed(1)}%.`,
      underlyingAssumptions:
        'Requires operational valve/schedule control across the 8 municipal distribution zones.',
      relevantSimulationData: `Baseline essential coverage: ${(baselineRun.meanEssentialCoverage * 100).toFixed(1)}% · Preventive: ${(preventiveRun.meanEssentialCoverage * 100).toFixed(1)}%`,
      suggestedRoute: 'allocation',
    },
    {
      id: 'emerg-supply',
      stage: 4,
      stageName: 'Emergency response',
      title: 'Evaluate alternative & emergency water supplies',
      active: currentStage >= 4,
      whyTriggered:
        currentStage >= 4
          ? `High drawdown risk (${reserveLabel}); evaluate supplemental tankers, conjunctive groundwater, or inter-basin transfer.`
          : `Standby: triggers when emergency response stage activates (≤ ${thresholds.emergencyReserveDays} days).`,
      reviewCadence: 'Review 48 hours prior to conservation stage escalation.',
      estimatedImprovement: `Introducing ${Math.max(1.5, preventivePolicy.externalSupplyMld).toFixed(1)} MLD external supply adds ${emergencySupplyComparison.futureB.totalExternalSupplyMl.toFixed(1)} ML direct water (${emergencySupplyComparison.securityGainLabel}).`,
      underlyingAssumptions:
        'Assumes external supply source quality, treatment capacity, and tanker/pipeline logistics are pre-verified.',
      relevantSimulationData: `Preventive external supply configured: ${preventivePolicy.externalSupplyMld.toFixed(1)} MLD`,
      suggestedRoute: 'future-simulator',
    },
  ]

  const stageSummaries = ([1, 2, 3, 4] as const).map((stage) => ({
    stage,
    name: stageLabels[stage],
    status: (currentStage >= stage ? 'Triggered' : 'Standby') as 'Triggered' | 'Standby',
    thresholdLabel:
      stage === 1
        ? `Watch ≤ ${thresholds.watchReserveDays}d`
        : stage === 2
          ? `≤ ${thresholds.preparednessReserveDays}d or loss ≥ ${thresholds.excessLossPctThreshold}%`
          : stage === 3
            ? `≤ ${thresholds.conservationReserveDays}d`
            : `≤ ${thresholds.emergencyReserveDays}d or essential < 98%`,
  }))

  return {
    currentStage,
    currentStageLabel: stageLabels[currentStage],
    policyDisclaimer:
      'Illustrative planning policies derived from simulated water balance thresholds — not official municipal or government directives.',
    recommendations,
    stageSummaries,
  }
}
