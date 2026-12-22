import React, { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { Users, ChevronRight } from "lucide-react";
import { calculateGroupBalances } from "../utils/groupBalances";
import { formatCurrency } from "@/src/features/core/utils/utils";

interface GroupListProps {
  searchTerm: string;
  onGroupClick: (groupId: string) => void;
}

export function GroupList({ searchTerm, onGroupClick }: GroupListProps) {
  const groups = useLiveQuery(() => db.groups.filter(g => !g.isDeleted).toArray()) || [];
  const transactions = useLiveQuery(() => db.transactions.filter(t => !t.isDeleted).toArray()) || [];

  const groupsWithStats = useMemo(() => {
    return groups.map(group => {
      const groupTx = transactions.filter(t => t.groupId === group.id);
      const balances = calculateGroupBalances(group.memberIds, groupTx);
      const userBalance = balances["you"] || 0; // Negative means user owes, Positive means user is owed
      
      // Calculate how many people are in the group
      // "you" is included in memberIds usually, so member count is memberIds.length
      const memberCount = group.memberIds.length;
      
      return {
        ...group,
        userBalance,
        memberCount
      };
    }).filter(g => {
      if (!searchTerm) return true;
      return g.name.toLowerCase().includes(searchTerm.toLowerCase());
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [groups, transactions, searchTerm]);

  if (groupsWithStats.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center px-4">
        <div className="w-16 h-16 bg-border rounded-full flex items-center justify-center mb-4 text-text-secondary">
          <Users size={32} strokeWidth={1.5} />
        </div>
        <h3 className="text-[17px] font-bold text-text-primary mb-1">
          No groups found
        </h3>
        <p className="text-[15px] text-text-secondary max-w-[200px] leading-relaxed">
          {searchTerm ? "Try adjusting your search." : "Create a group to share expenses."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {groupsWithStats.map((group, idx) => {
        return (
          <div
            key={`${group.id || "group"}-${idx}`}
            onClick={() => onGroupClick(group.id)}
            className="flex items-center px-5 py-3 cursor-pointer active:bg-background transition-colors bg-surface mb-2 mx-4 rounded-2xl shadow-sm border border-black/[0.03]"
          >
            <div className="w-12 h-12 bg-border rounded-full flex items-center justify-center text-text-primary font-bold text-lg mr-4 shrink-0 overflow-hidden">
              <Users size={24} className="text-text-secondary" />
            </div>
            
            <div className="flex-1 min-w-0 pr-2 pb-1 pt-1">
              <div className="flex items-center justify-between mb-0.5">
                <h3 className="text-[17px] font-semibold text-text-primary truncate">
                  {group.name}
                </h3>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-[15px] text-text-secondary truncate pr-2">
                  {group.memberCount} members
                </p>
                <div
                  className={`flex flex-col items-end text-[14px] font-medium ${
                    group.userBalance === 0 ? "text-text-secondary" : 
                    group.userBalance > 0 ? "text-financial-income" : "text-financial-expense"
                  }`}
                >
                  {group.userBalance === 0
                    ? "Settled"
                    : group.userBalance > 0
                    ? `Owed ${formatCurrency(group.userBalance)}`
                    : `Owes ${formatCurrency(Math.abs(group.userBalance))}`
                  }
                </div>
              </div>
            </div>
            
            <div className="h-full self-stretch flex items-center pb-1 pt-1 pl-1">
              <ChevronRight size={18} className="text-text-tertiary shrink-0" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
