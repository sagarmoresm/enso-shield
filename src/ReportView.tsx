import type { ReactNode } from 'react'
import type { Allocation, Model, Run } from './model'
import { zones } from './model'
import type { Demo } from './operations'
import { recommendations } from './operations'
import { Panel, fmt } from './visuals'
import { disclosure, reportFacts, reportHeaders, reportRows } from './reports'

export function ReportView({
  demo,
  run,
  model,
  baseline,
  optimised,
  actions,
}: {
  demo: Demo
  run: Run
  model: Model
  baseline: Allocation
  optimised: Allocation
  actions?: ReactNode
}) {
  const active = demo.incidents.filter((i) => i.status !== 'Resolved')
  return (
    <div className="print-report">
      <Panel title="Aqua Sentinel municipal planning report" sub={disclosure} action={actions}>
        <dl className="facts panel-body">
          {reportFacts(demo, run, model).map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel title="Zone allocations" sub="Volumes in MLD">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {reportHeaders.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reportRows(run.first, baseline, optimised).map((row) => (
                <tr key={row[0]}>
                  {row.map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Active incidents">
        <div className="panel-body prose">
          {active.length ? (
            active.map((i) => (
              <p key={i.id}>
                {i.id} · {zones[i.zone - 1].name} · {i.type} · {i.severity} · {fmt(i.impact)} MLD · {i.status}
              </p>
            ))
          ) : (
            <p>No active incidents.</p>
          )}
        </div>
      </Panel>
      <Panel title="Recommended actions">
        <div className="panel-body prose">
          {recommendations(demo, run).map((a) => (
            <p key={a.title}>
              <strong>{a.title}.</strong> {a.reason}
            </p>
          ))}
        </div>
      </Panel>
      <footer>{disclosure}</footer>
    </div>
  )
}
