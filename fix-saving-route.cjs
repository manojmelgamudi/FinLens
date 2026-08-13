const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');
code = code.replace(/relatedRoute: "\/savings-goals"/, 'relatedRoute: "/savings"');
fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
