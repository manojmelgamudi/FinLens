const fs = require('fs');
let code = fs.readFileSync('src/features/settings/pages/NotificationSettings.tsx', 'utf-8');

code = code.replace(
  'import { useNotificationStore } from "@/src/features/notifications/store/NotificationStore";',
  'import { useNotificationStore } from "@/src/features/notifications/store/NotificationStore";\nimport { useDynamicNotifications } from "@/src/features/notifications/hooks/useDynamicNotifications";'
);

code = code.replace(
  'const { markAllAsRead, clearAllNotifications } = require("@/src/features/notifications/hooks/useDynamicNotifications").useDynamicNotifications();\n  // Need to be careful with require in frontend code, we should add an import instead.',
  'const { markAllAsRead, clearAllNotifications } = useDynamicNotifications();'
);

fs.writeFileSync('src/features/settings/pages/NotificationSettings.tsx', code);
