import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isFutureDate, validateCompletedTransactionDate } from './date-policy';

describe('date-policy', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('isFutureDate', () => {
    it('should return false for yesterday', () => {
      // Set today to 2026-09-28T12:00:00Z
      vi.setSystemTime(new Date('2026-09-28T12:00:00Z'));
      
      expect(isFutureDate('2026-09-27')).toBe(false);
      expect(isFutureDate('2026-09-27T23:59:00')).toBe(false);
    });

    it('should return false for today', () => {
      vi.setSystemTime(new Date('2026-09-28T12:00:00Z'));
      
      expect(isFutureDate('2026-09-28')).toBe(false);
      expect(isFutureDate('2026-09-28T10:00:00')).toBe(false);
      expect(isFutureDate('2026-09-28T23:59:59')).toBe(false);
    });

    it('should return true for tomorrow', () => {
      vi.setSystemTime(new Date('2026-09-28T12:00:00Z'));
      
      expect(isFutureDate('2026-09-29')).toBe(true);
      expect(isFutureDate('2026-09-29T00:00:01')).toBe(true);
    });

    it('should return true for far future', () => {
      vi.setSystemTime(new Date('2026-09-28T12:00:00Z'));
      
      expect(isFutureDate('2030-01-01')).toBe(true);
    });
  });

  describe('validateCompletedTransactionDate', () => {
    it('should not throw for yesterday', () => {
      vi.setSystemTime(new Date('2026-09-28T12:00:00Z'));
      expect(() => validateCompletedTransactionDate('2026-09-27')).not.toThrow();
    });

    it('should not throw for today', () => {
      vi.setSystemTime(new Date('2026-09-28T12:00:00Z'));
      expect(() => validateCompletedTransactionDate('2026-09-28')).not.toThrow();
    });

    it('should throw for tomorrow', () => {
      vi.setSystemTime(new Date('2026-09-28T12:00:00Z'));
      expect(() => validateCompletedTransactionDate('2026-09-29')).toThrow("Transaction date cannot be in the future.");
    });
    
    it('should throw for far future', () => {
      vi.setSystemTime(new Date('2026-09-28T12:00:00Z'));
      expect(() => validateCompletedTransactionDate('2030-01-01')).toThrow("Transaction date cannot be in the future.");
    });
  });
});
