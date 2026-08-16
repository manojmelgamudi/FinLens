import os
import glob

files = glob.glob('src/features/**/*.tsx', recursive=True)

for filepath in files:
    with open(filepath, 'r') as f:
        content = f.read()

    original = content
    
    # Strict label replacements
    replacements = [
        ('>Notes (Required) *<', '>Transaction Label / Notes (Required) *<'),
        ('>Note (Required) *<', '>Transaction Label / Notes (Required) *<'),
        ('>Notes (Required)<', '>Transaction Label / Notes (Required)<'),
        ('>Note (Required)<', '>Transaction Label / Notes (Required)<'),
        ('>Notes (Optional)<', '>Transaction Label / Notes (Optional)<'),
        ('>Note (Optional)<', '>Transaction Label / Notes (Optional)<'),
        ('>Notes / Remarks (Optional)<', '>Transaction Label / Notes (Optional)<'),
        ('>Notes / Remarks<', '>Transaction Label / Notes<'),
        ('>Note / Reference<', '>Transaction Label / Notes<'),
        ('placeholder="Notes (Required) *"', 'placeholder="Transaction Label / Notes (Required) *"'),
        ('placeholder="Note (Required) *"', 'placeholder="Transaction Label / Notes (Required) *"'),
        ('placeholder="Notes (Optional)"', 'placeholder="Transaction Label / Notes (Optional)"'),
        ('placeholder="Note (Optional)"', 'placeholder="Transaction Label / Notes (Optional)"')
    ]
    
    for old, new in replacements:
        content = content.replace(old, new)

    # Some labels might just be ">Note<" or ">Notes<"
    # But we need to be careful not to replace random text, only inside labels or spans
    content = content.replace('>Notes<', '>Transaction Label / Notes<')
    content = content.replace('>Note<', '>Transaction Label / Notes<')

    if content != original:
        with open(filepath, 'w') as f:
            f.write(content)
        print(f"Updated {filepath}")

