import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { TransactionDisplayContext } from "./transactionDisplay";

export function useTransactionDisplayContext(): TransactionDisplayContext {
  const people = useLiveQuery(() => db.people.toArray()) || [];
  const groups = useLiveQuery(() => db.groups.toArray()) || [];
  const recurringItems = useLiveQuery(() => db.recurringItems.toArray()) || [];
  const investments = useLiveQuery(() => db.investments.toArray()) || [];
  const loans = useLiveQuery(() => db.loans.toArray()) || [];
  const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const transactions = useLiveQuery(() => db.transactions.toArray()) || [];

  return {
    people,
    groups,
    recurringItems,
    investments,
    loans,
    accounts,
    transactions,
  };
}
