const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

const target1 = `function AddRecurringSheet({
  onClose,
  initialItem,
  initialTab = "expense",
}: {
  onClose: () => void;
  initialItem?: RecurringItem;
  initialTab?: "expense" | "income";
}) {
  const [name, setName] = useState(initialItem?.name || "");
  const [type, setType] = useState<RecurringType>(
    initialItem?.type || (initialTab === "income" ? "recurring_income" : "subscription"),
  );`;

const replace1 = `function AddRecurringSheet({
  onClose,
  initialItem,
  initialTab = "expense",
}: {
  onClose: () => void;
  initialItem?: RecurringItem;
  initialTab?: "expense" | "income";
}) {
  const [name, setName] = useState(initialItem?.name || "");
  const [type, setType] = useState<RecurringType>(
    initialItem?.type || (initialTab === "income" ? "recurring_income" : "subscription"),
  );
  
  const isIncome = type === "recurring_income";
  const handleTypeToggle = (newType: "expense" | "income") => {
    if (newType === "income") {
      setType("recurring_income");
    } else {
      setType("subscription"); // default expense type
    }
    setCategory("");
  };`;

content = content.replace(target1, replace1);

const target2 = `              <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                Category
              </label>{" "}
              <select
                value={category}
                onChange={handleCategoryChange}
                required
                className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none text-text-primary"
              >
                {" "}
                <option value="" disabled>
                  Select Category
                </option>{" "}
                {categories.filter(c => !c.isArchived && (c.type === "both" || c.type === (initialTab === "income" ? "income" : "expense"))).map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}{" "}
                <option value="___NEW___">+ Create New Category</option>
              </select>{" "}`;

const replace2 = `              <label className="block text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">
                Type
              </label>
              <div className="flex bg-background border border-border rounded-[16px] overflow-hidden p-1 mb-6">
                <button
                  type="button"
                  onClick={() => handleTypeToggle("expense")}
                  className={\`flex-1 py-2.5 text-[14px] font-bold rounded-[12px] transition-colors \${!isIncome ? "bg-surface shadow-sm text-text-primary border border-border/50" : "text-text-secondary"}\`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeToggle("income")}
                  className={\`flex-1 py-2.5 text-[14px] font-bold rounded-[12px] transition-colors \${isIncome ? "bg-surface shadow-sm text-text-primary border border-border/50" : "text-text-secondary"}\`}
                >
                  Income
                </button>
              </div>

              <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                Category
              </label>{" "}
              <select
                value={category}
                onChange={handleCategoryChange}
                required
                className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none text-text-primary"
              >
                {" "}
                <option value="" disabled>
                  Select Category
                </option>{" "}
                {categories.filter(c => !c.isArchived && (c.type === "both" || c.type === (isIncome ? "income" : "expense"))).map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}{" "}
                <option value="___NEW___">+ Create New Category</option>
              </select>{" "}`;

content = content.replace(target2, replace2);

const target3 = `        const newCat = {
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

const replace3 = `        const newCat = {
          id: crypto.randomUUID(),
          name: newName.trim(),
          icon: "Tag",
          color: "#6b7280",
          type: (isIncome ? "income" : "expense") as "income" | "expense" | "both",
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await db.categories.add(newCat);
        setCategory(newName.trim());
        setType(isIncome ? "recurring_income" : "recurring_expense");`;
content = content.replace(target3, replace3);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
console.log("Done");
