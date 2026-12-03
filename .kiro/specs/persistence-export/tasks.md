# Persistence & Export Tasks

## Task 1: localStorage wrapper
Create `storage.js` with `loadData()`, `saveTransactions()`, `saveSettings()`, `clearAll()`.

## Task 2: CSV export
Create `exportCSV(transactions)` in `csv.js` that generates CSV string with one row per posting.

## Task 3: CSV import
Create `importCSV(csvString)` in `csv.js` that parses CSV, groups rows into transactions, validates, and returns transaction array.

## Task 4: Seeded PRNG for demo
Create deterministic random generator for demo data (can reuse from dungeon.js or create shared utility).

## Task 5: Demo month generator
Create `generateDemoMonth(seed)` in `demo.js` that creates 15-20 realistic transactions for the seed month.

## Task 6: Initial data loading
Integrate storage.js into app.js to load data on startup, falling back to demo month if localStorage is empty.

## Task 7: Autosave on mutation
Wire up autosave calls in app.js whenever transactions or settings change.

## Task 8: Settings persistence
Ensure peaceful mode and currency settings are saved and restored correctly.

## Task 9: Integration tests
Create `tests/persistence.test.js` to verify save/load round-trips and CSV import/export.
