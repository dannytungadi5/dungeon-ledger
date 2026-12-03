/**
 * Property-based tests for dungeon.js using fast-check
 */

import fc from 'fast-check';
import {
  makeRng,
  CATEGORY_MONSTERS,
  getMonsterForCategory,
  calculatePlayerHp,
  buildRun,
  describeRoom,
  getExpenseCategories,
  getSpendingByCategory,
  isRunActive,
  isRunComplete
} from '../public/js/dungeon.js';

import {
  createLedger,
  postTransaction,
  setMonthlyBudget,
  expense,
  income
} from '../public/js/ledger.js';

import { buildDemoState } from '../public/js/demo.js';

// Test results collector
let passed = 0;
let failed = 0;
let propertyChecks = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (error) {
    console.error(`✗ ${name}`);
    console.error(`  ${error.message}`);
    failed++;
  }
}

function runPropertyTest(name, property, numRuns = 100) {
  try {
    fc.assert(property, { numRuns });
    console.log(`✓ ${name} (${numRuns} runs)`);
    passed++;
    propertyChecks += numRuns;
  } catch (error) {
    console.error(`✗ ${name}`);
    console.error(`  ${error.message}`);
    if (error.counterexample) {
      console.error('  Counterexample:', JSON.stringify(error.counterexample, null, 2));
    }
    failed++;
  }
}

// Arbitraries
const monthArb = fc.tuple(
  fc.integer({ min: 2020, max: 2030 }),
  fc.integer({ min: 1, max: 12 })
).map(([year, month]) => `${year}-${month.toString().padStart(2, '0')}`);

const expenseArb = fc.record({
  date: fc.date({ min: new Date('2024-01-01'), max: new Date('2024-01-31') })
    .map(d => d.toISOString().split('T')[0]),
  memo: fc.string({ minLength: 1, maxLength: 50 }),
  category: fc.constantFrom(
    'Expenses:Food',
    'Expenses:Transport',
    'Expenses:Rent',
    'Expenses:Shopping',
    'Expenses:Entertainment'
  ),
  amount: fc.integer({ min: 1000, max: 50000 }),
  from: fc.constant('Assets:Cash')
});

const incomeArb = fc.record({
  date: fc.date({ min: new Date('2024-01-01'), max: new Date('2024-01-31') })
    .map(d => d.toISOString().split('T')[0]),
  memo: fc.string({ minLength: 1, maxLength: 50 }),
  category: fc.constant('Income:Salary'),
  amount: fc.integer({ min: 100000, max: 500000 }),
  to: fc.constant('Assets:Cash')
});

// Helper to create a test ledger
function createTestLedger(expenses, incomes, budget) {
  let ledger = createLedger();
  
  // Set budget
  if (budget) {
    const result = setMonthlyBudget(ledger, '2024-01', budget);
    if (!result.ok) throw new Error('Failed to set budget');
    ledger = result.ledger;
  }
  
  // Add incomes
  for (const inc of incomes) {
    const result = income(ledger, inc);
    if (result.ok) {
      ledger = result.ledger;
    }
  }
  
  // Add expenses
  for (const exp of expenses) {
    const result = expense(ledger, exp);
    if (result.ok) {
      ledger = result.ledger;
    }
  }
  
  return ledger;
}

// Deep equality check for ledger immutability
function deepEqual(obj1, obj2) {
  if (obj1 === obj2) return true;
  
  if (obj1 == null || obj2 == null) return false;
  if (typeof obj1 !== 'object' || typeof obj2 !== 'object') return obj1 === obj2;
  
  if (Array.isArray(obj1) !== Array.isArray(obj2)) return false;
  
  if (Array.isArray(obj1)) {
    if (obj1.length !== obj2.length) return false;
    for (let i = 0; i < obj1.length; i++) {
      if (!deepEqual(obj1[i], obj2[i])) return false;
    }
    return true;
  }
  
  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);
  
  if (keys1.length !== keys2.length) return false;
  
  for (const key of keys1) {
    if (!keys2.includes(key)) return false;
    if (!deepEqual(obj1[key], obj2[key])) return false;
  }
  
  return true;
}

// Test suite
export default async function dungeonTests() {
  console.log('\n--- PRNG Tests ---');
  
  runTest('makeRng produces deterministic output', () => {
    const rng1 = makeRng('test-seed');
    const rng2 = makeRng('test-seed');
    
    for (let i = 0; i < 100; i++) {
      const v1 = rng1();
      const v2 = rng2();
      if (v1 !== v2) {
        throw new Error(`Mismatch at iteration ${i}: ${v1} !== ${v2}`);
      }
    }
  });
  
  runTest('makeRng produces different sequences for different seeds', () => {
    const rng1 = makeRng('seed1');
    const rng2 = makeRng('seed2');
    
    const v1 = rng1();
    const v2 = rng2();
    
    if (v1 === v2) {
      throw new Error('Different seeds should produce different sequences');
    }
  });
  
  runTest('makeRng produces values in [0, 1)', () => {
    const rng = makeRng('test');
    for (let i = 0; i < 100; i++) {
      const v = rng();
      if (v < 0 || v >= 1) {
        throw new Error(`Value out of range: ${v}`);
      }
    }
  });
  
  console.log('\n--- Monster Mapping Tests ---');
  
  runTest('getMonsterForCategory returns correct monsters', () => {
    const food = getMonsterForCategory('food');
    if (food.id !== 'slime') {
      throw new Error(`Expected slime, got ${food.id}`);
    }
    
    const transport = getMonsterForCategory('transport');
    if (transport.id !== 'bat') {
      throw new Error(`Expected bat, got ${transport.id}`);
    }
    
    const rent = getMonsterForCategory('rent');
    if (rent.id !== 'rent_golem') {
      throw new Error(`Expected rent_golem, got ${rent.id}`);
    }
  });
  
  runTest('getMonsterForCategory returns skeleton for unknown category', () => {
    const unknown = getMonsterForCategory('unknown_category');
    if (unknown.id !== 'skeleton') {
      throw new Error(`Expected skeleton for unknown, got ${unknown.id}`);
    }
  });
  
  runTest('all monster definitions have required fields', () => {
    for (const [category, monster] of Object.entries(CATEGORY_MONSTERS)) {
      if (!monster.id) throw new Error(`${category} missing id`);
      if (!monster.name) throw new Error(`${category} missing name`);
      if (!monster.glyph) throw new Error(`${category} missing glyph`);
      if (typeof monster.hpPerUnit !== 'number') {
        throw new Error(`${category} missing or invalid hpPerUnit`);
      }
    }
  });
  
  console.log('\n--- Player HP Tests ---');
  
  runTest('calculatePlayerHp returns 100 when at full budget', () => {
    const hp = calculatePlayerHp(100000, 100000);
    if (hp !== 100) {
      throw new Error(`Expected 100, got ${hp}`);
    }
  });
  
  runTest('calculatePlayerHp returns 0 when budget exhausted', () => {
    const hp = calculatePlayerHp(0, 100000);
    if (hp !== 0) {
      throw new Error(`Expected 0, got ${hp}`);
    }
  });
  
  runTest('calculatePlayerHp clamps to 0 when overspent', () => {
    const hp = calculatePlayerHp(-10000, 100000);
    if (hp !== 0) {
      throw new Error(`Expected 0 for negative remaining, got ${hp}`);
    }
  });
  
  runTest('calculatePlayerHp returns 50 at half budget', () => {
    const hp = calculatePlayerHp(50000, 100000);
    if (hp !== 50) {
      throw new Error(`Expected 50, got ${hp}`);
    }
  });
  
  console.log('\n--- Build Run Tests ---');
  
  runTest('buildRun creates run with correct structure', () => {
    let ledger = createLedger();
    
    // Add budget
    const r1 = setMonthlyBudget(ledger, '2024-01', 100000);
    if (!r1.ok) throw new Error('Failed to set budget');
    ledger = r1.ledger;
    
    // Add income
    const r2 = income(ledger, {
      date: '2024-01-01',
      memo: 'Salary',
      category: 'Income:Salary',
      amount: 100000,
      to: 'Assets:Cash'
    });
    if (!r2.ok) throw new Error('Failed to add income');
    ledger = r2.ledger;
    
    // Add expense
    const r3 = expense(ledger, {
      date: '2024-01-15',
      memo: 'Groceries',
      category: 'Expenses:Food',
      amount: 5000,
      from: 'Assets:Cash'
    });
    if (!r3.ok) throw new Error('Failed to add expense');
    ledger = r3.ledger;
    
    const run = buildRun(ledger, '2024-01', { seed: '2024-01' });
    
    if (!run.month) throw new Error('Missing month');
    if (!run.seed) throw new Error('Missing seed');
    if (!Array.isArray(run.rooms)) throw new Error('Missing rooms array');
    if (typeof run.playerHp !== 'number') throw new Error('Missing playerHp');
    if (typeof run.bossHp !== 'number') throw new Error('Missing bossHp');
    if (!run.state) throw new Error('Missing state');
    if (!run.report) throw new Error('Missing report');
  });
  
  runTest('buildRun creates one room per transaction', () => {
    let ledger = createLedger();
    
    const r1 = setMonthlyBudget(ledger, '2024-01', 100000);
    ledger = r1.ledger;
    
    const r2 = income(ledger, {
      date: '2024-01-01',
      memo: 'Income',
      category: 'Income:Salary',
      amount: 100000,
      to: 'Assets:Cash'
    });
    ledger = r2.ledger;
    
    const r3 = expense(ledger, {
      date: '2024-01-10',
      memo: 'Expense 1',
      category: 'Expenses:Food',
      amount: 5000,
      from: 'Assets:Cash'
    });
    ledger = r3.ledger;
    
    const r4 = expense(ledger, {
      date: '2024-01-20',
      memo: 'Expense 2',
      category: 'Expenses:Transport',
      amount: 3000,
      from: 'Assets:Cash'
    });
    ledger = r4.ledger;
    
    const run = buildRun(ledger, '2024-01');
    
    if (run.rooms.length !== 3) {
      throw new Error(`Expected 3 rooms, got ${run.rooms.length}`);
    }
  });
  
  runTest('buildRun spawns monsters for expense rooms', () => {
    let ledger = createLedger();
    
    const r1 = setMonthlyBudget(ledger, '2024-01', 100000);
    ledger = r1.ledger;
    
    const r2 = income(ledger, {
      date: '2024-01-01',
      memo: 'Income',
      category: 'Income:Salary',
      amount: 100000,
      to: 'Assets:Cash'
    });
    ledger = r2.ledger;
    
    const r3 = expense(ledger, {
      date: '2024-01-15',
      memo: 'Groceries',
      category: 'Expenses:Food',
      amount: 10000,
      from: 'Assets:Cash'
    });
    ledger = r3.ledger;
    
    const run = buildRun(ledger, '2024-01');
    
    // Find expense room
    const expenseRoom = run.rooms.find(r => r.type === 'monster');
    if (!expenseRoom) {
      throw new Error('No monster room found');
    }
    
    if (!expenseRoom.monster) {
      throw new Error('Monster room has no monster');
    }
    
    if (expenseRoom.monster.id !== 'slime') {
      throw new Error(`Expected slime for food, got ${expenseRoom.monster.id}`);
    }
  });
  
  runTest('buildRun creates treasure rooms for income', () => {
    let ledger = createLedger();
    
    const r1 = setMonthlyBudget(ledger, '2024-01', 100000);
    ledger = r1.ledger;
    
    const r2 = income(ledger, {
      date: '2024-01-01',
      memo: 'Salary',
      category: 'Income:Salary',
      amount: 100000,
      to: 'Assets:Cash'
    });
    ledger = r2.ledger;
    
    const run = buildRun(ledger, '2024-01');
    
    const treasureRoom = run.rooms.find(r => r.type === 'treasure');
    if (!treasureRoom) {
      throw new Error('No treasure room found');
    }
    
    if (!treasureRoom.treasure) {
      throw new Error('Treasure room has no treasure');
    }
  });
  
  runTest('buildRun calculates bossHp as sum of monster HP', () => {
    let ledger = createLedger();
    
    const r1 = setMonthlyBudget(ledger, '2024-01', 100000);
    ledger = r1.ledger;
    
    const r2 = income(ledger, {
      date: '2024-01-01',
      memo: 'Income',
      category: 'Income:Salary',
      amount: 100000,
      to: 'Assets:Cash'
    });

  runTest('buildRun fills the combat log with spawn entries and outcome', () => {
    const { ledger, month } = buildDemoState();
    const run = buildRun(ledger, month, { monthEnded: true });
    if (!Array.isArray(run.combatLog)) throw new Error('combatLog is not an array');
    const monsterRooms = run.rooms.filter(r => r.monster).length;
    if (monsterRooms === 0) throw new Error('demo run has no monster rooms');
    if (run.combatLog.length === 0)
      throw new Error('combatLog empty despite monster rooms');
    const mentions = run.combatLog.filter(l => /appeared/.test(l)).length;
    if (mentions !== monsterRooms)
      throw new Error(`expected ${monsterRooms} spawn entries, got ${mentions}`);
    if (run.state === 'victory' && !run.combatLog.some(l => /Victory/.test(l)))
      throw new Error('victory outcome not logged');
  });
    ledger = r2.ledger;
    
    const r3 = expense(ledger, {
      date: '2024-01-10',
      memo: 'Expense 1',
      category: 'Expenses:Food',
      amount: 10000,
      from: 'Assets:Cash'
    });
    ledger = r3.ledger;
    
    const r4 = expense(ledger, {
      date: '2024-01-20',
      memo: 'Expense 2',
      category: 'Expenses:Transport',
      amount: 15000,
      from: 'Assets:Cash'
    });
    ledger = r4.ledger;
    
    const run = buildRun(ledger, '2024-01');
    
    // Calculate expected boss HP
    let expectedBossHp = 0;
    for (const room of run.rooms) {
      if (room.monster && !room.cleared) {
        expectedBossHp += room.monster.hp;
      }
    }
    
    if (run.bossHp !== expectedBossHp) {
      throw new Error(`Expected bossHp ${expectedBossHp}, got ${run.bossHp}`);
    }
  });
  
  runTest('buildRun sets state to dead when overspent in normal mode', () => {
    let ledger = createLedger();
    
    const r1 = setMonthlyBudget(ledger, '2024-01', 50000); // Small budget
    ledger = r1.ledger;
    
    const r2 = income(ledger, {
      date: '2024-01-01',
      memo: 'Income',
      category: 'Income:Salary',
      amount: 100000,
      to: 'Assets:Cash'
    });
    ledger = r2.ledger;
    
    const r3 = expense(ledger, {
      date: '2024-01-15',
      memo: 'Big expense',
      category: 'Expenses:Shopping',
      amount: 60000, // Over budget!
      from: 'Assets:Cash'
    });
    ledger = r3.ledger;
    
    const run = buildRun(ledger, '2024-01', { mode: 'normal' });
    
    if (run.state !== 'dead') {
      throw new Error(`Expected state 'dead', got '${run.state}'`);
    }
  });
  
  runTest('buildRun never sets dead state in peaceful mode', () => {
    let ledger = createLedger();
    
    const r1 = setMonthlyBudget(ledger, '2024-01', 50000);
    ledger = r1.ledger;
    
    const r2 = income(ledger, {
      date: '2024-01-01',
      memo: 'Income',
      category: 'Income:Salary',
      amount: 100000,
      to: 'Assets:Cash'
    });
    ledger = r2.ledger;
    
    const r3 = expense(ledger, {
      date: '2024-01-15',
      memo: 'Overspending',
      category: 'Expenses:Shopping',
      amount: 60000,
      from: 'Assets:Cash'
    });
    ledger = r3.ledger;
    
    const run = buildRun(ledger, '2024-01', { mode: 'peaceful' });
    
    if (run.state === 'dead') {
      throw new Error('Peaceful mode should never set state to dead');
    }
  });
  
  runTest('buildRun sets victory when month ended and budget OK', () => {
    let ledger = createLedger();
    
    const r1 = setMonthlyBudget(ledger, '2024-01', 100000);
    ledger = r1.ledger;
    
    const r2 = income(ledger, {
      date: '2024-01-01',
      memo: 'Income',
      category: 'Income:Salary',
      amount: 100000,
      to: 'Assets:Cash'
    });
    ledger = r2.ledger;
    
    const r3 = expense(ledger, {
      date: '2024-01-15',
      memo: 'Expense',
      category: 'Expenses:Food',
      amount: 50000,
      from: 'Assets:Cash'
    });
    ledger = r3.ledger;
    
    const run = buildRun(ledger, '2024-01', { monthEnded: true });
    
    if (run.state !== 'victory') {
      throw new Error(`Expected state 'victory', got '${run.state}'`);
    }
  });
  
  console.log('\n--- Room Description Tests ---');
  
  runTest('describeRoom works for monster rooms', () => {
    const room = {
      type: 'monster',
      transaction: { memo: 'Test expense' },
      monster: {
        name: 'Slime',
        hp: 10,
        maxHp: 10,
        glyph: 's'
      }
    };
    
    const desc = describeRoom(room);
    if (!desc.title.includes('Slime')) {
      throw new Error('Description should mention monster name');
    }
  });
  
  runTest('describeRoom works for treasure rooms', () => {
    const room = {
      type: 'treasure',
      transaction: { memo: 'Salary' },
      treasure: { amount: 100000 }
    };
    
    const desc = describeRoom(room);
    if (!desc.title.includes('Treasure')) {
      throw new Error('Description should mention treasure');
    }
  });
  
  console.log('\n--- Property-Based Tests ---');
  
  runPropertyTest(
    'Property: Same seed and ledger give identical runs',
    fc.property(
      fc.array(expenseArb, { minLength: 1, maxLength: 10 }),
      fc.array(incomeArb, { minLength: 1, maxLength: 2 }),
      fc.integer({ min: 50000, max: 200000 }),
      fc.string({ minLength: 1, maxLength: 20 }),
      (expenses, incomes, budget, seed) => {
        const ledger = createTestLedger(expenses, incomes, budget);
        
        const run1 = buildRun(ledger, '2024-01', { seed });
        const run2 = buildRun(ledger, '2024-01', { seed });
        
        // Compare key properties
        if (run1.rooms.length !== run2.rooms.length) return false;
        if (run1.playerHp !== run2.playerHp) return false;
        if (run1.bossHp !== run2.bossHp) return false;
        if (run1.state !== run2.state) return false;
        
        // Compare room positions (deterministic)
        for (let i = 0; i < run1.rooms.length; i++) {
          if (run1.rooms[i].position.x !== run2.rooms[i].position.x) return false;
          if (run1.rooms[i].position.y !== run2.rooms[i].position.y) return false;
        }
        
        return true;
      }
    ),
    100
  );
  
  runPropertyTest(
    'Property: bossHp equals sum of remaining monster HP',
    fc.property(
      fc.array(expenseArb, { minLength: 1, maxLength: 10 }),
      fc.array(incomeArb, { minLength: 1, maxLength: 2 }),
      fc.integer({ min: 50000, max: 200000 }),
      (expenses, incomes, budget) => {
        const ledger = createTestLedger(expenses, incomes, budget);
        const run = buildRun(ledger, '2024-01');
        
        let sumMonsterHp = 0;
        for (const room of run.rooms) {
          if (room.monster && !room.cleared) {
            sumMonsterHp += room.monster.hp;
          }
        }
        
        return run.bossHp === sumMonsterHp;
      }
    ),
    100
  );
  
  runPropertyTest(
    'Property: playerHp always within 0..100',
    fc.property(
      fc.array(expenseArb, { minLength: 0, maxLength: 20 }),
      fc.array(incomeArb, { minLength: 0, maxLength: 5 }),
      fc.integer({ min: 10000, max: 500000 }),
      (expenses, incomes, budget) => {
        const ledger = createTestLedger(expenses, incomes, budget);
        const run = buildRun(ledger, '2024-01');
        
        return run.playerHp >= 0 && run.playerHp <= 100;
      }
    ),
    150
  );
  
  runPropertyTest(
    'Property: buildRun never mutates input ledger',
    fc.property(
      fc.array(expenseArb, { minLength: 1, maxLength: 10 }),
      fc.array(incomeArb, { minLength: 1, maxLength: 2 }),
      fc.integer({ min: 50000, max: 200000 }),
      (expenses, incomes, budget) => {
        const ledger = createTestLedger(expenses, incomes, budget);
        
        // Deep clone for comparison
        const ledgerBefore = JSON.parse(JSON.stringify({
          transactions: ledger.transactions,
          accounts: Array.from(ledger.accounts.entries()),
          monthlyBudgets: Array.from(ledger.monthlyBudgets.entries())
        }));
        
        // Build run
        buildRun(ledger, '2024-01');
        
        // Check ledger unchanged
        const ledgerAfter = JSON.parse(JSON.stringify({
          transactions: ledger.transactions,
          accounts: Array.from(ledger.accounts.entries()),
          monthlyBudgets: Array.from(ledger.monthlyBudgets.entries())
        }));
        
        return JSON.stringify(ledgerBefore) === JSON.stringify(ledgerAfter);
      }
    ),
    100
  );
  
  runPropertyTest(
    'Property: peaceful mode never reaches dead state',
    fc.property(
      fc.array(expenseArb, { minLength: 1, maxLength: 20 }),
      fc.array(incomeArb, { minLength: 0, maxLength: 2 }),
      fc.integer({ min: 1000, max: 50000 }), // Small budget to trigger overspend
      (expenses, incomes, budget) => {
        const ledger = createTestLedger(expenses, incomes, budget);
        const run = buildRun(ledger, '2024-01', { mode: 'peaceful' });
        
        return run.state !== 'dead';
      }
    ),
    100
  );
  
  runPropertyTest(
    'Property: dead state iff overspent in normal mode',
    fc.property(
      fc.array(expenseArb, { minLength: 1, maxLength: 10 }),
      fc.array(incomeArb, { minLength: 1, maxLength: 2 }),
      fc.integer({ min: 50000, max: 200000 }),
      (expenses, incomes, budget) => {
        const ledger = createTestLedger(expenses, incomes, budget);
        const run = buildRun(ledger, '2024-01', { mode: 'normal' });
        
        const overspent = run.report.overspent;
        const isDead = run.state === 'dead';
        
        // Dead iff overspent (unless monthEnded with victory)
        if (overspent) {
          return isDead;
        } else {
          return !isDead || run.state === 'victory';
        }
      }
    ),
    100
  );
  
  runPropertyTest(
    'Property: room count equals transactions in the month',
    fc.property(
      fc.array(expenseArb, { minLength: 0, maxLength: 15 }),
      fc.array(incomeArb, { minLength: 0, maxLength: 3 }),
      fc.integer({ min: 50000, max: 200000 }),
      (expenses, incomes, budget) => {
        const ledger = createTestLedger(expenses, incomes, budget);
        
        // Count January transactions
        const januaryTxCount = ledger.transactions.filter(tx => 
          tx.date.startsWith('2024-01')
        ).length;
        
        const run = buildRun(ledger, '2024-01');
        
        return run.rooms.length === januaryTxCount;
      }
    ),
    100
  );
  
  return { passed, failed, propertyChecks };
}
