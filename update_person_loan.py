import re

filepath = "src/features/people/components/PersonLoanDetailsSheet.tsx"

with open(filepath, "r") as f:
    content = f.read()

content = content.replace(
    'type="submit"\n                  form="payment-modal-form"\n                  className="flex-[2] py-3 bg-brand-gradient text-text-primary font-bold border-0 rounded-xl shadow-lg shadow-primary/20"',
    'type="submit"\n                  form="payment-modal-form"\n                  disabled={!paymentAmount || !paymentDate || !paymentNote}\n                  className="flex-[2] py-3 bg-brand-gradient text-text-primary font-bold border-0 rounded-xl shadow-lg shadow-primary/20 disabled:opacity-50"'
)

content = content.replace(
    'placeholder="Note (Optional)"',
    'placeholder="Note (Required) *"'
)

with open(filepath, "w") as f:
    f.write(content)

print("Updated PersonLoanDetailsSheet.tsx")
