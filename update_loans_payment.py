import re

filepath = "src/features/loans/pages/Loans.tsx"

with open(filepath, "r") as f:
    content = f.read()

# Add paymentNote state
content = content.replace(
    'const [paymentAmount, setPaymentAmount] = useState("");\n  const [paymentDate, setPaymentDate]',
    'const [paymentAmount, setPaymentAmount] = useState("");\n  const [paymentNote, setPaymentNote] = useState("");\n  const [paymentDate, setPaymentDate]'
)

# Update disabled logic
content = content.replace(
    'disabled={!paymentAmount || !paymentDate || (paymentType === \'loan_payment\' && !selectedCategory)}',
    'disabled={!paymentAmount || !paymentDate || !paymentNote || (paymentType === \'loan_payment\' && !selectedCategory)}'
)

# Update transaction build logic
content = content.replace(
    'note: note,',
    'note: paymentNote,'
)

# Add Note input to UI
note_ui = """
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-text-secondary ml-1">
                    Note (Required) *
                  </label>
                  <input
                    type="text"
                    required
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Payment description"
                    className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                  />
                </div>
"""

content = content.replace(
    '                <div className="space-y-1">\n                  {" "}\n                  <label className="text-[13px] font-semibold text-text-secondary ml-1">\n                    Date\n                  </label>{" "}',
    note_ui + '\n                <div className="space-y-1">\n                  {" "}\n                  <label className="text-[13px] font-semibold text-text-secondary ml-1">\n                    Date\n                  </label>{" "}'
)

with open(filepath, "w") as f:
    f.write(content)

print("Updated Loans.tsx")
