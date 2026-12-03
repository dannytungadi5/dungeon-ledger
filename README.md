# Dungeon Ledger

A real double-entry accounting ledger disguised as a roguelike dungeon crawler. Each month is a dungeon run, every transaction is a room, and every expense spawns a monster. Your HP is your remaining budget—overspend and face permadeath.

**Kiroween 2026 Hackathon Entry** (Category: Frankenstein)

## Features

- **Real Double-Entry Accounting**: Valid ledger with assets, expenses, and income
- **Dungeon Interface**: Navigate your finances as a dungeon where expenses are monsters
- **Budget as Health**: HP scales with budget remaining—stay under budget to survive
- **Peaceful Mode**: Disable permadeath for daily ledger use
- **CSV Export/Import**: Standard accounting data format
- **Zero Build**: Static site with plain ES modules, no bundler, runs offline

## Tech Stack

- Plain HTML/CSS/JavaScript (ES modules)
- localStorage for persistence
- No backend, no build step, no dependencies in production
- Property-based tests with fast-check (dev only)

## Running

Serve the `public/` directory with any static server:

```bash
# Python
python -m http.server 8000 --directory public

# Node
npx serve public

# Or open public/index.html directly in a browser
```

## Testing

```bash
node tests/run.mjs
```

Tests are property-based using fast-check, covering ledger validation, balance computation, and deterministic dungeon generation.

## MCP Server

`mcp/ledger-tools.js` is a dependency-free stdio MCP server exposing one tool:

- `validate_ledger` — runs the same double-entry integrity checks the app runs in the browser (verifyLedger), plus trial-balance-zero and CSV export invariants (signed amounts sum to exactly 0, single trailing newline). Sources: `demo` (November victory run), `doomed` (permadeath run), or `custom` with a transactions array.

Kiro wires it via `.kiro/settings/mcp.json`. Try it by hand:

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"initialize"}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"validate_ledger","arguments":{"source":"demo"}}}' | node mcp/ledger-tools.js
```

## Project Structure

```
.kiro/
  steering/        - Core rules (accounting, game, tech)
  specs/           - Feature specs with requirements, design, tasks
  hooks/           - Test automation triggers
public/
  js/
    ledger.js      - Pure ledger logic
    dungeon.js     - Pure game logic
    storage.js     - localStorage persistence
    csv.js         - CSV export/import
    demo.js        - Seeded demo data
    app.js         - Application state
    ui/            - UI components
tests/
  run.mjs          - Test runner
```

## License

MIT
