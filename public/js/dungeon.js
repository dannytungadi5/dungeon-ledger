/**
 * Dungeon Engine - Pure game logic derived from ledger
 * No DOM access, Node-importable for testing
 * The ledger is the source of truth; the dungeon is a read-only derived view
 */

import { getMonthlyBudget, totalSpend, getBalance, ACCOUNT_TYPES } from './ledger.js';

/**
 * Mulberry32 PRNG - simple, fast, deterministic
 * Returns a function that generates numbers in [0, 1)
 */
export function makeRng(seed) {
  // Convert string seed to number
  let state = 0;
  if (typeof seed === 'string') {
    for (let i = 0; i < seed.length; i++) {
      state = ((state << 5) - state) + seed.charCodeAt(i);
      state = state & state; // Convert to 32-bit integer
    }
  } else {
    state = seed;
  }
  
  // Ensure positive
  state = Math.abs(state) || 1;
  
  return function() {
    state |= 0;
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Category to monster mapping
 * Each monster has a visual representation and HP scaling
 */
export const CATEGORY_MONSTERS = {
  'food': {
    id: 'slime',
    name: 'Slime',
    shortName: 'Slime',
    glyph: 's',
    hpPerUnit: 1.0
  },
  'transport': {
    id: 'bat',
    name: 'Bat',
    shortName: 'Bat',
    glyph: 'b',
    hpPerUnit: 1.2
  },
  'rent': {
    id: 'rent_golem',
    name: 'Rent Golem',
    shortName: 'Golem',
    glyph: 'G',
    hpPerUnit: 3.0
  },
  'utilities': {
    id: 'wisp',
    name: 'Wisp',
    shortName: 'Wisp',
    glyph: 'w',
    hpPerUnit: 0.8
  },
  'shopping': {
    id: 'goblin_thief',
    name: 'Goblin Thief',
    shortName: 'Goblin',
    glyph: 'g',
    hpPerUnit: 1.5
  },
  'entertainment': {
    id: 'mimic',
    name: 'Mimic',
    shortName: 'Mimic',
    glyph: 'M',
    hpPerUnit: 2.0
  },
  'health': {
    id: 'wraith',
    name: 'Wraith',
    shortName: 'Wraith',
    glyph: 'W',
    hpPerUnit: 1.8
  },
  'healthcare': {
    id: 'wraith',
    name: 'Wraith',
    shortName: 'Wraith',
    glyph: 'W',
    hpPerUnit: 1.8
  },
  'subscriptions': {
    id: 'lich',
    name: 'Lich',
    shortName: 'Lich',
    glyph: 'L',
    hpPerUnit: 2.5
  },
  'other': {
    id: 'skeleton',
    name: 'Skeleton',
    shortName: 'Skeleton',
    glyph: 'k',
    hpPerUnit: 1.0
  }
};

/**
 * Extract category from expense account name
 * "Expenses:Food" -> "food"
 * "Expenses:Food:Restaurants" -> "food"
 */
function extractCategory(accountName) {
  const parts = accountName.split(':');
  if (parts.length >= 2) {
    return parts[1].toLowerCase();
  }
  return accountName.toLowerCase();
}

/**
 * Get monster definition for an expense category
 */
export function getMonsterForCategory(category) {
  const normalizedCategory = category.toLowerCase();
  return CATEGORY_MONSTERS[normalizedCategory] || CATEGORY_MONSTERS['other'];
}

/**
 * Calculate monster HP based on expense amount and difficulty
 */
function calculateMonsterHp(amount, budget, difficulty = 'normal') {
  const baseHp = Math.max(1, Math.floor(amount / 1000)); // 1 HP per 1000 cents (10 currency units)
  
  // Scale based on difficulty
  const difficultyMultipliers = {
    easy: 0.7,
    normal: 1.0,
    hard: 1.5
  };
  
  const multiplier = difficultyMultipliers[difficulty] || 1.0;
  return Math.floor(baseHp * multiplier);
}

/**
 * Generate room layout in a snake pattern
 * Returns {x, y} coordinates
 */
function generateRoomPosition(index, totalRooms, seed) {
  const rng = makeRng(seed + ':' + index);
  
  // Snake pattern: 5 rooms per row, alternating direction
  const roomsPerRow = 5;
  const row = Math.floor(index / roomsPerRow);
  const col = row % 2 === 0 
    ? index % roomsPerRow 
    : roomsPerRow - 1 - (index % roomsPerRow);
  
  // Add slight randomness for visual interest
  const jitterX = (rng() - 0.5) * 0.3;
  const jitterY = (rng() - 0.5) * 0.3;
  
  return {
    x: col + jitterX,
    y: row + jitterY
  };
}

/**
 * Determine room type based on transaction
 */
function getRoomType(transaction, ledger) {
  // Check postings for expense accounts
  let hasExpense = false;
  let hasIncome = false;
  
  for (const posting of transaction.postings) {
    const accountInfo = ledger.accounts.get(posting.account);
    const type = accountInfo ? accountInfo.type : 
      (posting.account.toLowerCase().startsWith('expenses') ? ACCOUNT_TYPES.EXPENSE :
       posting.account.toLowerCase().startsWith('income') ? ACCOUNT_TYPES.INCOME :
       posting.account.toLowerCase().startsWith('assets') ? ACCOUNT_TYPES.ASSET :
       ACCOUNT_TYPES.EXPENSE);
    
    if (type === ACCOUNT_TYPES.EXPENSE && posting.amount > 0) {
      hasExpense = true;
    } else if (type === ACCOUNT_TYPES.INCOME && posting.amount < 0) {
      hasIncome = true;
    }
  }
  
  if (hasExpense) return 'monster';
  if (hasIncome) return 'treasure';
  return 'shrine'; // Transfer between accounts
}

/**
 * Create a room from a transaction
 */
function createRoom(transaction, index, ledger, budget, seed, difficulty) {
  const position = generateRoomPosition(index, 0, seed);
  const roomType = getRoomType(transaction, ledger);
  
  const room = {
    index,
    transaction,
    type: roomType,
    position,
    monster: null,
    treasure: null,
    cleared: false
  };
  
  if (roomType === 'monster') {
    // Find the expense posting and create monster
    for (const posting of transaction.postings) {
      const accountInfo = ledger.accounts.get(posting.account);
      const type = accountInfo ? accountInfo.type :
        (posting.account.toLowerCase().startsWith('expenses') ? ACCOUNT_TYPES.EXPENSE : null);
      
      if (type === ACCOUNT_TYPES.EXPENSE && posting.amount > 0) {
        const category = extractCategory(posting.account);
        const monsterDef = getMonsterForCategory(category);
        
        room.monster = {
          ...monsterDef,
          category,
          hp: calculateMonsterHp(posting.amount, budget, difficulty),
          maxHp: calculateMonsterHp(posting.amount, budget, difficulty),
          amount: posting.amount
        };
        break;
      }
    }
  } else if (roomType === 'treasure') {
    // Income amount
    for (const posting of transaction.postings) {
      const accountInfo = ledger.accounts.get(posting.account);
      const type = accountInfo ? accountInfo.type :
        (posting.account.toLowerCase().startsWith('income') ? ACCOUNT_TYPES.INCOME : null);
      
      if (type === ACCOUNT_TYPES.INCOME && posting.amount < 0) {
        room.treasure = {
          amount: Math.abs(posting.amount)
        };
        break;
      }
    }
  }
  
  return room;
}

/**
 * Calculate player HP based on budget status
 */
export function calculatePlayerHp(budgetRemaining, budgetTotal) {
  if (budgetTotal <= 0) return 100;
  
  const percentage = (budgetRemaining / budgetTotal) * 100;
  return Math.max(0, Math.min(100, Math.round(percentage)));
}

/**
 * Calculate boss HP (sum of all remaining monster HP)
 */
function calculateBossHp(rooms) {
  let total = 0;
  for (const room of rooms) {
    if (room.monster && !room.cleared) {
      total += room.monster.hp;
    }
  }
  return total;
}

/**
 * Build a complete dungeon run from ledger and month
 * Returns a deterministic run object
 */
export function buildRun(ledger, month, options = {}) {
  const {
    seed = month,
    mode = 'normal',
    difficulty = 'normal',
    monthEnded = false
  } = options;
  
  // Get transactions for this month
  const monthTransactions = ledger.transactions.filter(tx => 
    tx.date.startsWith(month)
  ).sort((a, b) => a.date.localeCompare(b.date));
  
  // Get budget for this month
  const budgetData = getMonthlyBudget(ledger, month);
  const budgetTotal = budgetData ? budgetData.total : 0;
  
  // Calculate spending
  const spent = totalSpend(ledger, month);
  const budgetRemaining = budgetTotal - spent;
  
  // Generate rooms
  const rooms = monthTransactions.map((tx, index) => 
    createRoom(tx, index, ledger, budgetTotal, seed, difficulty)
  );
  
  // Calculate player state
  const playerMaxHp = 100;
  const playerHp = calculatePlayerHp(budgetRemaining, budgetTotal);
  const bossHp = calculateBossHp(rooms);
  
  // Determine game state
  let state = 'active';
  const overspent = budgetRemaining < 0;
  
  if (mode === 'peaceful') {
    // Peaceful mode never dies
    if (monthEnded && !overspent) {
      state = 'victory';
    }
  } else {
    // Normal mode: permadeath on overspend
    if (overspent) {
      state = 'dead';
    } else if (monthEnded && rooms.length > 0) {
      state = 'victory';
    } else if (monthEnded && rooms.length === 0) {
      state = 'alive'; // No transactions this month
    }
  }
  
  // Build combat log from the derived run: monster spawns, treasure finds,
  // and the final outcome. Deterministic - re-derived on every render.
  const gold = cents => String(Math.round(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const combatLog = [];
  rooms.forEach((room, i) => {
    if (room.type === 'monster' && room.monster) {
      combatLog.push(`Room ${i + 1}: ${room.monster.name} appeared, demanding ${gold(room.monster.amount)} gold.`);
    } else if (room.type === 'treasure' && room.treasure) {
      combatLog.push(`Room ${i + 1}: you found ${gold(room.treasure.amount)} gold in a treasure chest.`);
    }
  });
  if (state === 'victory') combatLog.push('The dungeon is conquered. Victory!');
  else if (state === 'dead') combatLog.push('The budget broke. The dungeon claims another runner.');
  
  // Build run report
  const monstersByType = {};
  for (const room of rooms) {
    if (room.monster) {
      const type = room.monster.name;
      monstersByType[type] = (monstersByType[type] || 0) + 1;
    }
  }
  
  const report = {
    spent,
    budget: budgetTotal,
    saved: budgetRemaining,
    overspent,
    roomsCleared: rooms.filter(r => r.cleared).length,
    totalRooms: rooms.length,
    monstersByType
  };
  
  // Calculate room layout coordinates properly
  const roomsWithLayout = rooms.map((room, index) => ({
    ...room,
    position: generateRoomPosition(index, rooms.length, seed)
  }));
  
  return {
    month,
    seed,
    mode,
    difficulty,
    rooms: roomsWithLayout,
    playerMaxHp,
    playerHp,
    bossHp,
    state,
    combatLog,
    report,
    ledger // Keep reference but never mutate
  };
}

/**
 * Describe a room for UI display
 */
export function describeRoom(room) {
  const { type, transaction, monster, treasure } = room;
  
  if (type === 'monster' && monster) {
    return {
      title: `${monster.name} blocks your path!`,
      description: transaction.memo,
      detail: `HP: ${monster.hp}/${monster.maxHp}`,
      icon: monster.glyph,
      color: 'red'
    };
  } else if (type === 'treasure' && treasure) {
    return {
      title: 'Treasure Room',
      description: transaction.memo,
      detail: `+${Math.floor(treasure.amount / 100)} gold`,
      icon: '$',
      color: 'gold'
    };
  } else if (type === 'shrine') {
    return {
      title: 'Shrine',
      description: transaction.memo,
      detail: 'A place of rest',
      icon: '+',
      color: 'blue'
    };
  }
  
  return {
    title: 'Room',
    description: transaction.memo,
    detail: '',
    icon: '.',
    color: 'gray'
  };
}

/**
 * Get all expense categories from rooms
 */
export function getExpenseCategories(run) {
  const categories = new Set();
  for (const room of run.rooms) {
    if (room.monster) {
      categories.add(room.monster.category);
    }
  }
  return Array.from(categories).sort();
}

/**
 * Calculate spending breakdown by category
 */
export function getSpendingByCategory(run) {
  const spending = {};
  for (const room of run.rooms) {
    if (room.monster) {
      const category = room.monster.category;
      spending[category] = (spending[category] || 0) + room.monster.amount;
    }
  }
  return spending;
}

/**
 * Check if run is in progress
 */
export function isRunActive(run) {
  return run.state === 'active';
}

/**
 * Check if run is complete (victory or defeat)
 */
export function isRunComplete(run) {
  return run.state === 'victory' || run.state === 'dead';
}
