import { useId } from 'react'
import { FlaskConical, ShieldAlert } from 'lucide-react'
import { Panel, fmt } from '../visuals'
import type { WaterBalanceResult } from '../ensoEngine'

export function WaterDayZero({
  result,
  title = 'Water Day Zero countdown',
  subtitle,
  comparisonResult,
  onLoadValidationFixture,
  validationActive = false,
}: {
  result: WaterBalanceResult
  title?: string
  subtitle?: string
  comparisonResult?: WaterBalanceResult
  onLoadValidationFixture?: () => void
  validationActive?: boolean
}) {
  const clipId = useId()
  const day1 = result.daily[0]
  const currentStorage = result.startingStorageMl
  const capacity = Math.max(result.capacityMl, 1)
  const reserve = result.minimumReserveMl
  const storageRatio = Math.min(1, Math.max(0, currentStorage / capacity))
  const reserveRatio = Math.min(1, Math.max(0, reserve / capacity))

  // Tank inner geometry: y=14..134 (height 120)
  const tankTop = 14
  const tankHeight = 120
  const waterHeight = tankHeight * storageRatio
  const waterY = tankTop + tankHeight - waterHeight
  const reserveY = tankTop + tankHeight - tankHeight * reserveRatio

  const days = result.daysUntilReserve
  const toneClass =
    days === null ? 'horizon' : days <= 30 ? 'critical' : days <= 60 ? 'caution' : ''

  const gain =
    comparisonResult &&
    result.daysUntilReserve !== null &&
    comparisonResult.daysUntilReserve !== null
      ? comparisonResult.daysUntilReserve - result.daysUntilReserve
      : null

  return (
    <Panel
      title={title}
      sub={subtitle ?? `${result.horizonDays}-day daily water balance · reserve distinct from empty (0 ML)`}
      action={
        onLoadValidationFixture && (
          <button
            className={'button small' + (validationActive ? ' primary' : '')}
            onClick={onLoadValidationFixture}
            title="Load deterministic fixture: 550 ML storage, 130 ML reserve, 14→11 MLD withdrawal, 4 MLD inflow"
          >
            <FlaskConical size={14} />
            {validationActive ? 'Validation Fixture Active' : 'Load Validation Fixture'}
          </button>
        )
      }
    >
      <div className="dayzero-body">
        <div className="dayzero-top">
          <div>
            <span className="enso-pill warning" style={{ marginBottom: 8 }}>
              <ShieldAlert size={13} />
              Estimated days until minimum operating reserve
            </span>
            <div className={'dayzero-number ' + toneClass}>
              {days === null ? 'Beyond simulation horizon' : `${days} days`}
            </div>
            <p className="dayzero-caption">
              {days === null
                ? `Minimum reserve (${fmt(reserve, 0)} ML) is not reached within ${result.horizonDays} simulated days.`
                : days === 0
                  ? `Storage (${fmt(currentStorage, 1)} ML) is already at or below minimum reserve (${fmt(reserve, 0)} ML).`
                  : `Minimum operating reserve (${fmt(reserve, 0)} ML) reached on day ${days}; empty storage (0 ML) ${
                      result.daysUntilDepletion !== null
                        ? `on day ${result.daysUntilDepletion}`
                        : `beyond ${result.horizonDays} days`
                    }.`}
            </p>
            {comparisonResult && (
              <div style={{ marginTop: 10 }}>
                <span className="enso-pill success mono" style={{ whiteSpace: 'normal' }}>
                  After preventive conservation:{' '}
                  {comparisonResult.daysUntilReserve === null
                    ? `Beyond ${comparisonResult.horizonDays}d horizon`
                    : `${comparisonResult.daysUntilReserve} days`}
                  {gain !== null && ` (${gain >= 0 ? '+' : ''}${gain} days)`}
                </span>
              </div>
            )}
          </div>

          <svg
            className="reservoir-vessel"
            viewBox="0 0 128 152"
            role="img"
            aria-label={`Reservoir at ${fmt(currentStorage, 1)} ML of ${fmt(capacity, 0)} ML capacity with ${fmt(reserve, 0)} ML minimum operating reserve`}
          >
            <defs>
              <clipPath id={clipId}>
                <rect x="16" y={tankTop} width="84" height={tankHeight} rx="12" />
              </clipPath>
              <linearGradient id={clipId + '-fill'} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4F9AA8" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#1D4B55" stopOpacity="0.96" />
              </linearGradient>
            </defs>
            <rect
              x="16"
              y={tankTop}
              width="84"
              height={tankHeight}
              rx="12"
              fill="var(--raised, #EFE7D8)"
              stroke="var(--border, #DFD2BE)"
              strokeWidth="1.5"
            />
            <g clipPath={`url(#${clipId})`}>
              <rect
                className="water-fill"
                x="16"
                y={waterY}
                width="84"
                height={waterHeight}
                fill={`url(#${clipId}-fill)`}
              />
              {/* Minimum reserve band */}
              <rect
                x="16"
                y={reserveY}
                width="84"
                height={tankTop + tankHeight - reserveY}
                fill="#DA7B55"
                fillOpacity="0.22"
              />
              <line
                x1="16"
                y1={reserveY}
                x2="100"
                y2={reserveY}
                stroke="#FDE4B6"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
            </g>
            <text
              x="58"
              y={Math.min(waterY + 18, tankTop + tankHeight - 10)}
              textAnchor="middle"
              fill="#FDF7EC"
              fontSize="12"
              fontWeight="700"
              fontFamily="var(--mono)"
            >
              {fmt(storageRatio * 100, 0)}%
            </text>
            <text x="105" y={reserveY + 3} fill="var(--warning-token, #C88336)" fontSize="9" fontWeight="600" fontFamily="var(--mono)">
              MIN
            </text>
            <text x="58" y="146" textAnchor="middle" fill="var(--secondary)" fontSize="9.5" fontFamily="var(--mono)">
              {fmt(currentStorage, 0)} / {fmt(capacity, 0)} ML
            </text>
          </svg>
        </div>

        <div className="dayzero-stats">
          <div className="dayzero-stat">
            <span>Current storage</span>
            <strong>{fmt(currentStorage, 1)} ML</strong>
          </div>
          <div className="dayzero-stat">
            <span>Usable water</span>
            <strong>{fmt(result.usableWaterMl, 1)} ML</strong>
          </div>
          <div className="dayzero-stat">
            <span>Min operating reserve</span>
            <strong>{fmt(reserve, 1)} ML</strong>
          </div>
          <div className="dayzero-stat">
            <span>Daily withdrawal</span>
            <strong>{fmt(day1.withdrawal, 2)} MLD</strong>
          </div>
          <div className="dayzero-stat">
            <span>Daily inflow</span>
            <strong>{fmt(day1.inflow, 2)} MLD</strong>
          </div>
          <div className="dayzero-stat">
            <span>Net depletion</span>
            <strong>
              {result.firstDayNetDepletionMld >= 0 ? '−' : '+'}
              {fmt(Math.abs(result.firstDayNetDepletionMld), 2)} MLD
            </strong>
          </div>
        </div>
      </div>
    </Panel>
  )
}
