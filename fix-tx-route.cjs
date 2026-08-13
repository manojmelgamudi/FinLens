const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');
code = code.replace(/relatedRoute: "\/timeline"/, 'relatedRoute: "/transactions"');
fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
