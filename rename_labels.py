import os

replacements = {
    "src/features/timeline/pages/AddTransaction.tsx": [
        ('placeholder="Notes (Required) *"', 'placeholder="Transaction Label / Notes (Required) *"'),
        ('placeholder="Notes (Optional)"', 'placeholder="Transaction Label / Notes (Optional)"')
    ],
    "src/features/people/components/GroupSettlementSheet.tsx": [
        ('Note (Required)', 'Transaction Label / Notes (Required)')
    ],
    "src/features/loans/pages/Loans.tsx": [
        ('Note (Required) *', 'Transaction Label / Notes (Required) *'),
        ('Note (Optional)', 'Transaction Label / Notes (Optional)')
    ],
    "src/features/people/components/PersonLoanDetailsSheet.tsx": [
        ('Note (Required) *', 'Transaction Label / Notes (Required) *'),
        ('placeholder="Note (Required) *"', 'placeholder="Transaction Label / Notes (Required) *"'),
        ('Note (Optional)', 'Transaction Label / Notes (Optional)')
    ],
    "src/features/investments/components/forms/FixedIncomeForm.tsx": [
        ('Note (Required) *', 'Transaction Label / Notes (Required) *')
    ],
    "src/features/investments/components/forms/GoldForm.tsx": [
        ('Note (Required) *', 'Transaction Label / Notes (Required) *')
    ],
    "src/features/investments/components/forms/MarketInvestmentForm.tsx": [
        ('Note (Required) *', 'Transaction Label / Notes (Required) *')
    ],
    "src/features/investments/components/forms/RealEstateForm.tsx": [
        ('Note (Required) *', 'Transaction Label / Notes (Required) *')
    ],
    "src/features/investments/components/forms/RetirementForm.tsx": [
        ('Note (Required) *', 'Transaction Label / Notes (Required) *')
    ],
    "src/features/recurring/pages/Recurring.tsx": [
        ('Notes (Required) *', 'Transaction Label / Notes (Required) *'),
        ('Notes (Optional)', 'Transaction Label / Notes (Optional)'),
        ('>Notes<', '>Transaction Label / Notes<'),
        ('>Note<', '>Transaction Label / Notes<')
    ],
    "src/features/people/components/PeopleTransactionSheet.tsx": [
        ('Note (Optional)', 'Transaction Label / Notes (Optional)'),
        ('Note (Required)', 'Transaction Label / Notes (Required)')
    ]
}

for filepath, reps in replacements.items():
    if not os.path.exists(filepath):
        print(f"File not found: {filepath}")
        continue
        
    with open(filepath, 'r') as f:
        content = f.read()
        
    original = content
    for old, new in reps:
        content = content.replace(old, new)
        
    if original != content:
        with open(filepath, 'w') as f:
            f.write(content)
        print(f"Updated {filepath}")

