# Persistence & Export Design

## Modules

### public/js/storage.js
localStorage wrapper.

**Functions:**
- `loadData()` - returns `{ transactions, settings }`
- `saveTransactions(transactions)`
- `saveSettings(settings)`
- `clearAll()`

### public/js/csv.js
CSV import/export.

**Functions:**
- `exportCSV(transactions)` - returns CSV string
- `importCSV(csvString)` - returns `{ transactions, errors }`

### public/js/demo.js
Seeded demo data generator.

**Functions:**
- `generateDemoMonth(seed)` - returns transaction array

## Storage Schema

localStorage key: `dungeon-ledger`

```json
{
  "transactions": [
    { "id": "...", "date": "2026-10-01", "description": "...", "postings": [...] }
  ],
  "settings": {
    "currency": "Rp",
    "peacefulMode": false,
    "difficulty": "normal",
    "monthlyBudget": 500000000
  }
}
```

## CSV Format

```csv
Date,Description,Account,Amount
2026-10-01,Salary,Income:Salary,-500000000
2026-10-01,Salary,Assets:Bank,500000000
2026-10-02,Groceries,Expenses:Food,15000000
2026-10-02,Groceries,Assets:Bank,-15000000
```

Each posting is a row. Transactions are grouped by Date+Description.

## Demo Month Generator

Deterministic transactions for seed month:
- 1 income transaction (salary at start)
- 12-20 expense transactions across categories
- 2-3 transfers between accounts
- Total expenses ~60-80% of budget (always under budget for tutorial purposes)

Use seeded PRNG for amounts and dates within the month.

## Error Handling

- localStorage quota exceeded: show error, disable autosave
- CSV parse error: return error list with line numbers
- Invalid transaction in import: skip and report

## Testing Strategy

- Round-trip: save → load → verify equality
- CSV export → import → verify transaction structure
- Demo generation with same seed produces identical data
