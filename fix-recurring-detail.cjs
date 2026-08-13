const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

// 1. In Recurring component, pass itemId to RecurringDetailSheet instead of item
content = content.replace(
  '<RecurringDetailSheet\n            item={selectedItem}\n            onClose={() => setSelectedItem(null)}\n          />',
  '<RecurringDetailSheet\n            itemId={selectedItem.id!}\n            onClose={() => setSelectedItem(null)}\n          />'
);

// 2. Modify RecurringDetailSheet signature and body
const sheetStartOld = `function RecurringDetailSheet({
  item,
  onClose,
}: {
  item: RecurringItem;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);`;

const sheetStartNew = `function RecurringDetailSheet({
  itemId,
  onClose,
}: {
  itemId: string;
  onClose: () => void;
}) {
  const item = useLiveQuery(() => db.recurringItems.get(itemId));
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);

  if (!item) return null;`;

content = content.replace(sheetStartOld, sheetStartNew);

// 3. Remove onClose() from toggleStatus
content = content.replace(
  'toast(`Successfully ${newStatus === "active" ? "resumed" : "paused"}`, "success");\n    } catch (e) { toast("Failed to update status", "error"); }\n    onClose();\n  };',
  'toast(`Successfully ${newStatus === "active" ? "resumed" : "paused"}`, "success");\n    } catch (e) { toast("Failed to update status", "error"); }\n  };'
);

// 4. Remove onClose() from skipNext
content = content.replace(
  'toast("Skipped next occurrence", "success");\n    } catch(e) { toast("Failed to skip", "error"); }\n    onClose();\n  };',
  'toast("Skipped next occurrence", "success");\n    } catch(e) { toast("Failed to skip", "error"); }\n  };'
);

// 5. In isEditing block, only setIsEditing(false) when done
content = content.replace(
  '        onClose={() => {\n          setIsEditing(false);\n          onClose();\n        }}',
  '        onClose={() => {\n          setIsEditing(false);\n        }}'
);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
console.log("Updated RecurringDetailSheet");
