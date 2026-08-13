const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  /relatedRoute: tx\.loanId \? "\/loans" : "\/people",/g,
  'relatedRoute: tx.loanId ? "/loans" : `/person/${tx.personId}`,'
);

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
