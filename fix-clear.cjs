const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  'const clearAllNotifications = () => {\n    fsClearAllNotifications();\n    const allIds = new Set(dismissedIds);\n    groups.forEach(g => g.items.forEach(i => allIds.add(i.id)));\n    setDismissedIds(allIds);\n    localStorage.setItem("finlens_dismissed_notifications", JSON.stringify(Array.from(allIds)));\n    window.dispatchEvent(new Event("finlens_notifications_updated"));\n  };',
  'const clearAllNotifications = () => {\n    fsClearAllNotifications();\n    const allIds = new Set(dismissedIds);\n    // We must ensure we get all items from all categories, even if they are currently unread, etc.\n    // Since groups is filtered by dismissedIds, it only contains active ones, which is what we want to dismiss.\n    groups.forEach(g => g.items.forEach(i => allIds.add(i.id)));\n    setDismissedIds(new Set(allIds));\n    localStorage.setItem("finlens_dismissed_notifications", JSON.stringify(Array.from(allIds)));\n    window.dispatchEvent(new Event("finlens_notifications_updated"));\n  };'
);

code = code.replace(
  'const markAllAsRead = () => {\n    fsMarkAllAsRead();\n    const allIds = new Set(readIds);\n    groups.forEach(g => g.items.forEach(i => allIds.add(i.id)));\n    setReadIds(allIds);\n    localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(allIds)));\n    window.dispatchEvent(new Event("finlens_notifications_updated"));\n  };',
  'const markAllAsRead = () => {\n    fsMarkAllAsRead();\n    const allIds = new Set(readIds);\n    groups.forEach(g => g.items.forEach(i => allIds.add(i.id)));\n    setReadIds(new Set(allIds));\n    localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(allIds)));\n    window.dispatchEvent(new Event("finlens_notifications_updated"));\n  };'
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
