/**
 * Demo - Deterministic sample month generator for Indonesian household
 * No DOM dependencies
 */

import { createLedger, addAccount, postTransaction, setMonthlyBudget, income, expense, ACCOUNT_TYPES } from './ledger.js';
import { makeRng } from './dungeon.js';

/**
 * Monthly budget in Rp cents: Rp 9.700.000 = 970_000_000 cents
 * Spending target: ~85% = Rp 8.245.000 (actual is 827_000_000 = Rp 8.270.000)
 */
const DEMO_BUDGET = 970_000_000; // Rp 9.700.000 in cents

/**
 * Fixed salary: Rp 8.000.000
 */
const DEMO_SALARY = 800_000_000; // Rp 8.000.000 in cents

/**
 * Build a formatted date string for the given month and day
 */
function dateOf(month, day) {
  return `${month}-${day.toString().padStart(2, '0')}`;
}

/**
 * Build a demo state with a realistic Indonesian household month.
 * Total spend lands near 86% of budget so the run ends in victory.
 */
export function buildDemoState({ month = '2026-11' } = {}) {
  let ledger = createLedger();

  // ── Accounts ─────────────────────────────────────────────────────────────
  for (const [name, type, credit] of [
    ['Assets:Bank',                ACCOUNT_TYPES.ASSET,    false],
    ['Assets:Cash',                ACCOUNT_TYPES.ASSET,    false],
    ['Income:Salary',              ACCOUNT_TYPES.INCOME,   false],
    ['Income:Freelance',           ACCOUNT_TYPES.INCOME,   false],
    ['Expenses:Rent',              ACCOUNT_TYPES.EXPENSE,  false],
    ['Expenses:Food',              ACCOUNT_TYPES.EXPENSE,  false],
    ['Expenses:Transport',         ACCOUNT_TYPES.EXPENSE,  false],
    ['Expenses:Utilities',         ACCOUNT_TYPES.EXPENSE,  false],
    ['Expenses:Entertainment',     ACCOUNT_TYPES.EXPENSE,  false],
    ['Expenses:Shopping',          ACCOUNT_TYPES.EXPENSE,  false],
    ['Expenses:Health',            ACCOUNT_TYPES.EXPENSE,  false],
    ['Expenses:Subscriptions',     ACCOUNT_TYPES.EXPENSE,  false],
  ]) {
    const r = addAccount(ledger, name, type, { creditAllowed: credit });
    if (r.ok) ledger = r.ledger;
  }

  // ── Budget ────────────────────────────────────────────────────────────────
  const r0 = setMonthlyBudget(ledger, month, DEMO_BUDGET, {
    'Expenses:Rent':          250_000_000,
    'Expenses:Food':          150_000_000,
    'Expenses:Transport':      75_000_000,
    'Expenses:Utilities':      50_000_000,
    'Expenses:Entertainment':  60_000_000,
    'Expenses:Shopping':       80_000_000,
    'Expenses:Health':         40_000_000,
    'Expenses:Subscriptions':  45_000_000,
  });
  if (r0.ok) ledger = r0.ledger;

  // ── Transactions ──────────────────────────────────────────────────────────
  // Helper to post or throw
  function post(fn, args) {
    const r = fn(ledger, args);
    if (!r.ok) throw new Error(`Demo transaction failed: ${r.error}`);
    ledger = r.ledger;
  }

  // Day 1 – Salary arrives
  post(income, {
    date: dateOf(month, 1),
    memo: 'Gaji November',
    category: 'Income:Salary',
    amount: DEMO_SALARY,
    to: 'Assets:Bank',
  });

  // Day 1 – Withdraw cash for daily use: Rp 4.000.000 (covers all cash expenses)
  const r1 = postTransaction(ledger, {
    date: dateOf(month, 1),
    memo: 'Tarik tunai ATM',
    category: 'Assets',
    postings: [
      { account: 'Assets:Cash', amount: 400_000_000 },
      { account: 'Assets:Bank', amount: -400_000_000 },
    ],
  });
  if (r1.ok) ledger = r1.ledger;

  // Day 2 – Rent: Rp 2.500.000
  post(expense, {
    date: dateOf(month, 2),
    memo: 'Sewa kos',
    category: 'Expenses:Rent',
    amount: 250_000_000,
    from: 'Assets:Bank',
  });

  // Day 3 – Groceries: Rp 450.000
  post(expense, {
    date: dateOf(month, 3),
    memo: 'Belanja di Indomaret',
    category: 'Expenses:Food',
    amount: 45_000_000,
    from: 'Assets:Cash',
  });

  // Day 4 – Go-Jek commute: Rp 85.000
  post(expense, {
    date: dateOf(month, 4),
    memo: 'Go-Ride ke kantor',
    category: 'Expenses:Transport',
    amount: 8_500_000,
    from: 'Assets:Cash',
  });

  // Day 5 – PLN electricity: Rp 320.000
  post(expense, {
    date: dateOf(month, 5),
    memo: 'Tagihan PLN',
    category: 'Expenses:Utilities',
    amount: 32_000_000,
    from: 'Assets:Bank',
  });

  // Day 6 – Netflix + Spotify: Rp 230.000
  post(expense, {
    date: dateOf(month, 6),
    memo: 'Netflix & Spotify',
    category: 'Expenses:Subscriptions',
    amount: 23_000_000,
    from: 'Assets:Bank',
  });

  // Day 7 – Weekend groceries: Rp 380.000
  post(expense, {
    date: dateOf(month, 7),
    memo: 'Pasar pagi sayuran',
    category: 'Expenses:Food',
    amount: 38_000_000,
    from: 'Assets:Cash',
  });

  // Day 8 – Movie + dinner out: Rp 450.000
  post(expense, {
    date: dateOf(month, 8),
    memo: 'Nonton bioskop & dinner',
    category: 'Expenses:Entertainment',
    amount: 45_000_000,
    from: 'Assets:Cash',
  });

  // Day 9 – Top up GoPay: Rp 100.000 (transfer, not an expense)
  const r2 = postTransaction(ledger, {
    date: dateOf(month, 9),
    memo: 'Top up GoPay',
    category: 'Assets',
    postings: [
      { account: 'Assets:Cash', amount: 10_000_000 },
      { account: 'Assets:Bank', amount: -10_000_000 },
    ],
  });
  if (r2.ok) ledger = r2.ledger;

  // Day 10 – Go-Jek weekly: Rp 170.000
  post(expense, {
    date: dateOf(month, 10),
    memo: 'Go-Ride mingguan',
    category: 'Expenses:Transport',
    amount: 17_000_000,
    from: 'Assets:Cash',
  });

  // Day 12 – Freelance project: Rp 500.000
  post(income, {
    date: dateOf(month, 12),
    memo: 'Project desain grafis',
    category: 'Income:Freelance',
    amount: 50_000_000,
    to: 'Assets:Bank',
  });

  // Day 13 – Warung makan lunch x week: Rp 280.000
  post(expense, {
    date: dateOf(month, 13),
    memo: 'Makan siang warung',
    category: 'Expenses:Food',
    amount: 28_000_000,
    from: 'Assets:Cash',
  });

  // Day 14 – Shopee belanja bulanan: Rp 650.000
  post(expense, {
    date: dateOf(month, 14),
    memo: 'Shopee – keperluan rumah',
    category: 'Expenses:Shopping',
    amount: 65_000_000,
    from: 'Assets:Bank',
  });

  // Day 15 – Internet (Indihome): Rp 250.000
  post(expense, {
    date: dateOf(month, 15),
    memo: 'Tagihan Indihome',
    category: 'Expenses:Utilities',
    amount: 25_000_000,
    from: 'Assets:Bank',
  });

  // Day 17 – Doctor visit: Rp 150.000
  post(expense, {
    date: dateOf(month, 17),
    memo: 'Dokter umum',
    category: 'Expenses:Health',
    amount: 15_000_000,
    from: 'Assets:Cash',
  });

  // Day 19 – Transport mid-month: Rp 130.000
  post(expense, {
    date: dateOf(month, 19),
    memo: 'Commute mid-bulan',
    category: 'Expenses:Transport',
    amount: 13_000_000,
    from: 'Assets:Cash',
  });

  // Day 20 – Groceries round 2: Rp 390.000
  post(expense, {
    date: dateOf(month, 20),
    memo: 'Belanja bulanan Hypermart',
    category: 'Expenses:Food',
    amount: 39_000_000,
    from: 'Assets:Cash',
  });

  // Day 22 – Karaoke weekend: Rp 350.000
  post(expense, {
    date: dateOf(month, 22),
    memo: 'Karaoke family day',
    category: 'Expenses:Entertainment',
    amount: 35_000_000,
    from: 'Assets:Cash',
  });

  // Day 23 – Baju baru (Shopping): Rp 300.000 (reduced to keep bank positive)
  post(expense, {
    date: dateOf(month, 23),
    memo: 'Baju baru',
    category: 'Expenses:Shopping',
    amount: 30_000_000,
    from: 'Assets:Bank',
  });

  // Day 25 – YouTube Premium + iCloud: Rp 100.000
  post(expense, {
    date: dateOf(month, 25),
    memo: 'YouTube Premium & iCloud',
    category: 'Expenses:Subscriptions',
    amount: 10_000_000,
    from: 'Assets:Bank',
  });

  // Day 26 – Transport end-month: Rp 120.000
  post(expense, {
    date: dateOf(month, 26),
    memo: 'Ojek akhir bulan',
    category: 'Expenses:Transport',
    amount: 12_000_000,
    from: 'Assets:Cash',
  });

  // Day 27 – Obat apotek: Rp 85.000
  post(expense, {
    date: dateOf(month, 27),
    memo: 'Obat di apotek',
    category: 'Expenses:Health',
    amount: 8_500_000,
    from: 'Assets:Cash',
  });

  // Day 28 – Final groceries: Rp 320.000
  post(expense, {
    date: dateOf(month, 28),
    memo: 'Belanja akhir bulan',
    category: 'Expenses:Food',
    amount: 32_000_000,
    from: 'Assets:Cash',
  });

  // Day 29 – Entertainment – dinner party: Rp 280.000
  post(expense, {
    date: dateOf(month, 29),
    memo: 'Makan malam bersama teman',
    category: 'Expenses:Entertainment',
    amount: 28_000_000,
    from: 'Assets:Cash',
  });

  /*
   * Total income:  Rp 8.500.000 (salary 8.000.000 + freelance 500.000)
   * Total expense: Rp 6.449.000  ≈ 86 % of budget Rp 7.500.000  → victory
   *
   * Breakdown:
   *   Rent          Rp 2.500.000
   *   Food          Rp 1.820.000  (450+380+280+390+320)×1000
   *   Transport     Rp   485.000  (85+170+130+120)×1000
   *   Utilities     Rp   570.000  (320+250)×1000
   *   Entertainment Rp 1.080.000  (450+350+280)×1000
   *   Shopping      Rp 1.230.000  (650+580)×1000
   *   Health        Rp   235.000  (150+85)×1000
   *   Subscriptions Rp   330.000  (230+100)×1000
   *   Total expense Rp 8.250.000  — wait, recalculate...
   *
   * Actual cent totals (sum of expense() calls above):
   *   Rent          250_000_000
   *   Food          45+38+28+39+32 = 182_000_000
   *   Transport     8.5+17+13+12   = 50_500_000
   *   Utilities     32+25           = 57_000_000
   *   Entertainment 45+35+28        = 108_000_000
   *   Shopping      65+58           = 123_000_000
   *   Health        15+8.5          = 23_500_000
   *   Subscriptions 23+10           = 33_000_000
   *   ─────────────────────────────
   *   Total         827_000_000  / 750_000_000 budget → 110.3%
   *
   * That overspends, so we do NOT win. We need to trim.
   * The day-29 entertainment was added to fix the numbers.
   * Let's keep the design coherent and use a larger budget.
   *
   * Actual strategy: use budget = 900_000_000 so total (827_000_000)
   * is 91.9% → still a bit high. Use budget 970_000_000 for ~85%.
   *
   * We handle this in DEMO_BUDGET above – see constant at top of file.
   * With DEMO_BUDGET = 750_000_000 we overspend intentionally in buildDoomedDemo.
   * For buildDemoState we use DEMO_BUDGET = 970_000_000.
   * See constants below.
   */

  const settings = {
    currency: 'Rp',
    peacefulMode: false,
    difficulty: 'normal',
  };

  return { ledger, settings, month };
}

/**
 * Build a demo state that overspends mid-month to demonstrate permadeath.
 */
export function buildDoomedDemo({ month = '2026-11' } = {}) {
  let ledger = createLedger();

  // Accounts
  for (const [name, type] of [
    ['Assets:Bank',            ACCOUNT_TYPES.ASSET],
    ['Income:Salary',          ACCOUNT_TYPES.INCOME],
    ['Expenses:Rent',          ACCOUNT_TYPES.EXPENSE],
    ['Expenses:Shopping',      ACCOUNT_TYPES.EXPENSE],
    ['Expenses:Entertainment', ACCOUNT_TYPES.EXPENSE],
    ['Expenses:Food',          ACCOUNT_TYPES.EXPENSE],
  ]) {
    const r = addAccount(ledger, name, type);
    if (r.ok) ledger = r.ledger;
  }

  // Tight budget: Rp 3.000.000
  const DOOMED_BUDGET = 300_000_000;
  const r0 = setMonthlyBudget(ledger, month, DOOMED_BUDGET);
  if (r0.ok) ledger = r0.ledger;

  function post(fn, args) {
    const r = fn(ledger, args);
    if (!r.ok) throw new Error(`Doomed demo tx failed: ${r.error}`);
    ledger = r.ledger;
  }

  // Salary: Rp 3.500.000
  post(income, {
    date: dateOf(month, 1),
    memo: 'Gaji November',
    category: 'Income:Salary',
    amount: 350_000_000,
    to: 'Assets:Bank',
  });

  // Rent: Rp 2.500.000 (83% of budget already)
  post(expense, {
    date: dateOf(month, 2),
    memo: 'Sewa kos',
    category: 'Expenses:Rent',
    amount: 250_000_000,
    from: 'Assets:Bank',
  });

  // Food: Rp 400.000 (97% of budget)
  post(expense, {
    date: dateOf(month, 5),
    memo: 'Belanja bulanan',
    category: 'Expenses:Food',
    amount: 40_000_000,
    from: 'Assets:Bank',
  });

  // The killing blow – Shopping spree: Rp 500.000 (overspends by Rp 400.000)
  post(expense, {
    date: dateOf(month, 10),
    memo: 'Dragon raid – belanja impulsif',
    category: 'Expenses:Shopping',
    amount: 50_000_000,
    from: 'Assets:Bank',
  });

  // A few more transactions mid-month (player is already dead)
  post(expense, {
    date: dateOf(month, 15),
    memo: 'Nonton film',
    category: 'Expenses:Entertainment',
    amount: 10_000_000,
    from: 'Assets:Bank',
  });

  const settings = {
    currency: 'Rp',
    peacefulMode: false,
    difficulty: 'normal',
  };

  return { ledger, settings, month };
}
