const fs = require('fs');

let home = fs.readFileSync('src/features/home/pages/Home.tsx', 'utf-8');
home = home.replace(
  "navigate('/recurring', { state: { openAddMenu: true } })",
  "navigate('/recurring', { state: { openAddMenu: true, returnUrl: '/' } })"
);
fs.writeFileSync('src/features/home/pages/Home.tsx', home);

let recurring = fs.readFileSync('src/features/recurring/pages/Recurring.tsx', 'utf-8');

// Add returnUrl state
recurring = recurring.replace(
  'const [isAddOpen, setIsAddOpen] = useState(false);',
  'const [isAddOpen, setIsAddOpen] = useState(false);\n  const [returnUrl, setReturnUrl] = useState<string | null>(null);'
);

// Update useEffect to capture returnUrl
const oldUseEffect = `    if (location.state?.openAddMenu) {
      setIsAddOpen(true);
      navigate(location.pathname, { replace: true, state: { ...location.state, openAddMenu: undefined } });
    }`;

const newUseEffect = `    if (location.state?.openAddMenu) {
      setIsAddOpen(true);
      if (location.state?.returnUrl) setReturnUrl(location.state.returnUrl);
      navigate(location.pathname, { replace: true, state: { ...location.state, openAddMenu: undefined, returnUrl: undefined } });
    }`;
recurring = recurring.replace(oldUseEffect, newUseEffect);

// Add handleClose function
const handleCloseStr = `  const handleCloseAddSheet = (saved?: boolean) => {
    setIsAddOpen(false);
    if (returnUrl) {
      setReturnUrl(null);
      navigate(returnUrl);
    }
  };`;

recurring = recurring.replace(
  '  const filteredItems = items.filter((item) => {',
  handleCloseStr + '\n\n  const filteredItems = items.filter((item) => {'
);

// Use handleCloseAddSheet instead of setIsAddOpen(false) in RecurringList
recurring = recurring.replace(
  '<AddRecurringSheet onClose={() => setIsAddOpen(false)} initialTab={activeTab} />',
  '<AddRecurringSheet onClose={handleCloseAddSheet} initialTab={activeTab} />'
);

// Update AddRecurringSheet props
recurring = recurring.replace(
  'onClose: () => void;',
  'onClose: (saved?: boolean) => void;'
);

// Update AddRecurringSheet save to pass true
recurring = recurring.replace(
  '    }    \n    onClose();',
  '    }    \n    toast("Payment created", "success");\n    onClose(true);'
);
// In case the spacing is different:
recurring = recurring.replace(
  'EventBus.emit("bill_created", newItem);\n    }\n    \n    onClose();',
  'EventBus.emit("bill_created", newItem);\n    }\n    toast("Payment created", "success");\n    onClose(true);'
);

// Update chevron left back button to pass false
recurring = recurring.replace(
  'onClick={onClose}',
  'onClick={() => onClose(false)}'
);

fs.writeFileSync('src/features/recurring/pages/Recurring.tsx', recurring);
console.log('patched');
