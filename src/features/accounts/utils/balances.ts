import { Account, Transaction } from "@/src/features/core/types/types";
import { db } from "@/src/features/core/db/db";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";

export function calculateAccountBalance(
  account: Account,
  transactions?: Transaction[],
) {
  if (transactions && Array.isArray(transactions)) {
    return FinancialEngine.computeAccountBalance(account.id, transactions);
  }
  if (typeof account.balance === "number") {
    return account.balance;
  }
  return 0;
}

export function calculateTotalBalance(
  accounts: Account[],
  transactions: Transaction[],
) {
  return FinancialEngine.calculateAvailableBalance(accounts, transactions);
}

// Internal pure function to do the calculation from scratch without checking account.balance cache
export function _computeAccountBalancePure(
  accountId: string,
  transactions: Transaction[],
) {
  return FinancialEngine.computeAccountBalance(accountId, transactions);
}

// Function to recalculate and persist balances for given account IDs
export async function recalculateBalances(accountIds: (string | undefined)[]) {
  const validIds = [...new Set(accountIds.filter(Boolean))] as string[];
  if (validIds.length === 0) return;

  const accounts = await db.accounts.where("id").anyOf(validIds).toArray();
  const transactions = await db.transactions.toArray();

  for (const account of accounts) {
    const newBalance = _computeAccountBalancePure(account.id, transactions);
    await db.accounts.update(account.id, { balance: newBalance });
  }
}

export async function validateTransactionBalance(
  transaction: Partial<Transaction>,
  originalTransaction?: Transaction,
): Promise<void> {
  const accountIdsToCheck = [
    transaction.accountId,
    transaction.toAccountId,
    originalTransaction?.accountId,
    originalTransaction?.toAccountId,
  ].filter(Boolean) as string[];
  const uniqueAccountIds = [...new Set(accountIdsToCheck)];

  if (uniqueAccountIds.length === 0) return;

  const accounts = await db.accounts
    .where("id")
    .anyOf(uniqueAccountIds)
    .toArray();
  const allTransactions = await db.transactions.toArray();

  let simulatedTransactions = [...allTransactions];

  if (originalTransaction) {
    simulatedTransactions = simulatedTransactions.filter(
      (t) => t.id !== originalTransaction.id,
    );
  }

  if (
    !transaction.isDeleted &&
    !transaction.isPending &&
    (transaction.id || originalTransaction || transaction.amount !== undefined)
  ) {
    simulatedTransactions.push({
      ...(originalTransaction || {}),
      ...transaction,
    } as Transaction);
  }

  for (const account of accounts) {
    if (account.allowNegativeBalance === false) {
      const projectedBalance = _computeAccountBalancePure(
        account.id,
        simulatedTransactions,
      );
      if (projectedBalance < 0) {
        throw new Error(
          `Transaction would cause account "${account.name}" to have a negative balance.`,
        );
      }
    }
  }
}
