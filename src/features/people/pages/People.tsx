import { generatePersonLoanSchedule } from "../utils/loanSchedule";
import React, { useState, useMemo } from "react";
import { GroupList } from "../components/GroupList";
import { useLiveQuery } from "dexie-react-hooks";
import { useSheet } from "@/src/features/timeline/context/SheetContext";
import {
  Users,
  UserPlus,
  Phone,
  MessageCircle,
  ArrowUpRight,
  ArrowDownRight,
  Check,
  X,
  ChevronRight,
  Search,
  Plus,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate } from "react-router-dom";
import { db } from "@/src/features/core/db/db";
import { Person, Transaction } from "@/src/features/core/types/types";
import { FilterChip } from "@/src/features/core/components/FilterChip";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";

const FILTERS = ["All", "Owe You", "You Owe", "Settled", "Overdue"];

import { usePageState } from "@/src/features/core/hooks/usePageState";

const GroupAddIcon = ({ size = 20, strokeWidth = 2, className = "" }: any) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M14 21v-2a4 4 0 0 0-4-4H4a4 4 0 0 0-4 4v2" />
    <circle cx="7" cy="7" r="4" />
    <path d="M20 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M14 3.13a4 4 0 0 1 0 7.75" />
    <line x1="21" y1="3" x2="21" y2="7" />
    <line x1="23" y1="5" x2="19" y2="5" />
  </svg>
);

export function People() {
  const navigate = useNavigate();
  const { openPersonTxSheet, openCreateGroupSheet } = useSheet();
  const people = useLiveQuery(() => db.people.filter(p => !p.isDeleted && !p.isGroupOnly).toArray()) || [];
  const transactions = useLiveQuery(() => db.transactions.filter(t => !t.isDeleted).toArray()) || [];
  
  const [{ viewMode, searchTerm, filterType }, setPageState] = usePageState<{
    viewMode: "people" | "groups";
    searchTerm: string;
    filterType: "All" | "Owe You" | "You Owe" | "Settled" | "Overdue";
  }>({
    viewMode: "people",
    searchTerm: "",
    filterType: "All",
  });

  const setViewMode = (mode: "people" | "groups") => setPageState({ viewMode: mode });
  const setSearchTerm = (term: string) => setPageState({ searchTerm: term });
  const setFilterType = (type: "All" | "Owe You" | "You Owe" | "Settled" | "Overdue") => setPageState({ filterType: type });

  const peopleWithStats = useMemo(() => {
    return people
      .map((p) => {
        const personTx = transactions.filter((d) => d.personId === p.id);
        const balance = personTx.reduce((acc, t) => {
          if (t.type === "loan_given") return acc + t.amount;
          if (t.type === "loan_received") return acc - t.amount;
          if (t.type === "loan_payment") return acc + t.amount;
          /* I pay them back, reducing my debt */ if (
            t.type === "refund" ||
            t.type === "adjustment" ||
            t.type === "income"
          )
            return acc - t.amount;
          /* They pay me back, reducing their debt */ return acc;
        }, 0);
        let hasOverdue = false;
        const activeLoans = personTx.filter(
          (t) =>
            (t.type === "loan_given" || t.type === "loan_received") &&
            !t.isDeleted,
        );
        for (const loan of activeLoans) {
          const payments = personTx.filter(
            (pt) => pt.loanId === loan.id && !pt.isDeleted,
          );
          const { schedule } = generatePersonLoanSchedule(loan, payments);
          if (schedule.some((item) => item.status === "Overdue")) {
            hasOverdue = true;
            break;
          }
        }
        const lastActivity =
          personTx.length > 0
            ? personTx.sort((a, b) => b.createdAt - a.createdAt)[0]
            : null;
        return { ...p, balance, lastActivity, hasOverdue };
      })
      .sort((a, b) => {
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
  }, [people, transactions]);

  const totalReceivable = peopleWithStats
    .filter((p) => p.balance > 0)
    .reduce((acc, p) => acc + p.balance, 0);
  const totalPayable = peopleWithStats
    .filter((p) => p.balance < 0)
    .reduce((acc, p) => acc + Math.abs(p.balance), 0);
  const filteredPeople = peopleWithStats.filter((p) => {
    const matchesSearch = (p.name || "")
      .toLowerCase()
      .includes((searchTerm || "").toLowerCase());
    if (!matchesSearch) return false;
    if (filterType === "Owe You") return p.balance > 0;
    if (filterType === "You Owe") return p.balance < 0;
    if (filterType === "Settled") return p.balance === 0;
    if (filterType === "Overdue") return p.hasOverdue;
    return true;
  });

  const header = (
    <div className="bg-background">
      <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 pb-6 shadow-sm rounded-b-[32px]">
        {" "}
        <div className="px-6 pt-20 pb-2 flex items-center justify-between z-0">
          <h1 className="text-[28px] font-bold text-white tracking-wide">
            People & Groups
          </h1>{" "}
          <button
            onClick={() => {
              if (viewMode === "people") {
                openPersonTxSheet();
              } else {
                openCreateGroupSheet();
              }
            }}
            className="p-2 bg-surface/20 text-white rounded-full hover:bg-surface/30 transition-colors"
          >
            {" "}
            {viewMode === "people" ? (
              <UserPlus size={20} strokeWidth={2.5} />
            ) : (
              <GroupAddIcon size={20} strokeWidth={2.5} />
            )}
          </button>{" "}
        </div>
        
        <div className="space-y-4 z-10">
          {/* Toggle between People and Groups */}
          <div className="px-6">
            <div className="flex bg-surface/20 rounded-[20px] p-[4px] backdrop-blur-md">
              <button 
                onClick={() => setViewMode("people")} 
                className={`flex-1 py-1.5 text-[15px] font-semibold rounded-[16px] transition-colors ${viewMode === "people" ? "bg-surface text-text-primary shadow-sm" : "text-white/90 hover:text-white"}`}
              >
                People
              </button>
              <button 
                onClick={() => setViewMode("groups")} 
                className={`flex-1 py-1.5 text-[15px] font-semibold rounded-[16px] transition-colors ${viewMode === "groups" ? "bg-surface text-text-primary shadow-sm" : "text-white/90 hover:text-white"}`}
              >
                Groups
              </button>
            </div>
          </div>
          
          {/* Apple Messages style search bar */}
          <div className="relative px-6">
            <Search
              size={20}
              className="absolute left-9 top-1/2 -translate-y-1/2 text-text-secondary"
            />
            <input
              type="text"
              placeholder={viewMode === "people" ? "Search people..." : "Search groups..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-surface border-none rounded-2xl text-[15px] focus:outline-none focus:ring-2 focus:ring-white/50 transition-all text-text-primary placeholder:text-text-secondary shadow-sm"
            />
          </div>
          
        </div>
      </header>
    </div>
  );
  
  const scrollableHeaderContent = (
    <div className="z-20 relative">
      <div className="space-y-4 pt-4">
        {/* Totals Summary - Only show for People view */}
        {viewMode === "people" && (
          <div className="flex space-x-3 px-6">
            <div className="flex-1 bg-surface rounded-2xl p-4 shadow-sm">
              <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-1">
                Receivable
              </p>
              <p className="text-[17px] font-bold text-emerald-500 tracking-tight">
                {formatCurrency(totalReceivable)}
              </p>
            </div>
            <div className="flex-1 bg-surface rounded-2xl p-4 shadow-sm">
              <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-1">
                Payable
              </p>
              <p className="text-[17px] font-bold text-rose-500 tracking-tight">
                {formatCurrency(totalPayable)}
              </p>
            </div>
          </div>
        )}
        
        {/* Filters - Only show for People view */}
        {viewMode === "people" && (
          <div className="mb-2 px-6">
            <div 
              className="overflow-x-auto no-scrollbar w-full rounded-full"
            >
              <div className="flex space-x-2">
              {FILTERS.map((f) => (
                <React.Fragment key={f}>
                  <FilterChip
                    label={f}
                    isActive={filterType === f}
                    onClick={() => setFilterType(f as any)}
                  />
                </React.Fragment>
              ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
  
  return (
    <AppLayout header={header} className="bg-background">
      <div className="flex flex-col">
        {scrollableHeaderContent}
        
        <div className="pt-4">

        {viewMode === "groups" ? (
          <GroupList 
            searchTerm={searchTerm} 
            onGroupClick={(id) => navigate(`/group/${id}`)} 
          />
        ) : filteredPeople.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            {" "}
            <div className="w-16 h-16 bg-border rounded-full flex items-center justify-center mb-4 text-text-secondary">
              {" "}
              <Users size={32} strokeWidth={1.5} />{" "}
            </div>{" "}
            <h3 className="text-[17px] font-bold text-text-primary mb-1">
              No people found
            </h3>{" "}
            <p className="text-[15px] text-text-secondary max-w-[200px] leading-relaxed">
              {" "}
              {searchTerm || filterType !== "All"
                ? "Try adjusting your filters."
                : "Add people to track balances."}{" "}
            </p>{" "}
          </div>
        ) : (
          <div className="flex flex-col">
            {" "}
            {filteredPeople.map((p) => {
              const statusText =
                p.balance === 0
                  ? "Settled up"
                  : p.balance > 0
                    ? "Owes you"
                    : "You owe";
              return (
                <div
                  key={p.id}
                  onClick={() => navigate(`/person/${p.id}`)}
                  className="flex items-center px-5 py-3 cursor-pointer active:bg-background transition-colors bg-surface mb-2 mx-4 rounded-2xl shadow-sm border border-black/[0.03]"
                >
                  {" "}
                  <div className="w-12 h-12 bg-border rounded-full flex items-center justify-center text-text-primary font-bold text-lg mr-4 shrink-0 overflow-hidden">
                    {" "}
                    {p.avatarUrl ? (
                      <img
                        src={p.avatarUrl}
                        alt={p.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      p.name.charAt(0).toUpperCase()
                    )}{" "}
                  </div>{" "}
                  <div className="flex-1 min-w-0 pr-2 pb-1 pt-1">
                    {" "}
                    <div className="flex items-center justify-between mb-0.5">
                      {" "}
                      <h3 className="text-[17px] font-semibold text-text-primary truncate flex items-center gap-2">
                        {" "}
                        {p.name}{" "}
                        {p.hasOverdue && (
                          <span className="bg-red-500 text-white text-[8px] px-1 py-[2px] rounded-sm uppercase font-bold tracking-wider leading-none">
                            Overdue
                          </span>
                        )}{" "}
                      </h3>{" "}
                    </div>{" "}
                    <div className="flex items-center justify-between">
                      {" "}
                      <p className="text-[15px] text-text-secondary truncate pr-2">
                        {" "}
                        {p.lastActivity
                          ? `${p.lastActivity.type === "loan_given" ? "Lent" : p.lastActivity.type === "loan_received" ? "Borrowed" : "Payment"} ${formatCurrency(p.lastActivity.amount)}`
                          : "No recent activity"}{" "}
                      </p>{" "}
                      <div
                        className={`flex flex-col items-end text-[15px] font-medium shrink-0 ${p.balance === 0 ? "text-text-secondary" : p.balance > 0 ? "text-emerald-500" : "text-rose-500"}`}
                      >
                        {" "}
                        {statusText} {p.balance !== 0 && formatCurrency(Math.abs(p.balance))}
                      </div>{" "}
                    </div>{" "}
                  </div>{" "}
                  <div className="h-full self-stretch flex items-center pb-1 pt-1 pl-1">
                    {" "}
                    <ChevronRight
                      size={18}
                      className="text-text-tertiary shrink-0"
                    />{" "}
                  </div>{" "}
                </div>
              );
            })}{" "}
          </div>
        )}{" "}
        </div>
      </div>
    </AppLayout>
  );
}
