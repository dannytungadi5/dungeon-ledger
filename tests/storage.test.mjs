/**
 * Property-based tests for storage.js
 */

import fc from 'fast-check';
import {
  loadState,
  saveState,
  clearState,
  exportState,
  importState,
} from '../public/js/storage.js';

import {
  createLedger,
  setMonthlyBudget,
  expense,
  income,
  verifyLedger,
} from '../public/js/ledger.js';

import { buildRun } from '../public/js/dungeon.js';
import { buildDemoState, buildDoomedDemo } from '../public/js/demo.js';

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

// Mock storage for testing
class MockStorage {
  constructor() {
    this.data = {};
  }
  
  getItem(key) {
    return this.data[key] || null;
  }
  
  setItem(key, value) {
    this.data[key] = value;
  }
  
  removeItem(key) {
    delete this.data[key];
  }
  
  clear() {
    this.data = {};
  }
}

// Helper to create test ledger
function createTestLedger() {
  let ledger = createLedger();
  
  const r1 = setMonthlyBudget(ledger, '2024-01', 100000);
  if (r1.ok) ledger = r1.ledger;
  
  const r2 = income(ledger, {
    date: '2024-01-01',
    memo: 'Income',
    category: 'Income:Salary',
    amount: 100000,
    to: 'Assets:Cash',
  });
  if (r2.ok) ledger = r2.ledger;
  
  const r3 = expense(ledger, {
    date: '2024-01-15',
    memo: 'Expense',
    category: 'Expenses:Food',
    amount: 5000,
    from: 'Assets:Cash',
  });
  if (r3.ok) ledger = r3.ledger;
  
  return ledger;
}

// Test suite
export default async function storageTests() {
  console.log('\n--- Storage Basic Tests ---');
  
  runTest('saveState and loadState round trip', () => {
    const storage = new MockStorage();
    const ledger = createTestLedger();
    const settings = { currency: 'Rp', peacefulMode: false };
    
    const saveResult = saveState(ledger, settings, storage);
    if (!saveResult.ok) {
      throw new Error(`Save failed: ${saveResult.error}`);
    }
    
    const loadResult = loadState(storage);
    if (!loadResult) {
      throw new Error('Load returned null');
    }
    
    // Compare transactions
    if (loadResult.ledger.transactions.length !== ledger.transactions.length) {
      throw new Error('Transaction count mismatch');
    }
    
    // Compare settings
    if (loadResult.settings.currency !== settings.currency) {
      throw new Error('Currency mismatch');
    }
  });
  
  runTest('loadState returns null for empty storage', () => {
    const storage = new MockStorage();
    const result = loadState(storage);
    
    if (result !== null) {
      throw new Error('Expected null for empty storage');
    }
  });
  
  runTest('loadState returns null for corrupt JSON', () => {
    const storage = new MockStorage();
    storage.setItem('dungeon-ledger:v1', 'not valid json{]');
    
    const result = loadState(storage);
    if (result !== null) {
      throw new Error('Expected null for corrupt JSON');
    }
  });
  
  runTest('loadState returns null for invalid ledger', () => {
    const storage = new MockStorage();
    
    // Create invalid ledger (unbalanced transaction)
    const badData = {
      transactions: [
        {
          date: '2024-01-01',
          memo: 'Bad',
          category: 'Test',
          postings: [
            { account: 'Assets:Cash', amount: 1000 },
            { account: 'Expenses:Food', amount: 500 } // Doesn't balance!
          ]
        }
      ],
      accounts: [],
      monthlyBudgets: [],
      settings: {}
    };
    
    storage.setItem('dungeon-ledger:v1', JSON.stringify(badData));
    
    const result = loadState(storage);
    if (result !== null) {
      throw new Error('Expected null for invalid ledger');
    }
  });
  
  runTest('clearState removes data', () => {
    const storage = new MockStorage();
    const ledger = createTestLedger();
    const settings = { currency: 'Rp' };
    
    saveState(ledger, settings, storage);
    
    // Verify it's there
    if (!storage.getItem('dungeon-ledger:v1')) {
      throw new Error('Data not saved');
    }
    
    clearState(storage);
    
    // Verify it's gone
    if (storage.getItem('dungeon-ledger:v1')) {
      throw new Error('Data not cleared');
    }
  });
  
  console.log('\n--- Export/Import Tests ---');
  
  runTest('exportState and importState round trip', () => {
    const ledger = createTestLedger();
    const settings = { currency: 'Rp', peacefulMode: false };
    
    const json = exportState(ledger, settings);
    const result = importState(json);
    
    if (!result.ok) {
      throw new Error(`Import failed: ${result.error}`);
    }
    
    if (result.ledger.transactions.length !== ledger.transactions.length) {
      throw new Error('Transaction count mismatch');
    }
    
    if (result.settings.currency !== settings.currency) {
      throw new Error('Settings mismatch');
    }
  });
  
  runTest('importState rejects invalid JSON', () => {
    const result = importState('not valid json');
    
    if (result.ok) {
      throw new Error('Should reject invalid JSON');
    }
  });
  
  runTest('importState rejects missing transactions', () => {
    const result = importState('{"accounts": []}');
    
    if (result.ok) {
      throw new Error('Should reject data without transactions');
    }
  });
  
  runTest('importState rejects unbalanced ledger', () => {
    const badData = {
      transactions: [
        {
          date: '2024-01-01',
          memo: 'Bad',
          category: 'Test',
          postings: [
            { account: 'Assets:Cash', amount: 1000 }
          ]
        }
      ],
      accounts: [],
      monthlyBudgets: []
    };
    
    const result = importState(JSON.stringify(badData));
    
    if (result.ok) {
      throw new Error('Should reject unbalanced ledger');
    }
  });
  
  console.log('\n--- Property-Based Tests ---');
  
  runPropertyTest(
    'Property: save/load round trip preserves ledger',
    fc.property(
      fc.array(
        fc.record({
          date: fc.date({ min: new Date('2024-01-01'), max: new Date('2024-01-31') })
            .map(d => d.toISOString().split('T')[0]),
          memo: fc.string({ minLength: 1, maxLength: 50 }),
          category: fc.constantFrom('Expenses:Food', 'Income:Salary'),
          amount: fc.integer({ min: 1000, max: 50000 }),
        }),
        { minLength: 1, maxLength: 10 }
      ),
      fc.record({
        currency: fc.constantFrom('Rp', '$', '€'),
        peacefulMode: fc.boolean(),
        difficulty: fc.constantFrom('easy', 'normal', 'hard'),
      }),
      (transactions, settings) => {
        const storage = new MockStorage();
        let ledger = createLedger();
        
        // Set budget
        const r0 = setMonthlyBudget(ledger, '2024-01', 500000);
        if (!r0.ok) return true;
        ledger = r0.ledger;
        
        // Add income first
        const r1 = income(ledger, {
          date: '2024-01-01',
          memo: 'Initial',
          category: 'Income:Salary',
          amount: 500000,
          to: 'Assets:Cash',
        });
        if (!r1.ok) return true;
        ledger = r1.ledger;
        
        // Add transactions
        for (const tx of transactions) {
          let result;
          if (tx.category.startsWith('Expenses')) {
            result = expense(ledger, {
              date: tx.date,
              memo: tx.memo,
              category: tx.category,
              amount: tx.amount,
              from: 'Assets:Cash',
            });
          } else {
            result = income(ledger, {
              date: tx.date,
              memo: tx.memo,
              category: tx.category,
              amount: tx.amount,
              to: 'Assets:Cash',
            });
          }
          
          if (result.ok) {
            ledger = result.ledger;
          }
        }
        
        // Save
        const saveResult = saveState(ledger, settings, storage);
        if (!saveResult.ok) return false;
        
        // Load
        const loadResult = loadState(storage);
        if (!loadResult) return false;
        
        // Compare
        return loadResult.ledger.transactions.length === ledger.transactions.length &&
               loadResult.settings.currency === settings.currency &&
               loadResult.settings.peacefulMode === settings.peacefulMode;
      }
    ),
    50
  );
  
  runPropertyTest(
    'Property: export/import round trip preserves data',
    fc.property(
      fc.array(
        fc.record({
          date: fc.date({ min: new Date('2024-01-01'), max: new Date('2024-01-31') })
            .map(d => d.toISOString().split('T')[0]),
          memo: fc.string({ minLength: 1, maxLength: 50 }),
          amount: fc.integer({ min: 1000, max: 50000 }),
        }),
        { minLength: 1, maxLength: 10 }
      ),
      (transactions) => {
        let ledger = createLedger();
        
        const r0 = setMonthlyBudget(ledger, '2024-01', 500000);
        if (!r0.ok) return true;
        ledger = r0.ledger;
        
        const r1 = income(ledger, {
          date: '2024-01-01',
          memo: 'Initial',
          category: 'Income:Salary',
          amount: 500000,
          to: 'Assets:Cash',
        });
        if (!r1.ok) return true;
        ledger = r1.ledger;
        
        for (const tx of transactions) {
          const result = expense(ledger, {
            date: tx.date,
            memo: tx.memo,
            category: 'Expenses:Food',
            amount: tx.amount,
            from: 'Assets:Cash',
          });
          
          if (result.ok) {
            ledger = result.ledger;
          }
        }
        
        const settings = { currency: 'Rp' };
        
        // Export
        const json = exportState(ledger, settings);
        
        // Import
        const result = importState(json);
        
        if (!result.ok) return false;
        
        return result.ledger.transactions.length === ledger.transactions.length;
      }
    ),
    50
  );
  
  console.log('\n--- Demo Tests ---');
  
  runTest('buildDemoState creates valid ledger', () => {
    const { ledger, settings, month } = buildDemoState();
    
    if (!ledger) throw new Error('No ledger returned');
    if (!settings) throw new Error('No settings returned');
    if (!month) throw new Error('No month returned');
    
    const verification = verifyLedger(ledger);
    if (!verification.ok) {
      throw new Error(`Demo ledger failed verification: ${verification.errors.join(', ')}`);
    }
  });
  
  runTest('buildDemoState ends in victory', () => {
    const { ledger, month } = buildDemoState();
    
    const run = buildRun(ledger, month, { monthEnded: true });
    
    if (run.state !== 'victory') {
      throw new Error(`Expected victory, got ${run.state}. Budget: ${run.report.budget}, Spent: ${run.report.spent}`);
    }
  });
  
  runTest('buildDemoState has reasonable spending ratio', () => {
    const { ledger, month } = buildDemoState();
    
    const run = buildRun(ledger, month, { monthEnded: true });
    const spendingRatio = run.report.spent / run.report.budget;
    
    // Should be near 85% (between 80% and 90%)
    if (spendingRatio < 0.80 || spendingRatio > 0.90) {
      throw new Error(`Spending ratio ${(spendingRatio * 100).toFixed(1)}% is not in target range 80-90%`);
    }
  });
  
  runTest('buildDoomedDemo creates valid ledger', () => {
    const { ledger } = buildDoomedDemo();
    
    const verification = verifyLedger(ledger);
    if (!verification.ok) {
      throw new Error(`Doomed demo ledger failed verification: ${verification.errors.join(', ')}`);
    }
  });
  
  runTest('buildDoomedDemo ends in dead state', () => {
    const { ledger, month } = buildDoomedDemo();
    
    const run = buildRun(ledger, month, { mode: 'normal', monthEnded: true });
    
    if (run.state !== 'dead') {
      throw new Error(`Expected dead, got ${run.state}. Budget: ${run.report.budget}, Spent: ${run.report.spent}`);
    }
  });
  
  runTest('buildDoomedDemo overspends budget', () => {
    const { ledger, month } = buildDoomedDemo();
    
    const run = buildRun(ledger, month);
    
    if (!run.report.overspent) {
      throw new Error('Doomed demo should overspend');
    }
    
    if (run.report.spent <= run.report.budget) {
      throw new Error(`Spending ${run.report.spent} should exceed budget ${run.report.budget}`);
    }
  });
  
  return { passed, failed, propertyChecks };
}
