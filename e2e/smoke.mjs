// End-to-end smoke test + screenshot generator.
// Uses playwright-core with the system Chrome (no browser download) against `vite preview` of the production build.
// Run: npm run build && npm run e2e
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
/** Runs axe-core (WCAG 2.0/2.1 A + AA rules, incl. colour contrast) on the current page. */
async function axeCheck(page, label) {
  await page.waitForTimeout(700); // let entry animations settle, axe reads live colours
  await page.evaluate(axeSource);
  const res = await page.evaluate(() => globalThis.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  const summary = res.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  assert.deepEqual(summary, [], `axe violations on ${label}`);
}

const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/`;
const SHOTS = 'docs/screenshots';
mkdirSync(SHOTS, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
const stopServer = () => {
  try {
    process.kill(-server.pid);
  } catch {
    /* already gone */
  }
};
process.on('exit', stopServer);

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(URL);
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('preview server did not start');
}

/** Screenshot after entry animations have settled. */
async function shot(page, file, opts = {}) {
  await page.waitForTimeout(650);
  await page.screenshot({ path: `${SHOTS}/${file}`, ...opts });
}

let step = 0;
const ok = (msg) => console.log(`ok ${++step} - ${msg}`);

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'pl-PL', acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  // 1. Empty dashboard
  await page.goto(URL);
  await page.getByRole('heading', { name: 'Dokąd tym razem?' }).waitFor();
  await page.getByText('Walizka jest jeszcze pusta').waitFor();
  await shot(page, '01-dashboard-empty.png');
  await axeCheck(page, 'empty dashboard');
  ok('empty dashboard renders (axe clean)');

  // 2. Create a trip through the form (validation first)
  await page.getByRole('link', { name: 'Nowa podróż' }).first().click();
  await page.getByRole('button', { name: 'Utwórz podróż' }).click();
  await page.getByText('Wpisz co najmniej 2 znaki').first().waitFor();
  await shot(page, '02-trip-form-validation.png');
  ok('form validation messages appear');

  await page.getByLabel('Nazwa podróży').fill('Zimowy Giewont');
  await page.getByLabel('Cel podróży').fill('Zakopane');
  await page.getByLabel('Początek').fill('2026-12-20');
  await page.getByLabel('Koniec').fill('2026-12-23');
  await page.getByText('Góry', { exact: true }).click();
  await page.getByRole('button', { name: 'Dodaj osobę' }).click();
  await page.getByLabel('Podróżny 2').fill('Ola');
  await axeCheck(page, 'trip form');
  await shot(page, '03-trip-form.png');
  await page.getByRole('button', { name: 'Utwórz podróż' }).click();

  // 3. Packing list generated and scaled (4 days, 2 people -> underwear 4 x 2 = 8)
  await page.getByRole('heading', { name: 'Ubrania' }).waitFor();
  await page.getByText('Bielizna', { exact: true }).waitFor();
  const underwearQty = await page.getByLabel('Ilość: Bielizna', { exact: true }).inputValue();
  assert.equal(underwearQty, '8');
  ok('packing list generated with scaled quantities (4 days x 2 people = 8)');

  // 4. Check items, progress updates
  await page.getByLabel('Spakowane: Bielizna', { exact: true }).check();
  await page.getByLabel('Spakowane: Skarpetki', { exact: true }).check();
  await page.getByLabel('Spakowane: Dowód osobisty / paszport', { exact: true }).check();
  await page.getByText(/Spakowano 3 z \d+/).first().waitFor();
  ok('checking items updates progress');

  // 5. Add a custom item
  await page.getByLabel('Nowa rzecz').fill('Termos');
  await page.getByRole('button', { name: 'Dodaj', exact: true }).click();
  await page.getByText('Termos', { exact: true }).waitFor();
  ok('custom item added');

  // 6. Keyboard reordering with dnd-kit (Space, ArrowDown, Space) and button alternative
  const clothesNames = async () => page.locator('section[aria-labelledby="cat-clothes"] .item-name').allTextContents();
  const before = await clothesNames();
  const handle = page.getByRole('button', { name: `Przeciągnij, aby zmienić kolejność: ${before[0]}`, exact: true });
  await handle.focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  await page.keyboard.press('Space');
  await page.waitForTimeout(400);
  const afterKb = await clothesNames();
  assert.equal(afterKb[1], before[0], 'keyboard DnD moved the first item down');
  await page.getByRole('button', { name: `Przesuń wyżej: ${before[0]}`, exact: true }).click();
  const afterBtn = await clothesNames();
  assert.equal(afterBtn[0], before[0], 'button alternative moved it back up');
  ok('drag-and-drop works by keyboard, and with buttons');
  // Pointer drag (mouse) on the second clothes item: drag its handle above the first one
  await page.locator('#cat-clothes').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -140));
  const names2 = await clothesNames();
  const h2 = await page.getByRole('button', { name: `Przeciągnij, aby zmienić kolejność: ${names2[2]}`, exact: true }).boundingBox();
  const h0 = await page.getByRole('button', { name: `Przeciągnij, aby zmienić kolejność: ${names2[0]}`, exact: true }).boundingBox();
  await page.mouse.move(h2.x + h2.width / 2, h2.y + h2.height / 2);
  await page.mouse.down();
  await page.mouse.move(h2.x + h2.width / 2, h2.y - 20, { steps: 6 });
  await page.mouse.move(h0.x + h0.width / 2, h0.y - 4, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const afterMouse = await clothesNames();
  assert.equal(afterMouse[0], names2[2], 'mouse drag moved the third item to the top');
  ok('drag-and-drop works with the mouse');
  await axeCheck(page, 'packing');
  await shot(page, '04-packing.png', {fullPage: false});

  // 7. Itinerary
  await page.getByRole('link', { name: 'Plan' }).click();
  await page.getByRole('button', { name: 'Dodaj punkt planu' }).click();
  await page.getByLabel('Co robimy?').fill('Szlak na Giewont');
  await page.getByLabel('Godzina (opcjonalnie)').fill('08:30');
  await page.getByLabel('Notatka (opcjonalnie)').fill('Wyjść przed świtem');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await page.getByText('Szlak na Giewont').waitFor();
  await page.getByRole('button', { name: 'Dodaj do dnia 2' }).click();
  await page.getByLabel('Co robimy?').fill('Termy');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await page.getByRole('button', { name: 'Dodaj do dnia 2' }).click();
  await page.getByLabel('Co robimy?').fill('Kolacja');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await axeCheck(page, 'itinerary');
  await shot(page, '05-itinerary.png');
  ok('itinerary activities added');

  // 8. Budget
  await page.getByRole('link', { name: 'Budżet' }).click();
  await page.getByRole('button', { name: 'Dodaj wydatek' }).first().click();
  await page.getByLabel('Na co?').fill('Nocleg');
  await page.getByLabel('Kwota').fill('600');
  await page.getByLabel('Kategoria').selectOption('lodging');
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await page.getByRole('button', { name: 'Dodaj wydatek' }).first().click();
  await page.getByLabel('Na co?').fill('Kolacja');
  await page.getByLabel('Kwota').fill('45,50');
  await page.getByLabel('Waluta', { exact: true }).selectOption('EUR');
  await page.getByLabel('Zapłacił(a)').selectOption({ label: 'Ola' });
  await page.getByRole('button', { name: 'Zapisz' }).click();
  await page.getByText('Kolacja', { exact: true }).waitFor();
  // 600 PLN + 45.50 EUR * 4.25 = 600 + 193.375 -> 193.38 => 793.38
  const total = await page.getByTestId('total').textContent();
  assert.match(total.replace(/\s/g, ' '), /793,38/);
  ok('expenses added, mixed-currency total correct (793,38 zł)');
  await axeCheck(page, 'budget');
  await shot(page, '06-budget.png', {fullPage: true});

  // 9. Weather
  await page.getByRole('link', { name: 'Pogoda' }).click();
  await page.getByText(/Dane przykładowe/).first().waitFor();
  await axeCheck(page, 'weather');
  await shot(page, '07-weather.png');
  ok('weather panel shows mock banner');

  // 10. Dashboard with demo data
  await page.getByRole('link', { name: 'Walizka: Podróże' }).click();
  await page.getByRole('link', { name: /Zimowy Giewont/ }).waitFor();
  await page.getByRole('link', { name: 'Ustawienia' }).click();
  await page.getByRole('button', { name: 'Dodaj dane przykładowe' }).click();
  await page.getByRole('link', { name: 'Walizka: Podróże' }).click();
  await page.getByRole('link', { name: /Lizbona na luzie/ }).waitFor();
  await shot(page, '08-dashboard.png', {fullPage: true});
  ok('demo data merged, dashboard populated');

  // PWA installability as Chrome sees it (manifest, icons, service worker)
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // Playwright contexts are incognito-like, which Chrome always reports; any other error is a real problem.
  await cdp.detach();
  assert.deepEqual(installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito'), [], 'installable PWA');
  ok('Chrome reports no installability errors');

  // 11. Offline: wait for service worker, then go offline and reload
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('link', { name: /Zimowy Giewont/ }).waitFor();
  await page.getByRole('link', { name: /Lizbona na luzie/ }).waitFor();
  await page.getByText('Tryb offline').waitFor();
  await page.getByRole('link', { name: /Zimowy Giewont/ }).click();
  assert.equal(await page.getByLabel('Spakowane: Bielizna', { exact: true }).isChecked(), true);
  await shot(page, '09-offline.png');
  ok('offline reload keeps data and checked items');
  await context.setOffline(false);

  // 12. Export JSON
  await page.getByRole('link', { name: 'Ustawienia' }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Eksportuj do JSON' }).click()]);
  assert.match(dl.suggestedFilename(), /^walizka-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await dl.path();
  const parsed = JSON.parse(readFileSync(path, 'utf8'));
  assert.equal(parsed.app, 'walizka');
  assert.ok(parsed.trips.length >= 4);
  ok('export produces a valid backup');

  // 13. English + dark + mobile
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('heading', { name: 'Settings' }).waitFor();
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await shot(page, '10-settings-en-dark.png');
  await page.getByRole('link', { name: 'Walizka: Trips' }).click();
  await page.getByRole('heading', { name: 'Where to this time?' }).waitFor();
  await axeCheck(page, 'dashboard dark');
  await shot(page, '11-dashboard-en-dark.png');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('link', { name: /Zimowy Giewont/ }).first().click();
  await page.waitForTimeout(400);
  await shot(page, '12-packing-mobile-dark.png');
  ok('English UI, dark theme and mobile viewport render');

  // Print stylesheet: only the list, no chrome
  await page.setViewportSize({ width: 1000, height: 1200 });
  await page.emulateMedia({ media: 'print', colorScheme: 'light' });
  await page.getByRole('heading', { name: /Packing list: / }).waitFor();
  assert.equal(await page.locator('.topbar').isVisible(), false, 'header hidden in print');
  await shot(page, '13-print.png');
  await page.emulateMedia({ media: 'screen' });
  ok('print layout hides navigation and shows the title');

  assert.deepEqual(errors.filter((e) => !/favicon/i.test(e)), [], 'no console/page errors');
  ok('no console errors');
  console.log(`\nAll ${step} smoke checks passed.`);
} catch (e) {
  console.error('SMOKE FAILED:', e);
  process.exitCode = 1;
} finally {
  await browser?.close();
  stopServer();
}
