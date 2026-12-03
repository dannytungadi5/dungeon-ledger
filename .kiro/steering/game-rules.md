# Game Rules

## Run Structure

One dungeon run = one calendar month of transactions.

The player navigates rooms representing transactions in chronological order.

## Room Generation

Rooms are generated deterministically from:
- Seed (month + year)
- Ledger state at that transaction

Same ledger + same seed = same dungeon layout every time.

## Monster Spawning

Each expense transaction spawns a monster in that room.

Monster type is determined by the expense category (account name).

Monster strength scales with expense amount relative to budget.

## Health Points

Player HP = budget remaining, scaled to 100 for display.

Formula: `HP = (budget_remaining / monthly_budget) * 100`

Budget remaining = starting budget minus net expenses so far.

## Win/Lose Conditions

**Permadeath (default)**: If budget_remaining < 0, the run ends immediately (game over).

**Victory**: Reach the end of the month with budget_remaining >= 0.

## Peaceful Mode

When enabled, permadeath is disabled. Player can overspend and continue the run for ledger visualization purposes. The game becomes a pure interface to the ledger.

## Difficulty

Difficulty affects:
- Monster damage scaling
- Visual intensity of warnings when approaching budget limit

Does not affect ledger mechanics.

## Category-to-Monster Mapping

| Expense Category | Monster Type |
|-----------------|--------------|
| Food            | Slime        |
| Transport       | Wolf         |
| Entertainment   | Imp          |
| Shopping        | Dragon       |
| Bills           | Golem        |
| Healthcare      | Ghost        |
| Education       | Wizard       |
| Other           | Goblin       |

Default to Goblin for unrecognized categories.
