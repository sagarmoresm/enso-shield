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
page.setDefaultTimeout(9000)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
const url = process.env.AQUA_URL ?? 'http://127.0.0.1:4173/'
const nav = (name) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
const heading = (name) => page.getByRole('heading', { name, exact: true }).waitFor()
const visibleText = (value) => page.getByText(value, { exact: false }).first().waitFor()
const display = page.getByRole('button', { name: 'Display settings', exact: true })
const cinematic = page.getByRole('switch', { name: 'Cinematic theme' })
const motion = page.getByRole('switch', { name: 'Motion effects' })
const target = 'test-results'
await mkdir(target, { recursive: true })
try {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(url)
  await heading('Water Intelligence Overview')
  await page.waitForFunction(() => document.fonts.status === 'loaded')
  await page.screenshot({ path: target + '/overview-1366.png', animations: 'disabled' })
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'cinema')
  const launch = page.getByRole('button', { name: 'Run Climate Simulation' })
  await launch.hover()
  assert.equal(
    await launch.evaluate((button) => {
      const { left, top } = button.getBoundingClientRect()
      button.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, clientX: left + 20, clientY: top + 10 }),
      )
      return button
        .getAnimations({ subtree: true })
        .some((a) => a.id === 'aqua-ripple' && a.effect.pseudoElement === '::after')
    }),
    true,
  )
  await display.click()
  await motion.click()
  await page.waitForFunction(() => document.getAnimations().length === 0)
  await cinematic.click()
  await page.reload()
  await heading('Water Intelligence Overview')
  assert.equal(await page.locator('html').getAttribute('data-motion'), 'off')
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
  await display.click()
  await cinematic.click()
  await motion.click()
  await page.keyboard.press('Escape')
  assert.equal(await display.getAttribute('aria-expanded'), 'false')
  await page.waitForFunction(() => document.documentElement.dataset.motion === 'on')
  assert.equal(await page.getByRole('img', { name: /Interactive synthetic/ }).count(), 1)
  // Exercise Leaflet independently of the public tile service or local connectivity.
  const tilePattern = 'https://tile.openstreetmap.org/**'
  let releaseTiles
  const delayed = new Promise((resolve) => {
    releaseTiles = resolve
  })
  await page.route(tilePattern, async (route) => {
    await delayed
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>',
    })
  })
  await page.getByRole('button', { name: 'Geographic View' }).click()
  await visibleText('Loading map tiles')
  const markers = page.locator('.geo-dot span')
  assert.equal(await markers.count(), 8)
  assert.ok(
    await markers.evaluateAll((els) =>
      els.every((el) => {
        const { width, height } = el.getBoundingClientRect()
        return width === height && width >= 10
      }),
    ),
  )
  releaseTiles()
  await page.locator('.leaflet-tile-loaded').first().waitFor()
  await page.locator('.map-loading').waitFor({ state: 'hidden' })
  await page.locator('.geo-dot[title*="North Residential"]').click()
  await heading('North Residential')
  await page.getByRole('button', { name: 'Close inspection' }).click()
  await page.getByRole('button', { name: 'Network Schematic' }).click()
  await page.unroute(tilePattern)
  await page.getByRole('button', { name: 'Collapse navigation' }).click()
  await page.getByRole('button', { name: 'Expand navigation' }).click()
  await page.getByRole('button', { name: 'Inspect North Residential', exact: true }).click()
  await heading('North Residential')
  await page.getByRole('button', { name: 'View detailed analysis' }).click()
  await heading('Water Network')
  await page.getByRole('button', { name: 'Inspect pipeline P-Z04' }).locator('rect').click()
  await heading('Pipeline P-Z04')
  await page.getByLabel('Network layer').selectOption('Demand intensity')
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await page.getByRole('button', { name: 'Reset map view', exact: true }).click()
  await page.getByRole('button', { name: 'Expand map' }).click()
  await page.getByRole('button', { name: 'Inspect Market District', exact: true }).click()
  await heading('Market District')
  assert.equal(await page.getByRole('button', { name: 'Exit expanded map' }).count(), 0)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: /^(Start|Resume)$/ }).click()
  await visibleText('Simulation running')
  await page.getByLabel('Simulation speed').selectOption('4')
  const startTick = await page.evaluate(() => JSON.parse(localStorage.getItem('aqua-sentinel-demo-v1')).tick)
  await page.waitForFunction(
    (tick) => JSON.parse(localStorage.getItem('aqua-sentinel-demo-v1')).tick > tick,
    startTick,
  )
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await nav('Demand Forecast')
  await page.getByLabel('Consumer category').selectOption('Industrial')
  await heading('Held-out validation')
  await page.getByRole('img', { name: 'Predicted demand in MLD' }).waitFor()
  await nav('Climate Simulator')
  await page.getByLabel('Scenario preset').selectOption('Severe Drought')
  await page.getByRole('button', { name: 'Run Scenario', exact: true }).click()
  await visibleText('Severe Drought applied.')
  await page.getByRole('button', { name: 'Compare Results' }).click()
  await heading('Reservoir storage trajectory')
  await page.screenshot({ path: target + '/climate-1366.png', animations: 'disabled', fullPage: true })
  await nav('Smart Allocation')
  await page.getByRole('button', { name: 'Optimise Distribution', exact: true }).click()
  await visibleText('Optimised allocation is active')
  await page.getByRole('button', { name: 'Use Proportional Allocation' }).click()
  await visibleText('Proportional allocation is active')
  await page.getByRole('button', { name: 'Optimise Distribution', exact: true }).click()
  await nav('Incidents')
  await page.getByRole('button', { name: 'Inject Flow Anomaly', exact: true }).click()
  await nav('Climate Simulator')
  await page.getByLabel('Model repair of injected pipeline leaks').check()
  await page.getByLabel('Non-essential conservation').fill('10')
  await page.getByLabel('Emergency source supply').fill('1.5')
  await page.waitForFunction(() => {
    const s = JSON.parse(localStorage.getItem('aqua-sentinel-demo-v1')).scenario
    return s.repair && s.conserve === 10 && s.emergency === 1.5
  })
  await page.getByLabel('Model repair of injected pipeline leaks').uncheck()
  await nav('Incidents')
  await page.getByRole('button', { name: 'INC-001', exact: true }).click()
  await page.getByRole('button', { name: 'Acknowledge', exact: true }).click()
  await page.getByRole('button', { name: 'Investigate', exact: true }).click()
  await page.getByRole('button', { name: 'Simulate Repair', exact: true }).click()
  await visibleText('Estimated volume recovered')
  await page.getByLabel('Filter by status', { exact: true }).selectOption('Resolved')
  await page.getByRole('button', { name: 'INC-001', exact: true }).waitFor()
  await page.reload()
  await page.getByRole('button', { name: 'INC-001', exact: true }).waitFor()
  await nav('Reports')
  for (const [label, ext] of [
    ['Export CSV', 'csv'],
    ['Export PDF', 'pdf'],
  ]) {
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: label, exact: true }).click()
    const file = await download
    assert.ok(file.suggestedFilename().endsWith('.' + ext))
    const path = target + '/' + file.suggestedFilename()
    await file.saveAs(path)
    const data = await readFile(path)
    if (ext === 'pdf') {
      assert.equal(data.subarray(0, 5).toString(), '%PDF-')
      assert.ok(data.includes(Buffer.from('Zone allocations in MLD')))
    } else {
      assert.match(data.toString(), /10% eligible conservation, 1.5 MLD emergency supply/)
      assert.match(data.toString(), /Z08/)
    }
  }
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printCalled = 'true'
    }
  })
  await page.getByRole('button', { name: 'Print Report', exact: true }).click()
  assert.equal(await page.locator('body').getAttribute('data-print-called'), 'true')
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.getByRole('navigation').first().isVisible(), false)
  await page.emulateMedia({ media: 'screen' })
  await nav('Data & Settings')
  await heading('Sensor integration payload')
  await nav('Methodology')
  await heading('Data provenance')
  await page.getByRole('button', { name: 'Pause simulated telemetry' }).click()
  const snapshot = await page.evaluate(() => localStorage.getItem('aqua-sentinel-demo-v1'))
  await page.getByRole('button', { name: 'Presentation mode', exact: true }).click()
  await display.click()
  await motion.click()
  await page.keyboard.press('Escape')
  await heading('Normal City')
  assert.equal(await display.getAttribute('aria-expanded'), 'false')
  await display.click()
  await motion.click()
  await page.keyboard.press('Escape')
  for (const title of [
    'Climate Shock',
    'Identify Impact',
    'Detect Water Loss',
    'Optimise Distribution',
    'Apply Intervention',
    'Show Results',
    'Export Report',
  ]) {
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await heading(title)
  }
  const presentationFile = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PDF' }).click()
  assert.equal(await (await presentationFile).failure(), null)
  await page.getByRole('button', { name: 'Previous', exact: true }).click()
  await heading('Show Results')
  await page.getByRole('button', { name: 'Restart Demonstration', exact: true }).click()
  await heading('Normal City')
  await page.keyboard.press('ArrowRight')
  await heading('Climate Shock')
  await page.keyboard.press('ArrowLeft')
  await heading('Normal City')
  await page.getByRole('button', { name: 'Exit presentation mode', exact: true }).click()
  await heading('Methodology')
  assert.equal(await page.evaluate(() => localStorage.getItem('aqua-sentinel-demo-v1')), snapshot)
  await nav('Overview')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await heading('Water Intelligence Overview')
  await page.getByRole('button', { name: 'Geographic View', exact: true }).click()
  await visibleText('Map tiles unavailable')
  await page.getByRole('button', { name: 'Inspect North Residential', exact: true }).click()
  await heading('North Residential')
  await nav('Reports')
  const offlineFile = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PDF' }).click()
  assert.equal(await (await offlineFile).failure(), null)
  await context.setOffline(false)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await display.click()
  assert.equal(await motion.isDisabled(), true)
  assert.equal(await motion.getAttribute('aria-checked'), 'false')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await nav('Climate Simulator')
  await heading('Climate Simulator')
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
    'Mobile climate page overflows',
  )
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await nav('Overview')
  await page.screenshot({ path: target + '/overview-mobile.png', animations: 'disabled', fullPage: true })
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
    'Mobile dashboard overflows',
  )
  await page.getByRole('button', { name: 'Reset demo', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reset Demo' }).click()
  await heading('Water Intelligence Overview')
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('aqua-sentinel-demo-v1')).incidents.length === 0,
  )
  await page.waitForFunction(() => document.getAnimations().length === 0)
  await page.evaluate(() => localStorage.setItem('aqua-sentinel-demo-v1', '{"seed":42,"telemetry":[]}'))
  await page.reload()
  await heading('Water Intelligence Overview')
  assert.deepEqual(errors, [])
  console.log(
    'Browser checks passed across nine routes, exports, presentation, offline reload, and desktop/mobile layouts.',
  )
} finally {
  await browser.close()
}
