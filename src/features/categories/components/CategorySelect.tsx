import React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { useRecentCategories } from "../utils/useRecentCategories";

interface CategorySelectProps {
  value: string;
  onChange: (e: any) => void;
  type?: string;
  className?: string;
  allowNew?: boolean;
}

export function CategorySelect({
  value,
  onChange,
  type,
  className = "",
  allowNew = false,
}: CategorySelectProps) {

  const categories = useLiveQuery(() => db.categories.toArray()) || [];

  const isIncomeLike = [
    "income",
    "loan_received",
    "refund",
    "adjustment",
    "investment_sell",
  ].includes(type || "");

  const filteredCategories = categories.filter(
    (c) =>
      !c.isArchived &&
      (c.type === "both" ||
        c.type === (isIncomeLike ? "income" : "expense"))
  );

  const recentCategories = useRecentCategories(filteredCategories, type, 5);
  const recentNames = new Set(recentCategories.map((c) => c.name));
  const otherCategories = filteredCategories.filter(
    (c) => !recentNames.has(c.name)
  );

  return (
    <select
      value={value || ""}
      onChange={onChange}
      className={`w-full outline-none focus:outline-none focus-visible:outline-none focus:ring-0 appearance-none ${!value ? "text-text-secondary/60" : "text-text-primary"} ${className}`}
    >
      <option value="" disabled hidden>
        Select Category
      </option>
      {recentCategories.length > 0 && (
        <optgroup label="RECENTLY USED">
          {recentCategories.map((c, idx) => (
            <option key={`recent-${c.id}-${idx}`} value={c.name}>
              {c.name}
            </option>
          ))}
        </optgroup>
      )}
      {otherCategories.length > 0 && (
        <optgroup label="ALL CATEGORIES">
          {otherCategories.map((c, idx) => (
            <option key={`all-${c.id}-${idx}`} value={c.name}>
              {c.name}
            </option>
          ))}
        </optgroup>
      )}
      {allowNew && (
        <option value="___NEW___">+ Create New Category</option>
      )}
    </select>
  );
}
