const fs = require('fs');

let code = fs.readFileSync('src/features/notifications/components/NotificationCenter.tsx', 'utf-8');

// Add import
code = code.replace(
  'import { useNotificationStore } from "../store/NotificationStore";',
  'import { useNotificationStore } from "../store/NotificationStore";\nimport { useDynamicNotifications } from "../hooks/useDynamicNotifications";'
);

// Replace hook usages inside the component
code = code.replace(
  /const {\s*isCenterOpen,\s*setIsCenterOpen,\s*notifications,\s*unreadCount,\s*markAllAsRead,\s*markAsRead,\s*markAsUnread,\s*deleteNotification,\s*archiveNotification\s*} = useNotificationStore\(\);/s,
  `const { isCenterOpen, setIsCenterOpen } = useNotificationStore();
  const { groups, unreadCount, markAllAsRead, markAsRead, markAsUnread, deleteNotification, hasAny } = useDynamicNotifications();`
);

// Remove the old group logic
code = code.replace(
  /const groupedNotifications = useMemo\(\(\) => \{.*?\}, \[notifications\]\);/s,
  ''
);

// Update render logic
code = code.replace(
  /\{notifications\.filter\(n => !n\.archived\)\.length === 0 \? \(/s,
  `{!hasAny ? (`
);

code = code.replace(
  /\{\(\["Today", "Yesterday", "Earlier"\] as const\)\.map\(group => \{.*?(const items = groupedNotifications\[group\];)/s,
  `{groups.map(group => {
                    const items = group.items;`
);

code = code.replace(
  /<h2 className="text-lg font-bold text-text-primary ml-2 mb-2">\{group\}<\/h2>/,
  '<h2 className="text-lg font-bold text-text-primary ml-2 mb-2">{group.title}</h2>'
);

code = code.replace(
  /key=\{group\}/,
  'key={group.title}'
);

fs.writeFileSync('src/features/notifications/components/NotificationCenter.tsx', code);
