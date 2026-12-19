export const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0)
export const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))
export const mean = (numbers: number[]) => sum(numbers) / (numbers.length || 1)
export const mldToLps = (mld: number) => (mld * 1_000_000) / 86_400
export const coverage = (delivered: number, demand: number) => (demand ? delivered / demand : 1)
export const categories = ['Residential', 'Essential', 'Commercial', 'Industrial', 'Institutions'] as const
export type Category = (typeof categories)[number]
export const zones = [
  ['North Residential', 'Residential', 2.18, 9240, 0.085, 497, 70],
  ['South Residential', 'Residential', 1.75, 7460, 0.103, 510, 288],
  ['Market District', 'Commercial', 1.07, 480, 0.091, 634, 133],
  ['Industrial Cluster', 'Industrial', 3.57, 114, 0.112, 190, 289],
  ['Essential Services', 'Essential', 1.03, 23, 0.082, 721, 60],
  ['Mixed Residential', 'Residential', 2.05, 8730, 0.098, 336, 65],
  ['Public Institutions', 'Institutions', 1.02, 36, 0.087, 735, 260],
  ['Peripheral Residential', 'Residential', 1.14, 4980, 0.12, 348, 303],
].map(([name, category, base, population, loss, x, y], i) => ({
  id: i + 1,
  name: name as string,
  category: category as Category,
  base: Number(base),
  population: Number(population),
  loss: Number(loss),
  x: Number(x),
  y: Number(y),
  capacity: Number(base) * 1.5,
}))
export const zoneCode = (id: number) => 'Z' + String(id).padStart(2, '0')
export const capacity = 36
const dayMs = 86400000
const anchor = Date.UTC(2026, 4, 25)
export const dateAt = (day: number) => new Date(anchor + day * dayMs).toISOString().slice(0, 10)
const noise = (seed: number, key: number) => {
  let n = Math.imul(key ^ seed, 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
export const normal = {
  name: 'Normal Conditions',
  heat: 0,
  rain: 0,
  cut: 0,
  extra: 0,
  growth: 0,
  storage: 75,
  days: 14,
  supply: 15,
  inflow: 2,
  draw: 2,
  floor: 65,
  industry: 2,
  conserve: 0,
  emergency: 0,
  repair: false,
}
export type Scenario = typeof normal
export const ranges = {
  heat: [0, 8],
  rain: [0, 80],
  cut: [0, 70],
  extra: [0, 30],
  growth: [0, 30],
  storage: [0, 100],
  days: [1, 30],
  supply: [0, 40],
  inflow: [0, 20],
  draw: [0, 20],
  floor: [0, 100],
  industry: [1, 5],
  conserve: [0, 30],
  emergency: [0, 10],
} as const
export type ScenarioKey = keyof typeof ranges
export const presets: Scenario[] = [
  normal,
  { ...normal, name: 'Heatwave', heat: 6, cut: 10 },
  { ...normal, name: 'Rainfall Deficit', rain: 60, cut: 20, inflow: 1 },
  { ...normal, name: 'Severe Drought', heat: 5, rain: 70, cut: 40, storage: 50, inflow: 0.5 },
  { ...normal, name: 'Major Pipeline Loss', extra: 20 },
  {
    ...normal,
    name: 'Combined Water Crisis',
    heat: 7,
    rain: 75,
    cut: 50,
    extra: 12,
    storage: 40,
    inflow: 0.4,
  },
  { ...normal, name: 'Custom Scenario' },
]
const weather = (day: number, seed: number) => {
  const year = new Date(anchor + day * dayMs)
  const phase = (2 * Math.PI * (day - 365)) / 365
  const monsoon = Math.max(0, Math.sin(phase + 0.1))
  return {
    temp: 30 + 7 * Math.cos(phase - 0.12) + 3 * (noise(seed, day * 13) - 0.5),
    humidity: 48 + 25 * monsoon + 6 * (noise(seed, day * 17) - 0.5),
    rain: 14 * monsoon * noise(seed, day * 23),
    dow: year.getUTCDay(),
    month: year.getUTCMonth() + 1,
    sin: Math.sin(phase),
    cos: Math.cos(phase),
  }
}
type Weather = ReturnType<typeof weather>
export function generate(seed: number) {
  return zones.map((zone) => {
    let previous = zone.base
    let storage = (capacity / zones.length) * 0.75
    return Array.from({ length: 365 }, (_, day) => {
      const w = weather(day, seed)
      const weekend = w.dow === 0 || w.dow === 6
      const schedule = weekend
        ? zone.category === 'Industrial'
          ? -0.13
          : zone.category === 'Institutions'
            ? -0.1
            : 0.025
        : 0.018
      const heat = zone.category === 'Residential' ? 0.013 : 0.007
      const target =
        zone.base *
        (1 +
          heat * (w.temp - 30) -
          w.rain * 0.002 +
          schedule +
          (noise(seed, day * 107 + zone.id * 53) - 0.5) * 0.08)
      const demand = 0.86 * target + 0.14 * previous
      const inlet = demand / (1 - zone.loss)
      const opening = storage
      const inflow = zone.base * 0.12 * (1 + w.rain * 0.025)
      // Daily plant availability varies with the simulated intake schedule.
      const sourceCapacity =
        (zone.base / (1 - zone.loss)) *
        (1.11 + 0.023 * Math.sin(day * 0.91) + 0.038 * (noise(seed, day * 67) - 0.5))
      const draw = Math.min(opening + inflow, Math.max(0, inlet - sourceCapacity))
      const suppliedInlet = Math.min(inlet, sourceCapacity + draw)
      const supplied = suppliedInlet * (1 - zone.loss)
      storage = Math.min(capacity / zones.length, opening + inflow - draw)
      const overflow = opening + inflow - draw - storage
      const row = {
        date: dateAt(day),
        ...w,
        zone: zone.id,
        category: zone.category,
        population: zone.population,
        previous,
        demand,
        supplied,
        inlet: suppliedInlet,
        outlet: supplied,
        expectedLoss: suppliedInlet - supplied,
        sourceCapacity,
        inflow,
        opening,
        storage,
        overflow,
        draw,
        unusedSource: Math.max(0, sourceCapacity - suppliedInlet),
      }
      previous = demand
      return row
    })
  })
}
const features = (w: Weather, past: number[]) => [
  1,
  (w.temp - 30) / 10,
  (w.humidity - 50) / 30,
  w.rain / 10,
  w.dow === 0 || w.dow === 6 ? 1 : 0,
  w.sin,
  w.cos,
  w.month / 12,
  past.at(-1)!,
  past.at(-7)!,
  mean(past.slice(-7)),
]
// Ridge regression via pivoted elimination of the regularized normal equations.
function fit(rows: { x: number[]; y: number }[]) {
  const n = rows[0].x.length
  const matrix = Array.from({ length: n }, (_, i) =>
    Array.from(
      { length: n + 1 },
      (_, j) => sum(rows.map(({ x, y }) => x[i] * (j === n ? y : x[j]))) + (i === j && i !== 0 ? 0.02 : 0),
    ),
  )
  for (let i = 0; i < n; i++) {
    let pivot = i
    for (let row = i + 1; row < n; row++)
      if (Math.abs(matrix[row][i]) > Math.abs(matrix[pivot][i])) pivot = row
    ;[matrix[i], matrix[pivot]] = [matrix[pivot], matrix[i]]
    const divisor = matrix[i][i]
    matrix[i] = matrix[i].map((value) => value / divisor)
    for (let row = 0; row < n; row++)
      if (row !== i) {
        const scale = matrix[row][i]
        matrix[row] = matrix[row].map((value, column) => value - scale * matrix[i][column])
      }
  }
  const weights = matrix.map((row) => row[n])
  return (x: number[]) => Math.max(0, sum(weights.map((weight, i) => weight * x[i])))
}
const metrics = (rows: { actual: number; predicted: number }[]) => ({
  mae: mean(rows.map((r) => Math.abs(r.actual - r.predicted))),
  rmse: Math.sqrt(mean(rows.map((r) => (r.actual - r.predicted) ** 2))),
  mape: 100 * mean(rows.filter((r) => r.actual > 0).map((r) => Math.abs(r.actual - r.predicted) / r.actual)),
})
export function train(seed: number) {
  const history = generate(seed)
  const split = 292
  const models = history.map((series) => {
    const values = series.map((r) => r.demand)
    const rows = series
      .slice(7)
      .map((row, i) => ({ x: features(row, values.slice(i, i + 7)), y: row.demand }))
    const predict = fit(rows.slice(0, split - 7))
    const held = rows
      .slice(split - 7)
      .map(({ x, y }, i) => ({
        actual: y,
        predicted: predict(x),
        baseline: values[split + i - 7],
        date: dateAt(split + i),
      }))
    return { predict, held }
  })
  const held = models.flatMap((model) => model.held)
  const model = metrics(held)
  const baseline = metrics(held.map((r) => ({ ...r, predicted: r.baseline })))
  const useModel = model.mae <= baseline.mae
  // Refit the selected regression for deployment only after computing the held-out scores.
  const deployed = history.map((series) =>
    fit(
      series.slice(7).map((row, i) => ({
        x: features(
          row,
          series.slice(i, i + 7).map((r) => r.demand),
        ),
        y: row.demand,
      })),
    ),
  )
  function forecast(scenario: Scenario, days = 7) {
    return history.map((series, index) => {
      const past = series.slice(-7).map((r) => r.demand)
      return Array.from({ length: days }, (_, i) => {
        const w = weather(365 + i, seed)
        w.temp += scenario.heat
        w.rain *= 1 - scenario.rain / 100
        const normalWeather = weather(365 + i, seed)
        const predict = deployed[index]
        const raw = useModel
          ? predict(features(w, past))
          : past.at(-7)! + predict(features(w, past)) - predict(features(normalWeather, past))
        past.push(Math.max(0, raw))
        const eligible = zones[index].category !== 'Essential'
        return Math.max(0, raw) * (1 + scenario.growth / 100) * (1 - (eligible ? scenario.conserve / 100 : 0))
      })
    })
  }
  return { history, split, models, model, baseline, useModel, forecast }
}
export type Model = ReturnType<typeof train>
export type Input = { id: number; category: Category; demand: number; capacity: number; loss: number }
export function allocate(inputs: Input[], gross: number, optimised: boolean, floor = 65, industry = 2) {
  if (
    !Number.isFinite(gross) ||
    gross < 0 ||
    !Number.isFinite(floor) ||
    floor < 0 ||
    floor > 100 ||
    !Number.isFinite(industry) ||
    industry < 1 ||
    industry > 5 ||
    inputs.some(
      (r) => [r.demand, r.capacity, r.loss].some((v) => !Number.isFinite(v) || v < 0) || r.loss >= 1,
    )
  )
    throw new RangeError('Invalid allocation inputs.')
  const delivered = inputs.map(() => 0)
  let available = gross
  // Raise each eligible zone by the same fraction of its stage target, at source cost.
  function stage(targets: number[]) {
    const gaps = inputs.map((r, i) => Math.max(0, Math.min(r.demand, r.capacity, targets[i]) - delivered[i]))
    const cost = sum(gaps.map((gap, i) => gap / (1 - inputs[i].loss)))
    const fraction = cost ? Math.min(1, available / cost) : 0
    gaps.forEach((gap, i) => {
      delivered[i] += gap * fraction
    })
    available = Math.max(0, available - cost * fraction)
  }
  if (optimised) {
    stage(inputs.map((r) => (r.category === 'Essential' ? r.demand : 0)))
    stage(inputs.map((r) => (r.category === 'Residential' ? (r.demand * floor) / 100 : 0)))
    stage(inputs.map((r) => r.demand * 0.35))
    stage(
      inputs.map((r) =>
        r.category === 'Residential' || r.category === 'Institutions'
          ? r.demand * 0.9
          : r.category === 'Commercial'
            ? r.demand * 0.7
            : (r.demand * industry) / 5,
      ),
    )
  }
  stage(inputs.map((r) => r.demand))
  const rows = inputs.map((r, i) => {
    const amount = delivered[i]
    const withdrawal = amount / (1 - r.loss)
    return {
      ...r,
      delivered: amount,
      withdrawal,
      lost: withdrawal - amount,
      coverage: coverage(amount, r.demand),
      shortage: Math.max(0, r.demand - amount),
    }
  })
  const demand = sum(rows.map((r) => r.demand))
  const total = sum(delivered)
  const withdrawal = sum(rows.map((r) => r.withdrawal))
  const grouped = (category: Category) => {
    const subset = rows.filter((r) => r.category === category)
    return coverage(sum(subset.map((r) => r.delivered)), sum(subset.map((r) => r.demand)))
  }
  return {
    rows,
    gross,
    demand,
    delivered: total,
    withdrawal,
    loss: withdrawal - total,
    unused: Math.max(0, gross - withdrawal),
    shortage: Math.max(0, demand - total),
    coverage: coverage(total, demand),
    essential: grouped('Essential'),
    residential: grouped('Residential'),
    worst: Math.min(1, ...rows.filter((r) => r.category === 'Residential').map((r) => r.coverage)),
    floorGap: sum(
      rows
        .filter((r) => r.category === 'Residential')
        .map((r) => Math.max(0, (r.demand * floor) / 100 - r.delivered)),
    ),
  }
}
export type Allocation = ReturnType<typeof allocate>
export function validateScenario(s: Scenario) {
  if (!s || !presets.some((p) => p.name === s.name) || typeof s.repair !== 'boolean')
    throw new RangeError('Invalid scenario settings.')
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const value = s[key as ScenarioKey]
    if (!Number.isFinite(value) || value < min || value > max || (key === 'days' && !Number.isInteger(value)))
      throw new RangeError('Invalid scenario value: ' + key)
  }
}
export function simulate(model: Model, s: Scenario, optimised: boolean, leaks: number[] = []) {
  validateScenario(s)
  const seven = model.forecast(s, Math.max(7, s.days))
  let storage = (capacity * s.storage) / 100
  const start = storage
  const daily = Array.from({ length: s.days }, (_, day) => {
    const opening = storage
    const source = s.supply * (1 - s.cut / 100) + s.emergency
    const reserve = Math.min(opening + s.inflow, s.draw)
    const input = zones.map((z, i) => ({
      ...z,
      demand: seven[i][day],
      loss: clamp(z.loss + s.extra / 100 + (!s.repair && leaks.includes(z.id) ? 0.2 : 0), 0, 0.85),
    }))
    const result = allocate(input, source + reserve, optimised, s.floor, s.industry)
    const draw = Math.max(0, result.withdrawal - source)
    const unusedSource = Math.max(0, source - result.withdrawal)
    storage = clamp(opening + s.inflow - draw, 0, capacity)
    const overflow = Math.max(0, opening + s.inflow - draw - capacity)
    return {
      ...result,
      date: dateAt(365 + day),
      opening,
      storage,
      source,
      inflow: s.inflow,
      draw,
      overflow,
      unusedSource,
    }
  })
  return { daily, first: daily[0], start, depletion: daily.findIndex((r) => r.storage < 1e-7) + 1 }
}
export type Run = ReturnType<typeof simulate>
export type Reading = {
  meterId: string
  zoneId: number
  timestamp: string
  inletLps: number
  outletLps: number
  expectedLps: number
  expectedLossRate: number
  lossLps: number
  status: 'Normal' | 'Elevated'
}
export function reading(zoneId: number, tick: number, seed: number, run?: Run): Reading {
  const zone = zones[zoneId - 1]
  const row = run?.first.rows[zoneId - 1]
  const hour = ((tick % 24) + 24) % 24
  const pattern =
    zone.category === 'Residential'
      ? 0.62 + 0.56 * Math.exp(-((hour - 7) ** 2) / 12) + 0.63 * Math.exp(-((hour - 19) ** 2) / 18)
      : zone.category === 'Industrial'
        ? 0.83 + 0.33 * Number(hour >= 7 && hour < 20)
        : 0.83 + 0.28 * Number(hour >= 8 && hour < 19)
  const expectedLps = mldToLps(row?.withdrawal ?? zone.base / (1 - zone.loss)) * pattern
  const inlet = expectedLps * (0.96 + 0.08 * noise(seed, zoneId * 217 + tick * 35))
  const risk = clamp(
    (row?.loss ?? zone.loss) + 0.012 * (noise(seed, zoneId * 319 + tick * 53) - 0.5),
    0,
    0.95,
  )
  const loss = inlet * risk
  return {
    meterId: 'FM-' + zoneCode(zoneId),
    zoneId,
    timestamp: new Date(anchor + 365 * dayMs + tick * 3600000).toISOString(),
    inletLps: inlet,
    outletLps: inlet - loss,
    expectedLps,
    expectedLossRate: zone.loss,
    lossLps: loss,
    status: inlet > 0 && risk > zone.loss + 0.045 ? 'Elevated' : 'Normal',
  }
}
function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2
}
export function detect(history: Reading[]) {
  if (history.length < 15) return false
  const reference = history.slice(0, -3).filter((r) => r.inletLps > 0 && r.status === 'Normal')
  const rates = reference.map((r) => (r.inletLps - r.outletLps) / r.inletLps)
  // After prolonged outages use the calibrated pipe rate until 12 normal samples return.
  const centre = rates.length >= 12 ? median(rates) : history.at(-1)!.expectedLossRate
  const mad = rates.length >= 12 ? median(rates.map((value) => Math.abs(value - centre))) : 0
  return history
    .slice(-3)
    .every(
      (r) =>
        r.inletLps > 0.001 && (r.inletLps - r.outletLps) / r.inletLps > centre + Math.max(0.045, 6 * mad),
    )
}
