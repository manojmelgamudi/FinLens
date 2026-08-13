const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  'localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(next)));\n      return next;',
  'localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(next)));\n      window.dispatchEvent(new Event("finlens_notifications_updated"));\n      return next;'
);

code = code.replace(
  'localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(next)));\n      return next;',
  'localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(next)));\n      window.dispatchEvent(new Event("finlens_notifications_updated"));\n      return next;'
);

code = code.replace(
  'localStorage.setItem("finlens_dismissed_notifications", JSON.stringify(Array.from(next)));\n      return next;',
  'localStorage.setItem("finlens_dismissed_notifications", JSON.stringify(Array.from(next)));\n      window.dispatchEvent(new Event("finlens_notifications_updated"));\n      return next;'
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
