import os
import re

files = [
    "FixedIncomeForm.tsx",
    "GoldForm.tsx",
    "MarketInvestmentForm.tsx",
    "RealEstateForm.tsx",
    "RetirementForm.tsx"
]

base_dir = "src/features/investments/components/forms"

for filename in files:
    filepath = os.path.join(base_dir, filename)
    if not os.path.exists(filepath):
        continue

    with open(filepath, "r") as f:
        content = f.read()

    # Add states
    if 'const [investmentDate' not in content:
        content = re.sub(
            r'(const \[name, setName\] = useState.*?;)',
            r'\1\n  const [investmentDate, setInvestmentDate] = useState(() => DateUtils.todayCalendarDate());\n  const [note, setNote] = useState("");',
            content
        )

    # Populate state on edit
    content = re.sub(
        r'(setName\(editingInvestment\.name\);)',
        r'\1\n      setNote(editingInvestment.note || "");',
        content
    )

    # Fix transaction payload date and note
    content = re.sub(
        r'date: DateUtils\.todayCalendarDate\(\),',
        r'date: investmentDate,\n          note: note,',
        content
    )
    
    # Update investment payload to include note
    content = re.sub(
        r'(categoryId: matchedCategory\?\.id,)',
        r'\1\n      note: note,',
        content
    )

    # Update disabled logic (make sure to catch the right one)
    # Different forms have different disabled logic, so we'll match `disabled={` and add our variables if not present
    content = re.sub(
        r'disabled=\{\s*([^}]+)\}',
        lambda m: f'disabled={{{m.group(1)} || !investmentDate || !note}}' if '!investmentDate' not in m.group(1) else m.group(0),
        content
    )

    # Add UI fields
    ui_to_add = """
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Investment Date (Required) *</label>
            <input
              type="date"
              value={investmentDate}
              onChange={(e) => setInvestmentDate(e.target.value)}
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Note (Required) *</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Description"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>
"""

    if "Investment Date (Required)" not in content:
        content = content.replace(
            '        <div>\n          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Asset Name</label>',
            ui_to_add + '\n        <div>\n          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Asset Name</label>'
        )

    with open(filepath, "w") as f:
        f.write(content)
    print(f"Updated {filename}")

