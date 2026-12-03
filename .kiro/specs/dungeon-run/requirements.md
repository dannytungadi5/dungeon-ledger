# Dungeon Run Requirements

## EARS-Style Acceptance Criteria

**WHEN** generating a dungeon run
**GIVEN** a seed (year-month) and transaction list
**THEN** the same seed and transactions must produce identical room layouts

**WHEN** an expense transaction is encountered
**THEN** a monster must spawn in that room

**WHEN** determining monster type
**GIVEN** an expense account name
**THEN** map to monster type based on category (Food→Slime, Transport→Wolf, etc.)

**WHEN** an expense account name does not match a known category
**THEN** default to Goblin

**WHEN** computing player HP
**GIVEN** budget_remaining and monthly_budget
**THEN** HP = (budget_remaining / monthly_budget) * 100, clamped to [0, 100]

**WHEN** budget_remaining < 0 in default mode
**THEN** the run ends (permadeath)

**WHEN** budget_remaining < 0 in peaceful mode
**THEN** the run continues (permadeath disabled)

**WHEN** all transactions for the month are processed
**AND** budget_remaining >= 0
**THEN** the run is a victory

**WHEN** generating room layout
**GIVEN** a transaction
**THEN** room properties (position, connections) must be deterministic from seed + transaction index

**WHEN** computing monster strength
**GIVEN** expense amount and budget
**THEN** strength scales proportionally: strength = (amount / budget) * 100
