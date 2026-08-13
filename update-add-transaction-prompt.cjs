const fs = require('fs');
let content = fs.readFileSync('src/features/timeline/pages/AddTransaction.tsx', 'utf-8');

if (!content.includes('newCategoryPrompt')) {
  // Add state for custom prompt
  content = content.replace(
    '  const [category, setCategory] = useState("");',
    '  const [category, setCategory] = useState("");\n  const [newCategoryPrompt, setNewCategoryPrompt] = useState(false);\n  const [newCategoryName, setNewCategoryName] = useState("");'
  );

  // Update handleCategoryChange
  const oldHandleCategoryChange = `  const handleCategoryChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === "___NEW___") {
      const newName = window.prompt("Enter new category name:");
      if (newName && newName.trim()) {
        const newCat = {
          id: crypto.randomUUID(),
          name: newName.trim(),
          icon: "Tag",
          color: "#6b7280",
          type: (isIncomeLike ? "income" : "expense") as "income" | "expense" | "both",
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
  
  const newHandleCategoryChange = `  const handleCategoryChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === "___NEW___") {
      setNewCategoryPrompt(true);
      setNewCategoryName("");
    } else {
      setCategory(val);
    }
  };

  const handleCreateNewCategory = async () => {
    if (newCategoryName && newCategoryName.trim()) {
        const newCat = {
          id: crypto.randomUUID(),
          name: newCategoryName.trim(),
          icon: "Tag",
          color: "#6b7280",
          type: (isIncomeLike ? "income" : "expense") as "income" | "expense" | "both",
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await db.categories.add(newCat);
        setCategory(newCategoryName.trim());
    } else {
        setCategory("");
    }
    setNewCategoryPrompt(false);
  };`;
  
  content = content.replace(oldHandleCategoryChange, newHandleCategoryChange);

  // Add the custom prompt UI to the render
  const customPromptUI = `
      {newCategoryPrompt && (
        <div className="fixed inset-0 bg-black/60 z-[120] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-surface w-full max-w-sm rounded-[24px] p-6 shadow-2xl border border-border">
            <h3 className="text-xl font-bold text-text-primary mb-4">New Category</h3>
            <input
              type="text"
              autoFocus
              placeholder="Category Name"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[16px] focus:outline-none focus:ring-2 focus:ring-primary/50 text-text-primary mb-6"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleCreateNewCategory();
                }
              }}
            />
            <div className="flex justify-end space-x-3">
              <button 
                type="button"
                onClick={() => {
                  setNewCategoryPrompt(false);
                  setCategory("");
                }}
                className="px-5 py-2.5 rounded-xl font-bold text-text-secondary hover:bg-background transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateNewCategory}
                className="px-5 py-2.5 rounded-xl font-bold bg-primary text-black transition-transform active:scale-95"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    `;

  const endOfAddTransaction = `    </div>
  );
}`;
  content = content.replace(endOfAddTransaction, `      ${customPromptUI}\n    </div>\n  );\n}`);

  fs.writeFileSync('src/features/timeline/pages/AddTransaction.tsx', content);
  console.log("Updated AddTransaction.tsx");
} else {
  console.log("Already updated");
}
