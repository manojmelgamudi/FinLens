import React, { useState, useMemo } from "react";
import { GroupList } from "../components/GroupList";
import { useLiveQuery } from "dexie-react-hooks";
import { useSheet } from "@/src/features/timeline/context/SheetContext";
import {
  Users,
  UserPlus,
  ChevronRight,
  Search,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { db } from "@/src/features/core/db/db";
import { FilterChip } from "@/src/features/core/components/FilterChip";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { usePageState } from "@/src/features/core/hooks/usePageState";
import {
  calculatePeopleBalances,
} from "@/src/features/core/utils/RepaymentEngine";
import { PeopleEngine } from "../utils/peopleEngine";

const FILTERS = ["All", "Owe You", "You Owe", "Settled", "Overdue"];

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
    style={{ overflow: "visible" }}
  >
    <path d="M14 21v-2a4 4 0 0 0-4-4H4a4 4 0 0 0-4 4v2" />
    <circle cx="7" cy="7" r="4" />
    <path d="M20 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M14 3.13a4 4 0 0 1 0 7.75" />
    <line x1="23" y1="8" x2="23" y2="14" />
    <line x1="26" y1="11" x2="20" y2="11" />
  </svg>
);

export function People() {
  const navigate = useNavigate();
  const { openPersonTxSheet, openCreateGroupSheet } = useSheet();
  const people =
    useLiveQuery(() =>
      db.people
        .filter((p) => !p.isDeleted && !p.isGroupOnly && !p.isArchived)
        .toArray(),
    ) || [];
  const agreements =
    useLiveQuery(() => db.peopleAgreements.filter((a) => !a.isDeleted).toArray()) || [];
  const repayments =
    useLiveQuery(() => db.peopleRepayments.filter((r) => !r.isDeleted).toArray()) || [];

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
  const setFilterType = (
    type: "All" | "Owe You" | "You Owe" | "Settled" | "Overdue",
  ) => setPageState({ filterType: type });

  const { byPerson, totalReceivable, totalPayable } = useMemo(
    () => calculatePeopleBalances(agreements, repayments),
    [agreements, repayments],
  );

  const peopleWithStats = useMemo(() => {
    return people
      .map((p) => {
        const stats = byPerson.get(p.id) || {
          lentOutstanding: 0,
          borrowedOutstanding: 0,
          netBalance: 0,
        };
        const personAgreements = agreements.filter(
          (a) => a.personId === p.id && !a.isDeleted && a.status !== "cancelled",
        );

        let hasOverdue = false;
        for (const ag of personAgreements) {
          const analysis = PeopleEngine.analyzeAgreement(ag, repayments);
          if (analysis.schedule.some((row) => row.status === "Overdue")) {
            hasOverdue = true;
            break;
          }
        }

        return {
          ...p,
          lentOutstanding: stats.lentOutstanding,
          borrowedOutstanding: stats.borrowedOutstanding,
          balance: stats.netBalance,
          hasOverdue,
        };
      })
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }, [people, byPerson, agreements, repayments]);

  const filteredPeople = peopleWithStats.filter((p) => {
    const matchesSearch = (p.name || "")
      .toLowerCase()
      .includes((searchTerm || "").toLowerCase());
    if (!matchesSearch) return false;
    if (filterType === "Owe You") return p.balance > 0;
    if (filterType === "You Owe") return p.balance < 0;
    if (filterType === "Settled") return Math.abs(p.balance) <= 0.01;
    if (filterType === "Overdue") return p.hasOverdue;
    return true;
  });

  const header = (
    <div className="bg-background">
      <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] pb-6 shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)] rounded-b-[32px]">
        <div className="px-6 pt-safe-top-8 pb-2 flex items-center justify-between z-0">
          <h1 className="text-[28px] font-bold text-white tracking-wide">
            People & Groups
          </h1>
          <button
            onClick={() => {
              if (viewMode === "people") {
                openPersonTxSheet();
              } else {
                openCreateGroupSheet();
              }
            }}
            className="p-2.5 bg-surface/20 dark:bg-black/20 dark:backdrop-blur-md dark:border dark:border-white/10 text-white rounded-full hover:bg-surface/30 dark:hover:bg-white/10 transition-colors"
          >
            {viewMode === "people" ? (
              <UserPlus size={20} strokeWidth={2.5} />
            ) : (
              <GroupAddIcon size={20} strokeWidth={2.5} />
            )}
          </button>
        </div>

        <div className="space-y-4 z-10">
          <div className="px-6">
            <div className="flex bg-white/20 dark:bg-black/20 dark:border dark:border-white/10 rounded-[20px] p-[4px] backdrop-blur-md">
              <button
                onClick={() => setViewMode("people")}
                className={`flex-1 py-1.5 text-[15px] font-bold rounded-[16px] transition-colors ${
                  viewMode === "people"
                    ? "bg-white/30 dark:bg-white/20 text-white shadow-sm"
                    : "text-white/90 hover:text-white hover:bg-white/10 font-semibold"
                }`}
              >
                People
              </button>
              <button
                onClick={() => setViewMode("groups")}
                className={`flex-1 py-1.5 text-[15px] font-bold rounded-[16px] transition-colors ${
                  viewMode === "groups"
                    ? "bg-white/30 dark:bg-white/20 text-white shadow-sm"
                    : "text-white/90 hover:text-white hover:bg-white/10 font-semibold"
                }`}
              >
                Groups
              </button>
            </div>
          </div>

          <div className="relative px-6">
            <Search
              size={20}
              className="absolute left-10 top-1/2 -translate-y-1/2 text-white/70 z-10 pointer-events-none"
            />
            <input
              type="text"
              placeholder={viewMode === "people" ? "Search people..." : "Search groups..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white/20 dark:bg-black/20 backdrop-blur-md border border-transparent dark:border-white/10 rounded-full text-[16px] focus:outline-none focus:ring-1 focus:ring-white transition-all text-white placeholder:text-white/70 shadow-sm"
            />
          </div>
        </div>
      </header>
    </div>
  );

  const scrollableHeaderContent = (
    <div className="z-20 relative">
      <div className="space-y-4 pt-4">
        {viewMode === "people" && (
          <div className="flex space-x-3 px-6">
            <div className="flex-1 bg-surface rounded-2xl p-4 shadow-sm border border-border/40">
              <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-1">
                Receivables
              </p>
              <p className="text-[17px] font-bold text-yellow-500 tracking-tight">
                {formatCurrency(totalReceivable)}
              </p>
            </div>
            <div className="flex-1 bg-surface rounded-2xl p-4 shadow-sm border border-border/40">
              <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-1">
                Payables
              </p>
              <p className="text-[17px] font-bold text-financial-expense tracking-tight">
                {formatCurrency(totalPayable)}
              </p>
            </div>
          </div>
        )}

        {viewMode === "people" && (
          <div className="mb-2 px-6 relative">
            <div className="overflow-x-auto no-scrollbar pb-2 -mx-6 px-6 relative z-10">
              <div className="flex space-x-2 w-max">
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
              <div className="w-16 h-16 bg-border rounded-full flex items-center justify-center mb-4 text-text-secondary">
                <Users size={32} strokeWidth={1.5} />
              </div>
              <h3 className="text-[17px] font-bold text-text-primary mb-1">
                No people found
              </h3>
              <p className="text-[15px] text-text-secondary max-w-[220px] leading-relaxed">
                {searchTerm || filterType !== "All"
                  ? "Try adjusting your filters."
                  : "Add people to track lending & borrowing independently."}
              </p>
            </div>
          ) : (
            <div className="flex flex-col pb-4">
              {filteredPeople.map((p, idx) => {
                const isSettled = Math.abs(p.balance) <= 0.01;
                const statusText = isSettled
                  ? "Settled up"
                  : p.balance > 0
                    ? "Owes you"
                    : "You owe";
                return (
                  <div
                    key={`${p.id || "person"}-${idx}`}
                    onClick={() => navigate(`/person/${p.id}`)}
                    className="flex items-center px-5 py-3.5 cursor-pointer active:bg-background transition-colors bg-surface mb-2 mx-4 rounded-2xl shadow-sm border border-black/[0.03] dark:border-white/[0.05]"
                  >
                    <div className="w-12 h-12 bg-border rounded-full flex items-center justify-center text-text-primary font-bold text-lg mr-4 shrink-0 overflow-hidden">
                      {p.avatarUrl ? (
                        <img
                          src={p.avatarUrl}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        p.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0 pr-2">
                      <div className="flex flex-col justify-center gap-0.5">
                        <h3 className="text-[17px] font-semibold text-text-primary truncate flex items-center gap-2 leading-tight mt-0.5">
                          {p.name}
                          {p.hasOverdue && (
                            <span className="bg-red-500 text-white text-[8px] px-1.5 py-[2px] rounded-sm uppercase font-bold tracking-wider leading-none">
                              Overdue
                            </span>
                          )}
                        </h3>
                        <div
                          className={`text-[14px] font-medium leading-normal ${
                            isSettled
                              ? "text-text-secondary"
                              : p.balance > 0
                                ? "text-financial-income"
                                : "text-financial-expense"
                          }`}
                        >
                          {statusText} {!isSettled && formatCurrency(Math.abs(p.balance))}
                        </div>
                        {(p.lentOutstanding > 0 && p.borrowedOutstanding > 0) && (
                          <div className="text-[11px] text-text-secondary">
                            Lent {formatCurrency(p.lentOutstanding)} · Borrowed {formatCurrency(p.borrowedOutstanding)}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center pl-1">
                      <ChevronRight size={18} className="text-text-tertiary shrink-0" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

