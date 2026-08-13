const fs = require('fs');
let content = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

content = content.replace('  const { toast } = useToast();) {', '  const { toast } = useToast();');
content = content.replace('  const { toast } = useToast();) {', '  const { toast } = useToast();');

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', content);
