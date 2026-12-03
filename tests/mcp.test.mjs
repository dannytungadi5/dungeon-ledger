/**
 * MCP server tests: ledger-tools responds to initialize/tools/list/tools/call
 * and validate_ledger reports the demo ledger as valid.
 */

import { spawn } from 'child_process';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

let passed = 0;
let failed = 0;
const propertyChecks = 0;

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

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log(`✓ ${name}`);
    passed++;
  } catch (error) {
    console.error(`✗ ${name}`);
    console.error(`  ${error.message}`);
    failed++;
  }
}

function mcpRoundTrip(lines) {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [join(root, 'mcp/ledger-tools.js')], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', d => { out += d; });
    child.on('error', reject);
    child.stdin.write(lines.join('\n') + '\n');
    child.stdin.end();
    child.on('close', () => {
      const msgs = out.trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
      resolve(msgs);
    });
    setTimeout(() => { child.kill(); reject(new Error('MCP server timed out')); }, 8000);
  });
}

export default async function mcpTests() {
  console.log('\n--- MCP ledger-tools ---');

  await runAsyncTest('initialize + tools/list exposes validate_ledger', async () => {
    const msgs = await mcpRoundTrip([
      '{"jsonrpc":"2.0","id":1,"method":"initialize"}',
      '{"jsonrpc":"2.0","method":"notifications/initialized"}',
      '{"jsonrpc":"2.0","id":2,"method":"tools/list"}',
    ]);
    const list = msgs.find(m => m.id === 2);
    if (!list) throw new Error('no tools/list response');
    const names = list.result.tools.map(t => t.name);
    if (!names.includes('validate_ledger')) throw new Error('validate_ledger not listed');
  });

  await runAsyncTest('validate_ledger demo: ok, trial balance 0, CSV sum 0, trailing newline', async () => {
    const msgs = await mcpRoundTrip([
      '{"jsonrpc":"2.0","id":1,"method":"initialize"}',
      '{"jsonrpc":"2.0","method":"notifications/initialized"}',
      '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"validate_ledger","arguments":{"source":"demo"}}}',
    ]);
    const call = msgs.find(m => m.id === 3);
    const out = JSON.parse(call.result.content[0].text);
    if (out.ok !== true) throw new Error('demo ledger not ok: ' + JSON.stringify(out.errors));
    if (out.trialBalance !== 0) throw new Error('trial balance not 0');
    if (out.csvExport.signedAmountSum !== 0) throw new Error('CSV sum not 0');
    if (out.csvExport.endsWithTrailingNewline !== true) throw new Error('CSV missing trailing newline');
  });

  return { passed, failed, propertyChecks };
}
