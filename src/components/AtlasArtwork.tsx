import type { CSSProperties } from 'react'

export type RidgeTone = 'lavender' | 'peach' | 'sage' | 'teal'

const RIDGE_PALETTES: Record<RidgeTone, [string, string, string]> = {
  lavender: ['#C9BCD8', '#A894BF', '#8772A3'],
  peach: ['#F5CBB0', '#EA9E78', '#DA7F5A'],
  sage: ['#BED4BD', '#89B08E', '#578265'],
  teal: ['#A5CDD4', '#63A1AE', '#2E6C7A'],
}

export function CardRidge({ tone, className = '' }: { tone: RidgeTone; className?: string }) {
  const [back, mid, front] = RIDGE_PALETTES[tone]
  return (
    <svg
      className={'atlas-card-ridge ' + className}
      viewBox="0 0 280 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        className="ridge-back"
        d="M0 44 C42 20, 78 52, 126 30 C174 8, 214 42, 280 22 L280 76 L0 76 Z"
        fill={back}
        fillOpacity="0.58"
      />
      <path
        className="ridge-mid"
        d="M0 54 C54 32, 92 60, 146 40 C198 20, 232 48, 280 34 L280 76 L0 76 Z"
        fill={mid}
        fillOpacity="0.72"
      />
      <path
        className="ridge-front"
        d="M0 64 C66 44, 118 68, 178 48 C222 34, 250 56, 280 46 L280 76 L0 76 Z"
        fill={front}
        fillOpacity="0.86"
      />
    </svg>
  )
}

export function MiniVistaThumb({
  tone,
  size = 44,
}: {
  tone: RidgeTone
  size?: number
}) {
  const [back, mid, front] = RIDGE_PALETTES[tone]
  const sky =
    tone === 'peach'
      ? '#FBE6CF'
      : tone === 'sage'
        ? '#E7F0E3'
        : tone === 'lavender'
          ? '#ECE6F2'
          : '#E1EFF1'
  const sun = tone === 'peach' ? '#F8C97F' : '#FCE5A2'
  const style: CSSProperties = { width: size + 16, height: size, borderRadius: 10, flexShrink: 0 }
  return (
    <svg viewBox="0 0 60 44" style={style} aria-hidden="true">
      <rect width="60" height="44" rx="10" fill={sky} />
      <circle cx={tone === 'peach' ? 40 : 22} cy="16" r="8" fill={sun} />
      <path d="M0 30 Q18 16 34 26 T60 22 L60 44 L0 44 Z" fill={back} />
      <path d="M0 34 Q22 22 40 31 T60 27 L60 44 L0 44 Z" fill={mid} />
      <path d="M0 39 Q16 30 34 36 T60 33 L60 44 L0 44 Z" fill={front} />
    </svg>
  )
}

export function AtlasLotusMotif() {
  return (
    <svg width="34" height="22" viewBox="0 0 34 22" fill="none" aria-hidden="true">
      <path
        d="M17 19C17 19 12 13 12 8C12 5 14.5 3 17 2C19.5 3 22 5 22 8C22 13 17 19 17 19Z"
        stroke="#F6D79D"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M17 19C17 19 8.5 16.5 6.5 10.5C6 9 7.2 7.5 9 8C11.5 8.8 14 13 17 19Z"
        stroke="#F6D79D"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M17 19C17 19 25.5 16.5 27.5 10.5C28 9 26.8 7.5 25 8C22.5 8.8 20 13 17 19Z"
        stroke="#F6D79D"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function AtlasSkyFallback() {
  return (
    <svg
      className="atlas-sky-svg"
      viewBox="0 0 1440 280"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="atlasSkyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F6CFB0" />
          <stop offset="55%" stopColor="#F9E5CD" />
          <stop offset="100%" stopColor="#F4EFE4" />
        </linearGradient>
        <radialGradient id="atlasSunGlow" cx="50%" cy="48%" r="32%">
          <stop offset="0%" stopColor="#FFF0B8" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#FCE09B" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#F9E5CD" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1440" height="280" fill="url(#atlasSkyGrad)" />
      <circle className="atlas-sun" cx="720" cy="118" r="145" fill="url(#atlasSunGlow)" />
      <circle cx="720" cy="118" r="76" fill="#FDE9A8" fillOpacity="0.92" />

      {/* Drifting soft clouds */}
      <g className="atlas-cloud cloud-a" fill="#FBF5E8" fillOpacity="0.88">
        <path d="M180 68 c8-20 34-26 48-12 12-10 34-6 40 12 14 2 22 14 14 24 H168 c-12-8-4-22 12-24Z" />
      </g>
      <g className="atlas-cloud cloud-b" fill="#FBF5E8" fillOpacity="0.84">
        <path d="M1070 58 c10-22 40-26 56-10 14-12 38-6 44 12 16 2 22 16 14 26 h-126 c-10-8-4-24 12-28Z" />
      </g>
      <g className="atlas-cloud cloud-c" fill="#FBF5E8" fillOpacity="0.7">
        <path d="M470 46 c6-14 26-18 36-8 10-8 26-4 30 8 10 2 14 10 10 18 h-84 c-8-6-2-16 8-18Z" />
      </g>

      {/* Distant lavender & rose ridges */}
      <path
        d="M0 165 L140 94 L270 152 L420 82 L540 148 L675 104 L790 154 L940 76 L1080 146 L1230 92 L1360 144 L1440 112 L1440 280 L0 280 Z"
        fill="#B6A5C8"
        fillOpacity="0.58"
      />
      <path
        d="M0 190 L180 124 L310 176 L465 112 L615 178 L755 128 L890 174 L1035 106 L1185 168 L1310 120 L1440 170 L1440 280 L0 280 Z"
        fill="#DE9989"
        fillOpacity="0.56"
      />
      <path
        d="M0 212 C180 170, 320 226, 520 186 C710 148, 870 218, 1080 178 C1240 150, 1340 194, 1440 174 L1440 280 L0 280 Z"
        fill="#2E6B76"
        fillOpacity="0.34"
      />

      {/* Edge pine silhouettes */}
      <g fill="#1D4B55" fillOpacity="0.88">
        <path d="M24 230 L42 128 L60 230 Z M12 238 L28 158 L44 238 Z M52 238 L66 170 L80 238 Z" />
        <path d="M1380 230 L1398 124 L1416 230 Z M1352 238 L1366 164 L1380 238 Z M1406 238 L1422 152 L1438 238 Z" />
      </g>
      <path
        d="M0 232 C260 196, 520 264, 790 224 C1050 188, 1260 250, 1440 212 L1440 280 L0 280 Z"
        fill="#F4EFE4"
      />
    </svg>
  )
}

export function AtlasFooterValley({ motto }: { motto: string }) {
  return (
    <div className="atlas-footer-valley" aria-label={motto}>
      <svg
        className="atlas-valley-svg"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 44 C180 8, 340 62, 540 34 C760 4, 960 64, 1180 30 C1300 12, 1380 36, 1440 26 L1440 120 L0 120 Z"
          fill="#E4B591"
          fillOpacity="0.45"
        />
        <path
          className="valley-wave-a"
          d="M0 58 C200 28, 380 78, 620 48 C860 20, 1080 74, 1320 42 C1380 34, 1416 40, 1440 44 L1440 120 L0 120 Z"
          fill="#3E808C"
          fillOpacity="0.58"
        />
        <path
          className="valley-wave-b"
          d="M0 78 C220 52, 460 98, 720 68 C980 42, 1220 96, 1440 64 L1440 120 L0 120 Z"
          fill="#1D4B55"
          fillOpacity="0.82"
        />
        {/* Botanical corner leaves */}
        <g fill="#D87D5A" fillOpacity="0.86">
          <path d="M18 120 C8 96, 22 72, 42 64 C46 86, 36 108, 18 120 Z" />
          <path d="M48 120 C42 98, 56 80, 74 78 C74 96, 62 110, 48 120 Z" />
          <path d="M1422 120 C1432 96, 1418 72, 1398 64 C1394 86, 1404 108, 1422 120 Z" />
        </g>
        <g fill="#6B9876" fillOpacity="0.85">
          <path d="M74 120 C76 94, 96 76, 118 76 C112 96, 94 112, 74 120 Z" />
          <path d="M1376 120 C1374 94, 1354 76, 1332 76 C1338 96, 1356 112, 1376 120 Z" />
        </g>
      </svg>
      <div className="atlas-footer-pill">
        <span className="pill-rule" />
        <strong>{motto}</strong>
        <span className="pill-rule" />
      </div>
    </div>
  )
}
