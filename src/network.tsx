import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as PointerInput } from 'react'
import { useMotion } from './Display'
import {
  Box,
  Expand,
  Minus,
  Plus,
  LocateFixed,
  LoaderCircle,
  Minimize,
  Database,
  Factory,
  Layers3,
  Network,
  Waves,
  Map as MapIcon,
  Navigation,
} from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { zones, zoneCode, clamp } from './model'
import type { Allocation } from './model'
import { Panel, fmt, pct, useWidth } from './visuals'
import { Network3D } from './components/Network3D'

export type Selection = { id: number; pipe: boolean }
type Point = [number, number]
type NetworkProps = {
  allocation: Allocation
  selection: Selection | null
  onSelect: (selection: Selection) => void
  running: boolean
}
const center: Point = [20.93185, 79.00131]
const coordinate = (x: number, y: number): Point => [
  center[0] + (177 - y) * 0.000094,
  center[1] + (x - 410) * 0.000095,
]
const layers = [
  'Shortage severity',
  'Water supply',
  'Demand intensity',
  'Estimated leakage',
  'Infrastructure',
]
const stationNames = ['Intake', 'Treatment', 'North reservoir', 'South reservoir']
const stationIcons = [Waves, Factory, Database, Database]
const stations: Point[] = [
  [114, 213],
  [239, 213],
  [418, 148],
  [418, 279],
]
const stationCoordinates = [
  coordinate(95, 161),
  coordinate(226, 161),
  coordinate(389, 112),
  coordinate(389, 230),
]
const mobileStations: Point[] = [
  [84, 80],
  [204, 80],
  [127, 182],
  [259, 289],
]
const hub = (i: number) => (zones[i].y < 180 ? 2 : 3)
const green = '#29d6a2',
  amber = '#ffb946',
  red = '#ff6676',
  blue = '#45beff'
const shortLabels = [
  'North',
  'South',
  'Market',
  'Industrial',
  'Essential',
  'Mixed',
  'Institutions',
  'Peripheral',
]
const nodes: Point[] = [
  [522, 95],
  [588, 339],
  [675, 183],
  [230, 336],
  [738, 97],
  [313, 115],
  [771, 285],
  [408, 350],
]
const mobileNodes: Point[] = [
  [205, 163],
  [238, 369],
  [289, 210],
  [57, 291],
  [321, 113],
  [45, 181],
  [332, 311],
  [115, 369],
]
const junctions: Point[][] = [
  [
    [458, 148],
    [489, 117],
    [500, 95],
  ],
  [
    [513, 279],
    [547, 313],
    [566, 339],
  ],
  [
    [562, 148],
    [597, 183],
  ],
  [
    [337, 279],
    [280, 336],
  ],
  [
    [578, 148],
    [629, 97],
  ],
  [
    [373, 148],
    [340, 115],
  ],
  [
    [636, 279],
    [642, 285],
  ],
  [
    [418, 314],
    [408, 324],
  ],
]
const mobileJunctions: Point[][] = [
  [
    [169, 182],
    [188, 163],
  ],
  [
    [259, 321],
    [238, 342],
  ],
  [
    [165, 182],
    [193, 210],
  ],
  [
    [171, 289],
    [169, 291],
  ],
  [
    [127, 150],
    [164, 113],
  ],
  [[93, 182]],
  [
    [287, 289],
    [309, 311],
  ],
  [
    [180, 289],
    [115, 354],
  ],
]
function layerView(layer: string, r: Allocation['rows'][number]) {
  switch (layer) {
    case 'Demand intensity':
      return { color: '#42e6dd', caption: fmt(r.demand, 1) + ' MLD', size: clamp(10 + r.demand * 3, 10, 29) }
    case 'Water supply':
      return { color: blue, caption: fmt(r.delivered, 1) + ' MLD', size: clamp(10 + r.delivered * 3, 10, 29) }
    case 'Estimated leakage':
      return { color: r.loss > 0.22 ? red : r.loss > 0.13 ? amber : green, caption: pct(r.loss), size: 15 }
    case 'Infrastructure':
      return { color: '#bcd2ed', caption: 'FM-' + zoneCode(r.id), size: 14 }
    default:
      return {
        color: r.coverage >= 0.91 ? green : r.coverage >= 0.7 ? amber : red,
        caption: pct(r.coverage),
        size: 15,
      }
  }
}
function legend(layer: string): [string, string][] {
  if (layer === 'Shortage severity')
    return [
      [green, 'Healthy'],
      [amber, 'Stressed'],
      [red, 'Critical'],
    ]
  if (layer === 'Estimated leakage')
    return [
      [green, '≤13% loss'],
      [amber, '13–22% loss'],
      [red, '>22% loss'],
    ]
  if (layer === 'Infrastructure') return [['#bcd2ed', 'Meter ID']]
  return [
    [
      layer === 'Water supply' ? blue : '#42e6dd',
      layer === 'Water supply' ? 'Delivered volume (MLD)' : 'Required volume (MLD)',
    ],
  ]
}
function routePath(points: Point[]) {
  return 'M' + points.map((p) => p.join(' ')).join(' L')
}
const position = ([x, y]: Point, compact: boolean) => ({
  left: (x / (compact ? 390 : 920)) * 100 + '%',
  top: (y / (compact ? 444 : 440)) * 100 + '%',
})

function Schematic({
  allocation,
  selection,
  onSelect,
  running,
  layer,
  compact,
  zoom,
  offset,
  setOffset,
}: NetworkProps & {
  layer: string
  compact: boolean
  zoom: number
  offset: Point
  setOffset: (p: Point) => void
}) {
  const drag = useRef<Point | null>(null)
  const targets = compact ? mobileNodes : nodes
  const assets = compact ? mobileStations : stations
  const elbows = compact ? mobileJunctions : junctions
  const trunks: Point[][] = compact
    ? [
        [assets[0], assets[1]],
        [assets[1], [151, 80], [127, 104], assets[2]],
        [assets[1], [246, 122], [246, 249], [259, 262], assets[3]],
      ]
    : [
        [assets[0], assets[1]],
        [assets[1], [298, 213], [363, 148], assets[2]],
        [assets[1], [298, 213], [364, 279], assets[3]],
      ]
  function move(e: PointerInput<HTMLDivElement>) {
    if (!drag.current) return
    const { width, height } = e.currentTarget.getBoundingClientRect()
    const xLimit = (width * (zoom - 1)) / 2,
      yLimit = (height * (zoom - 1)) / 2
    setOffset([
      clamp(e.clientX - drag.current[0], -xLimit, xLimit),
      clamp(e.clientY - drag.current[1], -yLimit, yLimit),
    ])
  }
  return (
    <div
      className={'diagram' + (zoom > 1 ? ' can-drag' : '')}
      onPointerDown={(e) => {
        if (zoom <= 1 || (e.target as Element).closest('button,[role="button"]')) return
        drag.current = [e.clientX - offset[0], e.clientY - offset[1]]
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={move}
      onLostPointerCapture={() => (drag.current = null)}
    >
      <div
        className="zoom-world"
        style={{ transform: 'translate(' + offset[0] + 'px,' + offset[1] + 'px) scale(' + zoom + ')' }}
      >
        <svg
          className="schematic"
          viewBox={compact ? '0 0 390 444' : '0 0 920 440'}
          preserveAspectRatio="none"
          role="img"
          aria-label="Interactive synthetic water distribution schematic"
        >
          {trunks.map((points, i) => {
            const connected = allocation.rows.filter((_, j) => i === 0 || hub(j) === i + 1)
            const hasWater = connected.some((r) => r.withdrawal > 0)
            return (
              <g key={i} className={'trunk' + (hasWater ? '' : ' dry')}>
                <path d={routePath(points)} className="casing" />
                <path d={routePath(points)} className="water-line" />
                {hasWater && <path d={routePath(points)} className={running ? 'flow moving' : 'flow'} />}
              </g>
            )
          })}
          {zones.map((z, i) => {
            const row = allocation.rows[i]
            const route = routePath([assets[hub(i)], ...elbows[i], targets[i]])
            const elevated = row.loss > z.loss + 0.045 && row.withdrawal > 0.001
            const width = clamp(1.6 + row.withdrawal * 0.8, 1.8, 5.2)
            const [x, y] = elbows[i].at(-1)!
            const inspect = () => onSelect({ id: z.id, pipe: true })
            return (
              <g
                key={z.id}
                tabIndex={0}
                role="button"
                aria-label={'Inspect pipeline P-' + zoneCode(z.id)}
                className={
                  'pipe' +
                  (elevated ? ' elevated' : '') +
                  (row.withdrawal === 0 ? ' dry' : '') +
                  (selection?.id === z.id ? ' selected' : '')
                }
                onClick={inspect}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    inspect()
                  }
                }}
              >
                <title>
                  {'P-' +
                    zoneCode(z.id) +
                    ' · ' +
                    fmt(row.withdrawal) +
                    ' MLD inlet · ' +
                    pct(row.loss) +
                    ' estimated loss'}
                </title>
                <path d={route} className="casing" strokeWidth={width + 2.6} />
                <path d={route} className="water-line" strokeWidth={width} />
                {row.withdrawal > 0 && (
                  <path
                    d={route}
                    className={running ? 'flow moving' : 'flow'}
                    style={{ animationDuration: clamp(2.5 - row.withdrawal * 0.25, 1.1, 2.5) + 's' }}
                  />
                )}
                <path d={route} stroke="transparent" strokeWidth="16" fill="none" />
                <rect x={x - 4.3} y={y - 4.3} width="8.6" height="8.6" rx="2" />
              </g>
            )
          })}
        </svg>
        {assets.map((point, i) => {
          const Icon = stationIcons[i]
          return (
            <div key={i} style={position(point, compact)} className={'station station-' + i}>
              <Icon size={17} />
              <span>{compact ? ['Intake', 'Plant', 'North tank', 'South tank'][i] : stationNames[i]}</span>
            </div>
          )
        })}
        {targets.map((point, i) => {
          const z = zones[i],
            row = allocation.rows[i]
          const { size, color, caption } = layerView(layer, row)
          const selected = selection?.id === z.id
          const above = compact ? [2, 4, 5].includes(i) : [0, 4, 5].includes(i)
          return (
            <button
              key={z.id}
              type="button"
              className={
                'zone-node node-' +
                z.id +
                (selected ? ' selected' : '') +
                (above ? ' above' : '') +
                (row.coverage < 0.7 ? ' distress' : '')
              }
              style={{ ...position(point, compact), color }}
              aria-label={'Inspect ' + z.name}
              aria-pressed={selected}
              title={
                z.name + ' · ' + fmt(row.delivered) + ' MLD delivered · ' + pct(row.coverage) + ' coverage'
              }
              onClick={() => onSelect({ id: z.id, pipe: false })}
            >
              <i style={{ width: size, height: size }} />
              <span>
                {compact ? shortLabels[i] : z.name}
                {(layer !== layers[0] || row.coverage < 0.999) && <b>{caption}</b>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function NetworkMap(props: NetworkProps) {
  const motion = useMotion()
  const { allocation, selection, onSelect } = props
  const [layer, setLayer] = useState(selection?.pipe ? 'Estimated leakage' : layers[0])
  const [viewMode, setViewMode] = useState<'schematic' | '3d' | 'geo'>('schematic')
  const geo = viewMode === 'geo'
  const [reset3dSignal, setReset3dSignal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState<Point>([0, 0])
  const [full, setFull] = useState(false)
  const [stage, width] = useWidth()
  const geographic = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const savedView = useRef<{ center: L.LatLng; zoom: number } | null>(null)
  const overlay = useRef<L.LayerGroup | null>(null)
  const compact = width > 0 && width < 550
  const select = (value: Selection) => {
    setFull(false)
    onSelect(value)
  }
  const handleSelect = useRef(select)
  handleSelect.current = select
  useEffect(() => {
    if (!full) return
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setFull(false)
      }
    }
    document.addEventListener('keydown', exit, true)
    return () => document.removeEventListener('keydown', exit, true)
  }, [full])
  useEffect(() => {
    if (!geo || !geographic.current) {
      savedView.current = null
      return
    }
    setLoading(true)
    const instance = L.map(geographic.current, {
      zoomControl: false,
      zoomAnimation: motion,
      fadeAnimation: motion,
      markerZoomAnimation: motion,
      inertia: motion,
      scrollWheelZoom: false,
      zoomSnap: 0.25,
    }).setView(savedView.current?.center ?? center, savedView.current?.zoom ?? 13)
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    })
    let errors = 0
    const fallback = () => {
      setFailed(true)
      setViewMode('schematic')
    }
    window.addEventListener('offline', fallback)
    const deadline = window.setTimeout(fallback, 7000)
    tiles.once('tileload', () => {
      setLoading(false)
      window.clearTimeout(deadline)
    })
    tiles.on('tileerror', () => {
      if (++errors >= 5) fallback()
    })
    tiles.addTo(instance)
    overlay.current = L.layerGroup().addTo(instance)
    map.current = instance
    const resize = new ResizeObserver(() => instance.invalidateSize())
    resize.observe(geographic.current)
    if (!savedView.current) fitNetwork(instance)
    return () => {
      // Leaflet reads animation options on creation. Keep the viewport when motion changes.
      savedView.current = { center: instance.getCenter(), zoom: instance.getZoom() }
      window.removeEventListener('offline', fallback)
      window.clearTimeout(deadline)
      resize.disconnect()
      tiles.off('tileerror tileload')
      instance.remove()
      map.current = null
      overlay.current = null
    }
  }, [geo, motion])
  useEffect(() => {
    const group = overlay.current
    if (!group || !geo) return
    group.clearLayers()
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [1, 3],
    ]) {
      L.polyline([stationCoordinates[a], stationCoordinates[b]], { color: '#1264e5', weight: 5 }).addTo(group)
    }
    stationCoordinates.forEach((point, i) =>
      L.circleMarker(point, { color: '#1264e5', fillColor: 'white', fillOpacity: 1, radius: 8 })
        .bindTooltip(stationNames[i])
        .addTo(group),
    )
    zones.forEach((zone, i) => {
      const row = allocation.rows[i]
      const { color, caption, size } = layerView(layer, row)
      const endpoint = coordinate(zone.x, zone.y)
      L.polyline([stationCoordinates[hub(i)], endpoint], {
        color: row.loss > zone.loss + 0.045 ? '#d83c45' : '#1689D8',
        weight: clamp(row.withdrawal * 1.5 + 2, 2, 8),
      })
        .bindTooltip('Pipe P-' + zoneCode(zone.id))
        .on('click', () => handleSelect.current({ id: zone.id, pipe: true }))
        .addTo(group)
      L.marker(endpoint, {
        title: zoneCode(zone.id) + ' ' + zone.name,
        icon: L.divIcon({
          className: 'geo-dot',
          html: '<span style="background:' + color + ';width:' + size + 'px;height:' + size + 'px"></span>',
          iconSize: [26, 26],
        }),
      })
        .bindTooltip(zone.name + ' · ' + caption, {
          permanent: selection?.id === zone.id,
          direction: 'top',
          offset: [0, -10],
        })
        .on('click', () => handleSelect.current({ id: zone.id, pipe: false }))
        .addTo(group)
    })
  }, [geo, motion, allocation, layer, selection])
  function fitNetwork(instance: L.Map) {
    instance.fitBounds(L.latLngBounds([...stationCoordinates, ...zones.map((z) => coordinate(z.x, z.y))]), {
      padding: [44, 48],
      animate: false,
    })
  }
  function zoomBy(delta: number) {
    if (geo) {
      map.current?.setZoom((map.current?.getZoom() ?? 13) + delta)
      return
    }
    const next = clamp(zoom + delta * 0.25, 1, 2)
    if (next < zoom) setOffset([0, 0])
    setZoom(next)
  }
  function resetView() {
    setZoom(1)
    setOffset([0, 0])
    setReset3dSignal((s) => s + 1)
    if (map.current) fitNetwork(map.current)
  }
  return (
    <Panel
      className={'network-panel' + (full ? ' map-expanded' : '')}
      title="Water network"
      action={
        <div className="map-actions">
          <div className="view-switch">
            <button
              aria-label="Network Schematic"
              aria-pressed={viewMode === 'schematic'}
              onClick={() => {
                setViewMode('schematic')
                setFailed(false)
              }}
            >
              <Network size={14} />
              Schematic
            </button>
            <button
              aria-label="3D Network View"
              aria-pressed={viewMode === '3d'}
              onClick={() => {
                setViewMode('3d')
                setFailed(false)
              }}
            >
              <Box size={14} />
              3D
            </button>
            <button
              aria-label="Geographic View"
              aria-pressed={viewMode === 'geo'}
              onClick={() => {
                const online = navigator.onLine
                setFailed(!online)
                setViewMode(online ? 'geo' : 'schematic')
              }}
            >
              <MapIcon size={14} />
              Map
            </button>
          </div>
          <button
            className="icon-button"
            aria-label={full ? 'Exit expanded map' : 'Expand map'}
            onClick={() => setFull((v) => !v)}
          >
            {full ? <Minimize size={16} /> : <Expand size={16} />}
          </button>
        </div>
      }
    >
      <div
        className={'map-stage' + (geo ? ' geographic-stage' : '') + (compact ? ' compact-stage' : '')}
        ref={stage}
      >
        {viewMode === 'geo' ? (
          <div className="geographic" ref={geographic} />
        ) : viewMode === '3d' ? (
          <Network3D
            allocation={props.allocation}
            selection={props.selection}
            onSelect={select}
            running={props.running}
            layer={layer}
            zoom={zoom}
            resetSignal={reset3dSignal}
          />
        ) : (
          <Schematic
            {...props}
            onSelect={select}
            layer={layer}
            compact={compact}
            zoom={zoom}
            offset={offset}
            setOffset={setOffset}
          />
        )}
        <div className="map-layer">
          <Layers3 size={14} />
          <select aria-label="Network layer" value={layer} onChange={(e) => setLayer(e.target.value)}>
            {layers.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        <div className="map-controls">
          <button aria-label="Zoom in" disabled={!geo && zoom >= 2} onClick={() => zoomBy(1)}>
            <Plus size={16} />
          </button>
          <button aria-label="Zoom out" disabled={!geo && zoom <= 1} onClick={() => zoomBy(-1)}>
            <Minus size={16} />
          </button>
          <button aria-label="Reset map view" onClick={resetView}>
            <LocateFixed size={15} />
          </button>
        </div>
        {geo && loading && (
          <div className="map-loading" role="status">
            <LoaderCircle size={14} /> Loading map tiles…
          </div>
        )}
        {!geo && (
          <span className="map-caption">
            <Navigation size={11} />{' '}
            {viewMode === '3d' ? 'Simulated 3D network · Drag to orbit' : 'Simulated network'}
          </span>
        )}
      </div>
      {failed && (
        <div className="map-message" role="status">
          Map tiles unavailable. Showing the offline schematic.
        </div>
      )}
      <div className="map-legend">
        {legend(layer).map(([color, name]) => (
          <span key={name}>
            <i style={{ background: color }} />
            {name}
          </span>
        ))}
        <span className="line-key">Pipeline</span>
        <span className="meter-key">Flow meter</span>
        {geo && <span>Illustrative sites</span>}
      </div>
    </Panel>
  )
}
