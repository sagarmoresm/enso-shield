import {
  ArrowRight,
  ChevronRight,
  Clock3,
  GitCompareArrows,
  History,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react'
import { Panel, fmt, pct } from '../visuals'
import { Metric } from '../views'
import {
  HISTORICAL_ENSO_DATA,
  type EnsoHistoricalRecord,
  type LocalTranslationParams,
  type WaterBalanceResult,
} from '../ensoEngine'
import type { Run } from '../model'
import { WaterDayZero } from './WaterDayZero'
import { PacificMechanism } from './PacificMechanism'
import { MiniVistaThumb } from './AtlasArtwork'

export function ClimateOverview({
  selectedYear,
  onSelectYear,
  record,
  localParams,
  baselineRun,
  preventiveRun,
  securityGainLabel,
  networkRun,
  activeIncidentCount,
  onStartDemo,
  onNavigate,
}: {
  selectedYear: number
  onSelectYear: (year: number) => void
  record: EnsoHistoricalRecord
  localParams: LocalTranslationParams
  baselineRun: WaterBalanceResult
  preventiveRun: WaterBalanceResult
  securityGainLabel: string
  networkRun: Run
  activeIncidentCount: number
  onStartDemo: () => void
  onNavigate: (route: string) => void
}) {
  const daysA = baselineRun.daysUntilReserve
  const daysB = preventiveRun.daysUntilReserve

  return (
    <div className="enso-stack">
      <section className="enso-hero" aria-label="ENSO Shield Government Board">
        <div>
          <h1>ENSO Shield</h1>
          <div className="atlas-hero-motto">Predict • Prepare • Protect</div>
          <p className="enso-hero-sub">
            Government Climate &amp; Water Command · Butibori Nagar Parishad
          </p>
        </div>
        <div className="enso-hero-actions">
          <button className="button primary" onClick={onStartDemo}>
            <PlayCircle size={16} />
            Start Climate Demonstration
          </button>
          <button className="button" onClick={() => onNavigate('future-simulator')}>
            <GitCompareArrows size={16} />
            Future Simulator
          </button>
        </div>
      </section>

      <div className="metrics four">
        <Metric
          label="Active ENSO event"
          value={String(record.year)}
          unit={record.classification}
          note={`IMD national: ${record.seasonal > 0 ? '+' : ''}${record.seasonal.toFixed(1)}% LPA`}
          icon={History}
          ridge="lavender"
          onClick={() => onNavigate('historical-replay')}
        />
        <Metric
          label="Baseline reserve horizon"
          value={daysA === null ? `>${localParams.horizonDays}` : String(daysA)}
          unit="days"
          note={
            daysA === null
              ? 'Beyond simulation horizon'
              : `Reaches ${fmt(localParams.minimumReserveMl, 0)} ML reserve`
          }
          icon={Clock3}
          ridge="peach"
          onClick={() => onNavigate('future-simulator')}
        />
        <Metric
          label="Preventive adaptation gain"
          value={
            daysA !== null && daysB !== null
              ? `${daysB - daysA >= 0 ? '+' : ''}${daysB - daysA}`
              : daysA !== null && daysB === null
                ? `>${localParams.horizonDays - daysA}`
                : '0'
          }
          unit="days"
          note={securityGainLabel}
          icon={GitCompareArrows}
          ridge="sage"
          onClick={() => onNavigate('future-simulator')}
        />
        <Metric
          label="Butibori supply coverage"
          value={pct(networkRun.first.coverage)}
          note={`${pct(networkRun.first.essential)} essential · ${activeIncidentCount} open incident(s)`}
          icon={ShieldCheck}
          ridge="teal"
          onClick={() => onNavigate('network')}
        />
      </div>

      <div className="enso-grid-overview">
        <PacificMechanism compact />
        <div className="enso-stack">
          <WaterDayZero
            result={baselineRun}
            comparisonResult={preventiveRun}
            title="Water Day Zero countdown"
            subtitle={`${record.year} (${record.classification}) central stress · ${localParams.horizonDays}-day balance`}
          />
          <Panel
            title="Key climate benchmarks"
            sub="Published IMD All-India departures (non-local)"
            action={
              <button className="link-button" onClick={() => onNavigate('historical-replay')}>
                View all <ArrowRight size={14} />
              </button>
            }
          >
            <div className="atlas-vista-list">
              {[
                {
                  year: 1997,
                  title: '1997 · Strong El Niño',
                  sub: '+0.2% national seasonal · Near normal',
                  tone: 'teal' as const,
                },
                {
                  year: 2002,
                  title: '2002 · Weak El Niño',
                  sub: '−20.9% national seasonal · July −50.6%',
                  tone: 'peach' as const,
                },
                {
                  year: 2023,
                  title: '2023 · Weak El Niño',
                  sub: '−5.3% national seasonal · Aug −36.1%',
                  tone: 'lavender' as const,
                },
              ].map((b) => (
                <button
                  key={b.year}
                  className="atlas-vista-row"
                  onClick={() => onSelectYear(b.year)}
                  style={{
                    borderColor: selectedYear === b.year ? '#1D4B55' : undefined,
                    background: selectedYear === b.year ? '#FDE4B6' : undefined,
                  }}
                >
                  <MiniVistaThumb tone={b.tone} size={42} />
                  <div>
                    <strong>{b.title}</strong>
                    <span>{b.sub}</span>
                  </div>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
            <div className="panel-body" style={{ paddingTop: 0 }}>
              <div className="year-tabs" role="group" aria-label="Select historical El Niño year">
                {HISTORICAL_ENSO_DATA.records.map((item) => (
                  <button
                    key={item.year}
                    className={'year-tab' + (item.year === selectedYear ? ' active' : '')}
                    style={{ minWidth: 66, padding: '6px 9px' }}
                    onClick={() => onSelectYear(item.year)}
                  >
                    <strong>{item.year}</strong>
                    <span>{item.seasonal > 0 ? `+${item.seasonal}` : item.seasonal}%</span>
                  </button>
                ))}
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
