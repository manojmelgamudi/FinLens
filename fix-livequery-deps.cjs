const fs = require('fs');

function fixFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');
  
  // Fix AddRecurringSheet categories
  content = content.replace(
    'const categories = useLiveQuery(() => db.categories.toArray()) || [];',
    'const categories = useLiveQuery(() => db.categories.toArray(), []) || [];'
  );
  
  // Fix Recurring Detail
  content = content.replace(
    'const item = useLiveQuery(() => db.recurringItems.get(itemId));',
    'const item = useLiveQuery(() => db.recurringItems.get(itemId), [itemId]);'
  );
  
  // Fix Recurring list
  content = content.replace(
    'const items =\\n    useLiveQuery(() =>\\n      db.recurringItems.orderBy("createdAt").reverse().toArray(),\\n    ) || [];',
    'const items = useLiveQuery(() => db.recurringItems.orderBy("createdAt").reverse().toArray(), []) || [];'
  );
  content = content.replace(
    'const items =\n    useLiveQuery(() =>\n      db.recurringItems.orderBy("createdAt").reverse().toArray(),\n    ) || [];',
    'const items = useLiveQuery(() => db.recurringItems.orderBy("createdAt").reverse().toArray(), []) || [];'
  );
  
  // Also transactions
  content = content.replace(
    'const transactions = useLiveQuery(() => db.transactions.toArray()) || [];',
    'const transactions = useLiveQuery(() => db.transactions.toArray(), []) || [];'
  );

  fs.writeFileSync(filePath, content);
}

fixFile('src/features/recurring/pages/Recurring.tsx');
console.log("Fixed dependencies in Recurring.tsx");
