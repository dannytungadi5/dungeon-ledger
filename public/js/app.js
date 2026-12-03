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
  spendByCategory,
  totalSpend,
  formatCurrency,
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
};

function currentMonth() {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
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
  const now = currentMonth();
  return month < now;
}

// ─── Render ───────────────────────────────────────────────────────────────────

function formatRp(cents) {
  return formatCurrency(cents, state.settings.currency);
}

function renderVerifiedBadge() {
  const v = verifyLedger(state.ledger);
  const badge = document.getElementById('ledger-verified');
  if (!badge) return;
  badge.textContent = v.ok
    ? `✓ Ledger verified (${v.checks} checks)`
    : `⚠ ${v.errors.length} errors`;
  badge.className = v.ok ? 'ledger-verified' : 'ledger-verified error';
}

function renderHUD() {
  const run = state.run;
  const hpEl = document.getElementById('player-hp');
  const hpBarEl = document.getElementById('hp-bar-fill');
  const stateEl = document.getElementById('run-state');
  const budgetEl = document.getElementById('budget-remaining');

  if (!run) return;

  const hp = run.playerHp;
  const spent = run.report.spent;
  const budget = run.report.budget;
  const remaining = budget - spent;

  if (hpEl) hpEl.textContent = `${hp} HP`;
  if (hpBarEl) {
    hpBarEl.style.width = `${hp}%`;
    hpBarEl.style.background =
      hp > 50 ? 'linear-gradient(90deg,#6fbf73,#ff9a3c)'
      : hp > 25 ? '#ff9a3c'
      : '#d8453b';
  }
  if (budgetEl)
    budgetEl.textContent = budget > 0
      ? `${formatRp(remaining)} of ${formatRp(budget)} remaining`
      : 'No budget set';
  if (stateEl) {
    const labels = { active: 'Active', victory: 'Victory', dead: 'Dead', alive: 'Active' };
    stateEl.textContent = labels[run.state] || run.state;
    stateEl.className = `run-state ${run.state}`;
  }
}

function renderMap() {
  const container = document.getElementById('dungeon-map');
  if (!container || !state.run) return;
  container.innerHTML = '';

  state.run.rooms.forEach((room, i) => {
    const btn = document.createElement('button');
    btn.className = `room room-${room.type}${i === state.currentRoomIndex ? ' room-current' : ''}${room.cleared ? ' room-cleared' : ''}`;
    btn.setAttribute('aria-label', `Room ${i + 1}: ${room.transaction.memo}`);

    // Icon
    const iconDiv = document.createElement('div');
    iconDiv.className = 'room-icon';
    iconDiv.innerHTML = roomIcon(room);
    btn.appendChild(iconDiv);

    // Index label
    const idx = document.createElement('div');
    idx.className = 'room-index';
    idx.textContent = String(i + 1);
    btn.appendChild(idx);

    btn.addEventListener('click', () => selectRoom(i));
    btn.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') selectRoom(Math.min(i + 1, state.run.rooms.length - 1));
      if (e.key === 'ArrowLeft') selectRoom(Math.max(i - 1, 0));
    });

    container.appendChild(btn);
  });
}

function roomIcon(room) {
  import('./ui/art.js').then(art => {
    // This is called only in async context in the actual import chain
    // For synchronous inline rendering we use pre-imported glyphs via initIcons
  });
  return _art ? _roomIconSync(room) : `<span>${room.type === 'monster' ? '☠' : room.type === 'treasure' ? '◈' : '†'}</span>`;
}

let _art = null;

function _roomIconSync(room) {
  const { monsters, treasureIcon, shrineIcon } = _art;
  if (room.type === 'monster' && room.monster) return monsters[room.monster.id] || monsters.skeleton;
  if (room.type === 'treasure') return treasureIcon;
  return shrineIcon;
}

function renderRoomDetail(room) {
  const panel = document.getElementById('room-detail');
  if (!panel) return;
  if (!room) {
    panel.innerHTML = '<p class="muted">Select a room to see details.</p>';
    return;
  }

  const desc = describeRoom(room);
  const tx = room.transaction;

  let monsterHtml = '';
  if (room.monster) {
    const svg = _art ? (_art.monsters[room.monster.id] || _art.monsters.skeleton) : '';
    const pct = Math.round((room.monster.hp / room.monster.maxHp) * 100);
    monsterHtml = `
      <div class="monster-card monster-spawn">
        <div class="monster-art">${svg}</div>
        <div class="monster-info">
          <strong>${room.monster.name}</strong>
          <div class="hp-bar">
            <div class="hp-bar-label">${room.monster.hp}/${room.monster.maxHp} HP</div>
            <div class="hp-bar-track"><div class="hp-bar-fill" style="width:${pct}%"></div></div>
          </div>
        </div>
      </div>`;
  }

  if (room.type === 'treasure' && room.treasure && _art) {
    monsterHtml = `<div class="room-icon" style="width:80px;height:80px">${_art.treasureIcon}</div>`;
  }

  panel.innerHTML = `
    <h3>${desc.title}</h3>
    <p>${tx.memo}</p>
    <p class="muted">${tx.date}</p>
    ${monsterHtml}
    <table class="trial-balance" style="margin-top:0.5rem">
      <thead><tr><th>Account</th><th>Amount</th></tr></thead>
      <tbody>
        ${tx.postings.map(p =>
          `<tr><td>${p.account}</td><td class="amount">${formatRp(p.amount)}</td></tr>`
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
  if (state.run.combatLog.length === 0) {
    el.innerHTML = '<p>No combat yet.</p>';
    return;
  }
  el.innerHTML = state.run.combatLog.map(line => `<p>${line}</p>`).join('');
}

function renderTrialBalance() {
  const container = document.getElementById('trial-balance-body');
  if (!container) return;
  const accounts = listAccounts(state.ledger);
  const all = [...accounts.assets, ...accounts.expenses, ...accounts.income, ...accounts.liabilities];
  container.innerHTML = all.map(name => {
    const bal = getBalance(state.ledger, name);
    return `<tr><td>${name}</td><td class="amount">${formatRp(bal)}</td></tr>`;
  }).join('');
}

function renderAll() {
  rebuildRun();
  renderVerifiedBadge();
  renderHUD();
  renderMap();
  renderRoomDetail(state.run ? state.run.rooms[state.currentRoomIndex] : null);
  renderCombatLog();
  renderTrialBalance();
  renderEndScreen();
}

function renderEndScreen() {
  const victory = document.getElementById('victory-screen');
  const death = document.getElementById('death-screen');
  if (!victory || !death || !state.run) return;

  if (state.run.state === 'victory') {
    victory.classList.remove('hidden');
    death.classList.add('hidden');
    renderVictoryReport();
  } else if (state.run.state === 'dead') {
    death.classList.remove('hidden');
    victory.classList.add('hidden');
    renderDeathReport();
  } else {
    victory.classList.add('hidden');
    death.classList.add('hidden');
  }
}

function renderVictoryReport() {
  const r = state.run.report;
  const el = document.getElementById('victory-report');
  if (!el) return;
  const lines = Object.entries(r.monstersByType)
    .map(([t, c]) => `<li>${t}: ${c}</li>`).join('');
  el.innerHTML = `
    <dl>
      <dt>Budget</dt><dd>${formatRp(r.budget)}</dd>
      <dt>Spent</dt><dd>${formatRp(r.spent)}</dd>
      <dt>Saved</dt><dd>${formatRp(r.saved)}</dd>
      <dt>Rooms</dt><dd>${r.roomsCleared}/${r.totalRooms}</dd>
    </dl>
    <h4>Monsters</h4><ul>${lines || '<li>None</li>'}</ul>`;
}

function renderDeathReport() {
  const r = state.run.report;
  const el = document.getElementById('death-report');
  if (!el) return;
  el.innerHTML = `
    <dl>
      <dt>Budget</dt><dd>${formatRp(r.budget)}</dd>
      <dt>Spent</dt><dd>${formatRp(r.spent)}</dd>
      <dt>Overspent by</dt><dd class="danger">${formatRp(Math.abs(r.saved))}</dd>
    </dl>`;
}

function shakeScreen() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.body.classList.add('screen-shake');
  setTimeout(() => document.body.classList.remove('screen-shake'), 400);
}

// ─── Form Handling ────────────────────────────────────────────────────────────

function setupTransactionForm() {
  const form = document.getElementById('tx-form');
  const errorEl = document.getElementById('transaction-error');
  const advancedToggle = document.getElementById('show-advanced');
  const advancedPanel = document.getElementById('advanced-panel');

  if (advancedToggle && advancedPanel) {
    advancedToggle.addEventListener('click', () => {
      const open = advancedPanel.style.display !== 'none';
      advancedPanel.style.display = open ? 'none' : 'block';
      advancedToggle.textContent = open ? 'Show Advanced' : 'Hide Advanced';
      if (!open) renderAdvancedPreview();
    });
  }

  if (!form) return;

  form.addEventListener('input', () => {
    if (advancedPanel && advancedPanel.style.display !== 'none') renderAdvancedPreview();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorEl.textContent = '';
    errorEl.style.display = 'none';

    const data = new FormData(form);
    const type = data.get('type');
    const dateVal = data.get('date');
    const amountRp = parseInt(data.get('amount'), 10);
    const category = data.get('category');
    const memo = data.get('memo');
    const account = data.get('account');

    if (!dateVal || !amountRp || !category || !memo || !account) {
      showError(errorEl, 'All fields are required.');
      return;
    }

    // Amount is in Rp, convert to cents (1 Rp = 100 cents)
    const amountCents = amountRp * 100;
    let result;

    if (type === 'expense') {
      result = expense(state.ledger, { date: dateVal, memo, category, amount: amountCents, from: account });
    } else {
      // For income, category is the income account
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
    renderAll();
    form.reset();
    // Set date to today as default
    const dateInput = form.querySelector('[name=date]');
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
  });
}

function renderAdvancedPreview() {
  const form = document.getElementById('tx-form');
  const preview = document.getElementById('advanced-preview');
  if (!form || !preview) return;

  const data = new FormData(form);
  const type = data.get('type');
  const dateVal = data.get('date') || '—';
  const amountRp = parseInt(data.get('amount'), 10) || 0;
  const category = data.get('category') || '—';
  const memo = data.get('memo') || '—';
  const account = data.get('account') || '—';
  const amountCents = amountRp * 100;

  let postings;
  if (type === 'expense') {
    postings = [
      { account: category, amount: amountCents, side: 'DR' },
      { account, amount: -amountCents, side: 'CR' },
    ];
  } else {
    const incomeCat = category.startsWith('Income:') ? category : `Income:${category}`;
    postings = [
      { account, amount: amountCents, side: 'DR' },
      { account: incomeCat, amount: -amountCents, side: 'CR' },
    ];
  }

  preview.innerHTML = `
    <h4>Transaction preview</h4>
    <p><strong>Date:</strong> ${dateVal} &nbsp; <strong>Memo:</strong> ${memo}</p>
    <table class="trial-balance">
      <thead><tr><th></th><th>Account</th><th>Amount</th></tr></thead>
      <tbody>
        ${postings.map(p => `<tr><td>${p.side}</td><td>${p.account}</td><td class="amount">${formatRp(p.amount)}</td></tr>`).join('')}
      </tbody>
    </table>`;
}

function showError(el, msg) {
  el.textContent = msg;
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
      renderAll();
    });
  }

  const budgetForm = document.getElementById('budget-form');
  if (budgetForm) {
    budgetForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(budgetForm);
      const totalBudget = parseInt(data.get('total-budget'), 10) * 100; // Rp to cents
      if (isNaN(totalBudget) || totalBudget <= 0) return;
      const result = setMonthlyBudget(state.ledger, state.month, totalBudget);
      if (result.ok) {
        state.ledger = result.ledger;
        persist();
        renderAll();
      }
    });
  }
}

// ─── Footer Actions ───────────────────────────────────────────────────────────

function setupFooterActions() {
  // Load victory demo
  document.getElementById('btn-load-demo')?.addEventListener('click', () => {
    const { ledger, settings, month } = buildDemoState();
    state.ledger = ledger;
    state.settings = settings;
    state.month = month;
    state.isDemo = true;
    state.currentRoomIndex = 0;
    document.getElementById('demo-banner')?.classList.remove('hidden');
    document.getElementById('month-select') && (document.getElementById('month-select').value = month);
    persist();
    renderAll();
  });

  // Load doomed demo
  document.getElementById('btn-load-doomed')?.addEventListener('click', () => {
    const { ledger, settings, month } = buildDoomedDemo();
    state.ledger = ledger;
    state.settings = settings;
    state.month = month;
    state.isDemo = true;
    state.currentRoomIndex = 0;
    document.getElementById('demo-banner')?.classList.remove('hidden');
    document.getElementById('month-select') && (document.getElementById('month-select').value = month);
    persist();
    renderAll();
  });

  // Reset
  document.getElementById('btn-reset')?.addEventListener('click', () => {
    if (confirm('Reset all data? This cannot be undone.')) {
      state.ledger = createLedger();
      state.month = currentMonth();
      state.currentRoomIndex = 0;
      state.isDemo = false;
      document.getElementById('demo-banner')?.classList.add('hidden');
      persist();
      renderAll();
    }
  });

  // Export CSV
  document.getElementById('btn-export-csv')?.addEventListener('click', () => {
    const csv = toCsv(state.ledger);
    downloadFile(csv, `dungeon-ledger-${state.month}.csv`, 'text/csv');
  });

  // Export JSON
  document.getElementById('btn-export-json')?.addEventListener('click', () => {
    const json = exportState(state.ledger, state.settings);
    downloadFile(json, `dungeon-ledger-${state.month}.json`, 'application/json');
  });

  // Import JSON
  document.getElementById('btn-import-json')?.addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.addEventListener('change', async () => {
      if (!input.files?.length) return;
      const text = await input.files[0].text();
      const result = importState(text);
      if (!result.ok) {
        alert(`Import failed: ${result.error}`);
        return;
      }
      state.ledger = result.ledger;
      state.settings = result.settings;
      state.isDemo = false;
      document.getElementById('demo-banner')?.classList.add('hidden');
      persist();
      renderAll();
    });
    input.click();
  });

  // Peaceful toggle
  document.getElementById('peaceful-toggle')?.addEventListener('change', (e) => {
    state.settings.peacefulMode = e.target.checked;
    persist();
    renderAll();
  });

  // Demo banner dismiss
  document.getElementById('dismiss-demo')?.addEventListener('click', () => {
    document.getElementById('demo-banner')?.classList.add('hidden');
  });
}

// ─── End Screen Actions ───────────────────────────────────────────────────────

function setupEndScreens() {
  // Victory – copy report
  document.getElementById('btn-copy-report')?.addEventListener('click', () => {
    const r = state.run?.report;
    if (!r) return;
    const lines = Object.entries(r.monstersByType).map(([t, c]) => `  ${t}: ${c}`).join('\n');
    const text = `DUNGEON LEDGER – Run Report\nBudget: ${formatRp(r.budget)}\nSpent: ${formatRp(r.spent)}\nSaved: ${formatRp(r.saved)}\nRooms: ${r.roomsCleared}/${r.totalRooms}\nMonsters:\n${lines || '  None'}`;
    navigator.clipboard?.writeText(text).catch(() => prompt('Copy report:', text));
  });

  // Victory – new run
  document.getElementById('btn-new-run')?.addEventListener('click', () => {
    document.getElementById('victory-screen')?.classList.add('hidden');
  });

  // Death – peaceful new run
  document.getElementById('btn-peaceful-run')?.addEventListener('click', () => {
    state.settings.peacefulMode = true;
    const toggle = document.getElementById('peaceful-toggle');
    if (toggle) toggle.checked = true;
    document.getElementById('death-screen')?.classList.add('hidden');
    persist();
    renderAll();
  });

  // Death – review ledger
  document.getElementById('btn-review-ledger')?.addEventListener('click', () => {
    document.getElementById('death-screen')?.classList.add('hidden');
  });
}

// ─── Utility ─────────────────────────────────────────────────────────────────

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Boot ─────────────────────────────────────────────────────────────────────

async function init() {
  // Load art module
  _art = await import('./ui/art.js');

  // Restore from storage or load demo
  const stored = loadState();
  if (stored) {
    state.ledger = stored.ledger;
    state.settings = stored.settings;
    state.isDemo = false;
    document.getElementById('demo-banner')?.classList.add('hidden');
  } else {
    // First load – show victory demo
    const { ledger, settings, month } = buildDemoState();
    state.ledger = ledger;
    state.settings = settings;
    state.month = month;
    state.isDemo = true;
    document.getElementById('demo-banner')?.classList.remove('hidden');
    document.getElementById('month-select') && (document.getElementById('month-select').value = month);
  }

  // Set peaceful toggle state
  const toggle = document.getElementById('peaceful-toggle');
  if (toggle) toggle.checked = state.settings.peacefulMode;

  // Set default date
  const dateInput = document.querySelector('[name=date]');
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

  setupTransactionForm();
  setupMonthControls();
  setupFooterActions();
  setupEndScreens();

  renderAll();
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', init);
}
