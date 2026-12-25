import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as PointerInput } from 'react'
import { clamp, zones, zoneCode } from '../model'
import type { Allocation } from '../model'
import { fmt, pct } from '../visuals'
import type { Selection } from '../network'

type Vec3 = [number, number, number]

const STATION_COORDS: [number, number][] = [
  [114, 213],
  [239, 213],
  [418, 148],
  [418, 279],
]
const STATION_LABELS = ['Intake', 'Treatment', 'North Tank', 'South Tank']

const ZONE_COORDS: [number, number][] = [
  [522, 95],
  [588, 339],
  [675, 183],
  [230, 336],
  [738, 97],
  [313, 115],
  [771, 285],
  [408, 350],
]

const hubIndex = (i: number) => (zones[i].y < 180 ? 2 : 3)

function toWorld(x: number, y: number, z = 0): Vec3 {
  return [(x - 440) * 0.78, z, (y - 220) * 0.92]
}

function projectPoint(
  [wx, wy, wz]: Vec3,
  yaw: number,
  pitch: number,
  zoom: number,
  cx: number,
  cy: number,
) {
  const cosY = Math.cos(yaw)
  const sinY = Math.sin(yaw)
  const x1 = wx * cosY - wz * sinY
  const z1 = wx * sinY + wz * cosY

  const cosP = Math.cos(pitch)
  const sinP = Math.sin(pitch)
  const y2 = wy * cosP - z1 * sinP
  const z2 = wy * sinP + z1 * cosP

  const dist = 680
  const scale = (dist / Math.max(120, dist + z2)) * zoom * 1.18
  return {
    x: cx + x1 * scale,
    y: cy - y2 * scale,
    depth: z2,
    scale,
  }
}

function layerAppearance(layer: string, row: Allocation['rows'][number]) {
  switch (layer) {
    case 'Demand intensity':
      return {
        color: '#36D5E7',
        caption: `${fmt(row.demand, 1)} MLD`,
        height: clamp(18 + row.demand * 16, 18, 86),
      }
    case 'Water supply':
      return {
        color: '#348BFF',
        caption: `${fmt(row.delivered, 1)} MLD`,
        height: clamp(18 + row.delivered * 16, 18, 86),
      }
    case 'Estimated leakage':
      return {
        color: row.loss > 0.22 ? '#FF7043' : row.loss > 0.13 ? '#F5B94C' : '#38D6A0',
        caption: pct(row.loss),
        height: clamp(18 + row.loss * 180, 18, 86),
      }
    case 'Infrastructure':
      return {
        color: '#9BAEC4',
        caption: `FM-${zoneCode(row.id)}`,
        height: 36,
      }
    default:
      return {
        color: row.coverage >= 0.91 ? '#38D6A0' : row.coverage >= 0.7 ? '#F5B94C' : '#FF7043',
        caption: pct(row.coverage),
        height: clamp(20 + row.coverage * 52, 20, 72),
      }
  }
}

export function Network3D({
  allocation,
  selection,
  onSelect,
  running,
  layer,
  zoom,
  resetSignal,
}: {
  allocation: Allocation
  selection: Selection | null
  onSelect: (selection: Selection) => void
  running: boolean
  layer: string
  zoom: number
  resetSignal: number
}) {
  const [yaw, setYaw] = useState(-0.24)
  const [pitch, setPitch] = useState(0.68)
  const [phase, setPhase] = useState(0)
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null)

  useEffect(() => {
    setYaw(-0.24)
    setPitch(0.68)
  }, [resetSignal])

  useEffect(() => {
    if (!running) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      setPhase((p) => (p + dt * 0.45) % 1)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running])

  const width = 900
  const height = 440
  const cx = width / 2
  const cy = height / 2 + 28

  const gridLines = useMemo(() => {
    const lines: { p1: Vec3; p2: Vec3 }[] = []
    for (let x = -280; x <= 280; x += 70) {
      lines.push({ p1: [x, 0, -175], p2: [x, 0, 175] })
    }
    for (let z = -175; z <= 175; z += 70) {
      lines.push({ p1: [-280, 0, z], p2: [280, 0, z] })
    }
    return lines
  }, [])

  const proj = (v: Vec3) => projectPoint(v, yaw, pitch, zoom, cx, cy)

  const station3D = STATION_COORDS.map(([sx, sy], i) => {
    const base = proj(toWorld(sx, sy, 0))
    const h = i >= 2 ? 42 : i === 1 ? 30 : 24
    const top = proj(toWorld(sx, sy, h))
    return { i, base, top, h, label: STATION_LABELS[i] }
  })

  const zone3D = zones.map((z, i) => {
    const row = allocation.rows[i]
    const [zx, zy] = ZONE_COORDS[i]
    const { color, caption, height: colH } = layerAppearance(layer, row)
    const base = proj(toWorld(zx, zy, 0))
    const top = proj(toWorld(zx, zy, colH))
    const elevated = row.loss > z.loss + 0.045 && row.withdrawal > 0.001
    return { z, i, row, base, top, color, caption, colH, elevated }
  })

  const trunkSegments = [
    [0, 1],
    [1, 2],
    [1, 3],
  ].map(([a, b], idx) => {
    const pA = toWorld(STATION_COORDS[a][0], STATION_COORDS[a][1], 14)
    const pB = toWorld(STATION_COORDS[b][0], STATION_COORDS[b][1], 14)
    const sA = proj(pA)
    const sB = proj(pB)
    const hasWater = allocation.rows.some((_, j) => (idx === 0 || hubIndex(j) === idx + 1) && allocation.rows[j].withdrawal > 0)
    return { idx, sA, sB, hasWater, depth: (sA.depth + sB.depth) / 2 }
  })

  const pipeSegments = zones.map((z, i) => {
    const hub = hubIndex(i)
    const row = allocation.rows[i]
    const elevated = row.loss > z.loss + 0.045 && row.withdrawal > 0.001
    const pStart = toWorld(STATION_COORDS[hub][0], STATION_COORDS[hub][1], 16)
    const pMid = toWorld(
      (STATION_COORDS[hub][0] + ZONE_COORDS[i][0]) / 2,
      (STATION_COORDS[hub][1] + ZONE_COORDS[i][1]) / 2,
      20,
    )
    const pEnd = toWorld(ZONE_COORDS[i][0], ZONE_COORDS[i][1], 12)
    const s0 = proj(pStart)
    const s1 = proj(pMid)
    const s2 = proj(pEnd)
    return {
      z,
      row,
      elevated,
      s0,
      s1,
      s2,
      depth: (s0.depth + s2.depth) / 2,
    }
  })

  // Painter's sort order for all 3D entities (largest depth = furthest away rendered first)
  type DrawItem =
    | { kind: 'trunk'; depth: number; data: (typeof trunkSegments)[number] }
    | { kind: 'pipe'; depth: number; data: (typeof pipeSegments)[number] }
    | { kind: 'station'; depth: number; data: (typeof station3D)[number] }
    | { kind: 'zone'; depth: number; data: (typeof zone3D)[number] }

  const sceneItems: DrawItem[] = [
    ...trunkSegments.map((data) => ({ kind: 'trunk' as const, depth: data.depth, data })),
    ...pipeSegments.map((data) => ({ kind: 'pipe' as const, depth: data.depth, data })),
    ...station3D.map((data) => ({ kind: 'station' as const, depth: data.base.depth, data })),
    ...zone3D.map((data) => ({ kind: 'zone' as const, depth: data.base.depth, data })),
  ].sort((a, b) => b.depth - a.depth)

  function onPointerDown(e: PointerInput<SVGSVGElement>) {
    if ((e.target as Element).closest('[data-hit]')) return
    dragRef.current = { x: e.clientX, y: e.clientY, yaw, pitch }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: PointerInput<SVGSVGElement>) {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.x
    const dy = e.clientY - dragRef.current.y
    setYaw(dragRef.current.yaw + dx * 0.0065)
    setPitch(clamp(dragRef.current.pitch + dy * 0.0055, 0.22, 1.25))
  }

  function onPointerUp() {
    dragRef.current = null
  }

  return (
    <div className="diagram" style={{ background: '#14353E' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: '100%', display: 'block', cursor: 'grab', touchAction: 'none' }}
        role="img"
        aria-label="Interactive 3D water distribution network — drag to orbit"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <defs>
          <linearGradient id="tankGrad3d" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1E525E" />
            <stop offset="50%" stopColor="#4393A2" />
            <stop offset="100%" stopColor="#163E47" />
          </linearGradient>
        </defs>

        {/* 3D Perspective Ground Grid */}
        {gridLines.map((line, i) => {
          const a = proj(line.p1)
          const b = proj(line.p2)
          return (
            <line
              key={i}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="#24505B"
              strokeWidth="1"
            />
          )
        })}

        {/* Depth-sorted 3D Pipes, Stations, and Zone Towers */}
        {sceneItems.map((item) => {
          if (item.kind === 'trunk') {
            const { idx, sA, sB, hasWater } = item.data
            const px = sA.x + (sB.x - sA.x) * phase
            const py = sA.y + (sB.y - sA.y) * phase
            return (
              <g key={`trunk-${idx}`}>
                <line
                  x1={sA.x}
                  y1={sA.y}
                  x2={sB.x}
                  y2={sB.y}
                  stroke="#0A1A2D"
                  strokeWidth={7 * sA.scale}
                  strokeLinecap="round"
                />
                <line
                  x1={sA.x}
                  y1={sA.y}
                  x2={sB.x}
                  y2={sB.y}
                  stroke={hasWater ? '#348BFF' : '#2A405B'}
                  strokeWidth={4 * sA.scale}
                  strokeLinecap="round"
                />
                {hasWater && running && (
                  <circle cx={px} cy={py} r={3 * sA.scale} fill="#E5FDFF" />
                )}
              </g>
            )
          }

          if (item.kind === 'pipe') {
            const { z, row, elevated, s0, s1, s2 } = item.data
            const selected = selection?.id === z.id && selection.pipe
            const strokeColor =
              row.withdrawal <= 0.001
                ? '#2A405B'
                : elevated
                  ? '#FF7043'
                  : selected
                    ? '#99E5FF'
                    : '#36D5E7'
            const w = clamp(1.8 + row.withdrawal * 0.7, 1.8, 4.4) * s1.scale
            const pathD = `M${s0.x.toFixed(1)},${s0.y.toFixed(1)} Q${s1.x.toFixed(1)},${s1.y.toFixed(1)} ${s2.x.toFixed(1)},${s2.y.toFixed(1)}`
            const t = phase
            const ptX = (1 - t) * (1 - t) * s0.x + 2 * (1 - t) * t * s1.x + t * t * s2.x
            const ptY = (1 - t) * (1 - t) * s0.y + 2 * (1 - t) * t * s1.y + t * t * s2.y

            return (
              <g
                key={`pipe-${z.id}`}
                data-hit="true"
                tabIndex={0}
                role="button"
                aria-label={`Inspect pipeline P-${zoneCode(z.id)}`}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelect({ id: z.id, pipe: true })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect({ id: z.id, pipe: true })
                  }
                }}
              >
                <path d={pathD} fill="none" stroke="transparent" strokeWidth={14} />
                <path d={pathD} fill="none" stroke="#081626" strokeWidth={w + 2.5} strokeLinecap="round" />
                <path d={pathD} fill="none" stroke={strokeColor} strokeWidth={w} strokeLinecap="round" />
                {row.withdrawal > 0.001 && running && (
                  <circle cx={ptX} cy={ptY} r={2.6 * s1.scale} fill={elevated ? '#FFD2C2' : '#E5FDFF'} />
                )}
              </g>
            )
          }

          if (item.kind === 'station') {
            const { i, base, top } = item.data
            const r = (i >= 2 ? 15 : 13) * base.scale
            return (
              <g key={`station-${i}`}>
                <ellipse cx={base.x} cy={base.y} rx={r} ry={r * 0.5} fill="#0F2640" stroke="#348BFF" strokeWidth="1" />
                <path
                  d={`M${base.x - r},${base.y} L${top.x - r},${top.y} A${r},${r * 0.5} 0 0,0 ${top.x + r},${top.y} L${base.x + r},${base.y} A${r},${r * 0.5} 0 0,1 ${base.x - r},${base.y} Z`}
                  fill="url(#tankGrad3d)"
                />
                <ellipse
                  cx={top.x}
                  cy={top.y}
                  rx={r}
                  ry={r * 0.5}
                  fill="#4BA3FF"
                  stroke="#A8E2FF"
                  strokeWidth="1.1"
                />
              </g>
            )
          }

          const { z, base, top, color } = item.data
          const selected = selection?.id === z.id && !selection.pipe
          const r = 11 * base.scale
          return (
            <g
              key={`zone-${z.id}`}
              data-hit="true"
              tabIndex={0}
              role="button"
              aria-label={`Inspect ${z.name}`}
              style={{ cursor: 'pointer' }}
              onClick={() => onSelect({ id: z.id, pipe: false })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect({ id: z.id, pipe: false })
                }
              }}
            >
              {selected && (
                <ellipse
                  cx={base.x}
                  cy={base.y}
                  rx={r + 7}
                  ry={(r + 7) * 0.5}
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="1.8"
                />
              )}
              <ellipse cx={base.x} cy={base.y} rx={r} ry={r * 0.5} fill="#0D1B2B" />
              <path
                d={`M${base.x - r},${base.y} L${top.x - r},${top.y} A${r},${r * 0.5} 0 0,0 ${top.x + r},${top.y} L${base.x + r},${base.y} A${r},${r * 0.5} 0 0,1 ${base.x - r},${base.y} Z`}
                fill={color}
                fillOpacity="0.72"
                stroke={color}
                strokeWidth="1"
              />
              <ellipse
                cx={top.x}
                cy={top.y}
                rx={r}
                ry={r * 0.5}
                fill={color}
                stroke="#F1F5F9"
                strokeOpacity={selected ? 0.95 : 0.45}
                strokeWidth="1.2"
              />
            </g>
          )
        })}

        {/* Dedicated top label pass so cylinders/pipes never occlude labels */}
        {station3D.map(({ i, base, top, label }) => {
          const r = (i >= 2 ? 15 : 13) * base.scale
          return (
            <text
              key={`slabel-${i}`}
              x={top.x}
              y={top.y - r * 0.65 - 5}
              textAnchor="middle"
              fill="#D4E6F8"
              stroke="#07111F"
              strokeWidth="3"
              paintOrder="stroke"
              fontSize={Math.max(9.5, 10.5 * base.scale)}
              fontWeight="600"
              style={{ pointerEvents: 'none' }}
            >
              {label}
            </text>
          )
        })}
        {zone3D.map(({ z, base, top, color, caption }) => {
          const r = 11 * base.scale
          return (
            <g key={`zlabel-${z.id}`} style={{ pointerEvents: 'none' }}>
              <text
                x={top.x}
                y={top.y - r * 0.65 - 13}
                textAnchor="middle"
                fill="#F1F5F9"
                stroke="#07111F"
                strokeWidth="3.5"
                paintOrder="stroke"
                fontSize={Math.max(9.5, 10.5 * base.scale)}
                fontWeight="600"
              >
                {zoneCode(z.id)} · {z.name.split(' ')[0]}
              </text>
              <text
                x={top.x}
                y={top.y - r * 0.65 - 2}
                textAnchor="middle"
                fill={color}
                stroke="#07111F"
                strokeWidth="3"
                paintOrder="stroke"
                fontSize={Math.max(9, 10 * base.scale)}
                fontFamily="var(--mono)"
              >
                {caption}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
