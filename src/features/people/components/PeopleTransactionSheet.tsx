import { v4 as uuidv4 } from "uuid";
import { useToast } from "@/src/features/core/context/ToastContext";
import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import {
  Search,
  UserPlus,
  Check,
  ArrowUpRight,
  ArrowDownRight,
  Camera,
  ShieldAlert,
} from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import {
  Person,
  PersonAgreement,
  UnifiedRepaymentType,
  EmiMethod,
  RepaymentKind,
} from "@/src/features/core/types/types";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { PeopleEngine } from "../utils/peopleEngine";
import {
  buildEmiInstallments,
  checkHistoricalEditSafety,
} from "@/src/features/core/utils/RepaymentEngine";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { getLocalTodayDate, isFutureDate } from "@/src/features/core/utils/date-policy";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialPersonId?: string;
  editingAgreement?: PersonAgreement;
}

export function PeopleTransactionSheet({
  isOpen,
  onClose,
  initialPersonId,
  editingAgreement,
}: Props) {
  const { toast } = useToast();

  const allPeople = useLiveQuery(() => db.people.toArray()) || [];
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);

  const personAgreements = useLiveQuery(
    () =>
      selectedPerson
        ? db.peopleAgreements
            .where("personId")
            .equals(selectedPerson.id)
            .filter((a) => !a.isDeleted && a.status === "active")
            .toArray()
        : [],
    [selectedPerson],
  ) || [];

  const existingAgreementRepayments = useLiveQuery(
    () =>
      editingAgreement
        ? db.peopleRepayments
            .where("agreementId")
            .equals(editingAgreement.id)
            .filter((r) => !r.isDeleted)
            .toArray()
        : [],
    [editingAgreement?.id],
  ) || [];

  const editSafety = useMemo(
    () => checkHistoricalEditSafety(existingAgreementRepayments),
    [existingAgreementRepayments],
  );

  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  // Person optional contact state
  const [personPhone, setPersonPhone] = useState("");
  const [personCountryCode, setPersonCountryCode] = useState("+91");
  const [personEmail, setPersonEmail] = useState("");
  const [personUpiId, setPersonUpiId] = useState("");
  const [personRelationship, setPersonRelationship] = useState("");
  const [personNotes, setPersonNotes] = useState("");
  const [showPersonDetails, setShowPersonDetails] = useState(false);

  // Agreement / Repayment state
  const [txType, setTxType] = useState<"lend" | "borrow" | "repayment">("lend");
  const [selectedAgreementId, setSelectedAgreementId] = useState<string | null>(null);
  const [repaymentKind, setRepaymentKind] = useState<RepaymentKind>("principal_reduction");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => DateUtils.todayCalendarDate());
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");

  // Plan terms
  const [repaymentType, setRepaymentType] = useState<UnifiedRepaymentType>("one-time");
  const [dueDate, setDueDate] = useState("");
  const [emiMethod, setEmiMethod] = useState<EmiMethod>("installment_count");
  const [tenureMonths, setTenureMonths] = useState("6");
  const [emiAmount, setEmiAmount] = useState("");
  const [emiStartDate, setEmiStartDate] = useState("");
  const [monthlyInterestRate, setMonthlyInterestRate] = useState("2");

  const initializedRef = React.useRef(false);
  useEffect(() => {
    if (!isOpen) {
      initializedRef.current = false;
    }
  }, [isOpen]);

  const populatePersonDetails = (p: Person) => {
    if (p.phone) {
      const match = String(p.phone).match(/^(\+\d{1,4})\s*(\d+)$/);
      if (match) {
        setPersonCountryCode(match[1]);
        setPersonPhone(match[2]);
      } else {
        setPersonCountryCode("+91");
        setPersonPhone(String(p.phone).replace(/[^0-9]/g, ""));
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

  useEffect(() => {
    if (isOpen && !initializedRef.current) {
      let isReadyToInit = true;
      if (initialPersonId) {
        const p = allPeople.find((person) => person.id === initialPersonId);
        if (p) {
          setSelectedPerson(p);
          setSearchTerm(p.name);
          populatePersonDetails(p);
        } else if (allPeople.length === 0) {
          isReadyToInit = false;
        }
      }

      if (isReadyToInit) {
        if (editingAgreement) {
          setTxType(editingAgreement.direction === "lent" ? "lend" : "borrow");
          setAmount(editingAgreement.principalAmount.toString());
          setDate(DateUtils.getCalendarDate(editingAgreement.startDate) || DateUtils.todayCalendarDate());
          setTitle(editingAgreement.title || "");
          setNotes(editingAgreement.notes || "");
          setReceiptUrl(editingAgreement.receiptUrl || "");
          setRepaymentType(editingAgreement.repaymentType || "one-time");
          setDueDate(editingAgreement.dueDate ? DateUtils.getCalendarDate(editingAgreement.dueDate) : "");
          setEmiMethod(editingAgreement.emiMethod || "installment_count");
          setTenureMonths(editingAgreement.tenureMonths?.toString() || "6");
          setEmiAmount(editingAgreement.emiAmount?.toString() || "");
          setEmiStartDate(
            editingAgreement.emiStartDate ? DateUtils.getCalendarDate(editingAgreement.emiStartDate) : "",
          );
          setMonthlyInterestRate(editingAgreement.monthlyInterestRate?.toString() || "2");
        } else {
          setTxType("lend");
          setSelectedAgreementId(null);
          setAmount("");
          setDate(DateUtils.todayCalendarDate());
          setTitle("");
          setNotes("");
          setReceiptUrl("");
          setRepaymentType("one-time");
          setDueDate("");
          setEmiMethod("installment_count");
          setTenureMonths("6");
          setEmiAmount("");
          setEmiStartDate("");
          setMonthlyInterestRate("2");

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
  }, [isOpen, initialPersonId, editingAgreement, allPeople]);

  const emiPreview = useMemo(() => {
    const p = Number(amount) || 0;
    if (repaymentType !== "emi" || p <= 0) return [];
    return buildEmiInstallments(p, {
      emiMethod,
      tenureMonths: Number(tenureMonths) || 1,
      emiAmount: Number(emiAmount) || 0,
      startDate: date,
      emiStartDate: emiStartDate || date,
    });
  }, [amount, repaymentType, emiMethod, tenureMonths, emiAmount, date, emiStartDate]);

  const filteredPeople = useMemo(() => {
    if (!searchTerm) return [];
    return allPeople.filter(
      (p) =>
        !p.isDeleted &&
        (p.name || "").toLowerCase().includes((searchTerm || "").toLowerCase()),
    );
  }, [searchTerm, allPeople]);

  const selectedRepaymentAgreement = useMemo(
    () => personAgreements.find((a) => a.id === selectedAgreementId),
    [personAgreements, selectedAgreementId],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) {
      toast("Person name is required", "error");
      return;
    }

    const parsedAmount = Number(amount);
    if (!parsedAmount || isNaN(parsedAmount) || parsedAmount <= 0) {
      toast("Please enter a valid positive amount", "error");
      return;
    }
    if (isFutureDate(date)) {
      toast("Future dates are not allowed", "error");
      return;
    }

    let pId = selectedPerson?.id;
    const personData = {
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

    if (txType === "repayment") {
      if (!selectedRepaymentAgreement) {
        toast("Please select an agreement to record repayment against", "error");
        return;
      }

      const kindToSave: RepaymentKind =
        selectedRepaymentAgreement.repaymentType === "interest"
          ? repaymentKind
          : selectedRepaymentAgreement.repaymentType === "emi"
            ? "lump_sum"
            : "one_time";

      await PeopleEngine.addRepayment(selectedRepaymentAgreement, {
        amount: parsedAmount,
        date,
        paymentKind: kindToSave,
        notes: notes.trim() || title.trim() || "Repayment",
        receiptUrl: receiptUrl || undefined,
      });

      toast("Repayment recorded in People ledger", "success");
      onClose();
      return;
    }

    const direction = txType === "lend" ? "lent" : "borrowed";
    const resolvedTenure =
      repaymentType === "emi"
        ? emiMethod === "fixed_emi"
          ? emiPreview.length
          : Math.max(1, Number(tenureMonths) || 1)
        : undefined;
    const resolvedEmiAmount =
      repaymentType === "emi"
        ? emiMethod === "fixed_emi"
          ? Number(emiAmount) || 0
          : emiPreview[0]?.targetAmount
        : undefined;

    if (editingAgreement) {
      await PeopleEngine.updateAgreement(editingAgreement.id, {
        personId: pId,
        direction,
        title: title.trim() || undefined,
        principalAmount: parsedAmount,
        startDate: date,
        dueDate: repaymentType === "one-time" && dueDate ? dueDate : undefined,
        repaymentType,
        emiMethod: repaymentType === "emi" ? emiMethod : undefined,
        tenureMonths: resolvedTenure,
        emiAmount: resolvedEmiAmount,
        emiStartDate: repaymentType === "emi" ? emiStartDate || date : undefined,
        monthlyInterestRate:
          repaymentType === "interest" ? Number(monthlyInterestRate) || 0 : undefined,
        notes: notes.trim() || undefined,
        receiptUrl: receiptUrl || undefined,
      });
      toast("Agreement updated", "success");
    } else {
      await PeopleEngine.createAgreement({
        personId: pId,
        direction,
        title: title.trim() || undefined,
        principalAmount: parsedAmount,
        startDate: date,
        dueDate: repaymentType === "one-time" && dueDate ? dueDate : undefined,
        repaymentType,
        emiMethod: repaymentType === "emi" ? emiMethod : undefined,
        tenureMonths: resolvedTenure,
        emiAmount: resolvedEmiAmount,
        emiStartDate: repaymentType === "emi" ? emiStartDate || date : undefined,
        monthlyInterestRate:
          repaymentType === "interest" ? Number(monthlyInterestRate) || 0 : undefined,
        notes: notes.trim() || undefined,
        receiptUrl: receiptUrl || undefined,
      });
      toast(
        direction === "lent"
          ? "Lending record saved (does not affect Expenses)"
          : "Borrowing record saved (does not affect Income)",
        "success",
      );
    }

    onClose();
  };

  return createPortal(
    <>
      <AnimatePresence>
        {isOpen && (
          <SafeSheetLayout
            title={editingAgreement ? "Edit People Entry" : "New People Entry"}
            onClose={onClose}
            isDragEnabled={true}
            footer={
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                form="people-transaction-form"
                disabled={
                  !searchTerm.trim() ||
                  !amount ||
                  Number(amount) <= 0 ||
                  !date ||
                  (txType === "repayment" && !selectedAgreementId)
                }
                className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-lg shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {editingAgreement
                  ? "Save Changes"
                  : txType === "repayment"
                    ? "Record Repayment"
                    : txType === "lend"
                      ? "Save Lending Record"
                      : "Save Borrowing Record"}
              </motion.button>
            }
          >
            <form
              id="people-transaction-form"
              onSubmit={handleSave}
              className="space-y-5 pb-4"
            >
              {editingAgreement && editSafety.hasHistory && (
                <div className="bg-amber-500/10 border border-amber-500/25 rounded-2xl p-3.5 flex items-start gap-2.5 text-amber-600 dark:text-amber-300 text-xs">
                  <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                  <span>{editSafety.warningMessage}</span>
                </div>
              )}

              {/* Person Search / Select */}
              <div className="relative">
                <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                  Person *
                </label>
                <div className="relative">
                  <Search
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary"
                  />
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
                  />
                  {selectedPerson && (
                    <Check
                      size={18}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-success"
                    />
                  )}
                </div>

                {showDropdown && searchTerm && !selectedPerson && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-surface border border-border rounded-xl shadow-lg z-20 max-h-48 overflow-y-auto overflow-x-hidden">
                    {filteredPeople.map((p, idx) => (
                      <div
                        key={`${p.id || "person"}-${idx}`}
                        onClick={() => {
                          setSelectedPerson(p);
                          setSearchTerm(p.name);
                          setShowDropdown(false);
                          populatePersonDetails(p);
                        }}
                        className="px-4 py-3 border-b border-border/50 hover:bg-background cursor-pointer flex items-center justify-between"
                      >
                        <span className="font-medium text-text-primary">{p.name}</span>
                        {p.phone && (
                          <span className="text-sm text-text-secondary">{p.phone}</span>
                        )}
                      </div>
                    ))}
                    <div
                      onClick={() => {
                        setShowDropdown(false);
                        setShowPersonDetails(true);
                      }}
                      className="px-4 py-3 hover:bg-background cursor-pointer flex items-center text-primary font-medium"
                    >
                      <UserPlus size={16} className="mr-2" /> Create "{searchTerm}"
                    </div>
                  </div>
                )}
              </div>

              {(selectedPerson || (!selectedPerson && searchTerm && !showDropdown)) && (
                <div className="space-y-4 bg-background/50 p-4 rounded-xl border border-border/50">
                  <div
                    className="flex justify-between items-center cursor-pointer"
                    onClick={() => setShowPersonDetails(!showPersonDetails)}
                  >
                    <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest">
                      Contact Info (Optional)
                    </span>
                    <span className="text-primary text-sm font-medium">
                      {showPersonDetails ? "Hide" : "Edit"}
                    </span>
                  </div>
                  {showPersonDetails && (
                    <div className="space-y-3 pt-2">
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
                        <div className="w-px bg-border my-2" />
                        <input
                          type="tel"
                          placeholder="Phone"
                          value={personPhone}
                          onChange={(e) => setPersonPhone(e.target.value)}
                          className="flex-1 min-w-0 px-4 py-3 bg-transparent border-none text-[14px] focus:outline-none"
                        />
                      </div>
                      <input
                        type="email"
                        placeholder="Email"
                        value={personEmail}
                        onChange={(e) => setPersonEmail(e.target.value)}
                        className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[14px]"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="UPI ID"
                          value={personUpiId}
                          onChange={(e) => setPersonUpiId(e.target.value)}
                          className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[14px]"
                        />
                        <input
                          type="text"
                          placeholder="Relationship"
                          value={personRelationship}
                          onChange={(e) => setPersonRelationship(e.target.value)}
                          className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[14px]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Direction / Entry Type */}
              <div className={`grid ${editingAgreement ? "grid-cols-2" : "grid-cols-3"} gap-2`}>
                <button
                  type="button"
                  onClick={() => setTxType("lend")}
                  className={`py-3 rounded-xl flex items-center justify-center text-[13px] font-bold border transition-all px-1 ${
                    txType === "lend"
                      ? "bg-success-bg border-success/30 text-success"
                      : "bg-background border-border text-text-secondary"
                  }`}
                >
                  <ArrowUpRight size={16} className="mr-1.5" /> Lent
                </button>
                <button
                  type="button"
                  onClick={() => setTxType("borrow")}
                  className={`py-3 rounded-xl flex items-center justify-center text-[13px] font-bold border transition-all px-1 ${
                    txType === "borrow"
                      ? "bg-danger-bg border-danger/30 text-danger"
                      : "bg-background border-border text-text-secondary"
                  }`}
                >
                  <ArrowDownRight size={16} className="mr-1.5" /> Borrowed
                </button>
                {!editingAgreement && (
                  <button
                    type="button"
                    onClick={() => setTxType("repayment")}
                    className={`py-3 rounded-xl flex items-center justify-center text-[13px] font-bold border transition-all px-1 ${
                      txType === "repayment"
                        ? "bg-primary/20 border-primary/50 text-primary"
                        : "bg-background border-border text-text-secondary"
                    }`}
                  >
                    <Check size={16} className="mr-1.5" /> Repayment
                  </button>
                )}
              </div>

              {txType === "repayment" && (
                <div className="space-y-3">
                  <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block ml-1">
                    Select Active Agreement
                  </label>
                  {!selectedPerson ? (
                    <div className="text-[13px] text-text-secondary p-4 bg-background border border-border rounded-xl">
                      Select an existing person first.
                    </div>
                  ) : personAgreements.length === 0 ? (
                    <div className="text-[13px] text-text-secondary p-4 bg-background border border-border rounded-xl">
                      No active lending or borrowing entries found for {selectedPerson.name}.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {personAgreements.map((ag, idx) => (
                        <div
                          key={`${ag.id || "ag"}-${idx}`}
                          onClick={() => setSelectedAgreementId(ag.id)}
                          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                            selectedAgreementId === ag.id
                              ? "bg-primary/10 border-primary"
                              : "bg-background border-border hover:bg-surface"
                          }`}
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-text-primary text-sm">
                              {ag.title || (ag.direction === "lent" ? "Money Lent" : "Money Borrowed")} ·{" "}
                              {formatCurrency(ag.principalAmount)}
                            </span>
                            <span className="text-[11px] uppercase font-semibold px-2 py-0.5 rounded bg-surface border border-border">
                              {ag.repaymentType}
                            </span>
                          </div>
                          <p className="text-xs text-text-secondary mt-1">
                            {ag.direction === "lent" ? "You lent" : "You borrowed"} on{" "}
                            {DateUtils.formatDateOnly(ag.startDate)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedRepaymentAgreement?.repaymentType === "interest" && (
                    <div className="space-y-2">
                      <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest block ml-1">
                        Payment Allocation
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRepaymentKind("interest_only")}
                          className={`py-2.5 px-3 rounded-xl text-xs font-bold border ${
                            repaymentKind === "interest_only"
                              ? "bg-amber-500/15 border-amber-500 text-amber-600 dark:text-amber-300"
                              : "bg-background border-border text-text-secondary"
                          }`}
                        >
                          Interest Only
                        </button>
                        <button
                          type="button"
                          onClick={() => setRepaymentKind("principal_reduction")}
                          className={`py-2.5 px-3 rounded-xl text-xs font-bold border ${
                            repaymentKind === "principal_reduction"
                              ? "bg-primary/15 border-primary text-primary"
                              : "bg-background border-border text-text-secondary"
                          }`}
                        >
                          Principal Reduction
                        </button>
                      </div>
                      <p className="text-[11px] text-text-secondary">
                        {repaymentKind === "interest_only"
                          ? "Interest-only payments record interest paid without reducing outstanding principal."
                          : "Principal reduction directly lowers the remaining principal."}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Principal / Payment Amount */}
              <div>
                <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                  {txType === "repayment" ? "Repayment Amount" : "Principal Amount"} *
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-primary text-[22px] font-bold">
                    {getCurrencyConfig().symbol}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full pl-11 pr-5 py-4 bg-background border border-border rounded-2xl text-2xl font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                    placeholder="0.00"
                  />
                </div>
              </div>

              {/* Repayment Mode (for Lent / Borrowed) */}
              {txType !== "repayment" && (
                <div className="space-y-3">
                  <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block ml-1">
                    Repayment Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "one-time", label: "One-Time" },
                      { id: "emi", label: "EMI" },
                      { id: "interest", label: "Interest" },
                    ].map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setRepaymentType(mode.id as UnifiedRepaymentType)}
                        className={`py-2.5 rounded-xl text-xs font-bold border transition-all ${
                          repaymentType === mode.id
                            ? "bg-primary border-primary text-primary-foreground"
                            : "bg-background border-border text-text-secondary"
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Title */}
              {txType !== "repayment" && (
                <div>
                  <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                    Title / Purpose
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Medical help, Trip advance"
                    className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                  />
                </div>
              )}

              {/* Date */}
              <div>
                <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                  Date *
                </label>
                <input
                  type="date"
                  max={getLocalTodayDate()}
                  required
                  value={date}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val && val > getLocalTodayDate()) return;
                    setDate(val);
                  }}
                  onClick={(e) => {
                    try {
                      if ("showPicker" in HTMLInputElement.prototype) {
                        (e.target as HTMLInputElement).showPicker();
                      }
                    } catch {}
                  }}
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                />
              </div>

              {/* Plan-Specific Terms */}
              {txType !== "repayment" && repaymentType === "one-time" && (
                <div>
                  <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                    Due Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    onClick={(e) => {
                      try {
                        if ("showPicker" in HTMLInputElement.prototype) {
                          (e.target as HTMLInputElement).showPicker();
                        }
                      } catch {}
                    }}
                    className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                  />
                </div>
              )}

              {txType !== "repayment" && repaymentType === "emi" && (
                <div className="space-y-4 bg-background/50 p-4 rounded-2xl border border-border">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEmiMethod("installment_count")}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                        emiMethod === "installment_count"
                          ? "bg-primary/15 border-primary text-primary"
                          : "bg-background border-border text-text-secondary"
                      }`}
                    >
                      Fixed Installments
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmiMethod("fixed_emi")}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                        emiMethod === "fixed_emi"
                          ? "bg-primary/15 border-primary text-primary"
                          : "bg-background border-border text-text-secondary"
                      }`}
                    >
                      Fixed Monthly EMI
                    </button>
                  </div>

                  {emiMethod === "installment_count" ? (
                    <div>
                      <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                        Number of Installments (Months)
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={tenureMonths}
                        onChange={(e) => setTenureMonths(e.target.value)}
                        className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                        placeholder="e.g., 6"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                        Monthly EMI Amount
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        required
                        value={emiAmount}
                        onChange={(e) => setEmiAmount(e.target.value)}
                        className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                        placeholder="e.g., 2500"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                      First Installment Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={emiStartDate}
                      onChange={(e) => setEmiStartDate(e.target.value)}
                      className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                    />
                  </div>

                  {emiPreview.length > 0 && (
                    <div className="p-3 rounded-xl bg-surface border border-border text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-text-secondary">Installments:</span>
                        <span className="font-bold text-text-primary">{emiPreview.length} months</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-text-secondary">Monthly EMI:</span>
                        <span className="font-bold text-text-primary">
                          {formatCurrency(emiPreview[0].targetAmount)}
                        </span>
                      </div>
                      {emiPreview.length > 1 &&
                        emiPreview[emiPreview.length - 1].targetAmount !== emiPreview[0].targetAmount && (
                          <div className="flex justify-between">
                            <span className="text-text-secondary">Final Installment (Adjusted):</span>
                            <span className="font-bold text-primary">
                              {formatCurrency(emiPreview[emiPreview.length - 1].targetAmount)}
                            </span>
                          </div>
                        )}
                    </div>
                  )}
                </div>
              )}

              {txType !== "repayment" && repaymentType === "interest" && (
                <div className="space-y-3 bg-background/50 p-4 rounded-2xl border border-border">
                  <div>
                    <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                      Monthly Interest Rate (%)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={monthlyInterestRate}
                      onChange={(e) => setMonthlyInterestRate(e.target.value)}
                      className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                      placeholder="e.g., 2"
                    />
                  </div>
                  {Number(amount) > 0 && Number(monthlyInterestRate) > 0 && (
                    <div className="flex justify-between items-center text-xs p-3 rounded-xl bg-surface border border-border">
                      <span className="text-text-secondary">Initial Monthly Interest:</span>
                      <span className="font-bold text-text-primary">
                        {formatCurrency((Number(amount) * Number(monthlyInterestRate)) / 100)} / mo
                      </span>
                    </div>
                  )}
                  <p className="text-[11px] text-text-secondary">
                    Interest-only payments will not reduce principal; principal reductions recalculate future monthly interest automatically.
                  </p>
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Additional notes..."
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-2 block">
                  Attachment
                </label>
                <button
                  type="button"
                  onClick={() => setShowReceiptPicker(true)}
                  className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-background transition-colors overflow-hidden relative"
                >
                  {receiptUrl ? (
                    <img src={receiptUrl} alt="Receipt" className="max-h-full object-contain" />
                  ) : (
                    <>
                      <Camera size={22} className="mb-1.5 text-text-secondary" />
                      <span className="text-[13px] font-semibold text-text-secondary">Attach Receipt</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </SafeSheetLayout>
        )}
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
    document.body,
  );
}

