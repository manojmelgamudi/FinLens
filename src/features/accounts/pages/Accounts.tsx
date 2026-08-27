import { v4 as uuidv4 } from "uuid";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronLeft,
  Plus,
  Wallet,
  Building2,
  Smartphone,
  CreditCard,
  Landmark,
  PiggyBank,
  ArrowRightLeft,
  TrendingUp,
  TrendingDown,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  X,
  Edit,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { FilterChip } from "@/src/features/core/components/FilterChip";
import { db } from "@/src/features/core/db/db";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import { getTransactionStyling } from "@/src/features/timeline/utils/iconMapping";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import {
  calculateAccountBalance,
  calculateTotalBalance,
} from "@/src/features/accounts/utils/balances";
import { InvestmentEngine } from "@/src/features/investments/utils/investments";
import {
  Account,
  AccountType,
  Transaction,
} from "@/src/features/core/types/types";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";

import { AppLayout } from "@/src/features/core/components/AppLayout";
const ACCOUNT_COLORS = [
  "#4ade80",
  "#60a5fa",
  "#f472b6",
  "#a78bfa",
  "#fbbf24",
  "#38bdf8",
  "#fb923c",
];
const toLocalDatetime = (isoString?: string) => {
  if (!isoString) return "";
  const d = new Date(isoString);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export function AccountsList() {
  const navigate = useNavigate();
  const accounts =
    useLiveQuery(() => db.accounts.orderBy("createdAt").reverse().filter((a) => !a.isDeleted).toArray()) ||
    [];
  const transactions = useLiveQuery(() => db.transactions.toArray()) || [];
  const investments = useLiveQuery(() => db.investments.toArray()) || [];
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const getAccountBalance = (account: Account) => {
    return calculateAccountBalance(account, transactions);
  };
  const totalBalance = calculateTotalBalance(accounts, transactions);
  const investmentsValue = investments.reduce((acc, inv) => acc + (InvestmentEngine.calculateStats(inv, transactions).currentValue || 0), 0);
  const netWorth = totalBalance + investmentsValue;
  const getAccountIcon = (type: AccountType) => {
    switch (type) {
      case "cash":
        return <Wallet size={20} />;
      case "bank":
        return <Building2 size={20} />;
      case "upi":
        return <Smartphone size={20} />;
      case "credit_card":
        return <CreditCard size={20} />;
      case "wallet":
        return <Wallet size={20} />;
      case "loan_account":
        return <Landmark size={20} />;
      case "investment":
        return <PiggyBank size={20} />;
    }
  };
  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="px-6 pt-28 pb-6 flex items-center justify-between w-full">
            <div className="flex items-center min-w-0 flex-1">
              <button
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors shrink-0"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-[22px] sm:text-[28px] font-bold text-white tracking-wide truncate pr-4">
                Accounts & Balances
              </h1>
            </div>
            <button
              onClick={() => setIsAddOpen(true)}
              className="w-10 h-10 rounded-full bg-surface/20 dark:bg-[#0F1728]/72 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors shrink-0"
            >
              <Plus size={20} />
            </button>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-8 bg-background">
        <section className="bg-brand-gradient text-black font-bold border-0 rounded-[24px] p-6 shadow-sm">
          {" "}
          <p className="text-primary-foreground/70 font-semibold mb-1 text-[15px]">
            Net Worth
          </p>{" "}
          <h2 className="text-[36px] font-black tracking-tight">
            {formatCurrency(netWorth)}
          </h2>{" "}
        </section>{" "}
        <section>
          {" "}
          <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1">
            Your Accounts
          </h2>{" "}
          {accounts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              {" "}
              <div className="w-16 h-16 bg-surface rounded-full flex items-center justify-center mb-4 text-text-secondary shadow-sm border border-border">
                {" "}
                <Building2 size={32} strokeWidth={1.5} />{" "}
              </div>{" "}
              <p className="text-[15px] text-text-secondary mb-6">
                No accounts added yet.
              </p>{" "}
              <button
                onClick={() => setIsAddOpen(true)}
                className="px-6 py-3 bg-surface border border-border text-text-primary rounded-2xl text-[15px] font-bold shadow-sm"
              >
                {" "}
                Add Account{" "}
              </button>{" "}
            </div>
          ) : (
            <div className="space-y-3">
              {" "}
              {accounts.map((account) => {
                const balance = getAccountBalance(account);
                return (
                  <div
                    key={account.id}
                    onClick={() => setSelectedAccount(account)}
                    className="bg-surface border border-border rounded-[24px] p-5 cursor-pointer active:scale-[0.98] transition-all shadow-sm flex items-center justify-between"
                  >
                    {" "}
                    <div className="flex items-center space-x-4">
                      {" "}
                      <div
                        className="w-12 h-12 rounded-full flex items-center justify-center text-white shadow-sm"
                        style={{ backgroundColor: account.color }}
                      >
                        {" "}
                        {getAccountIcon(account.type)}{" "}
                      </div>{" "}
                      <div>
                        {" "}
                        <h3 className="text-[17px] font-bold text-text-primary">
                          {account.name}
                        </h3>{" "}
                        <p className="text-[13px] font-medium text-text-secondary capitalize">
                          {account.type.replace("_", " ")}
                        </p>{" "}
                      </div>{" "}
                    </div>{" "}
                    <div className="text-right">
                      {" "}
                      <p
                        className={`text-[17px] font-bold tracking-tight ${balance < 0 ? "text-danger" : "text-text-primary"}`}
                      >
                        {" "}
                        {formatCurrency(balance)}{" "}
                      </p>{" "}
                    </div>{" "}
                  </div>
                );
              })}{" "}
            </div>
          )}{" "}
        </section>{" "}

      </main>

      <AnimatePresence>
        {" "}
        {isAddOpen && (
          <AddAccountSheet onClose={() => setIsAddOpen(false)} />
        )}{" "}
      </AnimatePresence>{" "}
      <AnimatePresence>
        {" "}
        {selectedAccount && (
          <AccountDetailSheet
            account={selectedAccount}
            onClose={() => setSelectedAccount(null)}
            transactions={transactions}
            getAccountBalance={getAccountBalance}
          />
        )}{" "}
      </AnimatePresence>{" "}
    </div>
  );
}
function AddAccountSheet({
  onClose,
  initialAccount,
  currentBalance = 0,
}: {
  onClose: () => void;
  initialAccount?: Account;
  currentBalance?: number;
}) {
  const [name, setName] = useState(initialAccount?.name || "");
  const [type, setType] = useState<AccountType>(initialAccount?.type || "bank");
  const [initialBalance, setInitialBalance] = useState(
    initialAccount
      ? currentBalance === 0
        ? ""
        : currentBalance.toString()
      : "",
  );
  const [color, setColor] = useState(
    initialAccount?.color || ACCOUNT_COLORS[0],
  );
  const [allowNegativeBalance, setAllowNegativeBalance] = useState<boolean>(
    initialAccount?.allowNegativeBalance ?? false,
  );
  const accountTypes: { id: AccountType; label: string }[] = [
    { id: "cash", label: "Cash" },
    { id: "bank", label: "Bank" },
    { id: "upi", label: "UPI" },
    { id: "credit_card", label: "Credit Card" },
    { id: "wallet", label: "Wallet" },
    { id: "loan_account", label: "Loan" },
    { id: "investment", label: "Investment" },
  ];
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    const inputBalanceNum = initialBalance ? Number(initialBalance) : 0;
    if (initialAccount?.id) {
      await db.accounts.update(initialAccount.id, {
        name,
        type,
        color,
        allowNegativeBalance,
        updatedAt: Date.now(),
      });
      if (inputBalanceNum !== currentBalance) {
        const diff = inputBalanceNum - currentBalance;
        await TransactionEngine.add({
          accountId: initialAccount.id,
          type: "adjustment",
          amount: diff,
          category: "Balance Adjustment",
          date: new Date().toISOString(),
        });
      }
    } else {
      const accountId = uuidv4();
      await db.accounts.add({
        id: accountId,
        name,
        type,
        color,
        allowNegativeBalance,
        balance: inputBalanceNum,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      if (inputBalanceNum !== 0) {
        await TransactionEngine.add({
          accountId: accountId,
          type: "adjustment",
          amount: inputBalanceNum,
          category: "Initial Balance",
          date: new Date().toISOString(),
        });
      }
    }
    onClose();
  };
  return (
    <>
      <SafeSheetLayout
        title={initialAccount ? "Edit Account" : "New Account"}
        onClose={onClose}
        isDragEnabled={true}
        footer={
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            form="add-account-form"
            className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] font-bold shadow-sm"
          >
            Save Account
          </motion.button>
        }
      >
          {" "}
          <form
            id="add-account-form"
            onSubmit={handleSave}
            className="space-y-5"
          >
            {" "}
            <div className="space-y-4">
              {" "}
              <input
                type="text"
                required
                placeholder="Account Name (e.g. HDFC)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20"
              />{" "}
              <div className="relative mt-2">
                {" "}
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-primary text-[24px] font-bold">
                  {getCurrencyConfig().symbol}
                </span>{" "}
                <input
                  type="number"
                  step="0.01"
                  placeholder={
                    initialAccount
                      ? "Current Balance"
                      : "Initial Balance (Optional)"
                  }
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  className="w-full pl-9 pr-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20"
                />{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                  Account Type
                </label>{" "}
                <div className="flex flex-wrap gap-2">
                  {accountTypes.map((t) => (
                    <React.Fragment key={t.id}>
                      <FilterChip
                        label={t.label}
                        isActive={type === t.id}
                        onClick={() => setType(t.id)}
                      />
                    </React.Fragment>
                  ))}{" "}
                </div>{" "}
              </div>{" "}
              <div>
                {" "}
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                  Color Code
                </label>{" "}
                <div className="flex flex-wrap gap-3">
                  {" "}
                  {ACCOUNT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className="w-10 h-10 rounded-full flex items-center justify-center transition-transform active:scale-95 shadow-sm"
                      style={{
                        backgroundColor: c,
                        border:
                          color === c
                            ? "3px solid var(--color-text-primary)"
                            : "3px solid transparent",
                      }}
                    />
                  ))}{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
          </form>{" "}
      </SafeSheetLayout>{" "}
    </>
  );
}
function AccountDetailSheet({
  account,
  onClose,
  transactions,
  getAccountBalance,
}: {
  account: Account;
  onClose: () => void;
  transactions: Transaction[];
  getAccountBalance: (a: Account) => number;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [isTransferring, setIsTransferring] = useState(false);
  const displayContext = useTransactionDisplayContext();
  
  const handleDeleteTx = async (id: string) => {
    await TransactionEngine.delete(id);
    setSelectedTx(null);
  };
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const balance = getAccountBalance(account);
  const accountTx = transactions
    .filter(
      (t) =>
        (t.accountId === account.id || t.toAccountId === account.id) &&
        !t.isPending,
    )
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const income = accountTx
    .filter((t) => t.accountId === account.id && t.type === "income")
    .reduce((acc, tx) => acc + tx.amount, 0);
  const expenses = accountTx
    .filter(
      (t) =>
        t.accountId === account.id &&
        t.category !== "Person Ledger" &&
        [
          "expense",
          "bill",
          "subscription",
          "loan_payment",
          "interest",
        ].includes(t.type),
    )
    .reduce((acc, tx) => acc + tx.amount, 0);
  const deleteAccount = async () => {
    if (
      confirm(
        "Are you sure you want to delete this account? Transactions will not be deleted but they will lose their account link.",
      )
    ) {
      await db.accounts.update(account.id!, { isDeleted: true, updatedAt: Date.now() });
      onClose();
    }
  };
  const getAccountIcon = (type: AccountType) => {
    switch (type) {
      case "cash":
        return <Wallet size={24} />;
      case "bank":
        return <Building2 size={24} />;
      case "upi":
        return <Smartphone size={24} />;
      case "credit_card":
        return <CreditCard size={24} />;
      case "wallet":
        return <Wallet size={24} />;
      case "loan_account":
        return <Landmark size={24} />;
      case "investment":
        return <PiggyBank size={24} />;
    }
  };
  if (isEditing) {
    return (
      <AddAccountSheet
        initialAccount={account}
        currentBalance={balance}
        onClose={() => {
          setIsEditing(false);
          onClose();
        }}
      />
    );
  }
  if (isTransferOpen) {
    return (
      <TransferSheet
        sourceAccount={account}
        onClose={() => setIsTransferOpen(false)}
        onComplete={() => setIsTransferOpen(false)}
      />
    );
  }
  return (
    <>
      {" "}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/40 z-[100] backdrop-blur-sm"
      />{" "}
      <SafeSheetLayout
        onClose={onClose}
        isDragEnabled={true}
        customHeader={
          <div className="flex-none flex items-center justify-between px-4 pt-5 pb-4 border-b border-border/50 bg-surface z-10 sticky top-0">
            <div className="flex items-center space-x-4">
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center text-white shadow-md"
                style={{ backgroundColor: account.color }}
              >
                {getAccountIcon(account.type)}
              </div>
              <div>
                <h2 className="text-[22px] font-bold text-text-primary leading-tight">
                  {account.name}
                </h2>
                <span className="text-[14px] font-medium text-text-secondary capitalize">
                  {account.type.replace("_", " ")}
                </span>
              </div>
            </div>
          </div>
        }
      >
          <div className="bg-background rounded-[24px] p-6 text-center border border-border relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-brand-gradient"></div>
            {" "}
            <div
              className="absolute top-0 right-0 p-3 opacity-20 text-text-primary"
            >
              {" "}
              {getAccountIcon(account.type)}{" "}
            </div>{" "}
            <p className="text-[14px] font-semibold text-text-secondary uppercase tracking-widest mb-2 relative z-10">
              Current Balance
            </p>{" "}
            <h3
              className={`text-[36px] font-black tracking-tight leading-none relative z-10 ${balance < 0 ? "text-danger" : "text-text-primary"}`}
            >
              {" "}
              {formatCurrency(balance)}{" "}
            </h3>{" "}
          </div>{" "}
          <div className="grid grid-cols-2 gap-3 mt-4">
            {" "}
            <div className="bg-success-bg border border-success/20 rounded-[20px] p-4 flex items-center">
              {" "}
              <div className="w-10 h-10 rounded-full bg-success/20 flex items-center justify-center text-success mr-3">
                {" "}
                <TrendingUp size={20} />{" "}
              </div>{" "}
              <div>
                {" "}
                <p className="text-[12px] font-semibold text-text-secondary uppercase">
                  In
                </p>{" "}
                <p className="text-[15px] font-bold text-success">
                  {formatCurrency(income)}
                </p>{" "}
              </div>{" "}
            </div>{" "}
            <div className="bg-danger-bg border border-danger/20 rounded-[20px] p-4 flex items-center">
              {" "}
              <div className="w-10 h-10 rounded-full bg-danger/20 flex items-center justify-center text-danger mr-3">
                {" "}
                <TrendingDown size={20} />{" "}
              </div>{" "}
              <div>
                {" "}
                <p className="text-[12px] font-semibold text-text-secondary uppercase">
                  Out
                </p>{" "}
                <p className="text-[15px] font-bold text-danger">
                  {formatCurrency(expenses)}
                </p>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          <div className="flex space-x-3 mt-4">
            {" "}
            <button
              onClick={() => setIsTransferOpen(true)}
              className="flex-1 bg-brand-gradient text-black font-bold border-0 py-3.5 rounded-[16px] font-bold flex items-center justify-center shadow-sm"
            >
              {" "}
              <ArrowRightLeft size={18} className="mr-2" /> Transfer{" "}
            </button>{" "}
            <button
              onClick={() => setIsEditing(true)}
              className="px-5 bg-surface border border-border text-text-primary rounded-[16px] font-bold flex items-center justify-center"
            >
              {" "}
              <Edit size={18} />{" "}
            </button>{" "}
            <button
              onClick={deleteAccount}
              className="px-5 bg-danger-bg border border-danger/20 text-danger rounded-[16px] font-bold flex items-center justify-center"
            >
              {" "}
              <Trash2 size={18} />{" "}
            </button>{" "}
          </div>{" "}
          <div className="mt-6">
          <h3 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 flex items-center">
            {" "}
            <Clock size={16} className="mr-2" /> Recent Activity{" "}
          </h3>{" "}
          {accountTx.length === 0 ? (
            <p className="text-center text-text-secondary py-10 text-[15px]">
              No transactions yet.
            </p>
          ) : (
            <div className="bg-surface rounded-2xl border border-border overflow-hidden pb-2 mb-10 mt-2">
              <div className="flex flex-col">
                {accountTx.map((tx, index) => {
                  const isLast = index === accountTx.length - 1;
                  const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(tx, displayContext);
                  
                  return (
                    <TransactionListItem
                      key={tx.id}
                      id={tx.id!}
                      type={tx.type}
                      primaryLabel={primaryLabel}
                      secondaryLabel={`${secondaryLabel ? `${secondaryLabel} · ` : ""}${new Date(tx.date).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric"
                      })}`}
                      amount={tx.amount}
                      category={tx.category}
                      subcategory={tx.note}
                      onClick={() => setSelectedTx(tx)}
                      hideDivider={isLast}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </SafeSheetLayout>
      <AnimatePresence>
        {selectedTx && (
          <TransactionDetailSheet
            transaction={selectedTx}
            onClose={() => setSelectedTx(null)}
            onDelete={handleDeleteTx}
          />
        )}
      </AnimatePresence>
    </>
  );
}
function TransferSheet({
  sourceAccount,
  onClose,
  onComplete,
}: {
  sourceAccount: Account;
  onClose: () => void;
  onComplete: () => void;
}) {
  const accounts = useLiveQuery(() => db.accounts.filter(a => !a.isDeleted).toArray()) || [];
  const otherAccounts = accounts.filter((a) => a.id !== sourceAccount.id);
  const [amount, setAmount] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !toAccountId) return;
    await db.transactions.add({
      id: uuidv4(),
      type: "transfer",
      category: "Transfer",
      amount: Number(amount),
      accountId: sourceAccount.id,
      toAccountId: toAccountId,
      date,
      note,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    onComplete();
  };
  return (
    <>
      {" "}
      <SafeSheetLayout
        title="Transfer Funds"
        onClose={onClose}
        isDragEnabled={true}
      >
        {otherAccounts.length === 0 ? (
          <div className="text-center py-10">
            {" "}
            <p className="text-text-secondary mb-4">
              You need at least two accounts to make a transfer.
            </p>{" "}
          </div>
        ) : (
          <form
            id="transfer-form"
            onSubmit={handleTransfer}
            className="space-y-4"
          >
            {" "}
            <div className="relative">
              {" "}
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-primary text-[24px] font-bold">
                {getCurrencyConfig().symbol}
              </span>{" "}
              <input
                type="number"
                step="0.01"
                required
                placeholder="Amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full pl-9 pr-5 py-4 bg-background border border-border rounded-2xl text-[24px] font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 text-center"
              />{" "}
            </div>{" "}
            <div className="flex items-center justify-between bg-background p-4 rounded-2xl border border-border">
              {" "}
              <div className="flex items-center space-x-3">
                {" "}
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white"
                  style={{ backgroundColor: sourceAccount.color }}
                >
                  {" "}
                  <ArrowUpRight size={18} />{" "}
                </div>{" "}
                <div>
                  {" "}
                  <p className="text-[13px] text-text-secondary uppercase font-semibold">
                    From
                  </p>{" "}
                  <p className="text-[15px] font-bold text-text-primary">
                    {sourceAccount.name}
                  </p>{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
            <div className="flex items-center justify-between bg-background p-4 rounded-2xl border border-border">
              {" "}
              <div className="flex items-center space-x-3">
                {" "}
                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-surface text-text-secondary border border-border">
                  {" "}
                  <ArrowDownRight size={18} />{" "}
                </div>{" "}
                <div className="flex-1">
                  {" "}
                  <p className="text-[13px] text-text-secondary uppercase font-semibold">
                    To
                  </p>{" "}
                  <select
                    required
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    className="w-full bg-transparent text-[15px] font-bold text-text-primary focus:outline-none appearance-none"
                  >
                    {" "}
                    <option value="" disabled>
                      Select Account
                    </option>{" "}
                    {otherAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}{" "}
                  </select>{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
            <input
              type="datetime-local"
              required
              max={DateUtils.getLocalDatetimeInput(new Date().toISOString())}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
              className="w-full px-5 py-4 bg-background border border-border rounded-2xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20"
            />{" "}
            <input
              type="text"
              placeholder="Transaction Label / Notes (Optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-5 py-4 bg-background border border-border rounded-2xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20"
            />{" "}
            <motion.button
              whileTap={{ scale: 0.98 }}
              type="submit"
              className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] font-bold shadow-sm mt-4"
            >
              {" "}
              Confirm Transfer{" "}
            </motion.button>{" "}
          </form>
        )}
      </SafeSheetLayout>
    </>
  );
}
