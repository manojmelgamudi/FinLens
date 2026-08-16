import re

filepath = "src/features/loans/pages/Loans.tsx"

with open(filepath, "r") as f:
    content = f.read()

content = content.replace(
    'disabled={!name || !amount || !date || !selectedCategory}',
    'disabled={!name || !amount || !date || !note || !selectedCategory}'
)

content = content.replace(
    'Note (Optional)',
    'Note (Required) *'
)

with open(filepath, "w") as f:
    f.write(content)

print("Updated Loans.tsx AddLoanSheet")
