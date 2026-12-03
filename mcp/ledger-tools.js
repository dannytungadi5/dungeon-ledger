// ledger-tools — dependency-free stdio MCP server for Dungeon Ledger.
// Tool: validate_ledger — runs the same double-entry integrity checks the app
// runs in the browser (verifyLedger), plus trial balance and CSV export
// invariants, over a built-in ledger (demo or doomed) or a posted transaction
// list. Wire it in Kiro via .kiro/settings/mcp.json.

import { createLedger, expense, income, verifyLedger, trialBalance } from "../public/js/ledger.js";
import { buildDemoState, buildDoomedDemo } from "../public/js/demo.js";
import { toCsv } from "../public/js/csv.js";

function buildCustomLedger(transactions) {
  let ledger = createLedger();
  const failures = [];
  for (const tx of transactions) {
    let r;
    if (tx.type === "income") {
      r = income(ledger, {
        date: tx.date, memo: tx.memo,
        category: tx.category.startsWith("Income:") ? tx.category : `Income:${tx.category}`,
        amount: Math.round(tx.amount * 100), to: tx.account,
      });
    } else {
      r = expense(ledger, {
        date: tx.date, memo: tx.memo, category: tx.category,
        amount: Math.round(tx.amount * 100), from: tx.account,
      });
    }
    if (r.ok) ledger = r.ledger;
    else failures.push({ memo: tx.memo, error: r.error });
  }
  return { ledger, failures };
}

function validate(ledger, label) {
  const v = verifyLedger(ledger);
  const tb = trialBalance(ledger);
  const csv = toCsv(ledger);
  const rows = csv.trimEnd().split("\n").slice(1); // minus header
  let csvSum = 0;
  for (const line of rows) {
    const cols = line.split(",");
    csvSum += Number(cols[cols.length - 1]);
  }
  return {
    source: label,
    ok: v.ok && tb === 0 && csvSum === 0 && csv.endsWith("\n"),
    integrityChecks: v.checks,
    errors: v.errors,
    trialBalance: tb,
    csvExport: {
      dataRows: rows.length,
      signedAmountSum: csvSum,
      endsWithTrailingNewline: csv.endsWith("\n"),
    },
  };
}

const TOOLS = [
  {
    name: "validate_ledger",
    description:
      "Validate double-entry invariants of a Dungeon Ledger state: balanced postings, valid accounts, zero trial balance, and CSV export invariants (signed amounts sum to exactly 0, single trailing newline). " +
      "Pass source 'demo' (November victory run), 'doomed' (permadeath run), or 'custom' with a transactions array [{type, date, memo, category, amount (whole rupiah), account}].",
    inputSchema: {
      type: "object",
      properties: {
        source: { type: "string", enum: ["demo", "doomed", "custom"] },
        transactions: { type: "array", items: { type: "object" } },
      },
      required: ["source"],
    },
  },
];

function callTool(name, args) {
  if (name !== "validate_ledger") return { error: `unknown tool '${name}'` };
  if (args.source === "demo") {
    const { ledger, month } = buildDemoState();
    return validate(ledger, `demo (${month})`);
  }
  if (args.source === "doomed") {
    const { ledger, month } = buildDoomedDemo();
    return validate(ledger, `doomed (${month})`);
  }
  if (args.source === "custom") {
    if (!Array.isArray(args.transactions)) return { error: "transactions array required for source 'custom'" };
    const { ledger, failures } = buildCustomLedger(args.transactions);
    return { ...validate(ledger, "custom"), rejectedPostings: failures };
  }
  return { error: `unknown source '${args.source}'` };
}

// --- minimal stdio JSON-RPC (MCP) ---
let buf = "";
process.stdin.on("data", (chunk) => {
  buf += chunk;
  let idx;
  while ((idx = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (line) handle(line);
  }
});

function respond(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
}

function handle(line) {
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  const { id, method, params } = msg;
  if (method === "initialize") {
    respond(id, {
      protocolVersion: "2024-11-05",
      serverInfo: { name: "ledger-tools", version: "1.0.0" },
      capabilities: { tools: {} },
    });
  } else if (method === "notifications/initialized") {
    // nothing
  } else if (method === "tools/list") {
    respond(id, { tools: TOOLS });
  } else if (method === "tools/call") {
    const out = callTool(params.name, params.arguments || {});
    respond(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
  } else if (id != null) {
    respond(id, { error: `unsupported method ${method}` });
  }
}
