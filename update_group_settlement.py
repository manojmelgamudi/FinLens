import re

filepath = "src/features/people/components/GroupSettlementSheet.tsx"

with open(filepath, "r") as f:
    content = f.read()

# Add states
content = re.sub(
    r'(const \[selectedCategoryId.*?\] = useState.*?;)',
    r'\1\n  const [date, setDate] = useState(DateUtils.todayCalendarDate());\n  const [description, setDescription] = useState("");',
    content
)

# If the above didn't work, just add it under amount
content = content.replace(
    'const [amount, setAmount] = useState("");',
    'const [amount, setAmount] = useState("");\n  const [date, setDate] = useState(DateUtils.todayCalendarDate());\n  const [description, setDescription] = useState("");'
)

# Update the set block inside useEffect
content = content.replace(
    'setSelectedCategory(transactionToEdit.category || "");',
    'setSelectedCategory(transactionToEdit.category || "");\n        setDate(transactionToEdit.date ? DateUtils.getCalendarDate(transactionToEdit.date) : DateUtils.todayCalendarDate());\n        setDescription(transactionToEdit.note || "");'
)

# Update isInvalid
content = content.replace(
    'const isInvalid = !payerId || !payeeId || payerId === payeeId || !amount || parseFloat(amount) <= 0 || !selectedCategory;',
    'const isInvalid = !payerId || !payeeId || payerId === payeeId || !amount || parseFloat(amount) <= 0 || !selectedCategory || !date || !description;'
)

# Update transaction build logic
content = content.replace(
    'note: `Settlement: ${payerName} paid ${payeeName}`,',
    'note: description,'
)
content = content.replace(
    'date: DateUtils.todayCalendarDate(),',
    'date: date,'
)

# Add UI for date and description just above the category picker
ui_to_add = """
          {/* Description */}
          <div className="space-y-3">
            <label className="text-[13px] font-bold text-text-secondary uppercase tracking-wider ml-1">
              Description
            </label>
            <div className="relative group">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Settlement for trip... (Required) *"
                className="w-full px-4 py-3 bg-surface border-none rounded-xl text-[16px] focus:outline-none text-text-primary placeholder:text-text-secondary"
              />
            </div>
          </div>

          {/* Date */}
          <div className="space-y-3">
            <label className="text-[13px] font-bold text-text-secondary uppercase tracking-wider ml-1">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-surface border-none rounded-xl px-4 py-3 text-[16px] text-text-primary focus:outline-none"
            />
          </div>
"""

content = content.replace(
    '          {/* Category */}',
    ui_to_add + '\n          {/* Category */}'
)

with open(filepath, "w") as f:
    f.write(content)

print("Updated GroupSettlementSheet.tsx")
