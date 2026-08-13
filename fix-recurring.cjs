const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

// 1. Add activeTab to RecurringList
content = content.replace(
  'const [selectedItem, setSelectedItem] = useState<RecurringItem | null>(null);',
  'const [selectedItem, setSelectedItem] = useState<RecurringItem | null>(null);\n  const [activeTab, setActiveTab] = useState<"expense" | "income">("expense");'
);

// Filter items
content = content.replace(
  'const generatePending = async () => {',
  `const filteredItems = items.filter((item) => {
    if (activeTab === "income") {
      return item.type === "recurring_income";
    } else {
      return item.type !== "recurring_income";
    }
  });

  const generatePending = async () => {`
);

// Change the items.map to filteredItems.map
content = content.replace(
  'items.length === 0 ? (',
  'filteredItems.length === 0 ? ('
);
content = content.replace(
  'items.map((item) => (',
  'filteredItems.map((item) => ('
);

// Add the tabs UI to header
const oldHeaderEnd = `        <button
          onClick={() => setIsAddOpen(true)}
          className="p-2 bg-primary/10 text-primary rounded-full"
        >
          {" "}
          <Plus size={22} strokeWidth={2.5} />{" "}
        </button>{" "}
      </header>{" "}`;

const newHeaderEnd = `        <button
          onClick={() => setIsAddOpen(true)}
          className="p-2 bg-primary/10 text-primary rounded-full"
        >
          {" "}
          <Plus size={22} strokeWidth={2.5} />{" "}
        </button>{" "}
        </div>{" "}
        <div className="flex bg-surface border border-border rounded-[16px] overflow-hidden p-1 w-full mt-4">
          {" "}
          <button
            onClick={() => setActiveTab("expense")}
            className={\`flex-1 py-2 text-[14px] font-bold rounded-[12px] transition-colors flex items-center justify-center \${activeTab === "expense" ? "bg-background shadow-sm text-text-primary border border-border/50" : "text-text-secondary"}\`}
          >
            {" "}
            <ArrowDownRight size={16} className="mr-1.5" /> Expense{" "}
          </button>{" "}
          <button
            onClick={() => setActiveTab("income")}
            className={\`flex-1 py-2 text-[14px] font-bold rounded-[12px] transition-colors flex items-center justify-center \${activeTab === "income" ? "bg-background shadow-sm text-text-primary border border-border/50" : "text-text-secondary"}\`}
          >
            {" "}
            <ArrowUpRight size={16} className="mr-1.5" /> Income{" "}
          </button>{" "}
        </div>{" "}
      </header>{" "}`;

content = content.replace(oldHeaderEnd, newHeaderEnd);

// Also we need to wrap the old header flex inside a div or just adjust classes.
// The old header was flex items-center justify-between w-full.
// We change it to flex flex-col space-y-4
content = content.replace(
  '<header className="px-5 pb-4 glass-header sticky top-0 z-10 flex items-center justify-between w-full">',
  '<header className="px-5 pb-4 glass-header sticky top-0 z-10 flex flex-col items-center w-full">\n        <div className="flex items-center justify-between w-full">'
);

// Pass activeTab to AddRecurringSheet
content = content.replace(
  '<AddRecurringSheet onClose={() => setIsAddOpen(false)} />',
  '<AddRecurringSheet onClose={() => setIsAddOpen(false)} initialTab={activeTab} />'
);

// Add initialTab to AddRecurringSheet props
content = content.replace(
  'initialItem?: RecurringItem;\n}) {',
  'initialItem?: RecurringItem;\n  initialTab?: "expense" | "income";\n}) {\n  initialTab = initialTab || "expense";'
);

// Fix initial type based on tab
content = content.replace(
  'initialItem?.type || "subscription",',
  'initialItem?.type || (initialTab === "income" ? "recurring_income" : "subscription"),'
);

// Update handleCategoryChange
const oldHandleCat = `const newCat = {
          id: crypto.randomUUID(),
          name: newName.trim(),
          icon: "Tag",
          color: "#6b7280",
          type: "expense" as "income" | "expense" | "both",
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await db.categories.add(newCat);
        setCategory(newName.trim());
        setType("recurring_expense");`;

const newHandleCat = `const newCat = {
          id: crypto.randomUUID(),
          name: newName.trim(),
          icon: "Tag",
          color: "#6b7280",
          type: (initialTab === "income" ? "income" : "expense") as "income" | "expense" | "both",
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await db.categories.add(newCat);
        setCategory(newName.trim());
        setType(initialTab === "income" ? "recurring_income" : "recurring_expense");`;
content = content.replace(oldHandleCat, newHandleCat);

// Filter categories
const oldCatSelect = `{categories.filter(c => !c.isArchived).map((c) => (`;
const newCatSelect = `{categories.filter(c => !c.isArchived && (c.type === "both" || c.type === (initialTab === "income" ? "income" : "expense"))).map((c) => (`;
content = content.replace(oldCatSelect, newCatSelect);


fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
console.log("Done");
