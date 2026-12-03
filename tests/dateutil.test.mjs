/**
 * Tests for public/js/dateutil.js
 * Pure functions — no DOM needed.
 */

import fc from 'fast-check';
import {
  lastDayOf,
  defaultDateForMonth,
  monthOf,
  formatMonthLabel,
  todayDate,
  todayMonth,
} from '../public/js/dateutil.js';

let passed = 0;
let failed = 0;
let propertyChecks = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`✗ ${name}`);
    console.error(`  ${err.message}`);
    failed++;
  }
}

function runPropertyTest(name, property, numRuns = 100) {
  try {
    fc.assert(property, { numRuns });
    console.log(`✓ ${name} (${numRuns} runs)`);
    passed++;
    propertyChecks += numRuns;
  } catch (err) {
    console.error(`✗ ${name}`);
    console.error(`  ${err.message}`);
    if (err.counterexample) {
      console.error('  Counterexample:', JSON.stringify(err.counterexample, null, 2));
    }
    failed++;
  }
}

export default async function dateutilTests() {
  console.log('\n--- lastDayOf ---');

  runTest('lastDayOf("2026-11") => "2026-11-30"', () => {
    const d = lastDayOf('2026-11');
    if (d !== '2026-11-30') throw new Error(`Got ${d}`);
  });

  runTest('lastDayOf("2024-02") => "2024-02-29" (leap year)', () => {
    const d = lastDayOf('2024-02');
    if (d !== '2024-02-29') throw new Error(`Got ${d}`);
  });

  runTest('lastDayOf("2023-02") => "2023-02-28" (non-leap)', () => {
    const d = lastDayOf('2023-02');
    if (d !== '2023-02-28') throw new Error(`Got ${d}`);
  });

  runTest('lastDayOf("2024-12") => "2024-12-31"', () => {
    const d = lastDayOf('2024-12');
    if (d !== '2024-12-31') throw new Error(`Got ${d}`);
  });

  runTest('lastDayOf("2024-01") => "2024-01-31"', () => {
    const d = lastDayOf('2024-01');
    if (d !== '2024-01-31') throw new Error(`Got ${d}`);
  });

  runTest('lastDayOf result matches YYYY-MM-DD format', () => {
    const d = lastDayOf('2025-06');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error(`Bad format: ${d}`);
  });

  console.log('\n--- defaultDateForMonth ---');

  runTest('defaultDateForMonth: today\'s month returns today', () => {
    const today = todayDate();
    const month = todayMonth();
    const result = defaultDateForMonth(month);
    if (result !== today) throw new Error(`Expected ${today}, got ${result}`);
  });

  runTest('defaultDateForMonth: past month returns last day of that month', () => {
    // 2020-01 is definitely in the past
    const result = defaultDateForMonth('2020-01');
    if (result !== '2020-01-31') throw new Error(`Expected 2020-01-31, got ${result}`);
  });

  runTest('defaultDateForMonth: future month returns last day of that month', () => {
    // 2099-06 is definitely in the future
    const result = defaultDateForMonth('2099-06');
    if (result !== '2099-06-30') throw new Error(`Expected 2099-06-30, got ${result}`);
  });

  runTest('defaultDateForMonth: result is always a valid YYYY-MM-DD', () => {
    const months = ['2020-01', '2024-02', '2026-11', '2099-12'];
    for (const m of months) {
      const d = defaultDateForMonth(m);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
        throw new Error(`${m} -> bad format: ${d}`);
      }
    }
  });

  runTest('defaultDateForMonth: result always belongs to or is last day of selected month', () => {
    // For a past month the result must start with that month
    const result = defaultDateForMonth('2026-11');
    if (!result.startsWith('2026-11')) {
      throw new Error(`Expected date in 2026-11, got ${result}`);
    }
  });

  console.log('\n--- monthOf ---');

  runTest('monthOf("2026-11-15") => "2026-11"', () => {
    if (monthOf('2026-11-15') !== '2026-11')
      throw new Error(`Got ${monthOf('2026-11-15')}`);
  });

  runTest('monthOf("2024-02-29") => "2024-02"', () => {
    if (monthOf('2024-02-29') !== '2024-02')
      throw new Error(`Got ${monthOf('2024-02-29')}`);
  });

  console.log('\n--- formatMonthLabel ---');

  runTest('formatMonthLabel("2026-11") contains November', () => {
    const label = formatMonthLabel('2026-11');
    if (!label.includes('November')) throw new Error(`Got: ${label}`);
  });

  runTest('formatMonthLabel("2026-11") contains 2026', () => {
    const label = formatMonthLabel('2026-11');
    if (!label.includes('2026')) throw new Error(`Got: ${label}`);
  });

  console.log('\n--- Properties ---');

  // Generate month strings YYYY-MM
  const monthArb = fc.tuple(
    fc.integer({ min: 2000, max: 2099 }),
    fc.integer({ min: 1,    max: 12   })
  ).map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`);

  runPropertyTest(
    'lastDayOf always returns a date within the same month',
    fc.property(monthArb, (month) => {
      const d = lastDayOf(month);
      return d.startsWith(month) && /^\d{4}-\d{2}-\d{2}$/.test(d);
    }),
    200
  );

  runPropertyTest(
    'lastDayOf day is 28–31',
    fc.property(monthArb, (month) => {
      const day = parseInt(lastDayOf(month).slice(8), 10);
      return day >= 28 && day <= 31;
    }),
    200
  );

  runPropertyTest(
    'defaultDateForMonth always returns a date in the given month',
    fc.property(monthArb, (month) => {
      const d = defaultDateForMonth(month);
      return d.startsWith(month) && /^\d{4}-\d{2}-\d{2}$/.test(d);
    }),
    200
  );

  runPropertyTest(
    'monthOf(lastDayOf(month)) === month',
    fc.property(monthArb, (month) => {
      return monthOf(lastDayOf(month)) === month;
    }),
    200
  );

  return { passed, failed, propertyChecks };
}
