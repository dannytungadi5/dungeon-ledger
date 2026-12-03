# Persistence & Export Requirements

## EARS-Style Acceptance Criteria

**WHEN** the application loads
**THEN** it must attempt to read data from localStorage key "dungeon-ledger"

**WHEN** localStorage contains valid data
**THEN** restore transactions and settings

**WHEN** localStorage is empty or invalid
**THEN** load seeded demo month

**WHEN** a transaction is added, modified, or deleted
**THEN** persist the full ledger to localStorage immediately

**WHEN** settings are changed
**THEN** persist settings to localStorage immediately

**WHEN** user requests CSV export
**THEN** generate CSV with columns: Date, Description, Account, Amount

**WHEN** exporting to CSV
**THEN** each posting becomes a separate row with the transaction date and description repeated

**WHEN** user provides CSV import
**THEN** parse rows, group by date+description into transactions, validate, and add to ledger

**WHEN** CSV import fails validation
**THEN** reject the import with specific error message

**WHEN** generating seeded demo month
**GIVEN** a seed date (e.g., "2026-10")
**THEN** create deterministic sample transactions for that month

**WHEN** demo month is generated
**THEN** include at least 15 transactions with varied expense categories, income, and asset movements

**WHEN** peaceful mode is toggled
**THEN** save setting and re-evaluate game state without regenerating rooms

**WHEN** currency setting is changed
**THEN** save setting and update all displayed amounts immediately
