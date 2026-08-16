import os

def update_file(filepath, replacements):
    if not os.path.exists(filepath):
        print(f"File not found: {filepath}")
        return
    
    with open(filepath, 'r') as f:
        content = f.read()
        
    new_content = content
    for old, new in replacements:
        if old in new_content:
            new_content = new_content.replace(old, new)
        else:
            print(f"NOT FOUND in {filepath}: {old}")
            
    if new_content != content:
        with open(filepath, 'w') as f:
            f.write(new_content)
        print(f"UPDATED: {filepath}")
    else:
        print(f"NO CHANGES: {filepath}")

update_file("src/features/timeline/pages/AddTransaction.tsx", [
    ('disabled={!category || !amount || !date || (type === "transfer" && (!accountId || !toAccountId))}', 'disabled={!category || !amount || !date || !note || (type === "transfer" && (!accountId || !toAccountId))}'),
    ('placeholder="Transaction Name, Purpose or Note"', 'placeholder="Transaction Name, Purpose or Note *"'),
])
