# Dungeon Run Design

## Module: public/js/dungeon.js

Pure logic module, no DOM access, Node-importable.

## Data Structures

```javascript
// Run
{
  seed: "YYYY-MM",          // e.g., "2026-10"
  budget: number,            // monthly budget in cents
  transactions: [],
  rooms: [],
  currentRoomIndex: number,
  hp: number,
  gameOver: boolean,
  victory: boolean
}

// Room
{
  index: number,
  transaction: { id, date, description, postings },
  monster: null | { type: string, strength: number },
  position: { x: number, y: number }  // for future visualization
}

// Monster types
["Slime", "Wolf", "Imp", "Dragon", "Golem", "Ghost", "Wizard", "Goblin"]
```

## Functions

### `generateRun(transactions, budget, seed, peacefulMode = false)`
Returns Run object.

1. Filter transactions to month matching seed
2. Sort by date
3. Generate rooms from transactions
4. Compute initial HP
5. Determine game state

### `createRoom(transaction, index, budget, seed)`
Returns Room object.

- Deterministic position from seed + index (simple hash)
- Spawn monster if transaction contains expense postings
- Compute monster strength

### `getMonsterType(expenseAccountName)`
Returns monster type string.

Extract category from account name (e.g., "Expenses:Food" → "Food"), map to monster.

### `computeHP(budgetRemaining, monthlyBudget)`
Returns integer 0-100.

`Math.max(0, Math.min(100, (budgetRemaining / monthlyBudget) * 100))`

### `checkGameOver(budgetRemaining, peacefulMode)`
Returns boolean.

`!peacefulMode && budgetRemaining < 0`

### `checkVictory(currentRoomIndex, totalRooms, budgetRemaining)`
Returns boolean.

`currentRoomIndex >= totalRooms - 1 && budgetRemaining >= 0`

### `advanceRoom(run)`
Returns updated run.

Increment currentRoomIndex, recalculate HP, check win/loss.

## Category-to-Monster Mapping

```javascript
const CATEGORY_MONSTERS = {
  "Food": "Slime",
  "Transport": "Wolf",
  "Entertainment": "Imp",
  "Shopping": "Dragon",
  "Bills": "Golem",
  "Healthcare": "Ghost",
  "Education": "Wizard"
};
const DEFAULT_MONSTER = "Goblin";
```

## Deterministic Generation

Use simple seeded PRNG (xoshiro128** or mulberry32) for position generation.

Seed = hash(seed string + transaction index).

## Testing Strategy

Property-based tests:
- Same inputs always produce same run
- HP always in [0, 100]
- Every expense spawns exactly one monster
- Peaceful mode never triggers game over
