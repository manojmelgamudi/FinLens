const fs = require('fs');
let code = fs.readFileSync('src/features/loans/pages/Loans.tsx', 'utf-8');
code = code.replace(
  'import { useNavigate } from "react-router-dom";',
  'import { useNavigate, useLocation } from "react-router-dom";'
);
fs.writeFileSync('src/features/loans/pages/Loans.tsx', code);
