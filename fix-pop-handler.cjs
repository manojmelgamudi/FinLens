const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/components/NotificationPopupHandler.tsx', 'utf-8');

code = code.replace(
  'const unsubSyncError = EventBus.subscribe("cloud_sync_failed", () => {',
  'EventBus.subscribe("cloud_sync_failed", () => {'
);
code = code.replace(
  'const unsubAiError = EventBus.subscribe("ai_import_failed", () => {',
  'EventBus.subscribe("ai_import_failed", () => {'
);
code = code.replace(
  'const unsubLargeExp = EventBus.subscribe("large_expense_detected", (tx) => {',
  'EventBus.subscribe("large_expense_detected", (tx) => {'
);
code = code.replace(
  'return () => {\n      unsubSyncError();\n      unsubAiError();\n      unsubLargeExp();\n    };',
  ''
);

fs.writeFileSync('src/features/notifications/components/NotificationPopupHandler.tsx', code);
