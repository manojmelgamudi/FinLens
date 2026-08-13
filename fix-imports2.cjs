const fs = require('fs');
let code = fs.readFileSync('src/features/loans/pages/Loans.tsx', 'utf-8');
code = code.replace(
  'import React, { useState, useMemo } from "react";',
  'import React, { useState, useMemo, useEffect } from "react";'
);
fs.writeFileSync('src/features/loans/pages/Loans.tsx', code);
