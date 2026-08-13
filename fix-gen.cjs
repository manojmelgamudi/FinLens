const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/services/NotificationGenerator.ts', 'utf-8');

code = code.replace(/await NotificationService.createNotification\(\{/g, 'await NotificationService.createNotification({\n        id: `gen_${Date.now()}_${Math.random()}`,');

fs.writeFileSync('src/features/notifications/services/NotificationGenerator.ts', code);
