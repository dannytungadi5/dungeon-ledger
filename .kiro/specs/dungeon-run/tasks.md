# Dungeon Run Tasks

## Task 1: Monster type mapping
Create `getMonsterType(expenseAccountName)` that extracts category and maps to monster type with Goblin as fallback.

## Task 2: HP computation
Create `computeHP(budgetRemaining, monthlyBudget)` that returns scaled HP clamped to [0, 100].

## Task 3: Game state checks
Create `checkGameOver(budgetRemaining, peacefulMode)` and `checkVictory(currentRoomIndex, totalRooms, budgetRemaining)`.

## Task 4: Seeded PRNG
Create `createSeededRandom(seed)` that returns a deterministic random number generator.

## Task 5: Room generation
Create `createRoom(transaction, index, budget, seed)` that generates room with deterministic position and monster if expense.

## Task 6: Run generation
Create `generateRun(transactions, budget, seed, peacefulMode)` that orchestrates room creation and initial game state.

## Task 7: Room advancement
Create `advanceRoom(run)` that moves to next room and updates game state.

## Task 8: Property-based tests
Create `tests/dungeon.test.js` with fast-check tests for determinism, HP bounds, and game state transitions.
