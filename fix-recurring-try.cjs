const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

// The replacement was too aggressive and affected generatePending inside useEffect.
// Let's restore the whole file from the previous version... wait, I can just fix those specific lines.

const toFix1 = `          try {
      try {
      await db.recurringItems.update(item.id!, {
            nextDueDate: nextDate,
            updatedAt: Date.now(),
          });
        }
      }`;
const fix1 = `          await db.recurringItems.update(item.id!, {
            nextDueDate: nextDate,
            updatedAt: Date.now(),
          });
        }`;
content = content.replace(toFix1, fix1);

const toFix2 = `    try {
      try {
      await db.recurringItems.update(item.id!, {
      status: newStatus,
      updatedAt: Date.now(),
    });
    toast(\`Successfully \${newStatus === "active" ? "resumed" : "paused"}\`, "success");
    } catch (e) { toast("Failed to update status", "error"); }
    toast(\`Successfully \${newStatus === "active" ? "resumed" : "paused"}\`, "success");
    } catch (e) { toast("Failed to update status", "error"); }
    onClose();
  };`;
const fix2 = `    try {
      await db.recurringItems.update(item.id!, {
        status: newStatus,
        updatedAt: Date.now(),
      });
      toast(\`Successfully \${newStatus === "active" ? "resumed" : "paused"}\`, "success");
    } catch (e) { toast("Failed to update status", "error"); }
    onClose();
  };`;
content = content.replace(toFix2, fix2);

const toFix3 = `  const deleteItem = async () => {
    if (!confirm("Are you sure you want to delete this recurring item?")) return;
    try {
      try {
      await db.recurringItems.update(item.id!, { isDeleted: true, updatedAt: Date.now() });
    EventBus.emit("bill_deleted", item);
    toast("Successfully deleted", "success");
    } catch (e) { toast("Failed to delete", "error"); }
    toast("Successfully deleted", "success");
    } catch (e) { toast("Failed to delete", "error"); }
    onClose();
  };`;
const fix3 = `  const deleteItem = async () => {
    if (!confirm("Are you sure you want to delete this recurring item?")) return;
    try {
      await db.recurringItems.update(item.id!, { isDeleted: true, updatedAt: Date.now() });
      EventBus.emit("bill_deleted", item);
      toast("Successfully deleted", "success");
    } catch (e) { toast("Failed to delete", "error"); }
    onClose();
  };`;
content = content.replace(toFix3, fix3);

const toFix4 = `  const skipNext = async () => {
    const nextDate = calculateNextDueDate(
      item.nextDueDate,
      item.frequency,
      item.customIntervalDays,
    );
    try {
      try {
      await db.recurringItems.update(item.id!, {
      nextDueDate: nextDate,
      updatedAt: Date.now(),
    });
    toast("Skipped next occurrence", "success");
    } catch(e) { toast("Failed to skip", "error"); }
    toast("Skipped next occurrence", "success");
    } catch(e) { toast("Failed to skip", "error"); }
    onClose();
  };`;
const fix4 = `  const skipNext = async () => {
    const nextDate = calculateNextDueDate(
      item.nextDueDate,
      item.frequency,
      item.customIntervalDays,
    );
    try {
      await db.recurringItems.update(item.id!, {
        nextDueDate: nextDate,
        updatedAt: Date.now(),
      });
      toast("Skipped next occurrence", "success");
    } catch(e) { toast("Failed to skip", "error"); }
    onClose();
  };`;
content = content.replace(toFix4, fix4);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
