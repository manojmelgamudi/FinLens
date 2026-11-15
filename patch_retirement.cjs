const fs = require('fs');
const file = 'src/features/investments/components/forms/RetirementForm.tsx';
let content = fs.readFileSync(file, 'utf8');

const blocks = {
  fundType: `        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Fund Type</label>
          <select
            value={subtype}
            onChange={(e) => setSubtype(e.target.value)}
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          >
            <option value="EPF">EPF (Employee Provident Fund)</option>
            <option value="PPF">PPF (Public Provident Fund)</option>
            <option value="NPS">NPS (National Pension System)</option>
            <option value="VPF">VPF (Voluntary Provident Fund)</option>
          </select>
        </div>`,
  accountName: `        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Account Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. My EPF Account"
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
        </div>`,
  amounts: `        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Total Contributions</label>
            <input
              type="number"
              value={investedAmount}
              onChange={(e) => setInvestedAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Current Balance</label>
            <input
              type="number"
              value={currentValue}
              onChange={(e) => setCurrentValue(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>
        <p className="text-[12px] text-text-secondary mt-2 px-1">
          For accounts like EPF/PPF, the current balance includes interest earned. Check your latest statement to update this.
        </p>`,
  attachment: `        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Attachment
          </label>
          <button
            type="button"
            onClick={() => setShowReceiptPicker(true)}
            className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-background transition-colors overflow-hidden relative"
          >
            {receiptUrl ? (
              <img src={receiptUrl} alt="Receipt" className="max-h-full object-contain" />
            ) : (
              <>
                <Camera size={24} className="mb-2 text-text-secondary" />
                <span className="text-[14px] font-semibold text-text-secondary">Attach Receipt</span>
              </>
            )}
          </button>
        </div>`,
  notes: `        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Transaction Label / Notes (Optional)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add any additional details..."
            rows={2}
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[15px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all resize-none"
          />
        </div>`,
  category: `        {!editingInvestment && (
          <div className="mb-4">
              <FieldLabel className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1" required>
                Category
              </FieldLabel>
            <select
              required
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
            >
              <option value="" disabled>Select Category</option>
              {sortedCategories.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
        )}`
};

const newOrder = [
  blocks.amounts,
  blocks.accountName,
  blocks.category,
  blocks.fundType,
  blocks.notes,
  blocks.attachment
].join('\n\n');

const startIdx = content.indexOf('<div className="space-y-4">') + '<div className="space-y-4">'.length;
const endIdx = content.indexOf('</div>\n\n      {showReceiptPicker');

content = content.substring(0, startIdx) + '\n' + newOrder + '\n      ' + content.substring(endIdx);
fs.writeFileSync(file, content);
