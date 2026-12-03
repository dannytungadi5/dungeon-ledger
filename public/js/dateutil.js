/**
 * dateutil.js – pure date helpers for the form date default logic
 * No DOM, no side effects at import time.
 */

/**
 * Return "YYYY-MM" for today.
 */
export function todayMonth() {
  return new Date().toISOString().slice(0, 7);
}

/**
 * Return today as "YYYY-MM-DD".
 */
export function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Return the last day of the given month as "YYYY-MM-DD".
 * e.g. lastDayOf("2026-11") -> "2026-11-30"
 */
export function lastDayOf(month) {
  // Use UTC to avoid local-timezone off-by-one.
  // Day 0 of month+1 in UTC == last day of `month`.
  const [year, mon] = month.split('-').map(Number);
  // Date.UTC(year, monthIndex) where monthIndex is 0-based.
  // mon is 1-based, so mon itself is the 0-based index of the NEXT month.
  const ms = Date.UTC(year, mon, 0); // day 0 of next month = last day of this month
  const d  = new Date(ms);
  const y  = d.getUTCFullYear();
  const m  = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dy = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dy}`;
}

/**
 * Return the smart default date for the form given the selected month.
 * - If today is inside selectedMonth  → return today's date string.
 * - Otherwise                         → return the last day of selectedMonth.
 */
export function defaultDateForMonth(selectedMonth) {
  const today = todayDate();
  if (today.startsWith(selectedMonth)) {
    return today;
  }
  return lastDayOf(selectedMonth);
}

/**
 * Return the "YYYY-MM" that a given "YYYY-MM-DD" date string belongs to.
 */
export function monthOf(dateStr) {
  return dateStr.slice(0, 7);
}

/**
 * Human-readable month name + year, e.g. "November 2026".
 */
export function formatMonthLabel(month) {
  const [year, mon] = month.split('-').map(Number);
  const d = new Date(year, mon - 1, 1);
  return d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
}
