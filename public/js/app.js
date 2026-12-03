/**
 * App - Application state and event coordination
 * Wires DOM events, calls ledger helpers, renders via render.js
 * The ledger is the source of truth; this module only reads from it
 * and mutates it only through postTransaction/expense/income.
 */

import {
  createLedger,
  verifyLedger,
  listAccounts,
  getBalance,
  postTransaction,
  expense,
  income,
  formatCurrencyWhole,
  setMonthlyBudget,
} from './ledger.js';

import { buildRun, describeRoom } from './dungeon.js';
import { loadState, saveState, exportState, importState } from './storage.js';
import { toCsv } from './csv.js';
import { buildDemoState, buildDoomedDemo } from './demo.js';

// ─── Application State ───────────────────────────────────────────────────────

let state = {
  ledger: createLedger(),
  settings: { currency: 'Rp', peacefulMode: false, difficulty: 'normal' },
  month: currentMonth(),
  currentRoomIndex: 0,
  run: null,
  isDemo: false,
  // Track the previous run state so we only auto-open the modal once,
  // right when the user's own action flips it to victory/dead.
  _prevRunState: null,
};

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

// ─── Persistence ─────────────────────────────────────────────────────────────

function persist() {
  saveState(state.ledger, state.settings);
}

// ─── Run Build ────────────────────────────────────────────────────────────────

function rebuildRun() {
  const monthEnded = isMonthEnded(state.month);
  state.run = buildRun(state.ledger, state.month, {
    seed: state.month,
    mode: state.settings.peacefulMode ? 'peaceful' : 'normal',
    difficulty: state.settings.difficulty,
    monthEnded,
  });
}

function isMonthEnded(month) {
  return month < currentMonth();
}

// ─── Money ───────────────────────────────────────────────────────────────────

/** Whole-rupiah display: "Rp 9.700.000" */
function fmt(cents) {
  return formatCurrencyWhole(cents, state.settings.currency);
}

/** Full-precision display for the advanced accounting table */
function fmtExact(cents) {
  const abs = Math.abs(cents);
  const major = Math.floor(abs / 100);
  const rem = abs % 100;
  const sign = cents < 0 ? '-' : '';
  const majorStr = major.toLocaleString('id-ID');
  if (rem === 0) return `${sign}${state.settings.currency} ${majorStr}`;
  return `${sign}${state.settings.currency} ${majorStr},${String(rem).padStart(2, '0')}`;
}

// ─── Render helpers ───────────────────────────────────────────────────────────

function renderVerifiedBadge() {
  const v = verifyLedger(state.ledger);
  const badge = document.getElementById('ledger-verified');
  if (!badge) return;
  badge.textContent = v.ok
    ? `Ledger verified (${v.checks} checks)`
    : `${v.errors.length} ledger errors`;
  badge.className = v.ok ? 'ledger-verified' : 'ledger-verified ledger-error';
}

function renderHUD() {
  const run = state.run;
  if (!run) return;

  const hp   = run.playerHp;          // 0-100
  const spent   = run.report.spent;
  const budget  = run.report.budget;
  const remaining = budget - spent;

  // ── HP number ──
  const hpNumEl = document.getElementById('player-hp-num');
  if (hpNumEl) hpNumEl.textContent = `${hp} / 100 HP`;

  // ── HP bar ──
  const hpBarEl = document.getElementById('hp-bar-fill');
  if (hpBarEl) {
    hpBarEl.style.width = `${hp}%`;
    hpBarEl.className = 'hp-bar-fill ' + (hp > 50 ? 'hp-green' : hp > 25 ? 'hp-amber' : 'hp-red');
  }

  // ── Budget line ──
  const budgetEl = document.getElementById('budget-remaining');
  if (budgetEl) {
    budgetEl.textContent = budget > 0
      ? `${fmt(remaining)} left of ${fmt(budget)}`
      : 'No budget set for this month';
  }

  // ── Run state chip ──
  const stateEl = document.getElementById('run-state');
  if (stateEl) {
    const labels = { active: 'Active', alive: 'Active', victory: 'Victory!', dead: 'Dead' };
    stateEl.textContent = labels[run.state] ?? run.state;
    stateEl.className = `run-state run-state-${run.state === 'alive' ? 'active' : run.state}`;
  }

  // ── Run-state banner inside HUD ──
  renderRunBanner();
}

function renderRunBanner() {
  const banner = document.getElementById('run-banner');
  if (!banner || !state.run) return;
  const { state: s, report: r } = state.run;

  if (s === 'victory') {
    banner.className = 'run-banner run-banner-victory';
    banner.innerHTML = `
      <span>Victory! Saved ${fmt(r.saved)} this month.</span>
      <button class="btn-sm btn-moss" id="btn-view-victory">View report card</button>`;
    banner.hidden = false;
    document.getElementById('btn-view-victory')
      ?.addEventListener('click', () => openModal('victory-screen'));
  } else if (s === 'dead') {
    banner.className = 'run-banner run-banner-dead';
    banner.innerHTML = `
      <span>Permadeath — overspent by ${fmt(Math.abs(r.saved))}.</span>
      <button class="btn-sm btn-ember" id="btn-view-death">View report card</button>`;
    banner.hidden = false;
    document.getElementById('btn-view-death')
      ?.addEventListener('click', () => openModal('death-screen'));
  } else {
    banner.hidden = true;
    banner.innerHTML = '';
  }
}

// ─── Map ─────────────────────────────────────────────────────────────────────

function renderMap() {
  const container = document.getElementById('dungeon-map');
  if (!container || !state.run) return;
  container.innerHTML = '';

  if (state.run.rooms.length === 0) {
    container.innerHTML =
      '<p class="map-empty">No rooms yet — log a transaction to begin your run.</p>';
    return;
  }

  state.run.rooms.forEach((room, i) => {
    const btn = document.createElement('button');
    const isCurrent = i === state.currentRoomIndex;
    const classes = [
      'room',
      `room-${room.type}`,
      isCurrent ? 'room-current' : '',
      room.cleared ? 'room-cleared' : '',
    ].filter(Boolean).join(' ');
    btn.className = classes;
    btn.setAttribute('aria-label',
      `Room ${i + 1}: ${room.transaction.memo}${room.monster ? ` — ${room.monster.name}` : ''}`);

    const svgStr = _art ? _roomIconSync(room) : '';

    // Monster mini-bar
    let monsterChunk = '';
    if (room.monster) {
      const pct = Math.round((room.monster.hp / room.monster.maxHp) * 100);
      const amtStr = fmt(room.monster.amount);
      monsterChunk = `
        <div class="room-monster-name">${room.monster.name}</div>
        <div class="room-monster-amt">${amtStr}</div>
        <div class="room-mini-bar"><div class="room-mini-bar-fill" style="width:${pct}%"></div></div>`;
    } else if (room.type === 'treasure') {
      const amt = room.treasure ? fmt(room.treasure.amount) : '';
      monsterChunk = `<div class="room-monster-name">Income</div><div class="room-monster-amt">${amt}</div>`;
    } else {
      monsterChunk = `<div class="room-monster-name">Transfer</div>`;
    }

    btn.innerHTML = `
      <div class="room-icon">${svgStr}</div>
      <div class="room-meta">${monsterChunk}</div>
      <div class="room-index">${i + 1}</div>`;

    btn.addEventListener('click', () => selectRoom(i));
    btn.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') selectRoom(Math.min(i + 1, state.run.rooms.length - 1));
      if (e.key === 'ArrowLeft')  selectRoom(Math.max(i - 1, 0));
    });

    container.appendChild(btn);
  });
}

let _art = null;

function _roomIconSync(room) {
  const { monsters, treasureIcon, shrineIcon } = _art;
  if (room.type === 'monster' && room.monster)
    return monsters[room.monster.id] ?? monsters.skeleton;
  if (room.type === 'treasure') return treasureIcon;
  return shrineIcon;
}

function renderRoomDetail(room) {
  const panel = document.getElementById('room-detail');
  if (!panel) return;
  if (!room) {
    panel.innerHTML = '<p class="text-muted">Select a room to see details.</p>';
    return;
  }

  const desc = describeRoom(room);
  const tx   = room.transaction;

  let monsterHtml = '';
  if (room.monster) {
    const svg = _art ? (_art.monsters[room.monster.id] ?? _art.monsters.skeleton) : '';
    const pct = Math.round((room.monster.hp / room.monster.maxHp) * 100);
    monsterHtml = `
      <div class="monster-card monster-spawn">
        <div class="monster-art">${svg}</div>
        <div class="monster-info">
          <strong>${room.monster.name}</strong>
          <div class="hp-bar">
            <div class="hp-bar-label">${room.monster.hp} / ${room.monster.maxHp} HP</div>
            <div class="hp-bar-track">
              <div class="hp-bar-fill hp-red" style="width:${pct}%"></div>
            </div>
          </div>
        </div>
      </div>`;
  } else if (room.type === 'treasure' && room.treasure && _art) {
    monsterHtml = `<div class="detail-icon">${_art.treasureIcon}</div>`;
  }

  panel.innerHTML = `
    <h3>${desc.title}</h3>
    <p>${tx.memo}</p>
    <p class="text-muted">${tx.date}</p>
    ${monsterHtml}
    <table class="trial-balance" style="margin-top:0.75rem">
      <thead><tr><th>Account</th><th>Amount</th></tr></thead>
      <tbody>
        ${tx.postings.map(p =>
          `<tr><td>${p.account}</td><td class="amount">${fmtExact(p.amount)}</td></tr>`
        ).join('')}
      </tbody>
    </table>`;
}

function selectRoom(index) {
  state.currentRoomIndex = index;
  renderMap();
  renderRoomDetail(state.run ? state.run.rooms[index] : null);
}

function renderCombatLog() {
  const el = document.getElementById('combat-log');
  if (!el || !state.run) return;
  el.innerHTML = state.run.combatLog.length === 0
    ? '<p>No combat yet.</p>'
    : state.run.combatLog.map(line => `<p>${line}</p>`).join('');
}

function renderTrialBalance() {
  const container = document.getElementById('trial-balance-body');
  if (!container) return;
  const accounts = listAccounts(state.ledger);
  const all = [
    ...accounts.assets,
    ...accounts.expenses,
    ...accounts.income,
    ...accounts.liabilities,
  ];
  if (all.length === 0) {
    container.innerHTML =
      '<tr><td colspan="2" class="text-muted">No transactions yet.</td></tr>';
    return;
  }
  container.innerHTML = all.map(name => {
    const bal = getBalance(state.ledger, name);
    return `<tr><td>${name}</td><td class="amount">${fmtExact(bal)}</td></tr>`;
  }).join('');
}

// ─── End-screen modal ────────────────────────────────────────────────────────

let _lastFocusedEl = null;

function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;

  // Populate report
  if (id === 'victory-screen') renderVictoryReport();
  if (id === 'death-screen')   renderDeathReport();

  _lastFocusedEl = document.activeElement;
  el.hidden = false;

  // Trap focus on first button
  const first = el.querySelector('button');
  first?.focus();
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.hidden = true;
  _lastFocusedEl?.focus();
}

function renderVictoryReport() {
  const r = state.run?.report;
  if (!r) return;
  const el = document.getElementById('victory-report');
  if (!el) return;
  const lines = Object.entries(r.monstersByType)
    .map(([t, c]) => `<li>${t}: ${c}</li>`).join('');
  const totalRooms = r.totalRooms;
  // All rooms are "cleared" on a completed run
  const clearedRooms = isMonthEnded(state.month) ? totalRooms : r.roomsCleared;
  el.innerHTML = `
    <dl>
      <dt>Budget</dt><dd>${fmt(r.budget)}</dd>
      <dt>Spent</dt><dd>${fmt(r.spent)}</dd>
      <dt>Saved</dt><dd>${fmt(r.saved)}</dd>
      <dt>Rooms</dt><dd>${clearedRooms} / ${totalRooms}</dd>
    </dl>
    <h4 style="margin-top:1rem">Monsters slain</h4>
    <ul>${lines || '<li>None</li>'}</ul>`;
  const summary = document.getElementById('victory-summary');
  if (summary)
    summary.textContent = `You survived ${state.month} with ${fmt(r.saved)} to spare.`;
}

function renderDeathReport() {
  const r = state.run?.report;
  if (!r) return;
  const el = document.getElementById('death-report');
  if (!el) return;
  el.innerHTML = `
    <dl>
      <dt>Budget</dt><dd>${fmt(r.budget)}</dd>
      <dt>Spent</dt><dd>${fmt(r.spent)}</dd>
      <dt>Overspent by</dt><dd class="danger">${fmt(Math.abs(r.saved))}</dd>
    </dl>`;
  const summary = document.getElementById('death-summary');
  if (summary)
    summary.textContent = `The dungeon has claimed you in ${state.month}.`;
}

// ─── Full render cycle ────────────────────────────────────────────────────────

/**
 * @param {boolean} [triggeredByUser] - true when called from a user form action
 */
function renderAll(triggeredByUser = false) {
  const prevState = state._prevRunState;
  rebuildRun();
  const newState = state.run?.state;

  renderVerifiedBadge();
  renderHUD();
  renderMap();
  renderRoomDetail(state.run ? state.run.rooms[state.currentRoomIndex] : null);
  renderCombatLog();
  renderTrialBalance();

  // Auto-open modal ONLY when the user's own action just flipped the run to terminal
  if (triggeredByUser && newState !== prevState) {
    if (newState === 'victory') openModal('victory-screen');
    if (newState === 'dead')    openModal('death-screen');
  }
  state._prevRunState = newState;
}

function shakeScreen() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.body.classList.add('screen-shake');
  setTimeout(() => document.body.classList.remove('screen-shake'), 400);
}

// ─── Form ────────────────────────────────────────────────────────────────────

function setupTransactionForm() {
  const form       = document.getElementById('tx-form');
  const errorEl    = document.getElementById('transaction-error');
  const advToggle  = document.getElementById('show-advanced');
  const advPanel   = document.getElementById('advanced-panel');

  advToggle?.addEventListener('click', () => {
    const open = advPanel.style.display !== 'none';
    advPanel.style.display = open ? 'none' : 'block';
    advToggle.textContent  = open ? 'Show Advanced' : 'Hide Advanced';
    if (!open) renderAdvancedPreview();
  });

  form?.addEventListener('input', () => {
    if (advPanel?.style.display !== 'none') renderAdvancedPreview();
  });

  form?.addEventListener('submit', e => {
    e.preventDefault();
    errorEl.textContent  = '';
    errorEl.style.display = 'none';

    const data       = new FormData(form);
    const type       = data.get('type');
    const dateVal    = data.get('date');
    const amountRp   = parseInt(data.get('amount'), 10);
    const category   = data.get('category');
    const memo       = data.get('memo');
    const account    = data.get('account');

    if (!dateVal || !amountRp || !category || !memo || !account) {
      showError(errorEl, 'All fields are required.');
      return;
    }

    const amountCents = amountRp * 100;
    let result;

    if (type === 'expense') {
      result = expense(state.ledger, { date: dateVal, memo, category, amount: amountCents, from: account });
    } else {
      const incomeCat = category.startsWith('Income:') ? category : `Income:${category}`;
      result = income(state.ledger, { date: dateVal, memo, category: incomeCat, amount: amountCents, to: account });
    }

    if (!result.ok) {
      showError(errorEl, result.error);
      shakeScreen();
      return;
    }

    state.ledger = result.ledger;
    state.isDemo = false;
    document.getElementById('demo-banner')?.classList.add('hidden');
    persist();
    renderAll(/* triggeredByUser */ true);
    form.reset();
    const dateInput = form.querySelector('[name=date]');
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
  });
}

function renderAdvancedPreview() {
  const form    = document.getElementById('tx-form');
  const preview = document.getElementById('advanced-preview');
  if (!form || !preview) return;

  const data        = new FormData(form);
  const type        = data.get('type');
  const dateVal     = data.get('date') || '—';
  const amountRp    = parseInt(data.get('amount'), 10) || 0;
  const category    = data.get('category') || '—';
  const memo        = data.get('memo') || '—';
  const account     = data.get('account') || '—';
  const amountCents = amountRp * 100;

  let postings;
  if (type === 'expense') {
    postings = [
      { account: category, amount:  amountCents, side: 'DR' },
      { account,           amount: -amountCents, side: 'CR' },
    ];
  } else {
    const incomeCat = category.startsWith('Income:') ? category : `Income:${category}`;
    postings = [
      { account,              amount:  amountCents, side: 'DR' },
      { account: incomeCat,   amount: -amountCents, side: 'CR' },
    ];
  }

  preview.innerHTML = `
    <h4>Transaction preview</h4>
    <p><strong>Date:</strong> ${dateVal} &nbsp; <strong>Memo:</strong> ${memo}</p>
    <table class="trial-balance">
      <thead><tr><th></th><th>Account</th><th>Amount</th></tr></thead>
      <tbody>
        ${postings.map(p =>
          `<tr><td>${p.side}</td><td>${p.account}</td><td class="amount">${fmtExact(p.amount)}</td></tr>`
        ).join('')}
      </tbody>
    </table>`;
}

function showError(el, msg) {
  el.textContent   = msg;
  el.style.display = 'block';
}

// ─── Month & Budget ───────────────────────────────────────────────────────────

function setupMonthControls() {
  const monthSel = document.getElementById('month-select');
  if (monthSel) {
    monthSel.value = state.month;
    monthSel.addEventListener('change', () => {
      state.month = monthSel.value;
      state.currentRoomIndex = 0;
      state._prevRunState = null;
      renderAll();
    });
  }

  document.getElementById('budget-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const data = new FormData(e.target);
    const totalBudget = parseInt(data.get('total-budget'), 10) * 100;
    if (isNaN(totalBudget) || totalBudget <= 0) return;
    const result = setMonthlyBudget(state.ledger, state.month, totalBudget);
    if (result.ok) {
      state.ledger = result.ledger;
      persist();
      renderAll();
    }
  });
}

// ─── Footer Actions ───────────────────────────────────────────────────────────

function setupFooterActions() {
  document.getElementById('btn-load-demo')?.addEventListener('click', () => {
    const { ledger, settings, month } = buildDemoState();
    state.ledger = ledger; state.settings = settings;
    state.month = month; state.isDemo = true;
    state.currentRoomIndex = 0; state._prevRunState = null;
    document.getElementById('demo-banner')?.classList.remove('hidden');
    const ms = document.getElementById('month-select');
    if (ms) ms.value = month;
    persist(); renderAll();
  });

  document.getElementById('btn-load-doomed')?.addEventListener('click', () => {
    const { ledger, settings, month } = buildDoomedDemo();
    state.ledger = ledger; state.settings = settings;
    state.month = month; state.isDemo = true;
    state.currentRoomIndex = 0; state._prevRunState = null;
    document.getElementById('demo-banner')?.classList.remove('hidden');
    const ms = document.getElementById('month-select');
    if (ms) ms.value = month;
    persist(); renderAll();
  });

  document.getElementById('btn-reset')?.addEventListener('click', () => {
    if (!confirm('Reset all data? This cannot be undone.')) return;
    state.ledger = createLedger();
    state.month  = currentMonth();
    state.currentRoomIndex = 0; state.isDemo = false; state._prevRunState = null;
    document.getElementById('demo-banner')?.classList.add('hidden');
    persist(); renderAll();
  });

  document.getElementById('btn-export-csv')?.addEventListener('click', () => {
    downloadFile(toCsv(state.ledger), `dungeon-ledger-${state.month}.csv`, 'text/csv');
  });

  document.getElementById('btn-export-json')?.addEventListener('click', () => {
    downloadFile(exportState(state.ledger, state.settings),
      `dungeon-ledger-${state.month}.json`, 'application/json');
  });

  document.getElementById('btn-import-json')?.addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json';
    input.addEventListener('change', async () => {
      if (!input.files?.length) return;
      const result = importState(await input.files[0].text());
      if (!result.ok) { alert(`Import failed: ${result.error}`); return; }
      state.ledger = result.ledger; state.settings = result.settings;
      state.isDemo = false; state._prevRunState = null;
      document.getElementById('demo-banner')?.classList.add('hidden');
      persist(); renderAll();
    });
    input.click();
  });

  document.getElementById('peaceful-toggle')?.addEventListener('change', e => {
    state.settings.peacefulMode = e.target.checked;
    persist(); renderAll();
  });

  document.getElementById('dismiss-demo')?.addEventListener('click', () => {
    document.getElementById('demo-banner')?.classList.add('hidden');
  });
}

// ─── End-Screen Button Wiring ────────────────────────────────────────────────

function setupEndScreens() {
  // Esc closes any open modal
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    ['victory-screen', 'death-screen'].forEach(id => {
      if (!document.getElementById(id)?.hidden) closeModal(id);
    });
  });

  document.getElementById('btn-copy-report')?.addEventListener('click', () => {
    const r = state.run?.report;
    if (!r) return;
    const lines = Object.entries(r.monstersByType)
      .map(([t, c]) => `  ${t}: ${c}`).join('\n');
    const text =
      `DUNGEON LEDGER – Run Report\n` +
      `Month:   ${state.month}\n` +
      `Budget:  ${fmt(r.budget)}\n` +
      `Spent:   ${fmt(r.spent)}\n` +
      `Saved:   ${fmt(r.saved)}\n` +
      `Rooms:   ${r.roomsCleared}/${r.totalRooms}\n` +
      `Monsters:\n${lines || '  None'}`;
    navigator.clipboard?.writeText(text).catch(() => prompt('Copy report:', text));
  });

  document.getElementById('btn-new-run')?.addEventListener('click', () =>
    closeModal('victory-screen'));

  document.getElementById('btn-peaceful-run')?.addEventListener('click', () => {
    state.settings.peacefulMode = true;
    const toggle = document.getElementById('peaceful-toggle');
    if (toggle) toggle.checked = true;
    closeModal('death-screen');
    persist(); renderAll();
  });

  document.getElementById('btn-review-ledger')?.addEventListener('click', () =>
    closeModal('death-screen'));
}

// ─── Utility ─────────────────────────────────────────────────────────────────

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ─── Boot ─────────────────────────────────────────────────────────────────────

async function init() {
  _art = await import('./ui/art.js');

  // Inject SVG title mark (replaces the placeholder span)
  const titleMark = document.getElementById('title-mark');
  if (titleMark && _art.hero) titleMark.innerHTML = _art.hero;

  // Inject end-screen icons
  const victoryIconEl = document.getElementById('victory-icon');
  if (victoryIconEl && _art.victoryIcon) victoryIconEl.innerHTML = _art.victoryIcon;
  const deathIconEl = document.getElementById('death-icon');
  if (deathIconEl && _art.deathIcon) deathIconEl.innerHTML = _art.deathIcon;

  // Restore from storage or load demo
  const stored = loadState();
  if (stored) {
    state.ledger   = stored.ledger;
    state.settings = stored.settings;
    state.isDemo   = false;
    document.getElementById('demo-banner')?.classList.add('hidden');
  } else {
    const { ledger, settings, month } = buildDemoState();
    state.ledger = ledger; state.settings = settings; state.month = month;
    state.isDemo = true;
    document.getElementById('demo-banner')?.classList.remove('hidden');
    const ms = document.getElementById('month-select');
    if (ms) ms.value = month;
  }

  const toggle = document.getElementById('peaceful-toggle');
  if (toggle) toggle.checked = state.settings.peacefulMode;

  const dateInput = document.querySelector('[name=date]');
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

  setupTransactionForm();
  setupMonthControls();
  setupFooterActions();
  setupEndScreens();

  // Record the initial state so we don't auto-open the modal on first load
  rebuildRun();
  state._prevRunState = state.run?.state ?? null;
  renderAll(/* triggeredByUser */ false);
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', init);
}
