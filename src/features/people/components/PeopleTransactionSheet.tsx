import { v4 as uuidv4 } from "uuid";
import { useToast } from "@/src/features/core/context/ToastContext";
import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { X,
  Search,
  UserPlus,
  Check,
  ArrowUpRight,
  ArrowDownRight,
  Camera, } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { Person,
  Transaction,
  RepaymentPlan,
} from "@/src/features/core/types/types";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { CategorySelect } from "../../categories/components/CategorySelect";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { FieldLabel } from "@/src/features/core/components/FieldLabel";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialPersonId?: string;
  editingTx?: Transaction;
}
const toLocalDatetime = (isoString?: string) => {
  return DateUtils.getLocalDatetimeInput(isoString);
};
export function PeopleTransactionSheet({
  isOpen,
  onClose,
  initialPersonId,
  editingTx,
}: Props) {
  const { toast } = useToast();
  const allPeople = useLiveQuery(() => db.people.toArray()) || [];
  /* Person State */ const [searchTerm, setSearchTerm] = useState("");
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);
  const personTransactions = useLiveQuery(
    () =>
      selectedPerson
        ? db.transactions
            .toArray()
            .then((arr) =>
              arr.filter(
                (t) => t.personId === selectedPerson.id && !t.isDeleted,
              ),
            )
        : [],
    [selectedPerson],
  );
  const activeLoans = useMemo(() => {
    if (!personTransactions) return [];
    return personTransactions.filter(
      (t) =>
        (t.type === "loan_given" || t.type === "loan_received") &&
        t.repaymentPlan,
    );
  }, [personTransactions]);

  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  /* New/Edit Person State */ const [personPhone, setPersonPhone] =
    useState("");
  const [personCountryCode, setPersonCountryCode] = useState("+91");
  const [personEmail, setPersonEmail] = useState("");
  const [personUpiId, setPersonUpiId] = useState("");
  const [personRelationship, setPersonRelationship] = useState("");
  const [personNotes, setPersonNotes] = useState("");
  const [showPersonDetails, setShowPersonDetails] = useState(false);
  /* Transaction State */ const [txType, setTxType] = useState<
    "lend" | "borrow" | "repayment"
  >("lend");
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10));
  const [note, setNote] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  /* Repayment State */ const [repaymentType, setRepaymentType] = useState<
    "one-time" | "installments" | "standard-emi"
  >("one-time");
  const sortedCategories = useMemo(
    () => [...categories]
      .filter(c => {
        if (c.isArchived) return false;
        if (c.type === 'both') return true;
        const isIncome = txType === "borrow" || (txType === "repayment" && activeLoans.find(l => l.id === selectedLoanId)?.type === "loan_given");
        return c.type === (isIncome ? 'income' : 'expense');
      })
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))),
    [categories, txType, activeLoans, selectedLoanId]
  );
  const [dueDate, setDueDate] = useState("");
  /* Installments */ const [splitMethod, setSplitMethod] = useState<
    "months" | "amount"
  >("months");
  const [tenureMonths, setTenureMonths] = useState("");
  const [emiAmount, setEmiAmount] = useState("");
  const [emiStartDate, setEmiStartDate] = useState("");
  /* Standard EMI */ const [interestRate, setInterestRate] = useState("");
  const [calculationType, setCalculationType] = useState<"reducing" | "flat">(
    "reducing",
  );
  const initializedRef = React.useRef(false);
  useEffect(() => {
    if (!isOpen) {
      initializedRef.current = false;
    }
  }, [isOpen]);
  /* Initialization */ useEffect(() => {
    if (isOpen && !initializedRef.current) {
      let isReadyToInit = true;
      if (initialPersonId) {
        const p = allPeople.find((p) => p.id === initialPersonId);
        if (p) {
          setSelectedPerson(p);
          setSearchTerm(p.name);
          populatePersonDetails(p);
        } else if (allPeople.length === 0) {
          /* wait for allPeople to load */ isReadyToInit = false;
        }
      }
      if (isReadyToInit) {
        if (editingTx) {
          setTxType(editingTx.type === "loan_given" ? "lend" : "borrow");
          setAmount(editingTx.amount.toString());
          setDate(toLocalDatetime(editingTx.date));
          setNote(editingTx.note || "");
      setReceiptUrl(editingTx.receiptUrl || "");
          if (editingTx.repaymentPlan) {
            const rp = editingTx.repaymentPlan;
            setRepaymentType(rp.type);
            if (rp.type === "one-time") {
              setDueDate(rp.dueDate ? toLocalDatetime(rp.dueDate) : "");
            } else if (rp.type === "installments") {
              setTenureMonths(rp.tenureMonths?.toString() || "");
              setEmiAmount(rp.emiAmount?.toString() || "");
              setEmiStartDate(rp.emiStartDate ? toLocalDatetime(rp.emiStartDate) : "");
            } else if (rp.type === "standard-emi") {
              setTenureMonths(rp.tenureMonths?.toString() || "");
              setEmiAmount(rp.emiAmount?.toString() || "");
              setInterestRate(rp.interestRate?.toString() || "");
              setCalculationType(rp.calculationType || "reducing");
              setEmiStartDate(rp.emiStartDate ? toLocalDatetime(rp.emiStartDate) : "");
            }
          }
        } else {
          /* Reset defaults */ setAmount("");
          setNote("");
      setReceiptUrl("");
          setRepaymentType("one-time");
          setDueDate("");
          setTenureMonths("");
          setEmiAmount("");
          setEmiStartDate("");
          setInterestRate("");
          if (!initialPersonId) {
            setSelectedPerson(null);
            setSearchTerm("");
            setPersonPhone("");
            setPersonCountryCode("+91");
            setPersonEmail("");
            setPersonUpiId("");
            setPersonRelationship("");
            setPersonNotes("");
            setShowPersonDetails(false);
          }
        }
        initializedRef.current = true;
      }
    }
  }, [isOpen, initialPersonId, editingTx, allPeople]);
  const populatePersonDetails = (p: Person) => {
    if (p.phone) {
      const match = String(p.phone).match(/^(\+\d{1,4})\s*(\d+)$/);
      if (match) {
        setPersonCountryCode(match[1]);
        setPersonPhone(match[2]);
      } else {
        setPersonCountryCode("+91");
        setPersonPhone(String(p.phone).replace(/[^0-9]/g, ''));
      }
    } else {
      setPersonCountryCode("+91");
      setPersonPhone("");
    }
    setPersonEmail(p.email || "");
    setPersonUpiId(p.upiId || "");
    setPersonRelationship(p.relationship || "");
    setPersonNotes(p.notes || "");
  };
  /* Auto calculations for installments */ useEffect(() => {
    if (repaymentType === "installments") {
      const p = Number(amount) || 0;
      if (splitMethod === "months" && Number(tenureMonths) > 0) {
        setEmiAmount((p / Number(tenureMonths)).toFixed(2));
      } else if (splitMethod === "amount" && Number(emiAmount) > 0) {
        setTenureMonths(Math.ceil(p / Number(emiAmount)).toString());
      }
    }
  }, [amount, tenureMonths, emiAmount, splitMethod, repaymentType]);
  /* Auto calculations for Standard EMI */ useEffect(() => {
    if (repaymentType === "standard-emi") {
      const p = Number(amount) || 0;
      const rStr = Number(interestRate) || 0;
      const t = Number(tenureMonths) || 0;
      if (p > 0 && rStr > 0 && t > 0) {
        if (calculationType === "reducing") {
          const r = rStr / 12 / 100;
          const emi = (p * r * Math.pow(1 + r, t)) / (Math.pow(1 + r, t) - 1);
          setEmiAmount(emi.toFixed(2));
        } else {
          /* Flat */ const totalInterest = p * (rStr / 100) * (t / 12);
          const emi = (p + totalInterest) / t;
          setEmiAmount(emi.toFixed(2));
        }
      } else {
        setEmiAmount("");
      }
    }
  }, [amount, interestRate, tenureMonths, calculationType, repaymentType]);
  const filteredPeople = useMemo(() => {
    if (!searchTerm) return [];
    return allPeople.filter((p) =>
      (p.name || "").toLowerCase().includes((searchTerm || "").toLowerCase()),
    );
  }, [searchTerm, allPeople]);
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) {
      toast("Person name is required", "error");
      return;
    }
    const parsedAmount = Number(amount);
    const hasAmount = amount !== "" && !isNaN(parsedAmount);
    if (editingTx && !hasAmount) {
      toast("Valid amount is required to update the transaction.", "error");
      return;
    }
    let pId = selectedPerson?.id;
    /* Save or update person */ const personData = {
      name: searchTerm.trim(),
      phone: personPhone.trim() ? `${personCountryCode} ${personPhone.trim()}` : "",
      email: personEmail.trim(),
      upiId: personUpiId.trim(),
      relationship: personRelationship.trim(),
      notes: personNotes.trim(),
    };
    if (pId) {
      await db.people.update(pId, { ...personData, updatedAt: Date.now() });
    } else {
      pId = uuidv4();
      await db.people.add({
        ...personData,
        id: pId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
    const rp: RepaymentPlan = {
      type: repaymentType,
      dueDate:
        repaymentType === "one-time" && dueDate
          ? DateUtils.serializeLocalTimestamp(dueDate)
          : undefined,
      emiAmount:
        repaymentType === "installments" || repaymentType === "standard-emi"
          ? Number(emiAmount)
          : undefined,
      tenureMonths:
        repaymentType === "installments" || repaymentType === "standard-emi"
          ? Number(tenureMonths)
          : undefined,
      interestRate:
        repaymentType === "standard-emi" ? Number(interestRate) : undefined,
      calculationType:
        repaymentType === "standard-emi" ? calculationType : undefined,
      emiStartDate:
        (repaymentType === "installments" || repaymentType === "standard-emi") && emiStartDate
          ? DateUtils.serializeLocalTimestamp(emiStartDate)
          : undefined,
    };
    if (hasAmount || editingTx) {
      const txData = {
        personId: pId,
        amount: parsedAmount,
        type:
          txType === "lend"
            ? ("loan_given" as const)
            : txType === "borrow"
              ? ("loan_received" as const)
              : (activeLoans.find(l => l.id === selectedLoanId)?.type === "loan_given" 
                  ? "refund" as const 
                  : "loan_payment" as const),
        loanId:
          txType === "repayment" ? selectedLoanId || undefined : undefined,
        categoryId: categories.find((c) => c.name === selectedCategory)?.id,
        category: selectedCategory,
        date: DateUtils.serializeLocalTimestamp(date) as string,
        note: note.trim(),
        receiptUrl: receiptUrl || undefined,
        repaymentPlan: txType === "repayment" ? undefined : rp,
      };
      if (editingTx) {
        await TransactionEngine.update(editingTx.id, txData);
      } else {
        await TransactionEngine.add(txData);
      }
    }
    toast(editingTx ? "Transaction updated" : hasAmount ? "Transaction added" : "Person saved", "success");
    onClose();
  };
  return createPortal(
    <>
    <AnimatePresence>
      {" "}
      {isOpen && (
        <>
          <SafeSheetLayout
            title={editingTx ? "Edit Transaction" : "New Transaction"}
            onClose={onClose}
            isDragEnabled={true}
            footer={
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                form="people-transaction-form"
                disabled={!amount || Number(amount) <= 0 || !selectedCategory || !date || !note}
                className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-lg shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {editingTx ? "Save Changes" : amount ? "Add Transaction" : "Save Person"}
              </motion.button>
            }
          >
            <form
              id="people-transaction-form"
              onSubmit={handleSave}
              className="space-y-5"
            >
              {/* Person Section */}{" "}
              <div className="relative">
                {" "}
                <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                  Person
                </label>{" "}
                <div className="relative">
                  {" "}
                  <Search
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary"
                  />{" "}
                  <input
                    type="text"
                    required
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setShowDropdown(true);
                      if (selectedPerson) {
                        setSelectedPerson(null);
                        setPersonPhone("");
                        setPersonCountryCode("+91");
                        setPersonEmail("");
                        setPersonUpiId("");
                        setPersonRelationship("");
                        setPersonNotes("");
                      }
                    }}
                    onFocus={() => setShowDropdown(true)}
                    className="w-full pl-11 pr-4 py-3.5 bg-background border border-border rounded-xl text-[16px] focus:outline-none focus:ring-2 focus:ring-primary/20"
                    placeholder="Enter person's name"
                  />{" "}
                  {selectedPerson && (
                    <Check
                      size={18}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-success"
                    />
                  )}{" "}
                </div>{" "}
                {showDropdown && searchTerm && !selectedPerson && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-surface border border-border rounded-xl shadow-lg z-20 max-h-48 overflow-y-auto overflow-x-hidden">
                    {" "}
                    {filteredPeople.map((p) => (
                      <div
                        key={p.id}
                        onClick={() => {
                          setSelectedPerson(p);
                          setSearchTerm(p.name);
                          setShowDropdown(false);
                          populatePersonDetails(p);
                        }}
                        className="px-4 py-3 border-b border-border/50 hover:bg-background cursor-pointer flex items-center justify-between"
                      >
                        {" "}
                        <span className="font-medium text-text-primary">
                          {p.name}
                        </span>{" "}
                        {p.phone && (
                          <span className="text-sm text-text-secondary">
                            {p.phone}
                          </span>
                        )}{" "}
                      </div>
                    ))}{" "}
                    <div
                      onClick={() => {
                        setShowDropdown(false);
                        setShowPersonDetails(true);
                      }}
                      className="px-4 py-3 hover:bg-background cursor-pointer flex items-center text-primary font-medium"
                    >
                      {" "}
                      <UserPlus size={16} className="mr-2" /> Create "
                      {searchTerm}"{" "}
                    </div>{" "}
                  </div>
                )}{" "}
              </div>{" "}
              {/* Person Details Expansion */}{" "}
              {(selectedPerson ||
                (!selectedPerson && searchTerm && !showDropdown)) && (
                <div className="space-y-4 bg-background/50 p-4 rounded-xl border border-border/50">
                  {" "}
                  <div
                    className="flex justify-between items-center cursor-pointer"
                    onClick={() => setShowPersonDetails(!showPersonDetails)}
                  >
                    {" "}
                    <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest">
                      Contact Info (Optional)
                    </span>{" "}
                    <span className="text-primary text-sm font-medium">
                      {showPersonDetails ? "Hide" : "Edit"}
                    </span>{" "}
                  </div>{" "}
                  {showPersonDetails && (
                    <div className="space-y-3 pt-2">
                      {" "}
                      <div>
                        {" "}
                        <div className="flex bg-background border border-border rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-primary/20">
                          <select
                            value={personCountryCode}
                            onChange={(e) => setPersonCountryCode(e.target.value)}
                            className="px-3 py-3 bg-transparent border-none text-[14px] w-[95px] shrink-0 focus:outline-none appearance-none"
                          >
                            <option value="+91">+91 (IN)</option>
                            <option value="+1">+1 (US)</option>
                            <option value="+44">+44 (UK)</option>
                            <option value="+61">+61 (AU)</option>
                            <option value="+81">+81 (JP)</option>
                            <option value="+971">+971 (AE)</option>
                            <option value="+65">+65 (SG)</option>
                          </select>
                          <div className="w-px bg-border my-2"></div>
                          <input
                            type="tel"
                            placeholder="Phone"
                            value={personPhone}
                            onChange={(e) => setPersonPhone(e.target.value)}
                            className="flex-1 min-w-0 px-4 py-3 bg-transparent border-none text-[14px] focus:outline-none"
                          />{" "}
                        </div>
                      </div>{" "}
                      <div>
                        {" "}
                        <input
                          type="email"
                          placeholder="Email"
                          value={personEmail}
                          onChange={(e) => setPersonEmail(e.target.value)}
                          className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[14px]"
                        />{" "}
                      </div>{" "}
                      <div className="grid grid-cols-2 gap-3">
                        {" "}
                        <div>
                          {" "}
                          <input
                            type="text"
                            placeholder="UPI ID"
                            value={personUpiId}
                            onChange={(e) => setPersonUpiId(e.target.value)}
                            className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[14px]"
                          />{" "}
                        </div>{" "}
                        <div>
                          {" "}
                          <input
                            type="text"
                            placeholder="Relationship"
                            value={personRelationship}
                            onChange={(e) =>
                              setPersonRelationship(e.target.value)
                            }
                            className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[14px]"
                          />{" "}
                        </div>{" "}
                      </div>{" "}
                    </div>
                  )}{" "}
                </div>
              )}{" "}
              {/* Transaction Type */}{" "}
              <div className="grid grid-cols-3 gap-2">
                {" "}
                <button
                  type="button"
                  onClick={() => setTxType("lend")}
                  className={`py-3 rounded-xl flex flex-col sm:flex-row items-center justify-center text-[12px] sm:text-[14px] font-bold border transition-all px-1 ${txType === "lend" ? "bg-success-bg border-success/30 text-success" : "bg-background border-border text-text-secondary"}`}
                >
                  {" "}
                  <ArrowUpRight size={16} className="mb-1 sm:mb-0 sm:mr-1.5" /> Lent{" "}
                </button>{" "}
                <button
                  type="button"
                  onClick={() => setTxType("borrow")}
                  className={`py-3 rounded-xl flex flex-col sm:flex-row items-center justify-center text-[12px] sm:text-[14px] font-bold border transition-all px-1 ${txType === "borrow" ? "bg-danger-bg border-danger/30 text-danger" : "bg-background border-border text-text-secondary"}`}
                >
                  {" "}
                  <ArrowDownRight size={16} className="mb-1 sm:mb-0 sm:mr-1.5" /> Borrow{" "}
                </button>{" "}
                <button
                  type="button"
                  onClick={() => setTxType("repayment")}
                  className={`py-3 rounded-xl flex flex-col sm:flex-row items-center justify-center text-[12px] sm:text-[14px] font-bold border transition-all px-1 ${txType === "repayment" ? "bg-primary/20 border-primary/50 text-primary" : "bg-background border-border text-text-secondary"}`}
                >
                  {" "}
                  <Check size={16} className="mb-1 sm:mb-0 sm:mr-1.5" /> Repayment{" "}
                </button>{" "}
              </div>{" "}
              {txType === "repayment" && (
                <div className="space-y-4">
                  {" "}
                  <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                    Select Transaction to Repay
                  </label>{" "}
                  {!selectedPerson ? (
                    <div className="text-[13px] text-text-secondary p-4 bg-background border border-border rounded-xl">
                      Please select a person first.
                    </div>
                  ) : activeLoans.length === 0 ? (
                    <div className="text-[13px] text-text-secondary p-4 bg-background border border-border rounded-xl">
                      No active plans found for this person.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[200px] overflow-y-auto overflow-x-hidden">
                      {" "}
                      {activeLoans.map((loan) => (
                        <div
                          key={loan.id}
                          onClick={() => setSelectedLoanId(loan.id)}
                          className={`p-4 rounded-xl border cursor-pointer transition-all ${selectedLoanId === loan.id ? "bg-brand-gradient/10 border-brand-gradient" : "bg-background border-border hover:bg-surface"}`}
                        >
                          {" "}
                          <div className="flex justify-between items-center mb-1">
                            {" "}
                            <span className="font-semibold text-text-primary">
                              {formatCurrency(loan.amount)}
                            </span>{" "}
                            <span className="text-[12px] px-2 py-0.5 rounded bg-surface border border-border">
                              {loan.repaymentPlan?.type}
                            </span>{" "}
                          </div>{" "}
                          <div className="text-[12px] text-text-secondary">
                            {DateUtils.formatLocalTimestamp(loan.date)}{" "}
                            {loan.note ? `- ${loan.note}` : ""}
                          </div>{" "}
                        </div>
                      ))}{" "}
                    </div>
                  )}{" "}
                </div>
              )}{" "}
              {/* Amount */}{" "}
              <div className="relative">
                {" "}
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-primary text-[24px] font-bold">
                  {getCurrencyConfig().symbol}
                </span>{" "}
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-11 pr-5 py-4 bg-background border border-border rounded-2xl text-2xl font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                  placeholder="0.00"
                />{" "}
              </div>{" "}
              {txType !== "repayment" && (
                <div className="mb-4">
                  {" "}
                  <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-2 block ml-1">
                    Settlement Plan
                  </label>{" "}
                  <div className="grid grid-cols-3 gap-2">
                    {" "}
                    <button
                      type="button"
                      onClick={() => setRepaymentType("one-time")}
                      className={`py-2.5 rounded-xl text-[11px] sm:text-[13px] font-bold border transition-all px-1 ${repaymentType === "one-time" ? "bg-primary border-primary text-primary-foreground" : "bg-background border-border text-text-secondary"}`}
                    >
                      One-Time
                    </button>{" "}
                    <button
                      type="button"
                      onClick={() => setRepaymentType("installments")}
                      className={`py-2.5 rounded-xl text-[11px] sm:text-[13px] font-bold border transition-all px-1 ${repaymentType === "installments" ? "bg-primary border-primary text-primary-foreground" : "bg-background border-border text-text-secondary"}`}
                    >
                      Installment
                    </button>{" "}
                    <button
                      type="button"
                      onClick={() => setRepaymentType("standard-emi")}
                      className={`py-2.5 rounded-xl text-[11px] sm:text-[13px] font-bold border transition-all px-1 ${repaymentType === "standard-emi" ? "bg-primary border-primary text-primary-foreground" : "bg-background border-border text-text-secondary"}`}
                    >
                      Standard EMI
                    </button>{" "}
                  </div>{" "}
                </div>
              )}{" "}
              {/* Date & Note */}{" "}
              <div className="grid grid-cols-1 gap-4 mb-4">
                {" "}
                <div>
                  {" "}
                  <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                    Transaction Date
                  </label>{" "}
                  <input
                    type="date"
                    required
                    max={DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)}
                    value={date}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val && val > DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)) return;
                      setDate(val);
                    }}
                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                    className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                  />{" "}
                </div>{" "}
                <div>
                  {" "}
                  <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                    Transaction Label / Notes
                  </label>{" "}
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="What was this for? *"
                    className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                  />{" "}
                </div>{" "}
              </div>{" "}
              
              <div className="mb-4">
                <FieldLabel className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1" required>
                  Category
                </FieldLabel>
                <CategorySelect
                  value={selectedCategory}
                  onChange={(e: any) => setSelectedCategory(e.target.value)}
                  type={txType === "borrow" ? "income" : "expense"}
                  className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-2 block">
                  Attachment
                </label>
                <button
                  type="button"
                  onClick={() => setShowReceiptPicker(true)}
                  className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-background transition-colors overflow-hidden relative"
                >
                  {receiptUrl ? (
                    <img src={receiptUrl} alt="Receipt" className="max-h-full object-contain" />
                  ) : (
                    <>
                      <Camera size={24} className="mb-2 text-text-secondary" />
                      <span className="text-[14px] font-semibold text-text-secondary">Attach Receipt</span>
                    </>
                  )}
                </button>
              </div>
              {txType !== "repayment" && (
                <div className="space-y-4">
                  {" "}
                  {/* One-Time Details */}{" "}
                  {repaymentType === "one-time" && (
                    <div>
                      {" "}
                      <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                        Due Date
                      </label>{" "}
                      <input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                        className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                      />{" "}
                    </div>
                  )}{" "}
                  {/* Installment Details */}{" "}
                  {repaymentType === "installments" && (
                    <div className="space-y-4 bg-background/30 p-4 rounded-xl border border-border">
                      {" "}
                      <div className="flex space-x-4 mb-2">
                        {" "}
                        <label className="flex items-center space-x-2 text-[14px]">
                          {" "}
                          <input
                            type="radio"
                            checked={splitMethod === "months"}
                            onChange={() => setSplitMethod("months")}
                            className="accent-primary"
                          />{" "}
                          <span>Split by months</span>{" "}
                        </label>{" "}
                        <label className="flex items-center space-x-2 text-[14px]">
                          {" "}
                          <input
                            type="radio"
                            checked={splitMethod === "amount"}
                            onChange={() => setSplitMethod("amount")}
                            className="accent-primary"
                          />{" "}
                          <span>Split by monthly amount</span>{" "}
                        </label>{" "}
                      </div>{" "}
                      <div className="grid grid-cols-2 gap-3">
                        {" "}
                        <div>
                          {" "}
                          <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                            Months
                          </label>{" "}
                          <input
                            type="number"
                            required
                            value={tenureMonths}
                            onChange={(e) => setTenureMonths(e.target.value)}
                            readOnly={splitMethod === "amount"}
                            className={`w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] ${splitMethod === "amount" ? "opacity-50" : ""} max-w-full`}
                            placeholder="e.g. 12"
                          />{" "}
                        </div>{" "}
                        <div>
                          {" "}
                          <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                            Monthly EMI
                          </label>{" "}
                          <input
                            type="number"
                            placeholder={`${getCurrencyConfig().symbol} 0.00`}
                            value={emiAmount}
                            onChange={(e) => setEmiAmount(e.target.value)}
                            readOnly={splitMethod === "months"}
                            className={`w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] ${splitMethod === "months" ? "opacity-50" : ""} max-w-full`}
                          />{" "}
                        </div>{" "}
                      </div>{" "}
                      <div>
                        {" "}
                        <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                          EMI Start Date (Optional)
                        </label>{" "}
                        <input
                          type="date"
                          value={emiStartDate}
                          onChange={(e) => setEmiStartDate(e.target.value)}
                          onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                          className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                        />{" "}
                      </div>
                    </div>
                  )}{" "}
                  {/* Standard EMI Details */}{" "}
                  {repaymentType === "standard-emi" && (
                    <div className="space-y-4 bg-background/30 p-4 rounded-xl border border-border">
                      {" "}
                      <div className="flex space-x-4 mb-2">
                        {" "}
                        <label className="flex items-center space-x-2 text-[14px]">
                          {" "}
                          <input
                            type="radio"
                            checked={calculationType === "reducing"}
                            onChange={() => setCalculationType("reducing")}
                            className="accent-primary"
                          />{" "}
                          <span>Reducing Balance</span>{" "}
                        </label>{" "}
                        <label className="flex items-center space-x-2 text-[14px]">
                          {" "}
                          <input
                            type="radio"
                            checked={calculationType === "flat"}
                            onChange={() => setCalculationType("flat")}
                            className="accent-primary"
                          />{" "}
                          <span>Flat Interest</span>{" "}
                        </label>{" "}
                      </div>{" "}
                      <div className="grid grid-cols-2 gap-3">
                        {" "}
                        <div>
                          {" "}
                          <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                            Interest Rate (%)
                          </label>{" "}
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={interestRate}
                            onChange={(e) => setInterestRate(e.target.value)}
                            className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                            placeholder="e.g. 12.5"
                          />{" "}
                        </div>{" "}
                        <div>
                          {" "}
                          <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                            Tenure (Months)
                          </label>{" "}
                          <input
                            type="number"
                            required
                            value={tenureMonths}
                            onChange={(e) => setTenureMonths(e.target.value)}
                            className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                            placeholder="e.g. 12"
                          />{" "}
                        </div>{" "}
                      </div>{" "}
                      <div>
                        {" "}
                        <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                          EMI Start Date (Optional)
                        </label>{" "}
                        <input
                          type="date"
                          value={emiStartDate}
                          onChange={(e) => setEmiStartDate(e.target.value)}
                          onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                          className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                        />{" "}
                      </div>
                      {emiAmount && (
                        <div className="pt-2 border-t border-border/50 flex justify-between items-center">
                          {" "}
                          <span className="text-[14px] text-text-secondary">
                            Calculated EMI:
                          </span>{" "}
                          <span className="text-[16px] font-bold text-text-primary">
                            {getCurrencyConfig().symbol}{emiAmount}
                          </span>{" "}
                        </div>
                      )}{" "}
                    </div>
                  )}{" "}
                </div>
              )}{" "}
            </form>
          </SafeSheetLayout>
        </>
      )}{" "}
    </AnimatePresence>

      {showReceiptPicker && (
        <ReceiptSourcePicker
          onClose={() => setShowReceiptPicker(false)}
          onFileSelected={(file) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              setReceiptUrl(reader.result as string);
              setShowReceiptPicker(false);
            };
            reader.readAsDataURL(file);
          }}
        />
      )}
    </>,
    document.body
  );
}
