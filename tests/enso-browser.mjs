import assert from 'node:assert/strict'
import { access, mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean)

let executablePath
for (const candidate of candidates) {
  try {
    await access(candidate)
    executablePath = candidate
    break
  } catch {}
}

const browser = await chromium.launch({ executablePath })
const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
const page = await context.newPage()
page.setDefaultTimeout(10000)

const errors = []
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console.error: ${message.text()}`)
})

const url = process.env.AQUA_URL ?? 'http://127.0.0.1:4173/'
const nav = (name) => page.getByRole('navigation').getByRole('button', { name, exact: true }).first().click()
const heading = (name) => page.getByRole('heading', { name, exact: true }).first().waitFor()
const visibleText = (value) => page.getByText(value, { exact: false }).first().waitFor()
const target = 'test-results'
await mkdir(target, { recursive: true })

try {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(url)
  await page.waitForFunction(() => document.fonts.status === 'loaded')

  // Phase 2 & 3: Climate Overview landing page + Pacific Ocean to Butibori
  await visibleText('ENSO Shield')
  await visibleText('Government Climate & Water Command')
  await visibleText('Pacific Ocean to Butibori climate mechanism')
  await visibleText('El Niño can influence Indian monsoon behaviour, but local rainfall also depends on other climate factors.')
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'atlas')
  await page.screenshot({ path: `${target}/enso-overview-1366.png`, animations: 'disabled' })

  // Switch to Citizen Board, inspect zone, submit leak report, switch back to Government Board
  await page.getByRole('tab', { name: 'Citizen Board', exact: true }).click()
  await visibleText('Butibori Public Water Portal')
  await page.getByLabel('Select your ward or zone').selectOption('2')
  await visibleText('South Residential')
  await page.getByRole('button', { name: 'Submit Citizen Report', exact: true }).click()
  await visibleText('CR-001')
  await page.screenshot({ path: `${target}/citizen-board-1366.png`, animations: 'disabled' })
  await page.getByRole('tab', { name: 'Government Board', exact: true }).click()
  await visibleText('Government Climate & Water Command')

  // Phase 1 & 4: Historical Replay
  await nav('Historical Replay')
  await heading('Historical Replay')
  await visibleText('Historical El Niño Time Machine')
  await visibleText('1997 · Strong El Niño (+0.2% seasonal)')
  await visibleText('2002 · Weak El Niño (−20.9% seasonal)')
  await page.getByRole('button', { name: 'Inspect 1997', exact: true }).click()
  await visibleText('Observed Historical Inputs · 1997 (Strong El Niño)')
  await page.getByRole('button', { name: 'Inspect 2002', exact: true }).click()
  await visibleText('Observed Historical Inputs · 2002 (Weak El Niño)')
  await page.screenshot({ path: `${target}/enso-replay-1366.png`, animations: 'disabled' })

  // Phase 6, 7, 8, 9: Future Simulator + Validation Fixtures
  await nav('Future Simulator')
  await heading('Future Simulator')
  await page.getByRole('button', { name: 'Load Validation Fixture', exact: true }).first().click()
  await visibleText('Future A: 42 days')
  await visibleText('Future B: 60 days')
  await visibleText('+18 days')

  // Cost of Waiting tab (0->60, 7->57, 14->54, 21->51, 35->45, none->42)
  await page.getByRole('tab', { name: 'Cost of Waiting (0–90d)', exact: true }).click()
  const delaySlider = page.getByLabel('Intervention delay days')
  await delaySlider.fill('21')
  await visibleText('Day 51')
  await visibleText('9 days')

  // Minimum Action Calculator tab & Infeasibility Warning
  await page.getByRole('tab', { name: 'Minimum Action', exact: true }).click()
  await page.getByRole('button', { name: 'Load 60-Day Fixture', exact: true }).click()
  await visibleText('Feasible with Essential Service Protection')
  await page.getByLabel(/Expected daily inflow/).fill('0.5')
  await page.getByLabel(/Target duration/).fill('300')
  await visibleText('Essential Service Infeasibility Warning')
  await page.screenshot({ path: `${target}/enso-simulator-1366.png`, animations: 'disabled' })

  // Preserved Water Network (Schematic + 3D + Map + Incidents tab), Forecast, Allocation
  await nav('Water Network')
  await heading('Water Network')
  await page.getByRole('button', { name: '3D Network View', exact: true }).click()
  await visibleText('Simulated 3D network')
  await page.screenshot({ path: `${target}/network-3d-1366.png`, animations: 'disabled' })
  await page.getByRole('button', { name: 'Inspect North Residential', exact: true }).click()
  await heading('North Residential')
  await page.getByRole('button', { name: 'Network Schematic', exact: true }).click()
  await page.getByRole('tab', { name: /Incidents/ }).click()
  await page.getByRole('button', { name: 'Inject Flow Anomaly', exact: true }).click()
  await page.getByRole('button', { name: 'INC-001', exact: true }).waitFor()

  await nav('Demand Forecast')
  await heading('Demand Forecast')
  await heading('Held-out validation')

  await nav('Smart Allocation')
  await heading('Smart Allocation')
  await page.getByRole('button', { name: 'Optimise Distribution', exact: true }).click()
  await visibleText('Optimised allocation is active')

  // Phase 12: Judge Demonstration Mode (13 steps, including CSV/PDF export on step 13)
  await page.getByRole('button', { name: 'Start Climate Demonstration', exact: true }).click()
  await heading('1. How El Niño develops')
  for (let i = 1; i < 13; i++) {
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await visibleText(`Step ${i + 1} of 13`)
  }
  for (const [label, ext] of [
    ['Export CSV Data', 'csv'],
    ['Export PDF Report', 'pdf'],
  ]) {
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: label, exact: true }).click()
    const file = await download
    assert.ok(file.suggestedFilename().endsWith('.' + ext))
    const path = `${target}/${file.suggestedFilename()}`
    await file.saveAs(path)
    const data = await readFile(path)
    if (ext === 'pdf') {
      assert.equal(data.subarray(0, 5).toString(), '%PDF-')
    } else {
      assert.match(data.toString(), /ENSO SHIELD/)
    }
  }
  await page.getByRole('button', { name: 'Restart Demonstration', exact: true }).click()
  await heading('1. How El Niño develops')
  await page.getByRole('button', { name: 'Exit demonstration', exact: true }).click()

  // Offline reload check via service worker
  await nav('Climate Overview')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await visibleText('ENSO Shield')
  await context.setOffline(false)

  // Mobile viewport overflow check (both Government Board and Citizen Board)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await visibleText('ENSO Shield')
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
    'Mobile climate overview overflows horizontally',
  )
  await page.getByRole('tab', { name: 'Citizen Board', exact: true }).click()
  await visibleText('Butibori Public Water Portal')
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
    'Mobile citizen board overflows horizontally',
  )
  await page.getByRole('tab', { name: 'Government Board', exact: true }).click()
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await nav('Future Simulator')
  await heading('Future Simulator')
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
    'Mobile future simulator overflows horizontally',
  )

  assert.deepEqual(errors, [])
  console.log('ENSO SHIELD browser suite passed across all 12 phases, exports, 13-step demo, offline reload, and desktop/mobile viewports.')
} finally {
  await browser.close()
}
