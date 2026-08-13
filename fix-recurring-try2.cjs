const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

const target1 = `  const toggleStatus = async () => {
    const newStatus = item.status === "active" ? "paused" : "active";
    await db.recurringItems.update(item.id!, {
      status: newStatus,
      updatedAt: Date.now(),
    });
    toast(\`Successfully \${newStatus === "active" ? "resumed" : "paused"}\`, "success");
    } catch (e) { toast("Failed to update status", "error"); }
    onClose();
  };`;
const fix1 = `  const toggleStatus = async () => {
    const newStatus = item.status === "active" ? "paused" : "active";
    try {
      await db.recurringItems.update(item.id!, {
        status: newStatus,
        updatedAt: Date.now(),
      });
      toast(\`Successfully \${newStatus === "active" ? "resumed" : "paused"}\`, "success");
    } catch (e) { toast("Failed to update status", "error"); }
    onClose();
  };`;
content = content.replace(target1, fix1);

const target2 = `  const skipNext = async () => {
    const nextDate = calculateNextDueDate(
      item.nextDueDate,
      item.frequency,
      item.customIntervalDays,
    );
    await db.recurringItems.update(item.id!, {
      nextDueDate: nextDate,
      updatedAt: Date.now(),
    });
    toast("Skipped next occurrence", "success");
    } catch(e) { toast("Failed to skip", "error"); }
    onClose();
  };`;
const fix2 = `  const skipNext = async () => {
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
content = content.replace(target2, fix2);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
