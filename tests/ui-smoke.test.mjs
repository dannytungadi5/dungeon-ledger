/**
 * UI Smoke Tests
 * - art.js exports an SVG string for every monster id
 * - index.html references files that actually exist
 * - render.js imports cleanly in Node
 */

import { readFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

let passed = 0;
let failed = 0;
const propertyChecks = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (error) {
    console.error(`✗ ${name}`);
    console.error(`  ${error.message}`);
    failed++;
  }
}

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (error) {
    console.error(`✗ ${name}`);
    console.error(`  ${error.message}`);
    failed++;
  }
}

export default async function uiSmokeTests() {
  console.log('\n--- Art Module Tests ---');

  // Import art.js (pure strings, no DOM)
  const art = await import('../public/js/ui/art.js');

  // All expected monster IDs per CATEGORY_MONSTERS in dungeon.js
  const expectedMonsterIds = [
    'slime',
    'bat',
    'wisp',
    'wraith',
    'goblin_thief',
    'mimic',
    'lich',
    'skeleton',
    'rent_golem',
  ];

  runTest('art.js exports a monsters map', () => {
    if (!art.monsters || typeof art.monsters !== 'object') {
      throw new Error('art.monsters is not an object');
    }
  });

  for (const id of expectedMonsterIds) {
    runTest(`art.monsters.${id} is an SVG string`, () => {
      const svg = art.monsters[id];
      if (!svg) throw new Error(`Missing monster: ${id}`);
      if (typeof svg !== 'string') throw new Error(`${id} is not a string`);
      if (!svg.includes('<svg')) throw new Error(`${id} does not contain <svg`);
      if (!svg.includes('viewBox')) throw new Error(`${id} SVG missing viewBox`);
    });
  }

  runTest('art.hero is an SVG string', () => {
    if (!art.hero || !art.hero.includes('<svg')) {
      throw new Error('art.hero is not an SVG string');
    }
  });

  runTest('art.titleMark is an SVG string', () => {
    if (!art.titleMark || !art.titleMark.includes('<svg')) {
      throw new Error('art.titleMark is not an SVG string');
    }
  });

  runTest('art.torch is an SVG string', () => {
    if (!art.torch || !art.torch.includes('<svg')) {
      throw new Error('art.torch is not an SVG string');
    }
  });

  runTest('art.victoryIcon is an SVG string', () => {
    if (!art.victoryIcon || !art.victoryIcon.includes('<svg')) {
      throw new Error('art.victoryIcon is not an SVG string');
    }
  });

  runTest('art.deathIcon is an SVG string', () => {
    if (!art.deathIcon || !art.deathIcon.includes('<svg')) {
      throw new Error('art.deathIcon is not an SVG string');
    }
  });

  runTest('art.treasureIcon is an SVG string', () => {
    if (!art.treasureIcon || !art.treasureIcon.includes('<svg')) {
      throw new Error('art.treasureIcon is not an SVG string');
    }
  });

  runTest('art.shrineIcon is an SVG string', () => {
    if (!art.shrineIcon || !art.shrineIcon.includes('<svg')) {
      throw new Error('art.shrineIcon is not an SVG string');
    }
  });

  console.log('\n--- HTML File Reference Tests ---');

  await runAsyncTest('index.html exists', async () => {
    const path = join(root, 'public/index.html');
    if (!existsSync(path)) throw new Error('index.html not found');
  });

  await runAsyncTest('index.html references /css/style.css which exists', async () => {
    const html = await readFile(join(root, 'public/index.html'), 'utf8');
    if (!html.includes('/css/style.css')) {
      throw new Error('index.html does not reference /css/style.css');
    }
    if (!existsSync(join(root, 'public/css/style.css'))) {
      throw new Error('css/style.css does not exist');
    }
  });

  await runAsyncTest('index.html references /js/app.js which exists', async () => {
    const html = await readFile(join(root, 'public/index.html'), 'utf8');
    if (!html.includes('/js/app.js')) {
      throw new Error('index.html does not reference /js/app.js');
    }
    if (!existsSync(join(root, 'public/js/app.js'))) {
      throw new Error('js/app.js does not exist');
    }
  });

  await runAsyncTest('index.html links SVG favicon', async () => {
    const html = await readFile(join(root, 'public/index.html'), 'utf8');
    if (!html.includes('favicon.svg')) throw new Error('Missing favicon.svg link');
    if (!existsSync(join(root, 'public/favicon.svg'))) throw new Error('favicon.svg not on disk');
  });

  await runAsyncTest('index.html loads IM Fell English from Google Fonts', async () => {
    const html = await readFile(join(root, 'public/index.html'), 'utf8');
    if (!html.includes('IM+Fell+English')) throw new Error('Missing Google Fonts link for IM Fell English');
  });

  await runAsyncTest('style.css defines --gold accent variable', async () => {
    const css = await readFile(join(root, 'public/css/style.css'), 'utf8');
    if (!css.includes('--gold')) throw new Error('Missing --gold variable');
  });

  await runAsyncTest('style.css defines hp-hit animation class', async () => {
    const css = await readFile(join(root, 'public/css/style.css'), 'utf8');
    if (!css.includes('hp-hit')) throw new Error('Missing .hp-hit class');
    if (!css.includes('hp-flash')) throw new Error('Missing hp-flash keyframe');
  });

  await runAsyncTest('style.css defines title-flicker animation', async () => {
    const css = await readFile(join(root, 'public/css/style.css'), 'utf8');
    if (!css.includes('title-flicker')) throw new Error('Missing title-flicker keyframe');
  });

  await runAsyncTest('style.css uses IM Fell English font family', async () => {
    const css = await readFile(join(root, 'public/css/style.css'), 'utf8');
    if (!css.includes('IM Fell English')) throw new Error('style.css does not reference IM Fell English');
  });

  await runAsyncTest('index.html has correct meta charset and viewport', async () => {
    const html = await readFile(join(root, 'public/index.html'), 'utf8');
    if (!html.includes('charset="UTF-8"')) {
      throw new Error('Missing charset=UTF-8');
    }
    if (!html.includes('viewport')) {
      throw new Error('Missing viewport meta');
    }
  });

  await runAsyncTest('all JS modules referenced in index.html exist on disk', async () => {
    const html = await readFile(join(root, 'public/index.html'), 'utf8');
    const srcRe = /src="([^"]+\.js)"/g;
    let match;
    const missing = [];
    while ((match = srcRe.exec(html)) !== null) {
      const rel = match[1].replace(/^\//, '');
      const full = join(root, 'public', rel);
      if (!existsSync(full)) missing.push(match[1]);
    }
    if (missing.length > 0) {
      throw new Error(`Missing JS files: ${missing.join(', ')}`);
    }
  });

  console.log('\n--- Render Module Node Import Tests ---');

  await runAsyncTest('HP bar initial aria-valuenow is neutral (0), not 100', async () => {
    const html = await readFile(join(root, 'public/index.html'), 'utf8');
    if (html.includes('aria-valuenow="100"'))
      throw new Error('index.html still hardcodes aria-valuenow="100"');
    if (!html.includes('aria-valuenow="0"'))
      throw new Error('initial aria-valuenow="0" missing');
  });

  await runAsyncTest('renderHUD syncs aria-valuenow from computed HP', async () => {
    const app = await readFile(join(root, 'public/js/app.js'), 'utf8');
    if (!app.includes("setAttribute('aria-valuenow'"))
      throw new Error('app.js never updates aria-valuenow');
  });

  await runAsyncTest('amount validation speaks whole rupiah, not cents', async () => {
    const ledger = await readFile(join(root, 'public/js/ledger.js'), 'utf8');
    if (ledger.includes('positive integer (cents)'))
      throw new Error('user-facing error still says (cents)');
    if (!ledger.includes('positive whole rupiah'))
      throw new Error('new whole-rupiah message missing');
  });

  await runAsyncTest('no user-facing error in ledger.js mentions cents', async () => {
    const ledger = await readFile(join(root, 'public/js/ledger.js'), 'utf8');
    const bad = ledger.split('\n').filter(l => /error:/.test(l) && /cents/i.test(l));
    if (bad.length) throw new Error('error string mentions cents: ' + bad[0].trim());
    const { createLedger, expense } = await import('../public/js/ledger.js');
    const r = expense(createLedger(), { date: '2026-11-02', memo: 'x', category: 'Expenses:Food', amount: 45413500000, from: 'Assets:Cash' });
    if (r.ok) throw new Error('overdraft unexpectedly accepted');
    if (/cents/i.test(r.error) || !r.error.includes('Rp')) throw new Error('overdraft error not in rupiah: ' + r.error);
  });

  await runAsyncTest('form rejects decimal amounts and keeps category in sync with type', async () => {
    const app = await readFile(join(root, 'public/js/app.js'), 'utf8');
    if (/parseInt\(data\.get\('amount'\)/.test(app)) throw new Error('form still parseInts the raw amount');
    if (!app.includes("/^[0-9]+$/.test(amountRaw)")) throw new Error('raw amount validation missing');
    if (!app.includes('syncCategoryToType')) throw new Error('type/category sync missing');
    if (!app.includes("wantPrefix")) throw new Error('type/category prefix guard missing');
  });

  await runAsyncTest('form re-syncs category after a successful post; budget editor rejects decimals', async () => {
    const app = await readFile(join(root, 'public/js/app.js'), 'utf8');
    if (!/form\.reset\(\);\s*syncCategoryToType\(\);/.test(app)) throw new Error('category not re-synced after form.reset()');
    if (/parseInt\(data\.get\('total-budget'\)/.test(app)) throw new Error('budget editor still parseInts');
    if (app.includes('Pick a ${type}')) throw new Error('grammar: Pick a expense');
  });

  await runAsyncTest('verify explainer dialog and peaceful note exist', async () => {
    const html = await readFile(join(root, 'public/index.html'), 'utf8');
    if (!html.includes('id="verify-dialog"')) throw new Error('verify dialog missing');
    if (!html.includes('id="verify-info"')) throw new Error('verify info button missing');
    if (!html.includes('id="peaceful-note"')) throw new Error('peaceful note missing');
  });

  await runAsyncTest('render.js imports cleanly in Node (no DOM error)', async () => {
    // render.js uses `typeof document` guard so it should import without crashing
    const render = await import('../public/js/ui/render.js');
    if (typeof render.renderHpBar !== 'function') {
      throw new Error('renderHpBar is not exported');
    }
    if (typeof render.renderRoom !== 'function') {
      throw new Error('renderRoom is not exported');
    }
    if (typeof render.formatRp !== 'function') {
      throw new Error('formatRp is not exported');
    }
  });

  await runAsyncTest('render.el returns a plain object in Node', async () => {
    const { el } = await import('../public/js/ui/render.js');
    const result = el('div', { className: 'test' }, 'hello');
    // In Node (no document), returns a plain object
    if (typeof result !== 'object') {
      throw new Error('el() should return an object in Node');
    }
  });

  console.log('\n--- Module Import Smoke Tests ---');

  await runAsyncTest('ledger.js imports in Node without DOM side effects', async () => {
    const ledger = await import('../public/js/ledger.js');
    if (typeof ledger.createLedger !== 'function') throw new Error('createLedger not exported');
  });

  await runAsyncTest('dungeon.js imports in Node without DOM side effects', async () => {
    const dungeon = await import('../public/js/dungeon.js');
    if (typeof dungeon.buildRun !== 'function') throw new Error('buildRun not exported');
    if (typeof dungeon.makeRng !== 'function') throw new Error('makeRng not exported');
  });

  await runAsyncTest('storage.js imports in Node without DOM side effects', async () => {
    const storage = await import('../public/js/storage.js');
    if (typeof storage.loadState !== 'function') throw new Error('loadState not exported');
    if (typeof storage.saveState !== 'function') throw new Error('saveState not exported');
  });

  await runAsyncTest('csv.js imports in Node without DOM side effects', async () => {
    const csv = await import('../public/js/csv.js');
    if (typeof csv.toCsv !== 'function') throw new Error('toCsv not exported');
    if (typeof csv.parseCsv !== 'function') throw new Error('parseCsv not exported');
  });

  await runAsyncTest('demo.js imports in Node without DOM side effects', async () => {
    const demo = await import('../public/js/demo.js');
    if (typeof demo.buildDemoState !== 'function') throw new Error('buildDemoState not exported');
    if (typeof demo.buildDoomedDemo !== 'function') throw new Error('buildDoomedDemo not exported');
  });

  await runAsyncTest('dateutil.js imports in Node and exports expected functions', async () => {
    const du = await import('../public/js/dateutil.js');
    for (const fn of ['lastDayOf', 'defaultDateForMonth', 'monthOf',
                       'formatMonthLabel', 'todayDate', 'todayMonth']) {
      if (typeof du[fn] !== 'function')
        throw new Error(`dateutil.js missing export: ${fn}`);
    }
  });

  console.log('\n--- Demo Integration Tests ---');

  await runAsyncTest('buildDemoState produces a verifiable ledger', async () => {
    const { buildDemoState } = await import('../public/js/demo.js');
    const { verifyLedger } = await import('../public/js/ledger.js');
    const { ledger } = buildDemoState();
    const v = verifyLedger(ledger);
    if (!v.ok) throw new Error(`Verification failed: ${v.errors.join(', ')}`);
    if (v.checks === 0) throw new Error('No checks performed');
  });

  await runAsyncTest('buildDoomedDemo produces a verifiable ledger', async () => {
    const { buildDoomedDemo } = await import('../public/js/demo.js');
    const { verifyLedger } = await import('../public/js/ledger.js');
    const { ledger } = buildDoomedDemo();
    const v = verifyLedger(ledger);
    if (!v.ok) throw new Error(`Verification failed: ${v.errors.join(', ')}`);
  });

  return { passed, failed, propertyChecks };
}
