const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  '} else if (diffDays <= 7) {',
  '} else if (diffDays <= settings.reminderTiming) {'
);

code = code.replace(
  '} else if (diffDays <= 7) {', // Wait, there's another one for People / Loans!
  '} else if (diffDays <= settings.reminderTiming) {'
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
