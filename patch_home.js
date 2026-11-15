const fs = require('fs');
const file = 'src/features/home/pages/Home.tsx';
let content = fs.readFileSync(file, 'utf8');

const oldStructure = `          {/* Balance Section */}
          <div className="px-6 mb-8 text-white">
            <div className="flex items-center space-x-1.5 mb-1 opacity-90">
              <span className="text-sm font-semibold tracking-wide">Available Balance</span>
              <button 
                onClick={() => setIsBalanceInfoOpen(true)}
                className="p-1 -m-1 hover:bg-surface/10 rounded-full transition-colors"
                aria-label="Balance Information"
              >
                <Info size={14} className="opacity-80" />
              </button>
            </div>
            <div className="flex items-center space-x-2.5 mb-2">
              <span className="text-[40px] leading-none font-bold tracking-tight">
                {formatCurrency(balance)}
              </span>
            </div>
          </div>

          </div>
        </div>

      {/* Floating Action Card (Moved outside the gradient div for proper layering) */}
      <div className="px-6 relative z-20 -mt-10">
        <div className="bg-surface dark:bg-[#0f1728]/72 rounded-[28px] py-4 shadow-sm dark:shadow-[0_10px_30px_rgba(0,0,0,0.16)] border border-black/[0.03] dark:border-white/10">
          <div className="flex items-center justify-between px-2">`;

const newStructure = `          {/* Balance Section */}
          <div className="px-6 mb-6 text-white">
            <div className="flex items-center space-x-1.5 mb-1 opacity-90">
              <span className="text-sm font-semibold tracking-wide">Available Balance</span>
              <button 
                onClick={() => setIsBalanceInfoOpen(true)}
                className="p-1 -m-1 hover:bg-surface/10 rounded-full transition-colors"
                aria-label="Balance Information"
              >
                <Info size={14} className="opacity-80" />
              </button>
            </div>
            <div className="flex items-center space-x-2.5 mb-2">
              <span className="text-[40px] leading-none font-bold tracking-tight">
                {formatCurrency(balance)}
              </span>
            </div>
          </div>

          {/* Floating Action Card (Inside the gradient div) */}
          <div className="px-6 relative z-20">
            <div className="bg-surface dark:bg-[#0f1728]/72 rounded-[28px] py-4 shadow-sm dark:shadow-[0_10px_30px_rgba(0,0,0,0.16)] border border-black/[0.03] dark:border-white/10">
              <div className="flex items-center justify-between px-2">`;

// Also we need to close the divs correctly.
// The old code had: 
//           </div>
//         </div>
//       {/* Floating Action Card... */}

// The new code just needs to remove the closing tags before the Action card, and add them after.

const oldEnding = `            </button>
          </div>
        </div>
      </div>

      {/* Upcoming Section */}`;

const newEnding = `            </button>
          </div>
        </div>
      </div>

          </div>
        </div>

      {/* Upcoming Section */}`;

content = content.replace(oldStructure, newStructure);
content = content.replace(oldEnding, newEnding);
fs.writeFileSync(file, content);
