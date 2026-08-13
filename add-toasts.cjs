const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

// Update toggleStatus
content = content.replace(
  '    await db.recurringItems.update(item.id!, {',
  '    try {\n      await db.recurringItems.update(item.id!, {'
);
content = content.replace(
  '      updatedAt: Date.now(),\n    });\n    onClose();\n  };',
  '      updatedAt: Date.now(),\n    });\n    toast(`Successfully ${newStatus === "active" ? "resumed" : "paused"}`, "success");\n    } catch (e) { toast("Failed to update status", "error"); }\n    onClose();\n  };'
);

// Update deleteItem
content = content.replace(
  '    await db.recurringItems.update(item.id!, { isDeleted: true, updatedAt: Date.now() });',
  '    try {\n      await db.recurringItems.update(item.id!, { isDeleted: true, updatedAt: Date.now() });'
);
content = content.replace(
  '    EventBus.emit("bill_deleted", item);\n    onClose();\n  };',
  '    EventBus.emit("bill_deleted", item);\n    toast("Successfully deleted", "success");\n    } catch (e) { toast("Failed to delete", "error"); }\n    onClose();\n  };'
);

// Update skipNext
content = content.replace(
  '    await db.recurringItems.update(item.id!, {',
  '    try {\n      await db.recurringItems.update(item.id!, {'
);
content = content.replace(
  '      updatedAt: Date.now(),\n    });\n    onClose();\n  };',
  '      updatedAt: Date.now(),\n    });\n    toast("Skipped next occurrence", "success");\n    } catch(e) { toast("Failed to skip", "error"); }\n    onClose();\n  };'
);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
