const fs = require('fs');
let content = fs.readFileSync('src/features/timeline/pages/AddTransaction.tsx', 'utf-8');

// UI
const uiTarget = `            {/* Optional Details */}{" "}
            <div className="bg-background p-2 rounded-[32px] border border-border shadow-sm flex flex-col divide-y divide-border/50">`;
const uiReplacement = `            {/* Recurring Toggle */}
            {!id && (
              <div className="bg-background p-2 rounded-[32px] border border-border shadow-sm flex flex-col divide-y divide-border/50 mb-4">
                <div className="flex px-4 py-3 items-center justify-between">
                  <div className="flex items-center">
                    <Repeat size={20} className="text-text-secondary mr-4" />
                    <span className="text-[17px] font-medium text-text-primary">Recurring Transaction?</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                    className="w-6 h-6 rounded border-border text-primary focus:ring-primary/50 bg-transparent"
                  />
                </div>
                {isRecurring && (
                  <div className="flex flex-col divide-y divide-border/50 border-t border-border/50">
                    <div className="flex items-center px-4 py-3">
                      <Clock size={20} className="text-primary mr-4" />
                      <select
                        value={recurringFrequency}
                        onChange={(e) => setRecurringFrequency(e.target.value as RecurringFrequency)}
                        className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary appearance-none"
                      >
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                    </div>
                    <div className="flex items-center px-4 py-3">
                      <Calendar size={20} className="text-primary mr-4" />
                      <div className="flex flex-col flex-1">
                        <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1">
                          Next Due
                        </span>
                        <input
                          type="datetime-local"
                          required
                          value={nextDueDate}
                          onChange={(e) => setNextDueDate(e.target.value)}
                          onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                          className="w-full bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Optional Details */}{" "}
            <div className="bg-background p-2 rounded-[32px] border border-border shadow-sm flex flex-col divide-y divide-border/50">`;
content = content.replace(uiTarget, uiReplacement);

fs.writeFileSync('src/features/timeline/pages/AddTransaction.tsx', content);
console.log("Done");
