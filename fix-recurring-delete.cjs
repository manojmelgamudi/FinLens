const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

// In RecurringDetailSheet, close if item is deleted
const sheetStart = `  const item = useLiveQuery(() => db.recurringItems.get(itemId));
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);

  if (!item) return null;`;

const sheetFixed = `  const item = useLiveQuery(() => db.recurringItems.get(itemId));
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (item?.isDeleted) {
      onClose();
    }
  }, [item?.isDeleted, onClose]);

  if (!item || item.isDeleted) return null;`;

content = content.replace(sheetStart, sheetFixed);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
console.log("Fixed delete edge case");
