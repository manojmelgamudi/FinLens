import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TransactionEngine } from './transactions';
import { validateCompletedTransactionDate } from '../../core/utils/date-policy';
import { db } from '../../core/db/db';

vi.mock('../../core/utils/date-policy', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../../core/utils/date-policy')>();
  return {
    ...mod,
    validateCompletedTransactionDate: vi.fn((date) => mod.validateCompletedTransactionDate(date)),
  };
});

// Avoid actual DB calls for this specific validation check
vi.mock('../../core/db/db', () => ({
  db: {
    accounts: {
      get: vi.fn(),
      where: vi.fn(() => ({ equalsIgnoreCase: vi.fn(() => ({ first: vi.fn() })) })),
      add: vi.fn(),
    },
    transactions: {
      add: vi.fn(),
      get: vi.fn(),
    },
    transaction: vi.fn((mode, tables, cb) => cb()),
  }
}));

vi.mock('../../accounts/utils/balances', () => ({
  validateTransactionBalance: vi.fn(),
  recalculateBalances: vi.fn(),
}));

describe('TransactionEngine Validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-28T12:00:00Z')); // Mock today as Sept 28, 2026
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should accept a transaction with yesterday as the date', async () => {
    const txData = {
      amount: 100,
      type: 'expense' as const,
      category: 'Food',
      date: '2026-09-27T10:00:00Z',
    };
    
    // Should not throw
    await TransactionEngine.add(txData);
    expect(validateCompletedTransactionDate).toHaveBeenCalledWith('2026-09-27T10:00:00Z');
  });

  it('should accept a transaction with today as the date', async () => {
    const txData = {
      amount: 100,
      type: 'expense' as const,
      category: 'Food',
      date: '2026-09-28T15:00:00Z',
    };
    
    // Should not throw
    await TransactionEngine.add(txData);
    expect(validateCompletedTransactionDate).toHaveBeenCalledWith('2026-09-28T15:00:00Z');
  });

  it('should throw an error for a future transaction date', async () => {
    const txData = {
      amount: 100,
      type: 'expense' as const,
      category: 'Food',
      date: '2026-09-29T10:00:00Z', // Tomorrow
    };
    
    await expect(TransactionEngine.add(txData)).rejects.toThrow('Transaction date cannot be in the future.');
  });

  it('should allow a future dueDate while ensuring transaction date is valid', async () => {
    const txData = {
      amount: 100,
      type: 'expense' as const,
      category: 'Food',
      date: '2026-09-28T10:00:00Z', // Today
      dueDate: '2026-10-15T10:00:00Z', // Future due date
      isPending: true,
    };
    
    // Should not throw, because date is today.
    await TransactionEngine.add(txData);
    
    // Ensures the date validation still fired and validated the regular date field.
    expect(validateCompletedTransactionDate).toHaveBeenCalledWith('2026-09-28T10:00:00Z');
  });

  it('should throw an error if BOTH transaction date and dueDate are in the future', async () => {
    const txData = {
      amount: 100,
      type: 'expense' as const,
      category: 'Food',
      date: '2026-09-29T10:00:00Z', // Tomorrow (Invalid for actual transaction)
      dueDate: '2026-10-15T10:00:00Z', // Future due date
      isPending: true,
    };
    
    await expect(TransactionEngine.add(txData)).rejects.toThrow('Transaction date cannot be in the future.');
  });
});
