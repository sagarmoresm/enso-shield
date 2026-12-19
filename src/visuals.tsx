import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { clamp } from './model'
import { useMotion } from './Display'

export const fmt = (n: number, digits = 2) =>
  n.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits })
export const pct = (n: number) => fmt(n * 100, 1) + '%'
export const colors = [
  'var(--blue)',
  'var(--teal)',
  'var(--gold, #c07b13)',
  'var(--periwinkle, #689bdf)',
  'var(--slate, #214772)',
]
export const status = (n: number) => (n >= 0.91 ? 'Healthy' : n >= 0.7 ? 'Stressed' : 'Critical')

export function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setWidth(element.clientWidth)
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(element)
    return () => resize.disconnect()
  }, [])
  return [ref, width] as const
}

export function Panel({
  title,
  sub,
  action,
  children,
  className = '',
}: {
  title: string
  sub?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={'panel ' + className}>
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

// Keep the accessible value current while easing visual changes between scenarios.
export function AnimatedValue({ value }: { value: string }) {
  const motion = useMotion()
  const number = Number.parseFloat(value)
  const previous = useRef(number)
  const text = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const start = previous.current
    previous.current = number
    if (!text.current || !Number.isFinite(number) || !Number.isFinite(start) || start === number || !motion) {
      if (text.current) text.current.textContent = value
      return
    }
    const decimals = value.match(/\.(\d+)/)?.[1].length ?? 0
    const suffix = value.endsWith('%') ? '%' : ''
    let frame = 0
    const origin = performance.now()
    const animate = (time: number) => {
      const t = clamp((time - origin) / 400, 0, 1)
      if (text.current)
        text.current.textContent =
          t === 1 ? value : fmt(start + (number - start) * (1 - (1 - t) ** 3), decimals) + suffix
      if (t < 1) frame = requestAnimationFrame(animate)
    }
    animate(origin)
    return () => cancelAnimationFrame(frame)
  }, [value, number, motion])
  return (
    <>
      <span aria-hidden="true" ref={text}>
        {value}
      </span>
      <span className="sr-only">{value}</span>
    </>
  )
}
function curve(points: number[][]) {
  let path = 'M' + points[0].join(' ')
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i]
    const [lastX, lastY] = points[i - 1]
    const half = (x - lastX) * 0.42
    path += ' C' + (lastX + half) + ' ' + lastY + ' ' + (x - half) + ' ' + y + ' ' + x + ' ' + y
  }
  return path
}
export function Spark({ values, color = colors[0] }: { values: number[]; color?: string }) {
  const id = useId()
  const low = Math.min(...values),
    high = Math.max(...values)
  const points = values.map((v, i) => [
    (i * 96) / (values.length - 1 || 1),
    high === low ? 18 : 32 - ((v - low) / (high - low)) * 26,
  ])
  const d = curve(points)
  return (
    <svg className="spark" viewBox="-1 0 102 44" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + ' V44 H0 Z'} fill={'url(#' + id + ')'} />
      <path
        className="trace"
        pathLength={1}
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx="96" cy={points.at(-1)![1]} r="3.4" fill={color} stroke="white" strokeWidth="1.5" />
    </svg>
  )
}

type ChartSeries = { name: string; values: number[]; color?: string; dashed?: boolean }
export function Plot({
  series,
  labels,
  unit,
  max: limit,
}: {
  series: ChartSeries[]
  labels: string[]
  unit: string
  max?: number
}) {
  const [hover, setHover] = useState<number | null>(null)
  const [ref, available] = useWidth()
  const id = useId()
  const width = Math.max(available, 215)
  const height = width < 440 ? 155 : 205
  const left = 40,
    right = 25,
    top = 13,
    bottom = 29
  const values = series.flatMap((s) => s.values)
  const high = Math.max(...values),
    low = Math.min(...values)
  const span = Math.max(high - low, high * 0.12, 0.1)
  const step = limit ? limit / 4 : Math.max(0.05, Math.ceil(((span * 1.25) / 4) * 10) / 10)
  const min = limit ? 0 : Math.max(0, Math.floor((low - (4 * step - high + low) / 2) * 10) / 10)
  const max = min + 4 * step
  const x = (i: number) => left + (i * (width - left - right)) / (labels.length - 1 || 1)
  const y = (n: number) => height - bottom - ((n - min) / (max - min)) * (height - bottom - top)
  const index = hover === null ? null : Math.min(hover, labels.length - 1)
  const visibleTicks = new Set([0, labels.length - 1])
  const space = Math.max(...labels.map((label) => label.length)) * 6.7 + 13
  let previousX = left
  for (let i = 1; i < labels.length - 1; i++) {
    if (x(i) - previousX >= space && x(labels.length - 1) - x(i) >= space) {
      visibleTicks.add(i)
      previousX = x(i)
    }
  }
  const traces = series.map((s) => curve(s.values.map((v, i) => [x(i), y(v)])))
  useEffect(() => setHover(null), [labels.length])
  return (
    <div className="plot">
      <div className="chartkey">
        {series.map((s, i) => (
          <span key={s.name}>
            <i className={s.dashed ? 'dashed' : ''} style={{ borderColor: s.color ?? colors[i] }} />
            {s.name}
          </span>
        ))}
        <small>{unit}</small>
      </div>
      <div className="plot-canvas" ref={ref}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          tabIndex={0}
          aria-label={series.map((s) => s.name).join(' and ') + ' in ' + unit}
          onFocus={() => setHover(0)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
              e.preventDefault()
              setHover(clamp((index ?? 0) + (e.key === 'ArrowLeft' ? -1 : 1), 0, labels.length - 1))
            }
          }}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setHover(
              clamp(
                Math.round(
                  ((((e.clientX - r.left) / r.width) * width - left) / (width - left - right)) *
                    (labels.length - 1),
                ),
                0,
                labels.length - 1,
              ),
            )
          }}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id={id} x2="0" y2="1">
              <stop stopColor={series[0].color ?? colors[0]} stopOpacity=".14" />
              <stop offset="1" stopColor={series[0].color ?? colors[0]} stopOpacity=".005" />
            </linearGradient>
          </defs>
          {Array.from({ length: 5 }, (_, i) => {
            const value = min + step * i
            return (
              <g key={i}>
                <line
                  x1={left}
                  y1={y(value)}
                  x2={width - right}
                  y2={y(value)}
                  stroke="var(--gridline, #dde6ef)"
                  strokeDasharray={i ? '3 4' : ''}
                />
                <text x={left - 8} y={y(value) + 4} textAnchor="end">
                  {Number(value.toFixed(2))}
                </text>
              </g>
            )
          })}
          {labels.map(
            (label, i) =>
              visibleTicks.has(i) && (
                <text key={i} x={x(i)} y={height - 7} textAnchor="middle">
                  {label}
                </text>
              ),
          )}
          <path d={traces[0] + ' V' + y(min) + ' H' + left + ' Z'} fill={'url(#' + id + ')'} />
          {series.map((s, i) => (
            <g key={s.name}>
              <path
                d={traces[i]}
                className={s.dashed ? '' : 'trace'}
                pathLength={s.dashed ? undefined : 1}
                fill="none"
                stroke={s.color ?? colors[i]}
                strokeWidth={s.dashed ? 1.8 : 2.3}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={s.dashed ? '5 5' : undefined}
              />
              {labels.length < 9 &&
                !s.dashed &&
                s.values.map((v, j) => (
                  <circle
                    key={j}
                    cx={x(j)}
                    cy={y(v)}
                    r="3.1"
                    fill="white"
                    stroke={s.color ?? colors[i]}
                    strokeWidth="1.7"
                  />
                ))}
            </g>
          ))}
          {index !== null && (
            <g>
              <line
                x1={x(index)}
                x2={x(index)}
                y1={top}
                y2={height - bottom}
                stroke="#8499b3"
                strokeDasharray="4 3"
              />
              {series.map((s, i) => (
                <circle
                  key={s.name}
                  cx={x(index)}
                  cy={y(s.values[index])}
                  r="4"
                  fill={s.color ?? colors[i]}
                  stroke="white"
                />
              ))}
            </g>
          )}
        </svg>
        {index !== null && (
          <div role="status" className={'chart-hint' + (index > labels.length / 2 ? ' hint-left' : '')}>
            <strong>{labels[index]}</strong>
            {series.map((s) => (
              <span key={s.name}>
                {s.name} {fmt(s.values[index])} {unit}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
