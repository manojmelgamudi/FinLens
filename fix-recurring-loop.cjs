const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

const target = `          await db.recurringItems.update(item.id!, {
            nextDueDate: nextDate,
            updatedAt: Date.now(),
          });
        }
    };`;
const fix = `          await db.recurringItems.update(item.id!, {
            nextDueDate: nextDate,
            updatedAt: Date.now(),
          });
        }
      }
    };`;
content = content.replace(target, fix);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
