/**
 * Property-based tests for ledger.js using fast-check
 */

import fc from 'fast-check';
import {
  createLedger,
  addAccount,
  postTransaction,
  getBalance,
  trialBalance,
  spendByCategory,
  totalSpend,
  verifyLedger,
  expense,
  income,
  formatCurrency,
  formatCurrencyWhole,
  setMonthlyBudget,
  getMonthlyBudget,
  ACCOUNT_TYPES
} from '../public/js/ledger.js';

// Arbitraries for generating test data
const dateArb = fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') })
  .map(d => d.toISOString().split('T')[0]);

const accountNameArb = fc.oneof(
  fc.constantFrom(
    'Assets:Cash',
    'Assets:Bank',
    'Expenses:Food',
    'Expenses:Transport',
    'Income:Salary',
    'Liabilities:CreditCard'
  ),
  fc.tuple(
    fc.constantFrom('Assets', 'Expenses', 'Income', 'Liabilities'),
    fc.stringOf(fc.constantFrom('a', 'b', 'c', 'd'), { minLength: 1, maxLength: 5 })
  ).map(([prefix, suffix]) => `${prefix}:${suffix}`)
);

const postingArb = fc.record({
  account: accountNameArb,
  amount: fc.integer({ min: -1000000, max: 1000000 })
});

// Generate a balanced transaction (postings sum to zero)
const balancedTransactionArb = fc.tuple(
  dateArb,
  fc.string({ minLength: 1, maxLength: 50 }),
  accountNameArb,
  fc.array(postingArb, { minLength: 1, maxLength: 5 })
).map(([date, memo, category, postings]) => {
  // Make postings balance by adjusting the last one
  const sum = postings.reduce((acc, p) => acc + p.amount, 0);
  if (postings.length > 0) {
    postings[postings.length - 1].amount -= sum;
  }
  
  return {
    date,
    memo,
    category,
    postings: postings.length >= 2 ? postings : [
      ...postings,
      { account: 'Assets:Cash', amount: -postings[0].amount }
    ]
  };
});

// Generate a valid expense transaction
const expenseTransactionArb = fc.record({
  date: dateArb,
  memo: fc.string({ minLength: 1, maxLength: 50 }),
  category: fc.constantFrom('Expenses:Food', 'Expenses:Transport', 'Expenses:Shopping'),
  amount: fc.integer({ min: 1, max: 100000 }),
  from: fc.constantFrom('Assets:Cash', 'Assets:Bank')
});

// Generate a valid income transaction
const incomeTransactionArb = fc.record({
  date: dateArb,
  memo: fc.string({ minLength: 1, maxLength: 50 }),
  category: fc.constantFrom('Income:Salary', 'Income:Bonus'),
  amount: fc.integer({ min: 1, max: 1000000 }),
  to: fc.constantFrom('Assets:Cash', 'Assets:Bank')
});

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

// Test suite
export default async function ledgerTests() {
  console.log('\n--- Basic Ledger Operations ---');
  
  runTest('createLedger creates empty ledger', () => {
    const ledger = createLedger();
    if (ledger.transactions.length !== 0) {
      throw new Error('New ledger should have no transactions');
    }
    if (ledger.accounts.size !== 0) {
      throw new Error('New ledger should have no accounts');
    }
  });
  
  runTest('addAccount adds an account', () => {
    let ledger = createLedger();
    const result = addAccount(ledger, 'Assets:Cash', ACCOUNT_TYPES.ASSET);
    if (!result.ok) {
      throw new Error(`Failed to add account: ${result.error}`);
    }
    if (!result.ledger.accounts.has('Assets:Cash')) {
      throw new Error('Account was not added');
    }
  });
  
  runTest('postTransaction rejects unbalanced transaction', () => {
    const ledger = createLedger();
    const result = postTransaction(ledger, {
      date: '2024-01-01',
      memo: 'Test',
      category: 'Expenses:Food',
      postings: [
        { account: 'Expenses:Food', amount: 1000 },
        { account: 'Assets:Cash', amount: -500 }
      ]
    });
    if (result.ok) {
      throw new Error('Should reject unbalanced transaction');
    }
  });
  
  runTest('postTransaction accepts balanced transaction', () => {
    let ledger = createLedger();
    
    // Add initial capital first
    const r1 = postTransaction(ledger, {
      date: '2024-01-01',
      memo: 'Initial capital',
      category: 'Income:Initial',
      postings: [
        { account: 'Assets:Cash', amount: 100000 },
        { account: 'Income:Initial', amount: -100000 }
      ]
    });
    if (!r1.ok) throw new Error('Initial capital failed');
    
    // Now post expense
    const result = postTransaction(r1.ledger, {
      date: '2024-01-01',
      memo: 'Groceries',
      category: 'Expenses:Food',
      postings: [
        { account: 'Expenses:Food', amount: 5000 },
        { account: 'Assets:Cash', amount: -5000 }
      ]
    });
    if (!result.ok) {
      throw new Error(`Should accept balanced transaction: ${result.error}`);
    }
    if (result.ledger.transactions.length !== 2) {
      throw new Error('Transaction was not added');
    }
  });
  
  console.log('\n--- Balance and Trial Balance ---');
  
  runTest('getBalance computes correctly', () => {
    let ledger = createLedger();
    
    // Add initial capital
    const r0 = postTransaction(ledger, {
      date: '2024-01-01',
      memo: 'Initial capital',
      category: 'Income:Initial',
      postings: [
        { account: 'Assets:Cash', amount: 100000 },
        { account: 'Income:Initial', amount: -100000 }
      ]
    });
    if (!r0.ok) throw new Error('Initial capital failed');
    
    const r1 = postTransaction(r0.ledger, {
      date: '2024-01-02',
      memo: 'Groceries',
      category: 'Expenses:Food',
      postings: [
        { account: 'Expenses:Food', amount: 5000 },
        { account: 'Assets:Cash', amount: -5000 }
      ]
    });
    if (!r1.ok) throw new Error('Transaction failed');
    
    const balance = getBalance(r1.ledger, 'Assets:Cash');
    if (balance !== 95000) {
      throw new Error(`Expected 95000, got ${balance}`);
    }
  });
  
  runTest('trialBalance is zero for balanced ledger', () => {
    let ledger = createLedger();
    
    // Add initial capital
    const r0 = postTransaction(ledger, {
      date: '2024-01-01',
      memo: 'Initial capital',
      category: 'Income:Initial',
      postings: [
        { account: 'Assets:Cash', amount: 100000 },
        { account: 'Income:Initial', amount: -100000 }
      ]
    });
    if (!r0.ok) throw new Error('Initial capital failed');
    
    const r1 = postTransaction(r0.ledger, {
      date: '2024-01-02',
      memo: 'Test',
      category: 'Expenses:Food',
      postings: [
        { account: 'Expenses:Food', amount: 1000 },
        { account: 'Assets:Cash', amount: -1000 }
      ]
    });
    if (!r1.ok) throw new Error('Transaction failed');
    
    const tb = trialBalance(r1.ledger);
    if (tb !== 0) {
      throw new Error(`Trial balance should be 0, got ${tb}`);
    }
  });
  
  console.log('\n--- Helper Functions ---');
  
  runTest('expense helper creates valid transaction', () => {
    let ledger = createLedger();
    // Add initial balance
    const r1 = postTransaction(ledger, {
      date: '2024-01-01',
      memo: 'Initial',
      category: 'Income:Salary',
      postings: [
        { account: 'Assets:Cash', amount: 100000 },
        { account: 'Income:Salary', amount: -100000 }
      ]
    });
    if (!r1.ok) throw new Error('Initial transaction failed');
    
    const r2 = expense(r1.ledger, {
      date: '2024-01-02',
      memo: 'Lunch',
      category: 'Expenses:Food',
      amount: 5000,
      from: 'Assets:Cash'
    });
    
    if (!r2.ok) {
      throw new Error(`Expense failed: ${r2.error}`);
    }
    
    const foodBalance = getBalance(r2.ledger, 'Expenses:Food');
    if (foodBalance !== 5000) {
      throw new Error(`Expected expense balance 5000, got ${foodBalance}`);
    }
  });
  
  runTest('income helper creates valid transaction', () => {
    const ledger = createLedger();
    const result = income(ledger, {
      date: '2024-01-01',
      memo: 'Salary',
      category: 'Income:Salary',
      amount: 500000,
      to: 'Assets:Bank'
    });
    
    if (!result.ok) {
      throw new Error(`Income failed: ${result.error}`);
    }
    
    const bankBalance = getBalance(result.ledger, 'Assets:Bank');
    if (bankBalance !== 500000) {
      throw new Error(`Expected bank balance 500000, got ${bankBalance}`);
    }
  });
  
  console.log('\n--- Budget Functions ---');
  
  runTest('setMonthlyBudget and getMonthlyBudget', () => {
    let ledger = createLedger();
    const result = setMonthlyBudget(ledger, '2024-01', 100000, {
      'Expenses:Food': 30000,
      'Expenses:Transport': 20000
    });
    
    if (!result.ok) {
      throw new Error(`Failed to set budget: ${result.error}`);
    }
    
    const budget = getMonthlyBudget(result.ledger, '2024-01');
    if (!budget || budget.total !== 100000) {
      throw new Error('Budget not set correctly');
    }
  });
  
  runTest('spendByCategory computes correctly', () => {
    let ledger = createLedger();
    
    // Add income first
    const r1 = income(ledger, {
      date: '2024-01-01',
      memo: 'Salary',
      category: 'Income:Salary',
      amount: 500000,
      to: 'Assets:Cash'
    });
    if (!r1.ok) throw new Error('Income failed');
    
    // Add expenses
    const r2 = expense(r1.ledger, {
      date: '2024-01-02',
      memo: 'Groceries',
      category: 'Expenses:Food',
      amount: 5000,
      from: 'Assets:Cash'
    });
    if (!r2.ok) throw new Error('Expense 1 failed');
    
    const r3 = expense(r2.ledger, {
      date: '2024-01-03',
      memo: 'Bus',
      category: 'Expenses:Transport',
      amount: 2000,
      from: 'Assets:Cash'
    });
    if (!r3.ok) throw new Error('Expense 2 failed');
    
    const spending = spendByCategory(r3.ledger, '2024-01');
    
    if (spending.get('Expenses:Food') !== 5000) {
      throw new Error('Food spending incorrect');
    }
    if (spending.get('Expenses:Transport') !== 2000) {
      throw new Error('Transport spending incorrect');
    }
  });
  
  runTest('totalSpend sums all categories', () => {
    let ledger = createLedger();
    
    // Add income
    const r1 = income(ledger, {
      date: '2024-01-01',
      memo: 'Salary',
      category: 'Income:Salary',
      amount: 500000,
      to: 'Assets:Cash'
    });
    if (!r1.ok) throw new Error('Income failed');
    
    // Add expenses
    const r2 = expense(r1.ledger, {
      date: '2024-01-02',
      memo: 'Food',
      category: 'Expenses:Food',
      amount: 5000,
      from: 'Assets:Cash'
    });
    if (!r2.ok) throw new Error('Expense failed');
    
    const r3 = expense(r2.ledger, {
      date: '2024-01-03',
      memo: 'Transport',
      category: 'Expenses:Transport',
      amount: 2000,
      from: 'Assets:Cash'
    });
    if (!r3.ok) throw new Error('Expense failed');
    
    const total = totalSpend(r3.ledger, '2024-01');
    if (total !== 7000) {
      throw new Error(`Expected total 7000, got ${total}`);
    }
    
    // Verify spendByCategory sums to totalSpend
    const byCategory = spendByCategory(r3.ledger, '2024-01');
    let sum = 0;
    for (const amount of byCategory.values()) {
      sum += amount;
    }
    if (sum !== total) {
      throw new Error('spendByCategory does not sum to totalSpend');
    }
  });
  
  console.log('\n--- Verification ---');
  
  runTest('verifyLedger accepts valid ledger', () => {
    let ledger = createLedger();
    
    // Add initial capital
    const r0 = postTransaction(ledger, {
      date: '2024-01-01',
      memo: 'Initial capital',
      category: 'Income:Initial',
      postings: [
        { account: 'Assets:Cash', amount: 100000 },
        { account: 'Income:Initial', amount: -100000 }
      ]
    });
    if (!r0.ok) throw new Error('Initial capital failed');
    
    const r1 = postTransaction(r0.ledger, {
      date: '2024-01-02',
      memo: 'Test',
      category: 'Expenses:Food',
      postings: [
        { account: 'Expenses:Food', amount: 1000 },
        { account: 'Assets:Cash', amount: -1000 }
      ]
    });
    if (!r1.ok) throw new Error('Transaction failed');
    
    const verification = verifyLedger(r1.ledger);
    if (!verification.ok) {
      throw new Error(`Verification failed: ${verification.errors.join(', ')}`);
    }
    if (verification.checks === 0) {
      throw new Error('No checks performed');
    }
  });
  
  console.log('\n--- Property-Based Tests ---');
  
  runPropertyTest(
    'Property: Trial balance is always zero after valid transactions',
    fc.property(
      fc.array(balancedTransactionArb, { minLength: 0, maxLength: 20 }),
      (transactions) => {
        let ledger = createLedger();
        
        // Post all transactions
        for (const tx of transactions) {
          const result = postTransaction(ledger, tx);
          if (result.ok) {
            ledger = result.ledger;
          }
        }
        
        // Trial balance must be zero
        const tb = trialBalance(ledger);
        return tb === 0;
      }
    ),
    200
  );
  
  runPropertyTest(
    'Property: Rejected transactions never change the ledger',
    fc.property(
      balancedTransactionArb,
      fc.integer({ min: -100, max: 100 }), // Imbalance amount
      (tx, imbalance) => {
        let ledger = createLedger();
        
        // Post a valid transaction first
        const r1 = postTransaction(ledger, tx);
        if (!r1.ok) return true; // Skip if first transaction invalid
        ledger = r1.ledger;
        
        const beforeCount = ledger.transactions.length;
        
        // Try to post an invalid (unbalanced) transaction
        const invalidTx = {
          ...tx,
          postings: [
            ...tx.postings.slice(0, -1),
            { ...tx.postings[tx.postings.length - 1], amount: tx.postings[tx.postings.length - 1].amount + imbalance }
          ]
        };
        
        const result = postTransaction(ledger, invalidTx);
        
        if (!result.ok) {
          // Ledger should be unchanged (we didn't mutate)
          return ledger.transactions.length === beforeCount;
        }
        
        return true;
      }
    ),
    100
  );
  
  runPropertyTest(
    'Property: Asset accounts cannot go negative (without credit flag)',
    fc.property(
      fc.array(expenseTransactionArb, { minLength: 1, maxLength: 10 }),
      (expenses) => {
        let ledger = createLedger();
        
        // Add an asset account explicitly as non-credit
        const r0 = addAccount(ledger, 'Assets:Cash', ACCOUNT_TYPES.ASSET, { creditAllowed: false });
        if (!r0.ok) return true;
        ledger = r0.ledger;
        
        // Add initial balance of 10000
        const r1 = postTransaction(ledger, {
          date: '2024-01-01',
          memo: 'Initial',
          category: 'Income:Initial',
          postings: [
            { account: 'Assets:Cash', amount: 10000 },
            { account: 'Income:Initial', amount: -10000 }
          ]
        });
        if (!r1.ok) return true;
        ledger = r1.ledger;
        
        // Try to post expenses
        for (const exp of expenses) {
          const result = expense(ledger, { ...exp, from: 'Assets:Cash' });
          if (result.ok) {
            ledger = result.ledger;
            const balance = getBalance(ledger, 'Assets:Cash');
            if (balance < 0) {
              return false; // Asset went negative!
            }
          }
        }
        
        return true;
      }
    ),
    100
  );
  
  runPropertyTest(
    'Property: trial balance is zero and ledger verifies after EVERY posted transaction',
    fc.property(
      fc.array(expenseTransactionArb, { minLength: 1, maxLength: 15 }),
      (txs) => {
        let ledger = createLedger();
        for (const tx of txs) {
          const r = expense(ledger, tx);
          if (!r.ok) continue;
          ledger = r.ledger;
          if (trialBalance(ledger) !== 0) return false;
          const v = verifyLedger(ledger);
          if (!v.ok) return false;
        }
        return true;
      }
    ),
    100
  );

  runPropertyTest(
    'Property: spendByCategory sums to totalSpend',
    fc.property(
      fc.array(expenseTransactionArb, { minLength: 1, maxLength: 20 }),
      (expenses) => {
        let ledger = createLedger();
        
        // Add large initial balance
        const r1 = income(ledger, {
          date: '2024-01-01',
          memo: 'Initial',
          category: 'Income:Initial',
          amount: 10000000,
          to: 'Assets:Cash'
        });
        if (!r1.ok) return true;
        ledger = r1.ledger;
        
        // Filter to January 2024
        const januaryExpenses = expenses.filter(e => e.date.startsWith('2024-01'));
        
        // Post expenses
        for (const exp of januaryExpenses) {
          const result = expense(ledger, { ...exp, from: 'Assets:Cash' });
          if (result.ok) {
            ledger = result.ledger;
          }
        }
        
        // Check that sum of categories equals total
        const byCategory = spendByCategory(ledger, '2024-01');
        const total = totalSpend(ledger, '2024-01');
        
        let sum = 0;
        for (const amount of byCategory.values()) {
          sum += amount;
        }
        
        return sum === total;
      }
    ),
    100
  );
  
  runPropertyTest(
    'Property: postTransaction is deterministic',
    fc.property(
      balancedTransactionArb,
      (tx) => {
        const ledger1 = createLedger();
        const ledger2 = createLedger();
        
        const r1 = postTransaction(ledger1, tx);
        const r2 = postTransaction(ledger2, tx);
        
        // Both should succeed or fail the same way
        if (r1.ok !== r2.ok) return false;
        
        // If both succeeded, resulting ledgers should be equivalent
        if (r1.ok && r2.ok) {
          return r1.ledger.transactions.length === r2.ledger.transactions.length;
        }
        
        return true;
      }
    ),
    100
  );
  
  runPropertyTest(
    'Property: verifyLedger returns ok for any valid ledger',
    fc.property(
      fc.array(balancedTransactionArb, { minLength: 0, maxLength: 15 }),
      (transactions) => {
        let ledger = createLedger();
        
        // Build ledger with valid transactions only
        for (const tx of transactions) {
          const result = postTransaction(ledger, tx);
          if (result.ok) {
            ledger = result.ledger;
          }
        }
        
        // Verify should pass
        const verification = verifyLedger(ledger);
        return verification.ok && verification.checks > 0;
      }
    ),
    100
  );
  
  console.log('\n--- Currency Formatting ---');
  
  runTest('formatCurrency formats correctly', () => {
    const formatted = formatCurrency(123456, 'Rp');
    // Should be "Rp 1.234,56" in Indonesian locale
    if (!formatted.includes('1.234') && !formatted.includes('1,234')) {
      throw new Error(`Unexpected format: ${formatted}`);
    }
  });
  
  runTest('formatCurrency handles negative amounts', () => {
    const formatted = formatCurrency(-50000, 'Rp');
    if (!formatted.startsWith('-')) {
      throw new Error('Negative amount should have minus sign');
    }
  });
  
  return { passed, failed, propertyChecks };
}
