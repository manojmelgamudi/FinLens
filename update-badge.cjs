const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/components/NotificationBadge.tsx', 'utf-8');
code = code.replace(
  'import { useNotificationStore } from "../store/NotificationStore";',
  'import { useNotificationStore } from "../store/NotificationStore";\nimport { useDynamicNotifications } from "../hooks/useDynamicNotifications";'
);
code = code.replace(
  'const { unreadCount, setIsCenterOpen } = useNotificationStore();',
  'const { setIsCenterOpen } = useNotificationStore();\n  const { unreadCount } = useDynamicNotifications();'
);
fs.writeFileSync('src/features/notifications/components/NotificationBadge.tsx', code);
