const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/components/NotificationCenter.tsx', 'utf-8');
code = code.replace(/archiveNotification\(contextMenu.notif.id\);/, 'deleteNotification(contextMenu.notif.id);');
fs.writeFileSync('src/features/notifications/components/NotificationCenter.tsx', code);
