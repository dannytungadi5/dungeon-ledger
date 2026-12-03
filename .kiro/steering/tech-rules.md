# Technical Rules

## Zero-Build Static Site

Serve from `public/` directory. Plain ES modules, no bundler, no build step, no backend.

No network calls (all data in localStorage).

## Module Layout

```
public/
  index.html
  js/
    ledger.js       - pure ledger logic (transactions, balances, validation)
    dungeon.js      - pure game logic (room generation, HP calc, monster mapping)
    storage.js      - localStorage persistence
    csv.js          - CSV export/import
    demo.js         - seeded demo month generator
    app.js          - application state and coordination
    ui/
      ledger-view.js
      dungeon-view.js
      settings.js
```

## Pure Logic Modules

`ledger.js` and `dungeon.js` must be pure: no DOM access at import time.

Must be importable by Node for property-based testing with fast-check.

Export only functions and constants. No side effects on import.

## Test Execution

Tests run via `node tests/run.mjs`.

Test runner imports pure modules directly, runs property-based tests with fast-check.

Example: `import { validateTransaction } from '../public/js/ledger.js'`

## Money Format

Store as integer cents internally.

Display formatter: `formatCurrency(cents, currency = 'Rp')`

## Data Storage

localStorage key: `dungeon-ledger`

Value: JSON object with `{ transactions: [], settings: {} }`

## Settings Schema

```json
{
  "currency": "Rp",
  "peacefulMode": false,
  "difficulty": "normal"
}
```

## Browser Target

Modern ES2020+ features allowed (modules, optional chaining, nullish coalescing).

No polyfills—target browsers with native module support.

## License

MIT
