import re

filepath = "src/features/savings/pages/SavingsGoals.tsx"

with open(filepath, "r") as f:
    content = f.read()

# Add selectedCategory state
content = re.sub(
    r'(const \[newGoalTargetDate, setNewGoalTargetDate\] = useState\(""\);)',
    r'\1\n  const [selectedCategory, setSelectedCategory] = useState("");',
    content
)

# If it didn't work, just insert
if 'const [selectedCategory, setSelectedCategory] = useState("");' not in content:
    content = content.replace(
        'const [newGoalTargetDate, setNewGoalTargetDate] = useState("");',
        'const [newGoalTargetDate, setNewGoalTargetDate] = useState("");\n  const [selectedCategory, setSelectedCategory] = useState("");'
    )

# Add category to goal
content = re.sub(
    r'targetDate: newGoalTargetDate \|\| undefined,',
    r'targetDate: newGoalTargetDate || undefined,\n        category: selectedCategory,',
    content
)

# Update edit prepopulation
content = content.replace(
    'setNewGoalTargetDate(goal.targetDate || "");',
    'setNewGoalTargetDate(goal.targetDate || "");\n      setSelectedCategory(goal.category || "");'
)

# Update resetForm
content = content.replace(
    'setNewGoalTargetDate("");',
    'setNewGoalTargetDate("");\n    setSelectedCategory("");'
)

# Update disabled logic
content = content.replace(
    'disabled={!newGoalName || !newGoalTarget}',
    'disabled={!newGoalName || !newGoalTarget || !newGoalTargetDate || !selectedCategory}'
)

# Remove (Optional) from Target Date
content = content.replace(
    'Target Date (Optional)',
    'Target Date (Required) *'
)

# Add Category UI
category_ui = """
          {/* Category */}
          <div className="space-y-3">
            <label className="text-[13px] font-bold text-text-secondary uppercase tracking-wider ml-1">
              Category
            </label>
            <div className="relative group">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full bg-surface border border-border rounded-xl px-4 py-3 text-[16px] text-text-primary focus:outline-none appearance-none"
              >
                <option value="" disabled>Select a Category...</option>
                <option value="Savings">Savings</option>
                <option value="Emergency Fund">Emergency Fund</option>
                <option value="Vacation">Vacation</option>
                <option value="Vehicle">Vehicle</option>
                <option value="Housing">Housing</option>
              </select>
            </div>
          </div>
"""

content = content.replace(
    '          </button>\n        </div>\n      </ActionSheet>',
    category_ui + '\n          </button>\n        </div>\n      </ActionSheet>'
)

with open(filepath, "w") as f:
    f.write(content)

print("Updated SavingsGoals.tsx")
