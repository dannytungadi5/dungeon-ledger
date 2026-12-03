# Accounting Rules

## Double-Entry Ledger

Every transaction must balance: the sum of all posting amounts in a transaction must equal zero.

## Money Representation

All amounts are stored as integer cents (smallest currency unit). No floating-point arithmetic for money.

Currency display: Rp (Indonesian rupiah) by default, configurable via settings.

## Account Types

- **Asset**: cash, bank accounts (normal balance: debit/positive)
- **Expense**: spending categories (normal balance: debit/positive)
- **Income**: salary, revenue (normal balance: credit/negative)

## Balance Constraints

Asset accounts cannot go negative unless explicitly flagged as credit accounts (e.g., credit cards).

## Ledger Authority

The ledger is the single source of truth. The dungeon is a read-only derived view. Game mechanics never mutate the ledger directly—all changes flow through proper transactions.

## Transaction Structure

```
{
  date: "YYYY-MM-DD",
  description: string,
  postings: [
    { account: string, amount: number }, // cents
    { account: string, amount: number }
  ]
}
```

Postings array must sum to zero.
