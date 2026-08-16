import os
import glob

files = glob.glob('src/features/*/pages/*.tsx')
for f in files:
    with open(f, 'r') as file:
        content = file.read()
        if 'className="flex flex-col h-full' in content:
            print(f"FOUND flex flex-col h-full in {f}")
        if 'min-h-full' in content:
            print(f"FOUND min-h-full in {f}")
        if 'pb-28' in content:
            print(f"FOUND pb-28 in {f}")
