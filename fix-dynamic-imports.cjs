const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');
if (!code.includes('useNotificationStore')) {
  code = code.replace(
    'import { useLiveQuery } from "dexie-react-hooks";',
    'import { useLiveQuery } from "dexie-react-hooks";\nimport { useNotificationStore } from "../store/NotificationStore";'
  );
}
fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
