const fs = require('fs');
let code = fs.readFileSync('src/features/loans/pages/Loans.tsx', 'utf-8');

code = code.replace(
  'const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);',
  `const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const location = useLocation();
  const hasOpenedRef = React.useRef(false);

  useEffect(() => {
    if (location.state?.openEntityId && loans.length > 0 && !hasOpenedRef.current) {
      const loan = loans.find((l) => l.id === location.state.openEntityId);
      if (loan) {
        hasOpenedRef.current = true;
        setSelectedLoan(loan);
      }
    }
  }, [location.state, loans]);`
);
fs.writeFileSync('src/features/loans/pages/Loans.tsx', code);
