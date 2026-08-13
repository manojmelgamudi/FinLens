# Update Loans & Debts to Debts

## Proposed Changes

1. **Settings Page:** Update the label from "Loans & Debts" to "Debts".
2. **Debts Page (Loans.tsx):**
   - Update titles and empty states to say "Debts" instead of "Loans & Debts".
3. **AddLoanSheet (in Loans.tsx):**
   - Remove the "I'm Lending / I'm Borrowing" toggle. Default to creating a debt (i.e. Borrowing).
   - Change the UI to closely mirror the "people transaction modal" for repayment options:
     - Replace the current "Loan Structure" (Monthly Interest, EMI, Installment, Running Credit, Flexible) with the three settlement plans: "One-Time", "Installment", and "Standard EMI".
     - Add the corresponding detail fields for each option (e.g., tenure, interest rate, flat/reducing balance) matching the people transaction modal exactly.
   - When saving, map these simplified options back to the existing `db.loans` data structure (e.g., One-Time -> `flexible`, Installment -> `installment`, Standard EMI -> `emi`) so that existing logic and records are fully preserved.

This approach gives the user the simplified and familiar creation flow they requested, while safely maintaining all existing `db.loans` records and detail sheets.
