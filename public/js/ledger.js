/**
 * Ledger Core - Pure double-entry accounting logic
 * No DOM access, Node-importable for testing
 */

// Account type classification
const ACCOUNT_TYPES = {
  ASSET: 'asset',
  EXPENSE: 'expense',
  INCOME: 'income',
  LIABILITY: 'liability'
};

/**
 * Infer account type from account name
 * Convention: "AccountType:SubAccount:..."
 */
function getAccountType(accountName) {
  const prefix = accountName.split(':')[0].toLowerCase();
  
  if (prefix === 'assets') return ACCOUNT_TYPES.ASSET;
  if (prefix === 'expenses') return ACCOUNT_TYPES.EXPENSE;
  if (prefix === 'income') return ACCOUNT_TYPES.INCOME;
  if (prefix === 'liabilities') return ACCOUNT_TYPES.LIABILITY;
  
  // Default to expense for backward compatibility
  return ACCOUNT_TYPES.EXPENSE;
}

/**
 * Create an empty ledger
 */
export function createLedger() {
  return {
    transactions: [],
    accounts: new Map(), // accountName -> { type, creditAllowed }
    monthlyBudgets: new Map() // "YYYY-MM" -> { total, byCategory: Map }
  };
}

/**
 * Add an account to the ledger
 */
export function addAccount(ledger, accountName, type, options = {}) {
  const { creditAllowed = false } = options;
  
  if (!accountName || typeof accountName !== 'string') {
    return { ok: false, error: 'Account name must be a non-empty string' };
  }
  
  if (!Object.values(ACCOUNT_TYPES).includes(type)) {
    return { ok: false, error: `Invalid account type: ${type}` };
  }
  
  const newLedger = {
    ...ledger,
    accounts: new Map(ledger.accounts)
  };
  
  newLedger.accounts.set(accountName, { type, creditAllowed });
  
  return { ok: true, ledger: newLedger };
}

/**
 * Validate a transaction
 */
function validateTransaction(transaction) {
  if (!transaction) {
    return { valid: false, error: 'Transaction is required' };
  }
  
  if (!transaction.date || !/^\d{4}-\d{2}-\d{2}$/.test(transaction.date)) {
    return { valid: false, error: 'Valid date (YYYY-MM-DD) is required' };
  }
  
  if (!transaction.memo || typeof transaction.memo !== 'string') {
    return { valid: false, error: 'Memo is required' };
  }
  
  if (!Array.isArray(transaction.postings) || transaction.postings.length < 2) {
    return { valid: false, error: 'At least two postings are required' };
  }
  
  // Validate each posting
  for (const posting of transaction.postings) {
    if (!posting.account || typeof posting.account !== 'string') {
      return { valid: false, error: 'Each posting must have an account name' };
    }
    
    if (typeof posting.amount !== 'number' || !Number.isInteger(posting.amount)) {
      return { valid: false, error: 'Each posting amount must be a whole number of rupiah' };
    }
  }
  
  // Check that postings sum to zero
  const sum = transaction.postings.reduce((acc, p) => acc + p.amount, 0);
  if (sum !== 0) {
    return { valid: false, error: `Postings must sum to zero (got ${sum})` };
  }
  
  return { valid: true };
}

/**
 * Get the balance of an account up to a certain transaction index
 */
export function getBalance(ledger, accountName, upToIndex = null) {
  const transactions = upToIndex === null 
    ? ledger.transactions 
    : ledger.transactions.slice(0, upToIndex + 1);
  
  return transactions.reduce((balance, transaction) => {
    const postingsForAccount = transaction.postings.filter(p => p.account === accountName);
    return balance + postingsForAccount.reduce((sum, p) => sum + p.amount, 0);
  }, 0);
}

/**
 * Check if a transaction would violate balance constraints
 */
function checkBalanceConstraints(ledger, transaction) {
  // Build a map of balance changes
  const balanceChanges = new Map();
  
  for (const posting of transaction.postings) {
    const current = balanceChanges.get(posting.account) || 0;
    balanceChanges.set(posting.account, current + posting.amount);
  }
  
  // Check each affected account
  for (const [accountName, change] of balanceChanges) {
    const currentBalance = getBalance(ledger, accountName);
    const newBalance = currentBalance + change;
    
    // Get account metadata or infer type
    let accountInfo = ledger.accounts.get(accountName);
    if (!accountInfo) {
      // Auto-register account based on name
      const type = getAccountType(accountName);
      accountInfo = { type, creditAllowed: false };
    }
    
    // Asset accounts cannot go negative unless creditAllowed
    if (accountInfo.type === ACCOUNT_TYPES.ASSET && !accountInfo.creditAllowed && newBalance < 0) {
      return { 
        ok: false, 
        error: `Transaction would make asset account "${accountName}" negative (${formatCurrencyWhole(newBalance)})` 
      };
    }
  }
  
  return { ok: true };
}

/**
 * Post a transaction to the ledger
 * Returns {ok: true, ledger: newLedger} or {ok: false, error: string}
 */
export function postTransaction(ledger, transaction) {
  // Validate transaction structure
  const validation = validateTransaction(transaction);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }
  
  // Check balance constraints
  const constraintCheck = checkBalanceConstraints(ledger, transaction);
  if (!constraintCheck.ok) {
    return { ok: false, error: constraintCheck.error };
  }
  
  // Create new ledger with transaction added
  const newLedger = {
    ...ledger,
    transactions: [...ledger.transactions, transaction],
    accounts: new Map(ledger.accounts),
    monthlyBudgets: new Map(ledger.monthlyBudgets)
  };
  
  // Auto-register any new accounts
  for (const posting of transaction.postings) {
    if (!newLedger.accounts.has(posting.account)) {
      const type = getAccountType(posting.account);
      newLedger.accounts.set(posting.account, { type, creditAllowed: false });
    }
  }
  
  return { ok: true, ledger: newLedger };
}

/**
 * Trial balance - sum of all account balances (should always be 0)
 */
export function trialBalance(ledger) {
  const accounts = listAccounts(ledger);
  const allAccounts = [...accounts.assets, ...accounts.expenses, ...accounts.income, ...accounts.liabilities];
  
  return allAccounts.reduce((sum, account) => {
    return sum + getBalance(ledger, account);
  }, 0);
}

/**
 * List all accounts grouped by type
 */
export function listAccounts(ledger) {
  const accountNames = new Set();
  
  // Collect from transactions
  for (const transaction of ledger.transactions) {
    for (const posting of transaction.postings) {
      accountNames.add(posting.account);
    }
  }
  
  // Collect from registered accounts
  for (const accountName of ledger.accounts.keys()) {
    accountNames.add(accountName);
  }
  
  // Group by type
  const result = {
    assets: [],
    expenses: [],
    income: [],
    liabilities: []
  };
  
  for (const accountName of accountNames) {
    const accountInfo = ledger.accounts.get(accountName);
    const type = accountInfo ? accountInfo.type : getAccountType(accountName);
    
    if (type === ACCOUNT_TYPES.ASSET) result.assets.push(accountName);
    else if (type === ACCOUNT_TYPES.EXPENSE) result.expenses.push(accountName);
    else if (type === ACCOUNT_TYPES.INCOME) result.income.push(accountName);
    else if (type === ACCOUNT_TYPES.LIABILITY) result.liabilities.push(accountName);
  }
  
  // Sort each category
  result.assets.sort();
  result.expenses.sort();
  result.income.sort();
  result.liabilities.sort();
  
  return result;
}

/**
 * Set monthly budget
 */
export function setMonthlyBudget(ledger, month, totalBudget, categoryBudgets = {}) {
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return { ok: false, error: 'Month must be in YYYY-MM format' };
  }
  
  if (typeof totalBudget !== 'number' || !Number.isInteger(totalBudget) || totalBudget < 0) {
    return { ok: false, error: 'Total budget must be a non-negative whole amount in rupiah' };
  }
  
  const newLedger = {
    ...ledger,
    transactions: ledger.transactions,
    accounts: new Map(ledger.accounts),
    monthlyBudgets: new Map(ledger.monthlyBudgets)
  };
  
  newLedger.monthlyBudgets.set(month, {
    total: totalBudget,
    byCategory: new Map(Object.entries(categoryBudgets))
  });
  
  return { ok: true, ledger: newLedger };
}

/**
 * Get monthly budget
 */
export function getMonthlyBudget(ledger, month) {
  return ledger.monthlyBudgets.get(month) || null;
}

/**
 * Filter transactions by month (YYYY-MM)
 */
function filterByMonth(ledger, month) {
  return ledger.transactions.filter(tx => tx.date.startsWith(month));
}

/**
 * Calculate spending by category for a given month
 */
export function spendByCategory(ledger, month) {
  const transactions = filterByMonth(ledger, month);
  const spending = new Map();
  
  for (const transaction of transactions) {
    for (const posting of transaction.postings) {
      const accountInfo = ledger.accounts.get(posting.account);
      const type = accountInfo ? accountInfo.type : getAccountType(posting.account);
      
      // Expense accounts have positive (debit) balances
      if (type === ACCOUNT_TYPES.EXPENSE && posting.amount > 0) {
        const category = posting.account;
        const current = spending.get(category) || 0;
        spending.set(category, current + posting.amount);
      }
    }
  }
  
  return spending;
}

/**
 * Calculate total spending for a given month
 */
export function totalSpend(ledger, month) {
  const byCategory = spendByCategory(ledger, month);
  let total = 0;
  for (const amount of byCategory.values()) {
    total += amount;
  }
  return total;
}

/**
 * Helper: post an expense transaction
 * Debits expense account, credits asset account
 */
export function expense(ledger, { date, memo, category, amount, from }) {
  if (!category || !from) {
    return { ok: false, error: 'Category (expense account) and from (asset account) are required' };
  }
  
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
    return { ok: false, error: 'Amount must be a positive whole rupiah' };
  }
  
  const transaction = {
    date,
    memo,
    category,
    postings: [
      { account: category, amount: amount },      // Debit expense
      { account: from, amount: -amount }          // Credit asset
    ]
  };
  
  return postTransaction(ledger, transaction);
}

/**
 * Helper: post an income transaction
 * Debits asset account, credits income account
 */
export function income(ledger, { date, memo, category, amount, to }) {
  if (!category || !to) {
    return { ok: false, error: 'Category (income account) and to (asset account) are required' };
  }
  
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
    return { ok: false, error: 'Amount must be a positive whole rupiah' };
  }
  
  const transaction = {
    date,
    memo,
    category,
    postings: [
      { account: to, amount: amount },           // Debit asset
      { account: category, amount: -amount }     // Credit income
    ]
  };
  
  return postTransaction(ledger, transaction);
}

/**
 * Verify ledger integrity
 * Returns {ok: boolean, checks: number, errors: string[]}
 */
export function verifyLedger(ledger) {
  const errors = [];
  let checksPerformed = 0;
  
  // Check 1: Trial balance is zero
  checksPerformed++;
  const tb = trialBalance(ledger);
  if (tb !== 0) {
    errors.push(`Trial balance is not zero: ${tb}`);
  }
  
  // Check 2: Every transaction is valid
  for (let i = 0; i < ledger.transactions.length; i++) {
    checksPerformed++;
    const validation = validateTransaction(ledger.transactions[i]);
    if (!validation.valid) {
      errors.push(`Transaction ${i} is invalid: ${validation.error}`);
    }
  }
  
  // Check 3: No asset account is negative (unless credit-allowed)
  const accounts = listAccounts(ledger);
  for (const accountName of accounts.assets) {
    checksPerformed++;
    const balance = getBalance(ledger, accountName);
    const accountInfo = ledger.accounts.get(accountName);
    
    if (accountInfo && !accountInfo.creditAllowed && balance < 0) {
      errors.push(`Asset account "${accountName}" has negative balance: ${balance}`);
    }
  }
  
  // Check 4: All accounts in transactions are registered or can be auto-inferred
  for (const transaction of ledger.transactions) {
    for (const posting of transaction.postings) {
      checksPerformed++;
      if (!ledger.accounts.has(posting.account)) {
        // Try to infer type
        const type = getAccountType(posting.account);
        if (!type) {
          errors.push(`Cannot infer type for account: ${posting.account}`);
        }
      }
    }
  }
  
  return {
    ok: errors.length === 0,
    checks: checksPerformed,
    errors
  };
}

/**
 * Format currency for display
 */
export function formatCurrency(cents, symbol = 'Rp') {
  const major = Math.abs(cents) / 100;
  const formatted = major.toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  
  const sign = cents < 0 ? '-' : '';
  return `${sign}${symbol} ${formatted}`;
}

/**
 * Format currency as whole units with dot-thousands, no decimals.
 * Shows decimals only when there are sub-unit cents (e.g. 50 cents).
 * e.g. 970000000 cents -> "Rp 9.700.000"
 *      970000050 cents -> "Rp 9.700.000,50"
 */
export function formatCurrencyWhole(cents, symbol = 'Rp') {
  const abs = Math.abs(cents);
  const major = Math.floor(abs / 100);
  const remainder = abs % 100;
  const sign = cents < 0 ? '-' : '';

  const majorFormatted = major.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });

  if (remainder === 0) {
    return `${sign}${symbol} ${majorFormatted}`;
  }

  const decPart = remainder.toString().padStart(2, '0');
  return `${sign}${symbol} ${majorFormatted},${decPart}`;
}

// Export account types constant
export { ACCOUNT_TYPES };
