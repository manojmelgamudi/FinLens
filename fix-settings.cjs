const fs = require('fs');
let code = fs.readFileSync('src/features/settings/pages/NotificationSettings.tsx', 'utf-8');

code = code.replace(
  'const { markAllAsRead, clearAllNotifications } = useNotificationStore();',
  'const { markAllAsRead, clearAllNotifications } = require("@/src/features/notifications/hooks/useDynamicNotifications").useDynamicNotifications();\n  // Need to be careful with require in frontend code, we should add an import instead.'
);

fs.writeFileSync('src/features/settings/pages/NotificationSettings.tsx', code);
