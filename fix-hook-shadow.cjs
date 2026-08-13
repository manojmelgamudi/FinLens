const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  'const people: AppNotification[] = [];',
  'const peopleNotifs: AppNotification[] = [];'
);

code = code.replace(
  'people.push({',
  'peopleNotifs.push({'
);

code = code.replace(
  '{ title: "People (Lending & Borrowing)", items: people.sort((a,b) => b.createdAt - a.createdAt) },',
  '{ title: "People (Lending & Borrowing)", items: peopleNotifs.sort((a,b) => b.createdAt - a.createdAt) },'
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
