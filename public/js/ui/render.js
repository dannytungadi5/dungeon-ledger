/**
 * Render - DOM rendering helpers
 * Uses real DOM when available, minimal fake for Node tests
 */

import { formatCurrency } from '../ledger.js';
import * as art from './art.js';

/**
 * Create an element (works with real DOM or minimal fake)
 */
export function el(tag, attrs = {}, ...children) {
  if (typeof document !== 'undefined') {
    const element = document.createElement(tag);
    
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'className') {
        element.className = value;
      } else if (key === 'onClick' || key === 'onChange' || key === 'onSubmit') {
        const eventName = key.toLowerCase().substring(2);
        element.addEventListener(eventName, value);
      } else if (key === 'innerHTML') {
        element.innerHTML = value;
      } else {
        element.setAttribute(key, value);
      }
    }
    
    for (const child of children.flat()) {
      if (typeof child === 'string') {
        element.appendChild(document.createTextNode(child));
      } else if (child) {
        element.appendChild(child);
      }
    }
    
    return element;
  }
  
  // Minimal fake for Node tests
  return { tag, attrs, children };
}

/**
 * Render HP bar
 */
export function renderHpBar(current, max, label = 'HP') {
  const percent = max > 0 ? Math.round((current / max) * 100) : 0;
  const clampedPercent = Math.max(0, Math.min(100, percent));
  
  return el('div', { className: 'hp-bar' },
    el('div', { className: 'hp-bar-label' }, `${label}: ${current}/${max} (${clampedPercent}%)`),
    el('div', { className: 'hp-bar-track' },
      el('div', { 
        className: 'hp-bar-fill', 
        style: `width: ${clampedPercent}%` 
      })
    )
  );
}

/**
 * Render monster card
 */
export function renderMonster(monster) {
  const svg = art.monsters[monster.id] || art.monsters.skeleton;
  
  return el('div', { className: 'monster-card' },
    el('div', { className: 'monster-art', innerHTML: svg }),
    el('div', { className: 'monster-info' },
      el('h3', {}, monster.name),
      renderHpBar(monster.hp, monster.maxHp, 'Monster HP')
    )
  );
}

/**
 * Render room on dungeon map
 */
export function renderRoom(room, index, isCurrentRoom, onClick) {
  const { type, monster, treasure, cleared } = room;
  
  let icon = art.shrineIcon;
  let className = 'room';
  
  if (type === 'monster') {
    icon = monster ? art.monsters[monster.id] : art.monsters.skeleton;
    className += cleared ? ' room-cleared' : ' room-monster';
  } else if (type === 'treasure') {
    icon = art.treasureIcon;
    className += ' room-treasure';
  }
  
  if (isCurrentRoom) {
    className += ' room-current';
  }
  
  return el('button', 
    { 
      className,
      onClick,
      'aria-label': `Room ${index + 1}: ${room.transaction.memo}`,
    },
    el('div', { className: 'room-icon', innerHTML: icon }),
    el('div', { className: 'room-index' }, String(index + 1))
  );
}

/**
 * Render transaction form
 */
export function renderTransactionForm(onSubmit) {
  const form = el('form', { className: 'transaction-form', onSubmit },
    el('h3', {}, 'Log a Transaction'),
    
    el('div', { className: 'form-row' },
      el('label', {},
        el('span', {}, 'Type'),
        el('select', { name: 'type', required: true },
          el('option', { value: 'expense' }, 'Expense'),
          el('option', { value: 'income' }, 'Income')
        )
      )
    ),
    
    el('div', { className: 'form-row' },
      el('label', {},
        el('span', {}, 'Date'),
        el('input', { type: 'date', name: 'date', required: true })
      )
    ),
    
    el('div', { className: 'form-row' },
      el('label', {},
        el('span', {}, 'Amount (Rp)'),
        el('input', { 
          type: 'number', 
          name: 'amount', 
          required: true,
          min: '1',
          step: '1',
          placeholder: '50000'
        })
      )
    ),
    
    el('div', { className: 'form-row' },
      el('label', {},
        el('span', {}, 'Category'),
        el('select', { name: 'category', required: true },
          el('option', { value: 'Expenses:Food' }, 'Food'),
          el('option', { value: 'Expenses:Transport' }, 'Transport'),
          el('option', { value: 'Expenses:Rent' }, 'Rent'),
          el('option', { value: 'Expenses:Utilities' }, 'Utilities'),
          el('option', { value: 'Expenses:Shopping' }, 'Shopping'),
          el('option', { value: 'Expenses:Entertainment' }, 'Entertainment'),
          el('option', { value: 'Expenses:Health' }, 'Health'),
          el('option', { value: 'Expenses:Subscriptions' }, 'Subscriptions'),
          el('option', { value: 'Expenses:Other' }, 'Other'),
          el('option', { value: 'Income:Salary' }, 'Salary (Income)'),
          el('option', { value: 'Income:Freelance' }, 'Freelance (Income)')
        )
      )
    ),
    
    el('div', { className: 'form-row' },
      el('label', {},
        el('span', {}, 'Memo'),
        el('input', { 
          type: 'text', 
          name: 'memo', 
          required: true,
          placeholder: 'e.g., Groceries at Indomaret'
        })
      )
    ),
    
    el('div', { className: 'form-row' },
      el('label', {},
        el('span', {}, 'Account'),
        el('select', { name: 'account', required: true },
          el('option', { value: 'Assets:Cash' }, 'Cash'),
          el('option', { value: 'Assets:Bank' }, 'Bank')
        )
      )
    ),
    
    el('div', { className: 'form-actions' },
      el('button', { type: 'submit', className: 'btn-primary' }, 'Post Transaction')
    ),
    
    el('div', { className: 'form-error', id: 'transaction-error' })
  );
  
  return form;
}

/**
 * Format Rp currency for display
 */
export function formatRp(cents) {
  return formatCurrency(cents, 'Rp');
}

/**
 * Render trial balance table
 */
export function renderTrialBalance(ledger, listAccounts, getBalance) {
  const accounts = listAccounts(ledger);
  const allAccounts = [
    ...accounts.assets,
    ...accounts.expenses,
    ...accounts.income,
    ...accounts.liabilities
  ];
  
  const rows = allAccounts.map(accountName => {
    const balance = getBalance(ledger, accountName);
    return el('tr', {},
      el('td', {}, accountName),
      el('td', { className: 'amount' }, formatRp(balance))
    );
  });
  
  return el('table', { className: 'trial-balance' },
    el('thead', {},
      el('tr', {},
        el('th', {}, 'Account'),
        el('th', {}, 'Balance')
      )
    ),
    el('tbody', {}, ...rows)
  );
}

/**
 * Render victory screen
 */
export function renderVictoryScreen(report, onCopyReport, onNewRun) {
  const reportText = `
╔═══════════════════════════════════╗
║        VICTORY ACHIEVED!          ║
╚═══════════════════════════════════╝

Budget:        ${formatRp(report.budget)}
Spent:         ${formatRp(report.spent)}
Saved:         ${formatRp(report.saved)}
Rooms Cleared: ${report.roomsCleared}/${report.totalRooms}

Monsters Slain:
${Object.entries(report.monstersByType).map(([type, count]) => 
  `  ${type}: ${count}`
).join('\n')}
`.trim();
  
  return el('div', { className: 'end-screen victory-screen' },
    el('div', { className: 'end-screen-icon', innerHTML: art.victoryIcon }),
    el('h2', {}, 'Victory Achieved!'),
    el('p', {}, `You survived the month with ${formatRp(report.saved)} remaining.`),
    el('div', { className: 'report-card' },
      el('h3', {}, 'Run Report'),
      el('dl', {},
        el('dt', {}, 'Budget'),
        el('dd', {}, formatRp(report.budget)),
        el('dt', {}, 'Spent'),
        el('dd', {}, formatRp(report.spent)),
        el('dt', {}, 'Saved'),
        el('dd', {}, formatRp(report.saved)),
        el('dt', {}, 'Rooms Cleared'),
        el('dd', {}, `${report.roomsCleared}/${report.totalRooms}`)
      ),
      el('h4', {}, 'Monsters Slain'),
      el('ul', {},
        ...Object.entries(report.monstersByType).map(([type, count]) =>
          el('li', {}, `${type}: ${count}`)
        )
      )
    ),
    el('div', { className: 'end-screen-actions' },
      el('button', { 
        className: 'btn-primary',
        onClick: () => {
          navigator.clipboard.writeText(reportText);
          onCopyReport();
        }
      }, 'Copy Report Card'),
      el('button', { 
        className: 'btn-secondary',
        onClick: onNewRun
      }, 'Start New Run')
    )
  );
}

/**
 * Render death screen
 */
export function renderDeathScreen(report, onPeaceful, onReview) {
  return el('div', { className: 'end-screen death-screen' },
    el('div', { className: 'end-screen-icon', innerHTML: art.deathIcon }),
    el('h2', {}, 'Permadeath'),
    el('p', {}, `You overspent by ${formatRp(Math.abs(report.saved))}. The dungeon has claimed you.`),
    el('div', { className: 'report-card' },
      el('dl', {},
        el('dt', {}, 'Budget'),
        el('dd', {}, formatRp(report.budget)),
        el('dt', {}, 'Spent'),
        el('dd', {}, formatRp(report.spent)),
        el('dt', {}, 'Overspent'),
        el('dd', { className: 'danger' }, formatRp(Math.abs(report.saved)))
      )
    ),
    el('div', { className: 'end-screen-actions' },
      el('button', { 
        className: 'btn-primary',
        onClick: onPeaceful
      }, 'Start New Run (Peaceful)'),
      el('button', { 
        className: 'btn-secondary',
        onClick: onReview
      }, 'Review Ledger')
    )
  );
}
