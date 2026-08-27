import { useToast } from "@/src/features/core/context/ToastContext";
import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { X, Trash2 } from "lucide-react";
import { db } from "@/src/features/core/db/db";
import { Person } from "@/src/features/core/types/types";
import { useNavigate } from "react-router-dom";
interface Props {
  isOpen: boolean;
  onClose: () => void;
  person: Person;
}
export function EditPersonSheet({ isOpen, onClose, person }: Props) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(person.name);
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState(person.email || "");
  const [upiId, setUpiId] = useState(person.upiId || "");
  const [relationship, setRelationship] = useState(person.relationship || "");
  const [notes, setNotes] = useState(person.notes || "");
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  useEffect(() => {
    setName(person.name);
    if (person.phone) {
      const match = person.phone.match(/^(\+\d{1,4})\s*(\d+)$/);
      if (match) {
        setCountryCode(match[1]);
        setPhone(match[2]);
      } else {
        setCountryCode("+91");
        setPhone(person.phone.replace(/[^0-9]/g, ''));
      }
    } else {
      setCountryCode("+91");
      setPhone("");
    }
    setEmail(person.email || "");
    setUpiId(person.upiId || "");
    setRelationship(person.relationship || "");
    setNotes(person.notes || "");
  }, [person]);
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast("Name is required", "error");
      return;
    }
    await db.people.update(person.id, {
      name: name.trim(),
      phone: phone.trim() ? `${countryCode} ${phone.trim()}` : "",
      email: email.trim(),
      upiId: upiId.trim(),
      relationship: relationship.trim(),
      notes: notes.trim(),
      updatedAt: Date.now(),
    });
    toast("Person updated", "success");
    onClose();
  };
  const handleDelete = async () => {
    /* Delete person */ await db.people.update(person.id, { isDeleted: true, updatedAt: Date.now() });
    /* Delete associated transactions? Or set them to deleted? */ /* We should probably mark all transactions associated with this person as deleted */ const txs =
      await db.transactions.filter((t) => t.personId === person.id).toArray();
    for (const tx of txs) {
      if (tx.id) await db.transactions.update(tx.id, { isDeleted: true });
    }
    toast("Person deleted", "success");
    onClose();
    navigate("/people");
  };
  if (!isOpen) return null;
  return createPortal(
    <>
      <SafeSheetLayout
        title="Edit Person"
        onClose={onClose}
        isDragEnabled={true}
      >
        <form id="edit-person-form" onSubmit={handleSave} className="space-y-5">
          {" "}
          <div className="space-y-1">
            {" "}
            <label className="text-[12px] font-semibold text-text-secondary ml-1">
              Name
            </label>{" "}
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
            />{" "}
          </div>{" "}
          <div className="space-y-1">
            {" "}
            <label className="text-[12px] font-semibold text-text-secondary ml-1">
              Phone Number
            </label>{" "}
            <div className="flex bg-background border border-border rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-primary/20">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="px-3 py-3 bg-transparent border-none text-[15px] w-24 shrink-0 focus:outline-none appearance-none"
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
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="flex-1 min-w-0 px-4 py-3 bg-transparent border-none text-[15px] focus:outline-none"
              />{" "}
            </div>{" "}
          </div>{" "}
          <div className="space-y-1">
            {" "}
            <label className="text-[12px] font-semibold text-text-secondary ml-1">
              Email
            </label>{" "}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
            />{" "}
          </div>{" "}
          <div className="space-y-1">
            {" "}
            <label className="text-[12px] font-semibold text-text-secondary ml-1">
              UPI ID
            </label>{" "}
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
            />{" "}
          </div>{" "}
          <div className="space-y-1">
            {" "}
            <label className="text-[12px] font-semibold text-text-secondary ml-1">
              Relationship
            </label>{" "}
            <input
              type="text"
              placeholder="e.g. Friend, Family, Colleague"
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
            />{" "}
          </div>{" "}
          <div className="space-y-1">
            {" "}
            <label className="text-[12px] font-semibold text-text-secondary ml-1">
              Notes
            </label>{" "}
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
            />{" "}
          </div>{" "}
          <button
            type="submit"
            className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-xl font-bold text-[16px] shadow-sm active:scale-[0.98] transition-transform"
          >
            {" "}
            Save Changes{" "}
          </button>{" "}
          {isConfirmingDelete ? (
            <div className="p-4 rounded-xl border border-danger/20 bg-danger/5 space-y-3">
              {" "}
              <p className="text-[14px] font-medium text-danger text-center">
                Are you sure? This will delete the person and mark all
                associated transactions as deleted.
              </p>{" "}
              <div className="flex space-x-3">
                {" "}
                <button
                  type="button"
                  onClick={() => setIsConfirmingDelete(false)}
                  className="flex-1 py-3 bg-surface border border-border text-text-primary rounded-xl font-bold text-[14px]"
                >
                  Cancel
                </button>{" "}
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex-1 py-3 bg-danger text-white rounded-xl font-bold text-[14px]"
                >
                  Yes, Delete
                </button>{" "}
              </div>{" "}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsConfirmingDelete(true)}
              className="w-full flex justify-center items-center py-4 bg-surface border border-border text-danger rounded-xl font-bold text-[16px] shadow-sm active:scale-[0.98] transition-transform"
            >
              {" "}
              <Trash2 size={20} className="mr-2" /> Delete Person{" "}
            </button>
          )}{" "}
        </form>
      </SafeSheetLayout>
    </>,
    document.body
  );
}
