import os
import re

files_to_check = [
    "src/features/timeline/pages/AddTransaction.tsx",
    "src/features/recurring/pages/Recurring.tsx",
    "src/features/recurring/components/PaymentActionSheet.tsx",
    "src/features/people/components/PeopleTransactionSheet.tsx",
    "src/features/people/components/GroupExpenseSheet.tsx",
    "src/features/people/components/GroupSettlementSheet.tsx",
    "src/features/savings/pages/SavingsGoals.tsx",
    "src/features/loans/pages/Loans.tsx",
    "src/features/people/components/PersonLoanDetailsSheet.tsx",
    "src/features/investments/components/forms/FixedIncomeForm.tsx",
    "src/features/investments/components/forms/GoldForm.tsx",
    "src/features/investments/components/forms/MarketInvestmentForm.tsx",
    "src/features/investments/components/forms/RealEstateForm.tsx",
    "src/features/investments/components/forms/RetirementForm.tsx"
]

for filepath in files_to_check:
    if not os.path.exists(filepath):
        print(f"NOT FOUND: {filepath}")
        continue
        
    print(f"\n--- {filepath} ---")
    with open(filepath, "r") as f:
        content = f.read()
        
    # Find isFormValid or disabled={...} lines
    valid_matches = re.finditer(r'const isValid = (.*?);|const isFormValid = (.*?);', content)
    for m in valid_matches:
        print(f"Validation: {m.group(0).strip()}")
        
    disabled_matches = re.finditer(r'disabled=\{([^}]+)\}', content)
    for m in disabled_matches:
        match_str = m.group(1).strip()
        if match_str not in ['true', 'false', 'isSubmitting', 'isProcessing', '!isFormValid', '!isValid']:
            print(f"Disabled logic: {match_str}")
