const fs = require('fs');
let content = fs.readFileSync('src/features/core/components/PageTransition.tsx', 'utf-8');
content = content.replace(
  'if (disableSwipeBack || isReducedMotion()) {\n      console.log("Swipe back disabled for this page");\n      return;\n    }\n    console.log("Swipe back enabled for this page");',
  'if (disableSwipeBack || isReducedMotion()) return;'
);
fs.writeFileSync('src/features/core/components/PageTransition.tsx', content);
