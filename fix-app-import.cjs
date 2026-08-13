const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf-8');
if (!code.includes('import { NotificationPopupHandler }')) {
  code = code.replace(
    'import { NotificationProvider } from "@/src/features/notifications/store/NotificationStore";',
    'import { NotificationProvider } from "@/src/features/notifications/store/NotificationStore";\nimport { NotificationPopupHandler } from "@/src/features/notifications/components/NotificationPopupHandler";'
  );
  fs.writeFileSync('src/App.tsx', code);
}
