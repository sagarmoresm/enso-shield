import { useEffect, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { Panel } from '../visuals'
import { useMotion } from '../Display'

type ProgressionStep = {
  id: number
  title: string
  short: string
  summary: string
  scienceNote: string
}

export const MECHANISM_STEPS: ProgressionStep[] = [
  {
    id: 1,
    title: 'Pacific Ocean warming',
    short: 'Niño 3.4 SST anomaly',
    summary:
      'Positive sea-surface temperature anomalies develop across the central and eastern equatorial Pacific (5°N–5°S, 170°W–120°W), weakening westward trade winds.',
    scienceNote: 'Conceptual warm anomaly shown in #FF7043; not live satellite telemetry.',
  },
  {
    id: 2,
    title: 'Atmospheric circulation changes',
    short: 'Walker Circulation shift',
    summary:
      'Deep atmospheric convection shifts eastward toward the central Pacific, altering the zonal Walker Circulation and increasing subsidence tendency over the Maritime Continent and Indian Ocean sector.',
    scienceNote: 'Large-scale circulation shift creates macro climate stress context.',
  },
  {
    id: 3,
    title: 'Indian monsoon variability',
    short: 'SW Monsoon modulation',
    summary:
      'Subsidence and altered cross-equatorial moisture transport can weaken or delay the Indian Southwest Monsoon (June–September), though Indian Ocean Dipole (IOD) and intraseasonal oscillations also interact.',
    scienceNote: 'IMD 1972–2023 records include both -22.3% (1972) and +0.2% (1997) seasonal departures.',
  },
  {
    id: 4,
    title: 'Regional rainfall uncertainty',
    short: 'Vidarbha & Butibori gap',
    summary:
      'All-India national monsoon averages do not map deterministically to Nagpur district or Butibori Nagar Parishad. Local depressions and sub-seasonal breaks drive catchment outcomes.',
    scienceNote: 'ENSO does not deterministically predict local drought.',
  },
  {
    id: 5,
    title: 'Reservoir inflow scenario',
    short: 'Catchment runoff lag',
    summary:
      'Catchment inflow depends on antecedent soil moisture, storm spacing, evaporation, and basin response delay rather than seasonal rainfall totals alone.',
    scienceNote: 'ENSO Shield models Lower, Central, and Higher stress runoff scenarios.',
  },
  {
    id: 6,
    title: 'Municipal water security',
    short: 'Butibori 8-zone supply',
    summary:
      'Reservoir storage buffer, pipeline distribution losses, and timely conservation or priority allocation determine whether essential and residential services stay protected.',
    scienceNote: 'Early preventive action converts climate uncertainty into measurable reserve days gained.',
  },
]

// Equirectangular projection centered on Indo-Pacific (lon 40°E to 290°E / 70°W, lat 55°N to 50°S)
// ViewBox: 880 x 340
function proj(lon: number, lat: number): [number, number] {
  const x = ((lon - 40) / 250) * 860 + 10
  const y = ((55 - lat) / 105) * 300 + 14
  return [Number(x.toFixed(1)), Number(y.toFixed(1))]
}

function poly(coords: [number, number][]) {
  return coords.map(([lon, lat], i) => `${i === 0 ? 'M' : 'L'}${proj(lon, lat).join(',')}`).join(' ') + ' Z'
}

// Simplified geographic landmass outlines for the Indo-Pacific basin
const INDIA_AND_ASIA = poly([
  [44, 30], [56, 26], [62, 25], [68, 24], [73, 19], [77, 8], [80, 13], [85, 20],
  [90, 22], [96, 16], [100, 13], [104, 2], [105, 10], [109, 13], [108, 21],
  [118, 24], [122, 31], [120, 38], [128, 35], [130, 41], [140, 46], [142, 54],
  [120, 54], [90, 54], [60, 52], [44, 42],
])

const JAPAN = poly([
  [130, 31], [135, 34], [141, 38], [145, 44], [141, 45], [137, 37], [132, 34],
])

const SUMATRA_BORNEO = poly([
  [95, 5], [105, -5], [116, -3], [118, 6], [110, 2], [101, 2],
])

const AUSTRALIA = poly([
  [114, -22], [122, -17], [131, -12], [136, -12], [142, -11], [146, -18],
  [153, -28], [150, -37], [140, -38], [131, -32], [121, -34], [115, -34], [113, -27],
])

const AMERICAS_WEST = poly([
  [195, 62], [220, 60], [236, 48], [240, 34], [250, 22], [268, 15],
  [280, 8], [283, -5], [290, -18], [288, -42], [295, -52], [295, 54], [245, 54],
])

export function PacificMechanism({ compact = false }: { compact?: boolean }) {
  const motion = useMotion()
  const [stepIndex, setStepIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [phase, setPhase] = useState<'elnino' | 'neutral'>('elnino')

  useEffect(() => {
    if (!playing || !motion) return
    const timer = window.setInterval(() => {
      setStepIndex((i) => (i + 1) % MECHANISM_STEPS.length)
    }, 2800)
    return () => window.clearInterval(timer)
  }, [playing, motion])

  const activeStep = MECHANISM_STEPS[stepIndex]
  const butiboriPt = proj(79.0, 20.93)
  const ninoPt = proj(215, 0) // 145°W equatorial Pacific
  const indoPacPt = proj(125, 0)
  const arabianPt = proj(67, 14)

  return (
    <Panel
      title="Pacific Ocean to Butibori climate mechanism"
      sub="Conceptual Indo-Pacific teleconnection schematic — not observed satellite data"
      action={
        <div className="row">
          <div className="view-switch" role="group" aria-label="Conceptual ENSO state">
            <button
              aria-pressed={phase === 'elnino'}
              onClick={() => setPhase('elnino')}
            >
              El Niño Warm
            </button>
            <button
              aria-pressed={phase === 'neutral'}
              onClick={() => setPhase('neutral')}
            >
              Cool / Neutral Ref
            </button>
          </div>
          <button
            className="button small"
            onClick={() => setPlaying((v) => !v)}
            disabled={!motion}
            title={motion ? 'Play or pause conceptual sequence' : 'Motion disabled in display settings'}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? 'Pause' : 'Animate'}
          </button>
          <button
            className="bare-icon"
            aria-label="Reset mechanism sequence"
            onClick={() => {
              setPlaying(false)
              setStepIndex(0)
            }}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      }
    >
      <div className="pacific-wrap">
        <div className="pacific-svg-box">
          <svg
            viewBox="0 0 880 340"
            role="img"
            aria-label="Conceptual map from equatorial Pacific Ocean warming to Butibori in central India"
          >
            <defs>
              <radialGradient id="ensoWarmGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={phase === 'elnino' ? '#FF7043' : '#36D5E7'} stopOpacity="0.62" />
                <stop offset="65%" stopColor={phase === 'elnino' ? '#F5B94C' : '#348BFF'} stopOpacity="0.22" />
                <stop offset="100%" stopColor="#06101D" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="indianPool" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={phase === 'elnino' ? '#36D5E7' : '#FF7043'} stopOpacity="0.32" />
                <stop offset="100%" stopColor="#06101D" stopOpacity="0" />
              </radialGradient>
              <marker id="arrowCyan" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M0,1 L9,5 L0,9 z" fill="#36D5E7" />
              </marker>
              <marker id="arrowWarm" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M0,1 L9,5 L0,9 z" fill="#FF7043" />
              </marker>
            </defs>

            {/* Ocean gridlines */}
            <line x1="10" y1={proj(40, 0)[1]} x2="870" y2={proj(40, 0)[1]} stroke="#1B324D" strokeDasharray="4 4" />
            <text x="16" y={proj(40, 0)[1] - 5} fill="#6F89A6" fontSize="9.5" fontFamily="var(--mono)">
              EQUATOR 0°
            </text>
            <line x1="10" y1={proj(40, 23.5)[1]} x2="870" y2={proj(40, 23.5)[1]} stroke="#13253A" strokeDasharray="2 5" />

            {/* Continents */}
            <path d={INDIA_AND_ASIA} fill="#14293F" stroke="#294869" strokeWidth="1.2" />
            <path d={JAPAN} fill="#14293F" stroke="#294869" strokeWidth="1" />
            <path d={SUMATRA_BORNEO} fill="#14293F" stroke="#294869" strokeWidth="1" />
            <path d={AUSTRALIA} fill="#14293F" stroke="#294869" strokeWidth="1.2" />
            <path d={AMERICAS_WEST} fill="#14293F" stroke="#294869" strokeWidth="1.2" />

            {/* Equatorial Pacific Niño 3.4 conceptual anomaly */}
            <ellipse
              cx={ninoPt[0]}
              cy={ninoPt[1]}
              rx={stepIndex === 0 ? 155 : 138}
              ry={34}
              fill="url(#ensoWarmGlow)"
            />
            <rect
              x={proj(190, 5)[0]}
              y={proj(190, 5)[1]}
              width={proj(240, -5)[0] - proj(190, 5)[0]}
              height={proj(240, -5)[1] - proj(190, 5)[1]}
              fill="none"
              stroke={phase === 'elnino' ? '#FF7043' : '#36D5E7'}
              strokeWidth="1.4"
              strokeDasharray="4 3"
              opacity={stepIndex <= 1 ? 1 : 0.65}
            />
            <text
              x={ninoPt[0]}
              y={ninoPt[1] - 24}
              textAnchor="middle"
              fill={phase === 'elnino' ? '#FF9A7A' : '#7EE9F5'}
              fontSize="10.5"
              fontWeight="650"
              fontFamily="var(--mono)"
            >
              {phase === 'elnino'
                ? 'EQUATORIAL PACIFIC WARMING (NIÑO 3.4 +SST)'
                : 'EQUATORIAL PACIFIC COOL / NEUTRAL ANOMALY'}
            </text>

            {/* West Pacific / Indian Ocean response zone */}
            <ellipse cx={indoPacPt[0]} cy={indoPacPt[1]} rx={82} ry={34} fill="url(#indianPool)" />

            {/* Walker circulation conceptual arrows */}
            <path
              d={`M ${indoPacPt[0] + 25} ${indoPacPt[1] - 12} Q ${(indoPacPt[0] + ninoPt[0]) / 2} ${indoPacPt[1] - 64} ${ninoPt[0] - 42} ${ninoPt[1] - 12}`}
              fill="none"
              stroke={phase === 'elnino' ? '#FF7043' : '#36D5E7'}
              strokeWidth={stepIndex === 1 ? 2.4 : 1.6}
              strokeDasharray="6 5"
              markerEnd={phase === 'elnino' ? 'url(#arrowWarm)' : 'url(#arrowCyan)'}
              opacity={stepIndex >= 1 ? 0.95 : 0.45}
            />
            <text
              x={(indoPacPt[0] + ninoPt[0]) / 2}
              y={indoPacPt[1] - 52}
              textAnchor="middle"
              fill="#B6CCE2"
              fontSize="10"
            >
              {phase === 'elnino' ? 'Weakened / shifted Walker Circulation' : 'Stronger westward trade circulation'}
            </text>

            {/* Monsoon teleconnection path to Indian subcontinent */}
            <path
              d={`M ${arabianPt[0]} ${arabianPt[1] + 22} Q ${arabianPt[0] + 20} ${butiboriPt[1] + 15} ${butiboriPt[0] - 6} ${butiboriPt[1] + 4}`}
              fill="none"
              stroke="#36D5E7"
              strokeWidth={stepIndex >= 2 && stepIndex <= 3 ? 2.4 : 1.6}
              strokeDasharray="5 4"
              markerEnd="url(#arrowCyan)"
              opacity={stepIndex >= 2 ? 0.95 : 0.5}
            />
            <path
              d={`M ${indoPacPt[0] - 30} ${indoPacPt[1] - 10} Q ${indoPacPt[0] - 85} ${butiboriPt[1] + 48} ${butiboriPt[0] + 8} ${butiboriPt[1] + 6}`}
              fill="none"
              stroke={phase === 'elnino' ? '#F5B94C' : '#38D6A0'}
              strokeWidth={stepIndex === 2 || stepIndex === 3 ? 2 : 1.3}
              strokeDasharray="4 4"
              opacity={stepIndex >= 2 ? 0.85 : 0.35}
            />

            {/* Butibori, Nagpur marker */}
            <circle
              cx={butiboriPt[0]}
              cy={butiboriPt[1]}
              r={stepIndex >= 3 ? 11 : 7}
              fill="none"
              stroke="#38D6A0"
              strokeWidth="1.5"
              opacity="0.7"
            />
            <circle cx={butiboriPt[0]} cy={butiboriPt[1]} r="4.5" fill="#38D6A0" stroke="#07111F" strokeWidth="1.5" />
            <text
              x={butiboriPt[0] + 12}
              y={butiboriPt[1] - 7}
              fill="#F1F5F9"
              fontSize="11"
              fontWeight="700"
            >
              Butibori (Nagpur)
            </text>
            <text
              x={butiboriPt[0] + 12}
              y={butiboriPt[1] + 7}
              fill="#9BAEC4"
              fontSize="9.5"
              fontFamily="var(--mono)"
            >
              20.93° N, 79.00° E
            </text>

            {/* Ocean labels */}
            <text x={proj(178, -28)[0]} y={proj(178, -28)[1]} fill="#587595" fontSize="11" letterSpacing="2">
              PACIFIC OCEAN
            </text>
            <text x={proj(78, -18)[0]} y={proj(78, -18)[1]} fill="#587595" fontSize="11" letterSpacing="2">
              INDIAN OCEAN
            </text>
          </svg>
          <div className="pacific-disclaimer">
            <span>
              Conceptual educational schematic · Warm (#FF7043) &amp; Cool (#36D5E7) anomalies are illustrative, not satellite observations.
            </span>
            <span>
              El Niño can influence Indian monsoon behaviour, but local rainfall also depends on other climate factors.
            </span>
          </div>
        </div>

        <div className="mechanism-steps" role="tablist" aria-label="Climate to municipal water progression">
          {MECHANISM_STEPS.map((s, idx) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={idx === stepIndex}
              className={'mechanism-step' + (idx === stepIndex ? ' active' : '')}
              onClick={() => {
                setPlaying(false)
                setStepIndex(idx)
              }}
            >
              <span>0{s.id}</span>
              <strong>{s.title}</strong>
            </button>
          ))}
        </div>

        {!compact && (
          <div className="mechanism-detail">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <strong>
                Step {activeStep.id} of 6: {activeStep.title}
              </strong>
              <span className="enso-pill cyan">{activeStep.short}</span>
            </div>
            <p>{activeStep.summary}</p>
            <p style={{ fontSize: '12px', color: 'var(--secondary)' }}>
              {activeStep.scienceNote} · El Niño can influence Indian monsoon behaviour, but local rainfall also depends on other climate factors.
            </p>
          </div>
        )}
      </div>
    </Panel>
  )
}
