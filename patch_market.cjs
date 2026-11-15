const fs = require('fs');
const file = 'src/features/investments/components/forms/MarketInvestmentForm.tsx';
let content = fs.readFileSync(file, 'utf8');

const blocks = {
  assetType: `        {/* Asset Type Selector */}
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Asset Type
          </label>
          <div className="flex flex-wrap gap-2">
            {TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setType(opt.id)}
                className={\`px-4 py-2.5 rounded-xl text-[14px] font-bold transition-all \${
                  type === opt.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-surface border border-border text-text-secondary hover:text-text-primary"
                }\`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>`,
  assetName: `        {/* Asset Name */}
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Asset Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Apple Inc, Vanguard S&P 500"
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
          />
        </div>`,
  symbol: `        {/* Symbol / Ticker */}
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Symbol / Ticker (Optional)
          </label>
          <input
            type="text"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            placeholder="e.g. AAPL, VOO, BTC"
            className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all uppercase"
          />
        </div>`,
  amountUnits: `        {/* Invested Amount & Quantity */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
              Invested Amount
            </label>
            <input
              type="number"
              value={investedAmount}
              onChange={(e) => setInvestedAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
              Quantity / Units
            </label>
            <input
              type="number"
              value={units}
              onChange={(e) => handleUnitsChange(e.target.value)}
              placeholder="e.g. 10"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>`,
  priceValue: `        {/* Current Price & Current Value */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
              Current Unit Price
            </label>
            <input
              type="number"
              value={currentPrice}
              onChange={(e) => handlePriceChange(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
              Est. Current Value
            </label>
            <input
              type="number"
              value={currentValue}
              onChange={(e) => setCurrentValue(e.target.value)}
              placeholder="0.00"
              className="w-full bg-surface border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
        </div>`,
  attachment: `        {/* Attachment */}
        <div>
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
  notes: `        {/* Notes */}
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            Transaction Label / Notes (Optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add any additional details or purchase notes..."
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
  blocks.amountUnits,
  blocks.priceValue,
  blocks.assetName,
  blocks.symbol,
  blocks.category,
  blocks.assetType,
  blocks.notes,
  blocks.attachment
].join('\n\n');

const startIdx = content.indexOf('<div className="space-y-4">') + '<div className="space-y-4">'.length;
const endIdx = content.indexOf('</div>\n\n      {showReceiptPicker');

content = content.substring(0, startIdx) + '\n' + newOrder + '\n      ' + content.substring(endIdx);
fs.writeFileSync(file, content);
