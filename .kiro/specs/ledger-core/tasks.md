# Ledger Core Tasks

## Task 1: Transaction validation
Create `validateTransaction(transaction)` that checks postings sum to zero, all amounts are integers, and required fields are present.

## Task 2: Balance computation
Create `computeBalance(transactions, accountName)` that sums postings for a given account.

## Task 3: Account listing
Create `listAccounts(transactions)` that returns unique accounts grouped by type (asset/expense/income based on name prefix).

## Task 4: Date filtering
Create `filterByDateRange(transactions, startDate, endDate)` that returns transactions within the range.

## Task 5: Budget calculation
Create `computeMonthlyBudgetRemaining(transactions, budget, startDate, endDate)` that computes budget minus total expenses.

## Task 6: Currency formatting
Create `formatCurrency(cents, symbol)` that converts integer cents to formatted currency string with thousands separator.

## Task 7: Property-based tests
Create `tests/ledger.test.js` with fast-check tests covering validation, balance computation, and date filtering properties.
