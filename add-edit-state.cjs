const fs = require('fs');
let code = fs.readFileSync('src/features/investments/pages/Investments.tsx', 'utf-8');

code = code.replace(
  'const [isUpdatingPrice, setIsUpdatingPrice] = useState(false);',
  'const [isUpdatingPrice, setIsUpdatingPrice] = useState(false);\n  const [editingInvestment, setEditingInvestment] = useState<Investment | null>(null);\n  const [showConfirmDelete, setShowConfirmDelete] = useState(false);'
);

code = code.replace(
  /const handleAddInvestment = async \(\) => \{\n\s*if \(\!newName\) return;\n\s*const inv: Investment = \{/,
  `const handleOpenEdit = (inv: Investment) => {
    setEditingInvestment(inv);
    setNewName(inv.name);
    setNewSymbol(inv.symbol || "");
    setNewType(inv.type);
    setIsAddingInvestment(true);
  };

  const handleAddInvestment = async () => {
    if (!newName) return;

    if (editingInvestment) {
      await db.investments.update(editingInvestment.id, {
        name: newName,
        symbol: newSymbol || undefined,
        type: newType as any,
        updatedAt: Date.now()
      });
      setIsAddingInvestment(false);
      setEditingInvestment(null);
      setNewName("");
      setNewSymbol("");
      setNewType("stock");
      
      if (selectedInvestment?.id === editingInvestment.id) {
        setSelectedInvestment({
          ...selectedInvestment,
          name: newName,
          symbol: newSymbol || undefined,
          type: newType as any
        });
      }
      return;
    }

    const inv: Investment = {`
);

code = code.replace(
  '<h2 className="text-[19px] font-bold text-text-primary">\n                Add Asset\n              </h2>',
  '<h2 className="text-[19px] font-bold text-text-primary">\n                {editingInvestment ? "Edit Asset" : "Add Asset"}\n              </h2>'
);

code = code.replace(
  '{isAddingInvestment && (',
  '{isAddingInvestment && ('
);

fs.writeFileSync('src/features/investments/pages/Investments.tsx', code);
