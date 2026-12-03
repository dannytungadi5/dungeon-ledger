/**
 * Storage - localStorage persistence layer
 * Accepts injectable storage for testing (no DOM dependency at import time)
 */

import { createLedger, verifyLedger } from './ledger.js';

const STORAGE_KEY = 'dungeon-ledger:v1';

/**
 * Default storage interface (uses window.localStorage when available)
 */
function getDefaultStorage() {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

/**
 * Load complete application state from storage
 * Returns { ledger, settings } or null if not found/invalid
 */
export function loadState(storage = getDefaultStorage()) {
  if (!storage) {
    return null;
  }
  
  try {
    const json = storage.getItem(STORAGE_KEY);
    if (!json) {
      return null;
    }
    
    const data = JSON.parse(json);
    
    // Reconstruct ledger from stored data
    const ledger = {
      transactions: data.transactions || [],
      accounts: new Map(data.accounts || []),
      monthlyBudgets: new Map(data.monthlyBudgets || [])
    };
    
    // Verify ledger integrity
    const verification = verifyLedger(ledger);
    if (!verification.ok) {
      console.warn('Loaded ledger failed verification:', verification.errors);
      return null;
    }
    
    const settings = data.settings || {
      currency: 'Rp',
      peacefulMode: false,
      difficulty: 'normal'
    };
    
    return { ledger, settings };
  } catch (error) {
    console.error('Failed to load state:', error);
    return null;
  }
}

/**
 * Save complete application state to storage
 */
export function saveState(ledger, settings, storage = getDefaultStorage()) {
  if (!storage) {
    return { ok: false, error: 'No storage available' };
  }
  
  try {
    const data = {
      transactions: ledger.transactions,
      accounts: Array.from(ledger.accounts.entries()),
      monthlyBudgets: Array.from(ledger.monthlyBudgets.entries()),
      settings
    };
    
    const json = JSON.stringify(data);
    storage.setItem(STORAGE_KEY, json);
    
    return { ok: true };
  } catch (error) {
    console.error('Failed to save state:', error);
    return { ok: false, error: error.message };
  }
}

/**
 * Clear all stored data
 */
export function clearState(storage = getDefaultStorage()) {
  if (!storage) {
    return { ok: false, error: 'No storage available' };
  }
  
  try {
    storage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

/**
 * Export state as JSON string for download/backup
 */
export function exportState(ledger, settings) {
  const data = {
    version: 1,
    exportDate: new Date().toISOString(),
    transactions: ledger.transactions,
    accounts: Array.from(ledger.accounts.entries()),
    monthlyBudgets: Array.from(ledger.monthlyBudgets.entries()),
    settings
  };
  
  return JSON.stringify(data, null, 2);
}

/**
 * Import state from JSON string
 * Returns { ok: true, ledger, settings } or { ok: false, error }
 */
export function importState(json) {
  try {
    const data = JSON.parse(json);
    
    // Basic validation
    if (!data.transactions || !Array.isArray(data.transactions)) {
      return { ok: false, error: 'Invalid format: missing transactions array' };
    }
    
    // Reconstruct ledger
    const ledger = {
      transactions: data.transactions,
      accounts: new Map(data.accounts || []),
      monthlyBudgets: new Map(data.monthlyBudgets || [])
    };
    
    // Verify integrity
    const verification = verifyLedger(ledger);
    if (!verification.ok) {
      return { 
        ok: false, 
        error: `Ledger verification failed: ${verification.errors.join(', ')}` 
      };
    }
    
    const settings = data.settings || {
      currency: 'Rp',
      peacefulMode: false,
      difficulty: 'normal'
    };
    
    return { ok: true, ledger, settings };
  } catch (error) {
    return { ok: false, error: `Parse error: ${error.message}` };
  }
}

/**
 * Check if storage is available
 */
export function isStorageAvailable() {
  const storage = getDefaultStorage();
  if (!storage) {
    return false;
  }
  
  try {
    const test = '__storage_test__';
    storage.setItem(test, test);
    storage.removeItem(test);
    return true;
  } catch (e) {
    return false;
  }
}
