const fs = require('fs');
let content = fs.readFileSync('src/features/timeline/pages/TransactionsList.tsx', 'utf-8');

content = content.replace(
  'const allTransactions =\n    useLiveQuery(() => db.transactions.orderBy("date").reverse().toArray()) ||\n    [];',
  'const allTransactions = useLiveQuery(() => db.transactions.orderBy("date").reverse().toArray(), []) || [];'
);

content = content.replace(
  'const people = useLiveQuery(() => db.people.toArray()) || [];',
  'const people = useLiveQuery(() => db.people.toArray(), []) || [];'
);

fs.writeFileSync('src/features/timeline/pages/TransactionsList.tsx', content);
console.log("Fixed dependencies in TransactionsList.tsx");
