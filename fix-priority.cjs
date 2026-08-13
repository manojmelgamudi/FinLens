const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

// Inside recurringItems.forEach:
code = code.replace(
  /priority: diffDays === 0 \? "critical" : "important",/,
  'priority: (diffDays <= 1) ? "important" : "information",'
);

// Inside loans transactions.forEach:
code = code.replace(
  /type: "people",\s*priority: "important",\s*title: "Repayment Due Soon",/,
  'type: "people", priority: diffDays === 0 ? "important" : "information", title: "Repayment Due Soon",'
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
