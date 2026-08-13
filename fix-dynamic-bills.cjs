const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  'recurringItems.forEach(item => {\n      if (item.type === "bill" && !settings.paymentReminders) return;',
  'recurringItems.forEach(item => {\n      if (!settings.paymentReminders) return;'
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
