// Visual smoke test: seeds a local archive, visits the Aura+ surfaces, saves screenshots,
// and fails on uncaught page errors. Usage: node scripts/smoke-screens.mjs [baseUrl] [outDir]
import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer'

const base = process.argv[2] ?? 'http://localhost:3000'
const outDir = process.argv[3] ?? path.join(process.cwd(), '.debug_screenshots')
fs.mkdirSync(outDir, { recursive: true })

const COLORS = [
  'hsl(185, 20%, 74%)',
  'hsl(220, 25%, 60%)',
  'hsl(35, 38%, 74%)',
  'hsl(48, 46%, 65%)',
  'hsl(260, 20%, 50%)',
  '#B9B99D',
  '#9FB1C4',
]
const TEXTS = [
  'Quiet morning, tea and rain on the window.',
  'Argued with my sister about the move. Felt small.',
  'A long run by the river cleared my head.',
  'Work was heavy. Too many meetings, not enough air.',
  'Grateful for an old friend calling out of nowhere.',
  '下雨天，一个人在咖啡馆写东西，很安静。',
]
const echoes = Array.from({ length: 48 }, (_, i) => {
  const daysAgo = i < 9 ? i : Math.floor(i * 1.4)
  const at = new Date(Date.now() - daysAgo * 86_400_000)
  at.setHours(20, 15)
  return {
    id: `seed-${i}`,
    createdAt: at.toISOString(),
    originalText: TEXTS[i % TEXTS.length],
    semanticColor: COLORS[(i * 3 + at.getDay()) % COLORS.length],
    weather: ['Light Rain · 9°C', 'Clear Sky · 14°C', 'Overcast · 11°C'][i % 3],
    imageUrl: null,
    insight: 'What would you set down if no one were watching?',
  }
})
const capsules = [
  {
    id: 'c1',
    createdAt: new Date().toISOString(),
    openAt: new Date(Date.now() + 90 * 86_400_000).toISOString(),
    title: 'Dear me, in spring',
    body: 'I hope you rested.',
    color: '#C9A9A6',
    openedAt: null,
  },
]

const shots = [
  ['sanctuary-today', '/sanctuary?tab=today'],
  ['sanctuary-insights', '/sanctuary?tab=insights'],
  ['sanctuary-ask', '/sanctuary?tab=ask'],
  ['sanctuary-library', '/sanctuary?tab=library'],
  ['sanctuary-capsules', '/sanctuary?tab=capsules'],
  ['sanctuary-keep', '/sanctuary?tab=keep'],
  ['pricing', '/pricing'],
  ['book', '/book'],
  ['prep', '/prep'],
  ['landing', '/'],
]
const viewports = {
  desktop: { width: 1280, height: 900 },
  mobile: { width: 390, height: 844, deviceScaleFactor: 2 },
}

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] })
const failures = []
for (const [device, viewport] of Object.entries(viewports)) {
  for (const [name, route] of shots) {
    const page = await browser.newPage()
    await page.setViewport(viewport)
    await page.evaluateOnNewDocument(
      (e, c) => {
        localStorage.setItem(
          'aura-recall-echoes:signed-out',
          JSON.stringify({ state: { pastEchoes: e }, version: 1 }),
        )
        localStorage.setItem(
          'aura-sanctuary:signed-out',
          JSON.stringify({
            state: { capsules: c, themeId: 'washi', reminderTime: '21:00', vaultSyncedAt: null },
            version: 1,
          }),
        )
      },
      echoes,
      capsules,
    )
    page.on('pageerror', (error) => failures.push(`${device} ${route}: ${error.message}`))
    await page
      .goto(base + route, { waitUntil: 'networkidle2', timeout: 30_000 })
      .catch((e) => failures.push(`${route}: ${e.message}`))
    await new Promise((r) => setTimeout(r, 1800))
    if (name === 'sanctuary-ask') {
      const textOnPage = await page.evaluate(() => document.body.innerText)
      if (!/reflective coach/i.test(textOnPage))
        failures.push(`${device} ${route}: coach did not render`)
    }
    if (name === 'landing' || name === 'sanctuary-keep') {
      // The sister-app entry must open Aurum in a new tab, without leaking window.opener.
      const links = await page.$$eval('a[href^="https://money.aurarecall.com"]', (els) =>
        els.map((a) => ({ visible: a.offsetParent !== null, target: a.target, rel: a.rel })),
      )
      const ok = links.some((l) => l.visible && l.target === '_blank' && /noopener/.test(l.rel))
      if (!ok) failures.push(`${device} ${route}: Aurum entry missing or unsafe`)
    }
    if (device === 'mobile') {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      )
      if (overflow) failures.push(`${device} ${route}: horizontal overflow`)
    }
    await page.screenshot({
      path: path.join(outDir, `${device}-${name}.png`),
      fullPage: device === 'desktop' && name !== 'landing',
    })
    await page.close()
  }
}
// Roadmap end-to-end checks. Locally the live Clerk key cannot sign in, so these cover
// everything that works signed out; the coach's server loop is covered by route tests.
{
  const page = await browser.newPage()
  await page.setViewport(viewports.desktop)
  await page.evaluateOnNewDocument((e) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(
        'aura-recall-echoes:signed-out',
        JSON.stringify({ state: { pastEchoes: e }, version: 1 }),
      )
      sessionStorage.setItem('seeded', '1')
    }
  }, echoes)
  page.on('pageerror', (error) => failures.push('interactive: ' + error.message))
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const text = () => page.evaluate(() => document.body.innerText)
  const go = async (route) => {
    await page.goto(base + route, { waitUntil: 'networkidle2' })
    await wait(1200)
  }
  const check = (ok, message) => ok || failures.push('e2e: ' + message)
  const clickButton = (label) =>
    page.evaluate(
      (l) =>
        [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === l)?.click(),
      label,
    )

  // A1 Library: browse, filter, search (local fallback when signed out), deep link.
  await go('/sanctuary?tab=library')
  const all = (await page.$$('section[id^="library-"]')).length
  check(all >= 20, 'library shows ' + all + ' techniques')
  await clickButton('Sleep')
  await wait(300)
  const sleep = (await page.$$('section[id^="library-"]')).length
  check(sleep > 0 && sleep < all, 'sleep filter shows ' + sleep + ' of ' + all)
  await clickButton('Sleep')
  await page.type('input[aria-label="Search the library"]', 'breathing')
  await page.keyboard.press('Enter')
  await wait(1200)
  const first = await page.$eval('section[id^="library-"]', (el) => el.id).catch(() => '')
  check(first === 'library-box-breathing', 'search ranks ' + first + ' first')
  await go('/sanctuary?tab=library&entry=box-breathing')
  check(/Breathe in through your nose/.test(await text()), 'deep link opens the technique')

  // A4 Intentions: add, check in, survives a reload.
  await go('/sanctuary?tab=today')
  await page.type('input[aria-label="New intention"]', 'Walk after lunch')
  await page.keyboard.press('Enter')
  await wait(300)
  await page
    .click('button[aria-label="Done today: Walk after lunch"]')
    .catch(() => check(false, 'intention check-in button'))
  await wait(300)
  await page.reload({ waitUntil: 'networkidle2' })
  await wait(1200)
  const kept = await page.$(
    'button[aria-label="Undo today for Walk after lunch"][aria-pressed="true"]',
  )
  check(Boolean(kept), 'intention and check-in survive a reload')

  // A3 Trigger Finder card.
  await go('/sanctuary?tab=insights')
  check(/What tends to come with harder days/i.test(await text()), 'trigger finder card renders')

  // A5 Session Prep: only ticked entries appear; the free plan sees the lock.
  await go('/prep')
  const prepText = await text()
  check(
    /Session notes/i.test(prepText) && /Unlock Session Prep/i.test(prepText),
    'session prep renders with the Aura+ lock',
  )
  const before = await page.$eval('[data-prep-summary]', (el) => el.textContent)
  await page.click('input[type="checkbox"]')
  await wait(300)
  const after = await page.$eval('[data-prep-summary]', (el) => el.textContent)
  check(
    !/Entries I chose to share/i.test(before) && /Entries I chose to share/i.test(after),
    'ticking an entry adds it to the summary',
  )

  // A2 Coach: renders; asking while signed out goes to sign-in, not an error.
  await go('/sanctuary?tab=ask')
  check(/Reflective coach/i.test(await text()), 'coach tab renders')
  await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .find((b) => /intention for this week/.test(b.textContent))
      ?.click(),
  )
  await wait(800)
  check(!/lost the thread/.test(await text()), 'signed-out ask does not show an error')
  await page.screenshot({ path: path.join(outDir, 'desktop-e2e-final.png'), fullPage: true })
  await page.close()
}

await browser.close()
if (failures.length) {
  console.error('Page errors:\n' + failures.join('\n'))
  process.exit(1)
}
console.log(`✓ ${shots.length * 2} screenshots and the end-to-end checks in ${outDir}`)
