import os
import glob

files = glob.glob('src/features/*/pages/*.tsx') + glob.glob('src/features/*/components/*.tsx')

for f in files:
    with open(f, 'r') as file:
        content = file.read()
    
    original = content
    # Replace combinations like "flex flex-col h-full min-h-0"
    content = content.replace('className="flex flex-col h-full min-h-0 ', 'className="flex flex-col absolute inset-0 w-full min-h-0 ')
    content = content.replace('className="flex flex-col h-full ', 'className="flex flex-col absolute inset-0 w-full ')
    content = content.replace('className="relative min-h-full"', 'className="relative flex-1 flex flex-col"')
    
    if content != original:
        with open(f, 'w') as file:
            file.write(content)
        print(f"Fixed {f}")
