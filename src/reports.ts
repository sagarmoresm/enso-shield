import { fmt, pct } from './visuals'
import { zones, zoneCode, simulate } from './model'
import type { Model, Run, Allocation } from './model'
import type { Demo } from './operations'
import { recommendations } from './operations'
import {
  DEFAULT_LOCAL_PARAMS,
  DEFAULT_PREVENTIVE_POLICY,
  STRESS_MULTIPLIERS,
  calculateCostOfWaiting,
  getHistoricalEvent,
  runParallelFutures,
  type InterventionPolicy,
  type LocalTranslationParams,
  type StressBand,
} from './ensoEngine'

export type EnsoReportContext = {
  selectedYear: number
  selectedBand: StressBand
  localParams: LocalTranslationParams
  preventivePolicy: InterventionPolicy
  delayDays: number
}

export const DEFAULT_ENSO_REPORT_CONTEXT: EnsoReportContext = {
  selectedYear: 2002,
  selectedBand: 'central',
  localParams: DEFAULT_LOCAL_PARAMS,
  preventivePolicy: DEFAULT_PREVENTIVE_POLICY,
  delayDays: 14,
}

export function reportRows(applied: Allocation, baseline: Allocation, optimised: Allocation) {
  return applied.rows.map((r, i) => [
    zoneCode(r.id),
    zones[i].name,
    fmt(r.demand),
    fmt(baseline.rows[i].delivered),
    fmt(optimised.rows[i].delivered),
    fmt(r.delivered),
    fmt(r.lost),
    fmt(r.shortage),
  ])
}

export const reportHeaders = [
  'Zone',
  'Distribution area',
  'Demand',
  'Baseline',
  'Optimised',
  'Delivered',
  'Loss',
  'Shortage',
]

export function reportFacts(
  demo: Demo,
  run: Run,
  model: Model,
  enso: EnsoReportContext = DEFAULT_ENSO_REPORT_CONTEXT,
) {
  const a = run.first,
    s = demo.scenario
  const comparison = simulate(
    model,
    { ...s, conserve: 0, repair: false, emergency: 0 },
    false,
    demo.leaks,
  ).first
  const record = getHistoricalEvent(enso.selectedYear)
  const parallel = runParallelFutures({
    record,
    band: enso.selectedBand,
    localParams: enso.localParams,
    preventivePolicy: enso.preventivePolicy,
  })
  const waiting = calculateCostOfWaiting({
    localParams: enso.localParams,
    preventivePolicy: enso.preventivePolicy,
    delayDays: enso.delayDays,
    record,
    band: enso.selectedBand,
  })
  const reserveA =
    parallel.futureA.daysUntilReserve === null
      ? `Beyond ${enso.localParams.horizonDays}d horizon`
      : `Day ${parallel.futureA.daysUntilReserve}`
  const reserveB =
    parallel.futureB.daysUntilReserve === null
      ? `Beyond ${enso.localParams.horizonDays}d horizon`
      : `Day ${parallel.futureB.daysUntilReserve}`

  return [
    ['Platform', 'ENSO SHIELD — El Niño Early Warning & Municipal Water Resilience System'],
    ['Generated', new Date().toLocaleString('en-IN')],
    ['Location', 'Butibori Nagar Parishad, Maharashtra (20.93°N, 79.00°E)'],
    [
      'Observed ENSO context (IMD)',
      `${record.year} (${record.classification} El Niño) · National SW Monsoon seasonal departure ${record.seasonal > 0 ? '+' : ''}${record.seasonal.toFixed(1)}% LPA (not local Butibori gauge data)`,
    ],
    [
      'ENSO Water Day Zero (Modelled)',
      `${STRESS_MULTIPLIERS[enso.selectedBand].label} · ${fmt(enso.localParams.startingStorageMl, 0)} ML start / ${fmt(enso.localParams.minimumReserveMl, 0)} ML min reserve · Future A ${reserveA} vs Future B ${reserveB} (${parallel.securityGainLabel})`,
    ],
    [
      'Cost of waiting',
      `${enso.delayDays}-day intervention delay loses ${waiting.waterSecurityDaysLost} security day(s) and consumes ${fmt(waiting.additionalWaterConsumedBeforeInterventionMl, 1)} ML extra before adaptation`,
    ],
    [
      'Network scenario',
      s.name +
        ' · ' +
        (demo.optimised ? 'Priority and fairness' : 'Proportional') +
        ' allocation · seed ' +
        demo.seed,
    ],
    ['Data distinction', 'IMD national departures are observed; municipal water & reservoir metrics are simulated.'],
    [
      'Daily zone water balance',
      `${fmt(a.gross)} MLD available, ${fmt(a.demand)} MLD demand, ${fmt(a.shortage)} MLD unmet, ${fmt(a.loss)} MLD distribution loss`,
    ],
    [
      'Zone coverage',
      `${pct(a.coverage)} total, ${pct(a.essential)} essential, ${pct(a.residential)} residential`,
    ],
    [
      'Before intervention',
      `Proportional plan with no intervention: ${fmt(comparison.shortage)} MLD unmet, ${pct(comparison.essential)} essential coverage, ${pct(comparison.residential)} residential coverage`,
    ],
    [
      'Network interventions',
      `${s.conserve}% eligible conservation, ${s.emergency} MLD emergency supply, repair ${s.repair ? 'enabled' : 'disabled'} · ${demo.leaks.length} injected segments`,
    ],
    [
      'Model validation',
      `Held-out regression MAE ${fmt(model.model.mae, 3)} MLD, weekly baseline MAE ${fmt(model.baseline.mae, 3)} MLD`,
    ],
    [
      'Limitations',
      'Historical replay does not predict the next El Niño; national rainfall does not directly represent Butibori; deployment requires calibrated municipal records.',
    ],
  ]
}

export const disclosure = 'ENSO SHIELD Hackathon Prototype — IMD national records + simulated municipal data.'

export async function exportReport(
  format: 'csv' | 'pdf',
  demo: Demo,
  run: Run,
  baseline: Allocation,
  optimised: Allocation,
  model: Model,
  enso: EnsoReportContext = DEFAULT_ENSO_REPORT_CONTEXT,
) {
  const facts = reportFacts(demo, run, model, enso)
  const rows = reportRows(run.first, baseline, optimised)
  const incidents = demo.incidents
    .filter((i) => i.status !== 'Resolved')
    .map((i) => [i.id, zoneCode(i.zone), i.type, i.severity, i.status, fmt(i.impact) + ' MLD'])
  const recs = recommendations(demo, run).map((a) => [a.title, a.reason])
  if (format === 'csv') {
    const table = [
      ['ENSO SHIELD climate & municipal water planning report'],
      ...facts,
      [],
      ['Zone allocations (MLD)'],
      reportHeaders,
      ...rows,
      [],
      ['Active incidents'],
      ['ID', 'Zone', 'Type', 'Severity', 'Status', 'Impact'],
      ...incidents,
      [],
      ['Recommended actions'],
      ...recs,
      [],
      [disclosure],
    ]
    const data = table
      .map((row) => row.map((value) => '"' + value.replaceAll('"', '""') + '"').join(','))
      .join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', data], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'enso-shield-resilience-report.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  doc.setProperties({ title: 'ENSO SHIELD Municipal Water Resilience Report' })
  doc.setFillColor('#07111F')
  doc.roundedRect(14, 12, 182, 26, 2, 2, 'F')
  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor('#F1F5F9')
  doc.text('ENSO SHIELD', 20, 22)
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor('#36D5E7')
  doc.text('El Nino Early Warning & Municipal Water Resilience Report', 20, 30)
  doc.setTextColor('#F1F5F9')
  doc.text('Butibori, Maharashtra', 190, 22, { align: 'right' })
  doc.setTextColor('#9BAEC4')
  doc.text('IMD + SIMULATED DATA', 190, 30, { align: 'right' })
  const theme = {
    margin: { left: 14, right: 14, top: 16, bottom: 19 },
    styles: { fontSize: 8.8, cellPadding: 2.4 },
    headStyles: { fillColor: '#0D1B2B' },
  }
  autoTable(doc, {
    ...theme,
    startY: 44,
    columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold' } },
    body: facts,
  })
  doc.addPage()
  doc.setFontSize(14).setTextColor('#0D1B2B')
  doc.text('Zone allocations in MLD', 14, 19)
  autoTable(doc, { ...theme, startY: 25, head: [reportHeaders], body: rows })
  autoTable(doc, {
    ...theme,
    head: [['Active incidents', 'Zone', 'Type', 'Severity', 'Status', 'Impact']],
    body: incidents.length ? incidents : [['No open incidents']],
  })
  autoTable(doc, { ...theme, head: [['Recommended action', 'Supporting data']], body: recs })
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    doc.setFontSize(8)
    doc.setTextColor('#607187')
    doc.text(disclosure, 14, 286)
    doc.text(page + ' / ' + pages, 196, 286, { align: 'right' })
  }
  doc.save('enso-shield-resilience-report.pdf')
}
