const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

const replacement = `
  const { notifications: firestoreNotifications } = useNotificationStore();

  const groups = useMemo(() => {
    const actionRequired: AppNotification[] = [];
    const upcomingPayments: AppNotification[] = [];
    const peopleNotifs: AppNotification[] = [];
    const recentActivity: AppNotification[] = [];

    const now = new Date();
    const todayStr = now.toISOString().slice(0,10);
    const today = new Date(todayStr);

    // Merge in Firestore notifications
    firestoreNotifications.forEach(n => {
      if (n.title.includes("Failed") || n.title.includes("Review") || (n.priority === "critical" && n.type !== "people")) {
        actionRequired.push(n);
      } else if (n.type === "bill" && (n.title.includes("Due") || n.title.includes("Upcoming") || n.title.includes("Generated"))) {
        upcomingPayments.push(n);
      } else if (n.type === "people") {
        peopleNotifs.push(n);
      } else {
        recentActivity.push(n);
      }
    });

`;

code = code.replace(
  /  const \{ notifications: firestoreNotifications \} = useNotificationStore\(\);[\s\S]*?\/\/ Merge in Firestore notifications[\s\S]*?    \}\);\n/m,
  replacement
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
