const fs = require('fs');
let content = fs.readFileSync('src/features/timeline/pages/AddTransaction.tsx', 'utf-8');

const target1 = `const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const people = useLiveQuery(() => db.people.toArray()) || [];`;
const replace1 = `const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const people = useLiveQuery(() => db.people.toArray()) || [];
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const filteredCategories = categories.filter(c => !c.isArchived && (c.type === "both" || c.type === (isIncomeLike ? "income" : "expense")));

  const handleCategoryChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === "___NEW___") {
      const newName = window.prompt("Enter new category name:");
      if (newName && newName.trim()) {
        const newCat = {
          id: crypto.randomUUID(),
          name: newName.trim(),
          icon: "Tag",
          color: "#6b7280",
          type: isIncomeLike ? "income" : "expense",
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await db.categories.add(newCat);
        setCategory(newName.trim());
      } else {
        setCategory("");
      }
    } else {
      setCategory(val);
    }
  };`;
content = content.replace(target1, replace1);

const target2 = `                <input
                  type="text"
                  required
                  placeholder="Category (e.g. Groceries)"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary placeholder:text-text-secondary/50"
                />`;

const replace2 = `                <select
                  required
                  value={category}
                  onChange={handleCategoryChange}
                  className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary appearance-none"
                >
                  <option value="" disabled>Select Category</option>
                  {filteredCategories.map(c => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                  <option value="___NEW___">+ Create New Category</option>
                </select>`;

content = content.replace(target2, replace2);

fs.writeFileSync('src/features/timeline/pages/AddTransaction.tsx', content);
console.log("Done");
