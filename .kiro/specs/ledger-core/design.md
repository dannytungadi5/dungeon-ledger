# Ledger Core Design

## Module: public/js/ledger.js

Pure logic module, no DOM access, Node-importable.

## Data Structures

```javascript
// Transaction
{
  id: string,              // UUID or timestamp-based
  date: "YYYY-MM-DD",
  description: string,
  postings: [
    { account: string, amount: number }, // amount in cents
    { account: string, amount: number }
  ]
}

// Account types inferred from naming convention:
// - "Assets:*" -> asset
// - "Expenses:*" -> expense
// - "Income:*" -> income
```

## Functions

### `validateTransaction(transaction)`
Returns `{ valid: boolean, error?: string }`

Checks:
- Postings sum to zero
- Each posting has account and integer amount
- Description is non-empty

### `computeBalance(transactions, accountName)`
Returns integer (cents).

Sum all posting amounts where `posting.account === accountName`.

### `computeMonthlyBudgetRemaining(transactions, budget, startDate, endDate)`
Returns integer (cents).

1. Filter transactions in date range
2. Sum all expense account balances
3. Return `budget - totalExpenses`

### `listAccounts(transactions)`
Returns `{ assets: [], expenses: [], income: [] }`

Collect unique account names, categorize by prefix.

### `filterByDateRange(transactions, startDate, endDate)`
Returns filtered transaction array.

### `formatCurrency(cents, symbol = 'Rp')`
Returns formatted string.

Converts cents to major units (divide by 100), adds thousands separator and two decimals.

## Validation Strategy

Fail fast: reject invalid transactions at creation time, not at render time.

## Testing Strategy

Property-based tests:
- Any valid transaction must pass validation
- Randomly generated postings that sum to zero must validate
- Balance computation is associative (order doesn't matter)
- Filtering by date range is idempotent
