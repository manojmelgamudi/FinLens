import os
import glob

files = glob.glob('src/features/**/*.tsx', recursive=True)

for filepath in files:
    with open(filepath, 'r') as f:
        content = f.read()

    original = content
    
    # We replace ">Description<" with ">Transaction Label / Notes<" inside these form files
    # Only replace Description if it's a label for the note.
    # GroupExpenseSheet.tsx and GroupSettlementSheet.tsx definitely have it.
    if 'GroupExpenseSheet.tsx' in filepath or 'GroupSettlementSheet.tsx' in filepath or 'PeopleTransactionSheet.tsx' in filepath:
        content = content.replace('>Description<', '>Transaction Label / Notes<')
        content = content.replace('>Description (Required)<', '>Transaction Label / Notes (Required)<')
        content = content.replace('>Description (Optional)<', '>Transaction Label / Notes (Optional)<')

    if content != original:
        with open(filepath, 'w') as f:
            f.write(content)
        print(f"Updated {filepath}")

