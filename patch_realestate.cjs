const fs = require('fs');
const file = 'src/features/investments/components/forms/RealEstateForm.tsx';
let content = fs.readFileSync(file, 'utf8');

const blocks = {
  subtype: `        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Property Type</label>
          <select
            value={subtype}
            onChange={(e) => setSubtype(e.target.value)}
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          >
            <option value="Residential">Residential</option>
            <option value="Commercial">Commercial</option>
            <option value="Land">Land</option>
            <option value="REIT">REIT / Fractional</option>
          </select>
        </div>`,
  dateAndNote: `        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel required>Investment Date</FieldLabel>
            <input
              type="date"
              max={getLocalTodayDate()}
              value={investmentDate}
              onChange={(e) => setInvestmentDate(e.target.value)}
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <FieldLabel required>Transaction Label / Notes</FieldLabel>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Description"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>`,
  assetName: `        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Asset Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. 123 Main St, Tech Park Unit 4"
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
        </div>`,
  cost: `        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Your Invested Cost</label>
            <input
              type="number"
              value={investedAmount}
              onChange={(e) => setInvestedAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Total Est. Value</label>
            <input
              type="number"
              value={currentValue}
              onChange={(e) => setCurrentValue(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>`,
  ownership: `        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Your Ownership %</label>
          <input
            type="number"
            value={ownershipPercentage}
            onChange={(e) => setOwnershipPercentage(e.target.value)}
            placeholder="100"
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
        </div>`,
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
              {sortedCategories.map((c: any) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
        )}`
};

const newOrder = [
  blocks.cost,
  blocks.assetName,
  blocks.dateAndNote,
  blocks.category,
  blocks.subtype,
  blocks.ownership,
  blocks.notes,
  blocks.attachment
].join('\n\n');

const startIdx = content.indexOf('<div className="space-y-4">') + '<div className="space-y-4">'.length;
const endIdx = content.indexOf('</div>\n\n      {showReceiptPicker');

content = content.substring(0, startIdx) + '\n' + newOrder + '\n      ' + content.substring(endIdx);
fs.writeFileSync(file, content);
