import React, { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { X, Users, Search, Plus, Check, ChevronLeft } from "lucide-react";
import { db } from "@/src/features/core/db/db";
import { useLiveQuery } from "dexie-react-hooks";
import { v4 as uuidv4 } from "uuid";
import { Button } from "@/src/features/core/components/Button";

interface CreateGroupSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateGroupSheet({ isOpen, onClose }: CreateGroupSheetProps) {
  const [name, setName] = useState("");
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState<Set<string>>(new Set(["you"]));
  
  const people = useLiveQuery(() => db.people.filter(p => !p.isDeleted).toArray()) || [];
  
  const filteredPeople = people.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toggleMember = (id: string) => {
    if (id === "you") return; // cannot remove yourself
    const next = new Set(selectedMemberIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedMemberIds(next);
  };

  const createNewPerson = async () => {
    if (!searchTerm.trim()) return;
    
    // Check if name already exists
    const existing = people.find(p => p.name.toLowerCase() === searchTerm.trim().toLowerCase());
    if (existing) {
      toggleMember(existing.id);
      setSearchTerm("");
      return;
    }
    
    const newPersonId = uuidv4();
    await db.people.add({
      id: newPersonId,
      name: searchTerm.trim(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isDeleted: false,
      isGroupOnly: true,
    });
    
    toggleMember(newPersonId);
    setSearchTerm("");
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    
    const groupId = uuidv4();
    await db.groups.add({
      id: groupId,
      name: name.trim(),
      type: "trip", // default type
      memberIds: Array.from(selectedMemberIds),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isDeleted: false,
    });
    
    onClose();
    navigate(`/group/${groupId}`);
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/40"
      />
      
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className="w-full sm:w-[500px] h-full sm:h-[80vh] sm:rounded-[32px] bg-background shadow-2xl relative z-10 flex flex-col overflow-hidden"
      >
        <div className="flex-none pt-safe-top-32 pb-6 px-5 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] flex items-center justify-between text-white rounded-b-[40px] relative overflow-hidden shadow-sm">
          <div className="flex items-center relative z-10">
            <button
              onClick={onClose}
              className="p-2 -ml-2 mr-2 text-white hover:bg-white/20 rounded-full transition-colors relative z-10"
            >
              <ChevronLeft size={24} />
            </button>
            <h2 className="text-xl font-bold text-white">New Group</h2>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-5">
          <div className="mb-6">
            <label className="block text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
              Group Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Goa Trip, Apartment"
              className="w-full bg-surface border border-border/60 rounded-xl p-4 text-[17px] focus:ring-2 focus:ring-primary/20 text-text-primary placeholder:text-text-muted/70"
            />
          </div>

          <div className="mb-4">
            <label className="block text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
              Group Members
            </label>
            <div className="relative mb-3">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
              <input
                type="text"
                placeholder="Search or add new person..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-surface border border-border/60 rounded-xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary placeholder:text-text-muted/70"
              />
              {searchTerm.trim() && !filteredPeople.find(p => p.name.toLowerCase() === searchTerm.trim().toLowerCase()) && (
                <button
                  onClick={createNewPerson}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-primary/10 text-primary rounded-lg flex items-center text-xs font-semibold"
                >
                  <Plus size={14} className="mr-1" /> Add "{searchTerm.trim()}"
                </button>
              )}
            </div>

            <div className="space-y-1">
              <div 
                className="flex items-center px-3 py-2 rounded-xl border border-border/40 bg-surface/30 cursor-not-allowed opacity-70 mb-2"
              >
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold mr-3">
                  U
                </div>
                <div className="flex-1">
                  <h3 className="text-[15px] font-medium text-text-primary">You</h3>
                </div>
                <Check size={18} className="text-primary" />
              </div>

              {filteredPeople.map((person, idx) => {
                const isSelected = selectedMemberIds.has(person.id);
                return (
                  <div
                    key={`${person.id || "member"}-${idx}`}
                    onClick={() => toggleMember(person.id)}
                    className={`flex items-center px-3 py-2 rounded-xl border border-border/40 mb-2 cursor-pointer transition-colors ${
                      isSelected ? "bg-primary/5" : "hover:bg-surface/50"
                    }`}
                  >
                    <div className="w-10 h-10 bg-surface border border-border rounded-full flex items-center justify-center text-text-secondary font-bold mr-3 overflow-hidden">
                      {person.avatarUrl ? (
                        <img src={person.avatarUrl} alt={person.name} className="w-full h-full object-cover" />
                      ) : (
                        person.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="flex-1">
                      <h3 className="text-[15px] font-medium text-text-primary">{person.name}</h3>
                    </div>
                    {isSelected && (
                      <Check size={18} className="text-primary" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-border/40 bg-surface/30 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
          <Button 
            onClick={handleSave}
            disabled={!name.trim()}
            className="w-full"
          >
            Create Group
          </Button>
        </div>
      </motion.div>
    </div>,
    document.body
  );
}
