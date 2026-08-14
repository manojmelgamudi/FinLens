const fs = require('fs');
let path = 'src/features/recurring/components/PaymentActionSheet.tsx';
let content = fs.readFileSync(path, 'utf-8');
content = content.replace(/Camera,\s*/g, '');
content = content.replace(/import \{([\s\S]*?)\} from "lucide-react";/, 'import { Camera, $1 } from "lucide-react";');
fs.writeFileSync(path, content);
