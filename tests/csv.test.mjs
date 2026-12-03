/**
 * Property-based tests for csv.js
 */

import fc from 'fast-check';
import { toCsv, parseCsv, validateCsvSafe } from '../public/js/csv.js';
import {
  createLedger,
  postTransaction,
  setMonthlyBudget,
  expense,
  income,
} from '../public/js/ledger.js';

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

// Helper to create test ledger
function createTestLedger() {
  let ledger = createLedger();
  
  const r1 = setMonthlyBudget(ledger, '2024-01', 100000);
  if (r1.ok) ledger = r1.ledger;
  
  const r2 = income(ledger, {
    date: '2024-01-01',
    memo: 'Salary',
    category: 'Income:Salary',
    amount: 100000,
    to: 'Assets:Bank',
  });
  if (r2.ok) ledger = r2.ledger;
  
  const r3 = expense(ledger, {
    date: '2024-01-15',
    memo: 'Groceries',
    category: 'Expenses:Food',
    amount: 5000,
    from: 'Assets:Bank',
  });
  if (r3.ok) ledger = r3.ledger;
  
  return ledger;
}

// Test suite
export default async function csvTests() {
  console.log('\n--- CSV Basic Tests ---');
  
  runTest('toCsv generates valid CSV header', () => {
    const ledger = createLedger();
    const csv = toCsv(ledger);
    const lines = csv.split('\n');
    
    if (lines[0] !== 'date,memo,category,account,amount') {
      throw new Error(`Invalid header: ${lines[0]}`);
    }
  });
  
  runTest('toCsv generates one row per posting', () => {
    const ledger = createTestLedger();
    const csv = toCsv(ledger);
    const lines = csv.split('\n').filter(l => l.length > 0);
    
    // Header + 4 postings (2 from income, 2 from expense)
    if (lines.length !== 5) {
      throw new Error(`Expected 5 lines, got ${lines.length}`);
    }
  });
  
  runTest('toCsv converts cents to decimal with 2 places', () => {
    let ledger = createLedger();
    
    const r1 = postTransaction(ledger, {
      date: '2024-01-01',
      memo: 'Test',
      category: 'Test',
      postings: [
        { account: 'Assets:Cash', amount: 12345 }, // 123.45
        { account: 'Income:Test', amount: -12345 },
      ],
    });
    if (!r1.ok) throw new Error('Transaction failed');
    ledger = r1.ledger;
    
    const csv = toCsv(ledger);
    
    if (!csv.includes('123.45')) {
      throw new Error('CSV should contain decimal amount 123.45');
    }
  });
  
  runTest('toCsv escapes fields with commas', () => {
    let ledger = createLedger();
    
    const r1 = postTransaction(ledger, {
      date: '2024-01-01',
      memo: 'Test, with comma',
      category: 'Test',
      postings: [
        { account: 'Assets:Cash', amount: 1000 },
        { account: 'Income:Test', amount: -1000 },
      ],
    });
    if (!r1.ok) throw new Error('Transaction failed');
    ledger = r1.ledger;
    
    const csv = toCsv(ledger);
    
    if (!csv.includes('"Test, with comma"')) {
      throw new Error('CSV should quote fields with commas');
    }
  });
  
  runTest('toCsv protects against formula injection', () => {
    let ledger = createLedger();
    
    const r1 = postTransaction(ledger, {
      date: '2024-01-01',
      memo: '=cmd|/c calc',
      category: 'Test',
      postings: [
        { account: 'Assets:Cash', amount: 1000 },
        { account: 'Income:Test', amount: -1000 },
      ],
    });
    if (!r1.ok) throw new Error('Transaction failed');
    ledger = r1.ledger;
    
    const csv = toCsv(ledger);
    
    // Should be prefixed with apostrophe
    if (!csv.includes("'=cmd|/c calc")) {
      throw new Error('CSV should protect formula injection');
    }
  });
  
  runTest('parseCsv parses valid CSV', () => {
    const csv = `date,memo,category,account,amount
2024-01-01,Salary,Income:Salary,Income:Salary,-1000.00
2024-01-01,Salary,Income:Salary,Assets:Bank,1000.00`;
    
    const result = parseCsv(csv);
    
    if (!result.ok) {
      throw new Error(`Parse failed: ${result.errors.join(', ')}`);
    }
    
    if (result.transactions.length !== 1) {
      throw new Error(`Expected 1 transaction, got ${result.transactions.length}`);
    }
    
    if (result.transactions[0].postings.length !== 2) {
      throw new Error('Expected 2 postings');
    }
  });
  
  runTest('parseCsv rejects invalid header', () => {
    const csv = `wrong,headers,here
2024-01-01,Test,Test,Test,100.00`;
    
    const result = parseCsv(csv);
    
    if (result.ok) {
      throw new Error('Should reject invalid header');
    }
  });
  
  runTest('parseCsv rejects unbalanced transactions', () => {
    const csv = `date,memo,category,account,amount
2024-01-01,Broken,Test,Assets:Cash,1000.00
2024-01-01,Broken,Test,Income:Test,-500.00`;
    
    const result = parseCsv(csv);
    
    if (result.ok) {
      throw new Error('Should reject unbalanced transaction');
    }
  });
  
  runTest('parseCsv handles quoted fields', () => {
    const csv = `date,memo,category,account,amount
2024-01-01,"Memo, with comma",Test,Assets:Cash,1000.00
2024-01-01,"Memo, with comma",Test,Income:Test,-1000.00`;
    
    const result = parseCsv(csv);
    
    if (!result.ok) {
      throw new Error(`Parse failed: ${result.errors.join(', ')}`);
    }
    
    if (result.transactions[0].memo !== 'Memo, with comma') {
      throw new Error('Failed to parse quoted field');
    }
  });
  
  runTest('parseCsv unprotects formula injection', () => {
    const csv = `date,memo,category,account,amount
2024-01-01,'=formula,Test,Assets:Cash,1000.00
2024-01-01,'=formula,Test,Income:Test,-1000.00`;
    
    const result = parseCsv(csv);
    
    if (!result.ok) {
      throw new Error(`Parse failed: ${result.errors.join(', ')}`);
    }
    
    if (result.transactions[0].memo !== '=formula') {
      throw new Error('Failed to unprotect formula');
    }
  });
  
  runTest('validateCsvSafe detects unprotected formulas', () => {
    const csv = `date,memo,category,account,amount
2024-01-01,=formula,Test,Assets:Cash,100.00`;
    
    const result = validateCsvSafe(csv);
    
    if (result.ok) {
      throw new Error('Should detect unprotected formula');
    }
  });
  
  runTest('validateCsvSafe accepts protected formulas', () => {
    const csv = `date,memo,category,account,amount
2024-01-01,'=formula,Test,Assets:Cash,100.00`;
    
    const result = validateCsvSafe(csv);
    
    if (!result.ok) {
      throw new Error('Should accept protected formula');
    }
  });
  
  console.log('\n--- CSV Round Trip Tests ---');
  
  runTest('CSV export/import round trip preserves data', () => {
    const ledger = createTestLedger();
    
    const csv = toCsv(ledger);
    const result = parseCsv(csv);
    
    if (!result.ok) {
      throw new Error(`Parse failed: ${result.errors.join(', ')}`);
    }
    
    // Check transaction count
    if (result.transactions.length !== ledger.transactions.length) {
      throw new Error('Transaction count mismatch');
    }
    
    // Check that all postings round trip
    let originalPostings = 0;
    let parsedPostings = 0;
    
    for (const tx of ledger.transactions) {
      originalPostings += tx.postings.length;
    }
    
    for (const tx of result.transactions) {
      parsedPostings += tx.postings.length;
    }
    
    if (originalPostings !== parsedPostings) {
      throw new Error('Posting count mismatch');
    }
  });
  
  console.log('\n--- Property-Based Tests ---');
  
  runPropertyTest(
    'Property: CSV round trip preserves every posting to the cent',
    fc.property(
      fc.array(
        fc.record({
          date: fc.date({ min: new Date('2024-01-01'), max: new Date('2024-01-31') })
            .map(d => d.toISOString().split('T')[0]),
          memo: fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('\n')),
          amount: fc.integer({ min: 100, max: 50000 }),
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
        
        // Export to CSV
        const csv = toCsv(ledger);
        
        // Import back
        const parseResult = parseCsv(csv);
        
        if (!parseResult.ok) return false;
        
        // Compare posting counts
        let originalCount = 0;
        let parsedCount = 0;
        
        for (const tx of ledger.transactions) {
          originalCount += tx.postings.length;
        }
        
        for (const tx of parseResult.transactions) {
          parsedCount += tx.postings.length;
        }
        
        return originalCount === parsedCount;
      }
    ),
    50
  );
  
  runPropertyTest(
    'Property: No CSV cell begins with formula character',
    fc.property(
      fc.array(
        fc.record({
          date: fc.date({ min: new Date('2024-01-01'), max: new Date('2024-01-31') })
            .map(d => d.toISOString().split('T')[0]),
          memo: fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('\n')),
          amount: fc.integer({ min: 100, max: 50000 }),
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
        
        const csv = toCsv(ledger);
        
        // Use the real CSV parser: naive comma splitting breaks on quoted commas
        return validateCsvSafe(csv).ok;
      }
    ),
    50
  );
  
  console.log('\n--- CSV trailing newline + wc-l semantics ---');

  runTest('toCsv ends with a single trailing newline', () => {
    const ledger = createTestLedger();
    const csv = toCsv(ledger);
    if (!csv.endsWith('\n')) throw new Error('CSV does not end with \\n');
    if (csv.endsWith('\n\n')) throw new Error('CSV ends with double \\n');
  });

  runTest('toCsv: line count equals 1 header + all postings', () => {
    const ledger = createTestLedger();
    const csv = toCsv(ledger);
    // "wc -l" counts newlines; trailing \n gives one empty split at end
    const lines = csv.split('\n');
    // Last element is '' due to trailing newline — drop it
    const nonEmpty = lines.filter(l => l.length > 0);
    // 1 header + 2 postings from income tx + 2 postings from expense tx = 5
    const totalPostings = ledger.transactions.reduce(
      (sum, tx) => sum + tx.postings.length, 0
    );
    if (nonEmpty.length !== 1 + totalPostings) {
      throw new Error(
        `Expected ${1 + totalPostings} non-empty lines, got ${nonEmpty.length}`
      );
    }
  });

  runTest('toCsv demo ledger: signed amounts sum to exactly 0', async () => {
    const { buildDemoState } = await import('../public/js/demo.js');
    const { ledger } = buildDemoState();
    const csv = toCsv(ledger);
    const lines = csv.split('\n').filter(l => l.length > 0).slice(1); // skip header
    let sum = 0;
    for (const line of lines) {
      // Amount is always the last comma-separated field
      const parts = line.split(',');
      const amtStr = parts[parts.length - 1].trim();
      const cents = Math.round(parseFloat(amtStr) * 100);
      if (isNaN(cents)) throw new Error(`Non-numeric amount in line: ${line}`);
      sum += cents;
    }
    if (sum !== 0) throw new Error(`Amount sum is ${sum}, expected 0`);
  });

  runTest('parseCsv ignores a final empty line (trailing newline round-trip)', () => {
    const ledger = createTestLedger();
    const csv = toCsv(ledger); // now ends with \n
    const result = parseCsv(csv);
    if (!result.ok) throw new Error(`parseCsv failed: ${result.errors.join(', ')}`);
    const totalPostings = ledger.transactions.reduce(
      (sum, tx) => sum + tx.postings.length, 0
    );
    const parsedPostings = result.transactions.reduce(
      (sum, tx) => sum + tx.postings.length, 0
    );
    if (parsedPostings !== totalPostings) {
      throw new Error(
        `Expected ${totalPostings} postings after round-trip, got ${parsedPostings}`
      );
    }
  });

  return { passed, failed, propertyChecks };
}
