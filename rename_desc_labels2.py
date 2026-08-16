import os
import glob
import re

files = glob.glob('src/features/**/*.tsx', recursive=True)

for filepath in files:
    with open(filepath, 'r') as f:
        content = f.read()

    original = content
    
    if 'GroupExpenseSheet.tsx' in filepath or 'GroupSettlementSheet.tsx' in filepath or 'PeopleTransactionSheet.tsx' in filepath:
        # Match "Description" but with possible leading/trailing whitespace, between tags.
        # But honestly replacing "Description" with "Transaction Label / Notes" where it's a label is easier manually.
        pass

