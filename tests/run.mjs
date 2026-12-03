/**
 * Test runner for ledger property-based tests
 */

import { readdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function runTests() {
  const files = await readdir(__dirname);
  const testFiles = files.filter(f => f.endsWith('.test.mjs'));
  
  let totalPassed = 0;
  let totalFailed = 0;
  let totalPropertyChecks = 0;
  
  console.log('Running tests...\n');
  
  for (const file of testFiles) {
    const modulePath = join(__dirname, file);
    const module = await import(modulePath);
    
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Test suite: ${file}`);
    console.log('='.repeat(60));
    
    if (typeof module.default === 'function') {
      const result = await module.default();
      totalPassed += result.passed;
      totalFailed += result.failed;
      totalPropertyChecks += result.propertyChecks || 0;
    }
  }
  
  console.log(`\n${'='.repeat(60)}`);
  console.log('Test Summary');
  console.log('='.repeat(60));
  console.log(`Total passed: ${totalPassed}`);
  console.log(`Total failed: ${totalFailed}`);
  console.log(`Property checks: ${totalPropertyChecks}`);
  console.log('='.repeat(60));
  
  if (totalFailed > 0) {
    console.error('\n❌ Tests failed');
    process.exit(1);
  } else {
    console.log('\n✅ All tests passed');
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
