import { useState } from 'react'
import { AlertCircle, CheckCircle2, Droplets, MapPin, ShieldCheck } from 'lucide-react'
import { Panel, fmt, pct, status } from '../visuals'
import { zones, zoneCode, type Run } from '../model'
import type { Demo } from '../operations'
import type { LocalTranslationParams, WaterBalanceResult } from '../ensoEngine'
import type { EarlyActionPlan } from '../ensoPlanner'
import { CardRidge } from './AtlasArtwork'

export type CitizenReport = {
  id: string
  zoneId: number
  issue: 'Pipeline leak' | 'Low pressure' | 'Irregular supply'
  note: string
  timestamp: string
}

export function CitizenBoard({
  networkRun,
  baselineBalance,
  localParams,
  plan,
  demo,
  citizenReports,
  onSubmitReport,
  onSwitchToGov,
}: {
  networkRun: Run
  baselineBalance: WaterBalanceResult
  localParams: LocalTranslationParams
  plan: EarlyActionPlan
  demo: Demo
  citizenReports: CitizenReport[]
  onSubmitReport: (zoneId: number, issue: CitizenReport['issue'], note: string) => void
  onSwitchToGov: () => void
}) {
  const [selectedZoneId, setSelectedZoneId] = useState(1)
  const [issueType, setIssueType] = useState<CitizenReport['issue']>('Pipeline leak')
  const [note, setNote] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const zone = zones[selectedZoneId - 1]
  const row = networkRun.first.rows[selectedZoneId - 1]
  const zoneIncidents = demo.incidents.filter((i) => i.zone === selectedZoneId && i.status !== 'Resolved')
  const storagePct =
    localParams.storageCapacityMl > 0
      ? (localParams.startingStorageMl / localParams.storageCapacityMl) * 100
      : 0
  const days = baselineBalance.daysUntilReserve

  const stageGuidance: Record<number, { statusLabel: string; tone: string; advice: string }> = {
    1: {
      statusLabel: 'Normal monitoring',
      tone: 'success',
      advice: 'Standard municipal supply schedule active. Report visible street leaks promptly.',
    },
    2: {
      statusLabel: 'Preparedness advisory',
      tone: 'cyan',
      advice: 'Moderate climate stress tracked. Avoid hose washing and check household float valves.',
    },
    3: {
      statusLabel: 'Voluntary conservation',
      tone: 'warning',
      advice: 'Targeted non-essential water reduction requested to extend city reserve.',
    },
    4: {
      statusLabel: 'Essential priority mode',
      tone: 'warm',
      advice: 'Critical reserve protection active. Hospitals and drinking water points remain protected.',
    },
  }

  const guidance = stageGuidance[plan.currentStage] ?? stageGuidance[1]

  return (
    <div className="enso-stack">
      <section className="enso-hero" aria-label="Butibori Citizen Water Portal">
        <div>
          <h1>Butibori Public Water Portal</h1>
          <p className="enso-hero-sub">
            Live supply status, ward coverage, and leak reporting · Butibori Nagar Parishad
          </p>
        </div>
        <div className="enso-hero-actions">
          <span className={'enso-pill ' + guidance.tone}>
            Stage {plan.currentStage} · {guidance.statusLabel}
          </span>
          <button className="button small" onClick={onSwitchToGov}>
            Authority View
          </button>
        </div>
      </section>

      <div className="metrics four">
        <div className="metric panel">
          <span className="metric-label">
            <span className="metric-icon">
              <Droplets size={16} />
            </span>
            City reservoir level
          </span>
          <span className="value-row">
            <span className="metric-main mono">
              {fmt(storagePct, 0)}
              <small>%</small>
            </span>
          </span>
          <span className="metric-note mono">
            {fmt(localParams.startingStorageMl, 0)} / {fmt(localParams.storageCapacityMl, 0)} ML stored
          </span>
          <CardRidge tone="teal" />
        </div>

        <div className="metric panel">
          <span className="metric-label">
            <span className="metric-icon">
              <AlertCircle size={16} />
            </span>
            Reserve buffer outlook
          </span>
          <span className="value-row">
            <span className="metric-main mono">
              {days === null ? `>${localParams.horizonDays}` : days}
              <small>days</small>
            </span>
          </span>
          <span className="metric-note">
            {days === null ? 'Beyond simulation horizon' : 'Until minimum operating reserve'}
          </span>
          <CardRidge tone="peach" />
        </div>

        <div className="metric panel">
          <span className="metric-label">
            <span className="metric-icon">
              <ShieldCheck size={16} />
            </span>
            Essential services
          </span>
          <span className="value-row">
            <span className="metric-main mono">{pct(networkRun.first.essential)}</span>
          </span>
          <span className="metric-note">Hospitals &amp; critical supply coverage</span>
          <CardRidge tone="sage" />
        </div>

        <div className="metric panel">
          <span className="metric-label">
            <span className="metric-icon">
              <MapPin size={16} />
            </span>
            {zoneCode(selectedZoneId)} supply status
          </span>
          <span className="value-row">
            <span className="metric-main mono">{pct(row.coverage)}</span>
          </span>
          <span className="metric-note">
            {zone.name} · {status(row.coverage)}
          </span>
          <CardRidge tone="lavender" />
        </div>
      </div>

      <div className="enso-grid-2">
        <Panel
          title="Your ward / zone supply"
          sub="Select your Butibori distribution zone (simulated municipal schedule)"
          action={
            <select
              aria-label="Select your ward or zone"
              value={selectedZoneId}
              onChange={(e) => setSelectedZoneId(Number(e.target.value))}
            >
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {zoneCode(z.id)} · {z.name}
                </option>
              ))}
            </select>
          }
        >
          <div className="panel-body" style={{ display: 'grid', gap: 12 }}>
            <div className="dayzero-stats" style={{ borderTop: 0, paddingTop: 0 }}>
              <div className="dayzero-stat">
                <span>Delivered today</span>
                <strong>{fmt(row.delivered, 2)} MLD</strong>
              </div>
              <div className="dayzero-stat">
                <span>Zone demand</span>
                <strong>{fmt(row.demand, 2)} MLD</strong>
              </div>
              <div className="dayzero-stat">
                <span>Estimated pressure</span>
                <strong>{fmt(3.2 * row.coverage, 1)} bar</strong>
              </div>
            </div>

            <div className={'enso-alert ' + (zoneIncidents.length ? '' : 'info')}>
              {zoneIncidents.length ? (
                <>
                  <AlertCircle size={16} style={{ flexShrink: 0, color: 'var(--warm)' }} />
                  <span>
                    Active network alert in {zone.name}: {zoneIncidents[0].id} ({zoneIncidents[0].type}). Municipal crews notified.
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} style={{ flexShrink: 0, color: 'var(--success-token)' }} />
                  <span>{guidance.advice}</span>
                </>
              )}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ward / Zone</th>
                    <th>Coverage</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {networkRun.first.rows.map((r, i) => (
                    <tr
                      key={r.id}
                      style={{
                        background: r.id === selectedZoneId ? 'var(--raised)' : undefined,
                        cursor: 'pointer',
                      }}
                      onClick={() => setSelectedZoneId(r.id)}
                    >
                      <td>
                        <span className="mono" style={{ color: 'var(--secondary)', marginRight: 8 }}>
                          {zoneCode(r.id)}
                        </span>
                        {zones[i].name}
                      </td>
                      <td className="mono">{pct(r.coverage)}</td>
                      <td>
                        <span className={'badge ' + status(r.coverage).toLowerCase()}>
                          {status(r.coverage)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>

        <div className="enso-stack">
          <Panel
            title="Report a pipeline leak or shortage"
            sub="Submitted reports appear directly on the Government Water Network board"
          >
            <form
              className="panel-body"
              style={{ display: 'grid', gap: 12 }}
              onSubmit={(e) => {
                e.preventDefault()
                onSubmitReport(selectedZoneId, issueType, note.trim())
                setNote('')
                setSubmitted(true)
                window.setTimeout(() => setSubmitted(false), 3500)
              }}
            >
              <div className="param-grid" style={{ padding: 0 }}>
                <label className="param-field">
                  <span>Distribution zone</span>
                  <select
                    aria-label="Report zone"
                    value={selectedZoneId}
                    onChange={(e) => setSelectedZoneId(Number(e.target.value))}
                  >
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {zoneCode(z.id)} · {z.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="param-field">
                  <span>Issue type</span>
                  <select
                    aria-label="Report issue type"
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value as CitizenReport['issue'])}
                  >
                    <option value="Pipeline leak">Pipeline leak</option>
                    <option value="Low pressure">Low pressure</option>
                    <option value="Irregular supply">Irregular supply</option>
                  </select>
                </label>
              </div>
              <label className="param-field">
                <span>Location note (optional)</span>
                <input
                  type="text"
                  placeholder="Street or landmark near main line"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  style={{
                    padding: '7px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--paper)',
                  }}
                />
              </label>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <button className="button primary" type="submit">
                  Submit Citizen Report
                </button>
                {submitted && (
                  <span className="enso-pill success">Logged to municipal register</span>
                )}
              </div>
            </form>
          </Panel>

          <Panel
            title="Recent citizen reports"
            sub={citizenReports.length ? `${citizenReports.length} submitted in this session` : 'No citizen reports submitted yet'}
          >
            <div className="panel-body" style={{ display: 'grid', gap: 8 }}>
              {citizenReports.length ? (
                citizenReports.slice(0, 4).map((rep) => (
                  <div
                    key={rep.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'var(--raised)',
                      fontSize: 12.5,
                    }}
                  >
                    <div>
                      <strong className="mono">{rep.id}</strong> · {zones[rep.zoneId - 1].name} · {rep.issue}
                      {rep.note && <div style={{ color: 'var(--secondary)' }}>{rep.note}</div>}
                    </div>
                    <span className="mono" style={{ color: 'var(--secondary)', whiteSpace: 'nowrap' }}>
                      {rep.timestamp.slice(11, 16)} UTC
                    </span>
                  </div>
                ))
              ) : (
                <p style={{ fontSize: 12.5, color: 'var(--secondary)' }}>
                  Submit a leak report above to trigger a live simulated flow check in the Government Board.
                </p>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
