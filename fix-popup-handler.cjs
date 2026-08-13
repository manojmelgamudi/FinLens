const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/components/NotificationPopupHandler.tsx', 'utf-8');

code = code.replace(
  'if (item.type === "ai" && item.title.includes("Failed")) shouldPop = true;',
  'if (item.type === "ai" && item.title.includes("Failed")) shouldPop = true;\n          if (item.title === "Savings Goal Achieved") shouldPop = true;'
);

fs.writeFileSync('src/features/notifications/components/NotificationPopupHandler.tsx', code);
