const fs = require('fs');
let code = fs.readFileSync('src/features/core/components/BottomNav.tsx', 'utf-8');

code = code.replace(
  /} else {\n          \/\/ Scrolling up/,
  `} else if (diff < 0) {\n          // Scrolling up`
);

fs.writeFileSync('src/features/core/components/BottomNav.tsx', code);
