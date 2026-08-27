export type FinancialMovementType = 
  | 'expense' 
  | 'income' 
  | 'transfer' 
  | 'savings' 
  | 'investment' 
  | 'debt'
  | 'neutral';

export type FinancialMovementStatus = 
  | 'completed' 
  | 'pending' 
  | 'overdue' 
  | 'upcoming'
  | 'scheduled';

export type FinancialMovementDirection = 'in' | 'out' | 'internal';

export interface FinancialColorParams {
  type: FinancialMovementType;
  status?: FinancialMovementStatus;
  direction?: FinancialMovementDirection;
  isIncoming?: boolean; // Convenience flag to map to direction
}

export interface FinancialColorTokens {
  textClass: string;
  bgClass: string;
  borderClass: string;
}

/**
 * Global centralized resolver for financial movement colors.
 * 
 * CORE RULES:
 * 1. PENDING ALWAYS TAKES PRIORITY -> Orange
 * 2. Money going out (completed) -> Red
 * 3. Money coming in (completed) -> Green
 * 4. Internal transfers (completed) -> Blue/Neutral
 * 5. Specialized types (completed) -> Savings/Investment colors
 */
export function getFinancialMovementColor(params: FinancialColorParams): FinancialColorTokens {
  const { type, status = 'completed', direction, isIncoming } = params;

  // Normalize direction
  let finalDirection = direction;
  if (!finalDirection && isIncoming !== undefined) {
    finalDirection = isIncoming ? 'in' : 'out';
  }

  // 1. STATUS OVERRIDE
  // Any incomplete/pending state MUST be orange.
  if (['pending', 'overdue', 'upcoming', 'scheduled'].includes(status)) {
    return {
      textClass: 'text-financial-pending',
      bgClass: 'bg-financial-pending/10 dark:bg-financial-pending/15',
      borderClass: 'border-financial-pending/20'
    };
  }

  // 2. COMPLETED TRANSFERS (NEUTRAL)
  if (type === 'transfer' || finalDirection === 'internal') {
    return {
      textClass: 'text-financial-transfer',
      bgClass: 'bg-financial-transfer/10 dark:bg-financial-transfer/15',
      borderClass: 'border-financial-transfer/20'
    };
  }

  // 3. SPECIALIZED TYPES (Savings, Investment)
  // Must be checked before generic in/out to retain their special colors
  if (type === 'savings') {
    return {
      textClass: 'text-financial-savings',
      bgClass: 'bg-financial-savings/10 dark:bg-financial-savings/15',
      borderClass: 'border-financial-savings/20'
    };
  }

  if (type === 'investment') {
    return {
      textClass: 'text-financial-investment',
      bgClass: 'bg-financial-investment/10 dark:bg-financial-investment/15',
      borderClass: 'border-financial-investment/20'
    };
  }

  if (type === 'debt') {
    return {
      textClass: 'text-financial-debt',
      bgClass: 'bg-financial-debt/10 dark:bg-financial-debt/15',
      borderClass: 'border-financial-debt/20'
    };
  }

  // 4. COMPLETED MONEY MOVEMENT
  if (finalDirection === 'out' || type === 'expense') {
    return {
      textClass: 'text-financial-expense',
      bgClass: 'bg-financial-expense/10 dark:bg-financial-expense/15',
      borderClass: 'border-financial-expense/20'
    };
  }

  if (finalDirection === 'in' || type === 'income') {
    return {
      textClass: 'text-financial-income',
      bgClass: 'bg-financial-income/10 dark:bg-financial-income/15',
      borderClass: 'border-financial-income/20'
    };
  }

  // 5. NEUTRAL FALLBACK
  return {
    textClass: 'text-financial-neutral',
    bgClass: 'bg-financial-neutral/10 dark:bg-financial-neutral/15',
    borderClass: 'border-financial-neutral/20'
  };
}
