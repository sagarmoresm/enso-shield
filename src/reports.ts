import { fmt, pct } from './visuals'
import { zones, zoneCode, simulate } from './model'
import type { Model, Run, Allocation } from './model'
import type { Demo } from './operations'
import { recommendations } from './operations'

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
export function reportFacts(demo: Demo, run: Run, model: Model) {
  const a = run.first,
    s = demo.scenario
  const comparison = simulate(
    model,
    { ...s, conserve: 0, repair: false, emergency: 0 },
    false,
    demo.leaks,
  ).first
  return [
    ['Generated', new Date().toLocaleString('en-IN')],
    ['Location', 'Butibori, Maharashtra'],
    [
      'Scenario',
      s.name +
        ' · ' +
        (demo.optimised ? 'Priority and fairness' : 'Proportional') +
        ' allocation · seed ' +
        demo.seed,
    ],
    ['Data source', 'Deterministic synthetic data. All infrastructure is illustrative.'],
    [
      'Water balance',
      `${fmt(a.gross)} MLD available, ${fmt(a.demand)} MLD demand, ${fmt(a.shortage)} MLD unmet, ${fmt(a.loss)} MLD distribution loss`,
    ],
    [
      'Coverage',
      `${pct(a.coverage)} total, ${pct(a.essential)} essential, ${pct(a.residential)} residential`,
    ],
    [
      'Before intervention',
      `Proportional plan with no intervention: ${fmt(comparison.shortage)} MLD unmet, ${pct(comparison.essential)} essential coverage, ${pct(comparison.residential)} residential coverage`,
    ],
    [
      'Climate assumptions',
      `Temperature +${s.heat} °C, ${s.rain}% rainfall deficit, ${s.cut}% source cut, ${s.extra} pp additional loss, ${s.growth}% growth`,
    ],
    [
      'Source and policy',
      `${fmt(s.supply)} MLD base source, ${s.floor}% residential service target, industrial priority ${s.industry}/5`,
    ],
    [
      'Storage assumptions',
      `${s.storage}% opening storage, ${s.inflow} MLD inflow, ${s.draw} MLD release limit, ${s.days} days`,
    ],
    [
      'Storage outlook',
      `${fmt(run.daily.at(-1)!.storage)} ML on day ${s.days}. ${run.depletion ? 'First empty on day ' + run.depletion : 'No depletion within the simulation period'}.`,
    ],
    [
      'Interventions',
      `${s.conserve}% eligible conservation, ${s.emergency} MLD emergency supply, repair ${s.repair ? 'enabled' : 'disabled'} · ${demo.leaks.length} injected segments`,
    ],
    [
      'Model validation',
      `Held-out regression MAE ${fmt(model.model.mae, 3)} MLD, weekly baseline MAE ${fmt(model.baseline.mae, 3)} MLD`,
    ],
    [
      'Limitation',
      'Synthetic validation only. Field verification, hydraulic modelling and engineering review are needed for deployment.',
    ],
  ]
}
export const disclosure = 'Hackathon prototype — simulated municipal data.'
export async function exportReport(
  format: 'csv' | 'pdf',
  demo: Demo,
  run: Run,
  baseline: Allocation,
  optimised: Allocation,
  model: Model,
) {
  const facts = reportFacts(demo, run, model)
  const rows = reportRows(run.first, baseline, optimised)
  const incidents = demo.incidents
    .filter((i) => i.status !== 'Resolved')
    .map((i) => [i.id, zoneCode(i.zone), i.type, i.severity, i.status, fmt(i.impact) + ' MLD'])
  const recs = recommendations(demo, run).map((a) => [a.title, a.reason])
  if (format === 'csv') {
    const table = [
      ['Aqua Sentinel municipal planning report'],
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
    a.download = 'aqua-sentinel-planning.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  doc.setProperties({ title: 'Aqua Sentinel municipal planning report' })
  doc.setFillColor('#0c2340')
  doc.roundedRect(14, 12, 182, 26, 2, 2, 'F')
  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor('#ffffff')
  doc.text('Aqua Sentinel', 20, 23)
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor('#cae6ff')
  doc.text('Municipal water planning report', 20, 31)
  doc.text('Butibori, Maharashtra', 190, 23, { align: 'right' })
  doc.text('SIMULATED DATA', 190, 31, { align: 'right' })
  const theme = {
    margin: { left: 14, right: 14, top: 16, bottom: 19 },
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: '#0c2340' },
  }
  autoTable(doc, {
    ...theme,
    startY: 44,
    columnStyles: { 0: { cellWidth: 43, fontStyle: 'bold' } },
    body: facts,
  })
  doc.addPage()
  doc.setFontSize(14).setTextColor('#10243b')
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
  doc.save('aqua-sentinel-planning.pdf')
}
