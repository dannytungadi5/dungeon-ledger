/**
 * CSV - Import/Export transactions as CSV
 * No DOM dependencies
 */

/**
 * Escape a CSV field (handle quotes and commas)
 */
function escapeCsvField(value) {
  const str = String(value);
  
  // Check if field needs escaping
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    // Escape double quotes by doubling them
    return `"${str.replace(/"/g, '""')}"`;
  }
  
  return str;
}

/**
 * Protect against formula injection
 * Prefix cells whose trimmed content starts with = + - @ with an apostrophe.
 * Applied to the final display value, before CSV-escaping.
 */
function protectFormulaInjection(value) {
  const str = String(value);
  const trimmed = str.trim();
  
  if (trimmed.length > 0) {
    const firstChar = trimmed.charAt(0);
    if (firstChar === '=' || firstChar === '+' || firstChar === '-' || firstChar === '@') {
      // Prefix the trimmed value so the apostrophe lands at column 0
      return "'" + trimmed;
    }
  }
  return str;
}

/**
 * Convert cents to decimal string with exactly 2 decimal places
 */
function centsToDecimal(cents) {
  const major = cents / 100;
  return major.toFixed(2);
}

/**
 * Convert decimal string to cents
 */
function decimalToCents(decimal) {
  const num = parseFloat(decimal);
  if (isNaN(num)) {
    throw new Error(`Invalid decimal: ${decimal}`);
  }
  return Math.round(num * 100);
}

/**
 * Export ledger transactions to CSV
 * One row per posting, with header
 */
export function toCsv(ledger) {
  const lines = [];
  
  // Header
  lines.push('date,memo,category,account,amount');
  
  // Sort transactions by date
  const sorted = [...ledger.transactions].sort((a, b) => a.date.localeCompare(b.date));
  
  for (const transaction of sorted) {
    const date = transaction.date;
    const memo = transaction.memo || '';
    const category = transaction.category || '';
    
    for (const posting of transaction.postings) {
      const account = posting.account;
      const amount = centsToDecimal(posting.amount);
      
      // Protect and escape each field
      const row = [
        escapeCsvField(protectFormulaInjection(date)),
        escapeCsvField(protectFormulaInjection(memo)),
        escapeCsvField(protectFormulaInjection(category)),
        escapeCsvField(protectFormulaInjection(account)),
        escapeCsvField(amount) // Numbers don't need formula protection
      ];
      
      lines.push(row.join(','));
    }
  }
  
  return lines.join('\n') + '\n';
}

/**
 * Parse a CSV line respecting quoted fields
 */
function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = i + 1 < line.length ? line[i + 1] : null;
    
    if (char === '"' && inQuotes && nextChar === '"') {
      // Escaped quote
      current += '"';
      i++; // Skip next quote
    } else if (char === '"') {
      // Toggle quote mode
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      // Field separator
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  
  // Add last field
  fields.push(current);
  
  return fields;
}

/**
 * Remove formula injection protection (leading apostrophe)
 */
function unprotectFormulaInjection(value) {
  if (value.length > 1 && value.charAt(0) === "'") {
    const rest = value.substring(1);
    const trimmed = rest.trim();
    if (trimmed.length > 0) {
      const secondChar = trimmed.charAt(0);
      if (secondChar === '=' || secondChar === '+' || secondChar === '-' || secondChar === '@') {
        return rest;
      }
    }
  }
  return value;
}

/**
 * Parse CSV string and reconstruct transactions
 * Returns { ok: true, transactions } or { ok: false, errors }
 */
export function parseCsv(csvString) {
  const errors = [];
  const transactions = new Map(); // Key: date + memo, Value: { transaction, postings }
  
  try {
    const lines = csvString.split(/\r?\n/).filter(line => line.trim().length > 0);
    
    if (lines.length === 0) {
      return { ok: false, errors: ['CSV is empty'] };
    }
    
    // Parse header
    const header = parseCsvLine(lines[0]);
    const expectedHeader = ['date', 'memo', 'category', 'account', 'amount'];
    
    // Check header (case-insensitive)
    const headerLower = header.map(h => h.toLowerCase().trim());
    for (let i = 0; i < expectedHeader.length; i++) {
      if (headerLower[i] !== expectedHeader[i]) {
        return { 
          ok: false, 
          errors: [`Invalid header at column ${i + 1}: expected "${expectedHeader[i]}", got "${header[i]}"`] 
        };
      }
    }
    
    // Parse data rows
    for (let lineNum = 1; lineNum < lines.length; lineNum++) {
      const line = lines[lineNum];
      const fields = parseCsvLine(line);
      
      if (fields.length !== 5) {
        errors.push(`Line ${lineNum + 1}: expected 5 fields, got ${fields.length}`);
        continue;
      }
      
      const [date, memo, category, account, amountStr] = fields.map(f => unprotectFormulaInjection(f.trim()));
      
      // Validate date format
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        errors.push(`Line ${lineNum + 1}: invalid date format "${date}"`);
        continue;
      }
      
      // Parse amount
      let amount;
      try {
        amount = decimalToCents(amountStr);
      } catch (e) {
        errors.push(`Line ${lineNum + 1}: invalid amount "${amountStr}"`);
        continue;
      }
      
      // Group postings by date + memo
      const key = `${date}|${memo}`;
      
      if (!transactions.has(key)) {
        transactions.set(key, {
          date,
          memo,
          category,
          postings: []
        });
      }
      
      transactions.get(key).postings.push({ account, amount });
    }
    
    // Convert to array and validate each transaction
    const result = [];
    
    for (const [key, tx] of transactions) {
      // Check that postings balance
      const sum = tx.postings.reduce((acc, p) => acc + p.amount, 0);
      if (sum !== 0) {
        errors.push(`Transaction "${tx.memo}" on ${tx.date} does not balance (sum: ${sum})`);
        continue;
      }
      
      result.push(tx);
    }
    
    // Sort by date
    result.sort((a, b) => a.date.localeCompare(b.date));
    
    if (errors.length > 0) {
      return { ok: false, errors, transactions: result };
    }
    
    return { ok: true, transactions: result };
  } catch (error) {
    return { ok: false, errors: [`Parse error: ${error.message}`] };
  }
}

/**
 * Validate that no CSV cell starts with formula characters
 */
export function validateCsvSafe(csvString) {
  const lines = csvString.split(/\r?\n/);
  
  for (let i = 0; i < lines.length; i++) {
    const fields = parseCsvLine(lines[i]);
    
    for (let j = 0; j < fields.length; j++) {
      const field = fields[j];
      
      // Plain signed decimal amounts (e.g. -12.50) are numbers, not formulas
      if (/^-?\d+\.\d{2}$/.test(field)) {
        continue;
      }

      // Skip if protected
      if (field.length > 0 && field.charAt(0) === "'") {
        continue;
      }
      
      // Check for dangerous characters
      if (field.length > 0) {
        const firstChar = field.charAt(0);
        if (firstChar === '=' || firstChar === '+' || firstChar === '-' || firstChar === '@') {
          return { 
            ok: false, 
            line: i + 1, 
            column: j + 1, 
            value: field 
          };
        }
      }
    }
  }
  
  return { ok: true };
}
