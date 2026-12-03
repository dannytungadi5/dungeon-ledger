# Ledger Core Requirements

## EARS-Style Acceptance Criteria

**WHEN** a transaction is created
**THEN** all postings must sum to exactly zero

**WHEN** a transaction has postings that do not sum to zero
**THEN** validation must reject it with a clear error message

**WHEN** an amount is stored
**THEN** it must be an integer representing cents

**WHEN** computing an account balance
**GIVEN** a list of transactions
**THEN** the balance equals the sum of all postings to that account

**WHEN** an asset account balance would go negative
**AND** the account is not flagged as credit
**THEN** the transaction must be rejected

**WHEN** computing monthly budget remaining
**GIVEN** a monthly budget amount
**AND** a list of transactions
**THEN** budget_remaining = budget - sum(expense_account_balances)

**WHEN** listing accounts
**THEN** return unique account names from all transactions, grouped by type (asset, expense, income)

**WHEN** filtering transactions by date range
**GIVEN** start_date and end_date
**THEN** return only transactions where start_date <= transaction.date <= end_date

**WHEN** adding a posting to a transaction
**THEN** the posting must have an account name (non-empty string) and amount (integer)

**WHEN** formatting currency
**GIVEN** an amount in cents and currency symbol
**THEN** return formatted string like "Rp 15.000" (thousands separator, two decimals)
