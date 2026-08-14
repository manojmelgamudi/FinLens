const fs = require('fs');

const fixFile = (path) => {
  let content = fs.readFileSync(path, 'utf-8');
  content = content.replace(/Camera,\s*/g, '');
  content = content.replace(/import \{([\s\S]*?)\} from "lucide-react";/, 'import { Camera, $1 } from "lucide-react";');
  fs.writeFileSync(path, content);
}

fixFile('src/features/people/components/PeopleTransactionSheet.tsx');
fixFile('src/features/people/components/PersonLoanDetailsSheet.tsx');
fixFile('src/features/people/components/GroupSettlementSheet.tsx');
fixFile('src/features/people/components/GroupExpenseSheet.tsx');
fixFile('src/features/recurring/pages/Recurring.tsx');
fixFile('src/features/recurring/components/PaymentActionSheet.tsx');
