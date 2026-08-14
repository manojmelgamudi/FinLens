const fs = require('fs');

let content = fs.readFileSync('src/features/core/components/PageTransition.tsx', 'utf-8');

// Replace the early return so we still attach listeners
content = content.replace(
  'if (disableSwipeBack || isReducedMotion()) return;',
  'if (isReducedMotion()) return;'
);

content = content.replace(
  'x.stop();\n      x.set(0);',
  'if (!disableSwipeBack) {\n        x.stop();\n        x.set(0);\n      }'
);

content = content.replace(
  'x.set(Math.max(0, deltaX));',
  'if (!disableSwipeBack) {\n          x.set(Math.max(0, deltaX));\n        }'
);

content = content.replace(
  'const width = container.clientWidth || window.innerWidth;',
  'if (disableSwipeBack) return;\n      const width = container.clientWidth || window.innerWidth;'
);

content = content.replace(
  'style={{ x, boxShadow }}',
  'style={disableSwipeBack ? {} : { x, boxShadow }}'
);

fs.writeFileSync('src/features/core/components/PageTransition.tsx', content);
