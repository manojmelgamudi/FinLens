const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

// Add useToast
if (!content.includes('const { toast } = useToast();')) {
  content = content.replace(
    'import { useLiveQuery } from "dexie-react-hooks";',
    'import { useLiveQuery } from "dexie-react-hooks";\nimport { useToast } from "@/src/features/core/context/ToastContext";'
  );
  
  content = content.replace(
    'function RecurringDetailSheet({',
    'function RecurringDetailSheet({\n  item,\n  onClose,\n}: {\n  item: RecurringItem;\n  onClose: () => void;\n}) {\n  const { toast } = useToast();'
  );
  
  // Also for AddRecurringSheet
  content = content.replace(
    'function AddRecurringSheet({',
    'function AddRecurringSheet({\n  onClose,\n  initialItem,\n  initialTab = "expense",\n}: {\n  onClose: () => void;\n  initialItem?: RecurringItem;\n  initialTab?: "expense" | "income";\n}) {\n  const { toast } = useToast();'
  );

  // Clean up duplicate parameters in AddRecurringSheet and RecurringDetailSheet
  content = content.replace(
    /function RecurringDetailSheet\(\{\n  item,\n  onClose,\n\}: \{\n  item: RecurringItem;\n  onClose: \(\) => void;\n\}\) \{\n  const \{ toast \} = useToast\(\);\n  item,\n  onClose,\n\}: \{\n  item: RecurringItem;\n  onClose: \(\) => void;\n\}/g,
    'function RecurringDetailSheet({\n  item,\n  onClose,\n}: {\n  item: RecurringItem;\n  onClose: () => void;\n}) {\n  const { toast } = useToast();'
  );
  
  content = content.replace(
    /function AddRecurringSheet\(\{\n  onClose,\n  initialItem,\n  initialTab = "expense",\n\}: \{\n  onClose: \(\) => void;\n  initialItem\?: RecurringItem;\n  initialTab\?: "expense" \| "income";\n\}\) \{\n  const \{ toast \} = useToast\(\);\n  onClose,\n  initialItem,\n  initialTab = "expense",\n\}: \{\n  onClose: \(\) => void;\n  initialItem\?: RecurringItem;\n  initialTab\?: "expense" \| "income";\n\}/g,
    'function AddRecurringSheet({\n  onClose,\n  initialItem,\n  initialTab = "expense",\n}: {\n  onClose: () => void;\n  initialItem?: RecurringItem;\n  initialTab?: "expense" | "income";\n}) {\n  const { toast } = useToast();'
  );
}

// Add delete confirmation
content = content.replace(
  'const deleteItem = async () => {',
  'const deleteItem = async () => {\n    if (!confirm("Are you sure you want to delete this recurring item?")) return;'
);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
console.log("Updated Recurring.tsx");
