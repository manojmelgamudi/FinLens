const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/components/NotificationCenter.tsx', 'utf-8');

code = code.replace(
  /navigate\(`\$\{notif\.relatedRoute\}\/\$\{notif\.relatedEntityId\}`\);/,
  'navigate(notif.relatedRoute, { state: { openEntityId: notif.relatedEntityId } });'
);

code = code.replace(
  /navigate\(`\$\{contextMenu\.notif\.relatedRoute\}\/\$\{contextMenu\.notif\.relatedEntityId\}`\);/,
  'navigate(contextMenu.notif.relatedRoute, { state: { openEntityId: contextMenu.notif.relatedEntityId } });'
);

fs.writeFileSync('src/features/notifications/components/NotificationCenter.tsx', code);
