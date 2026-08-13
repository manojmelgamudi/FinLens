const fs = require('fs');

const content = fs.readFileSync('src/features/settings/pages/Settings.tsx', 'utf8');

const matchStr = '      <AppLayout \n        className="px-5 py-6 space-y-8"';
const index = content.indexOf(matchStr);

if (index === -1) {
  console.log("NOT FOUND!");
  process.exit(1);
}

const topPart = content.slice(0, index);

const bottomPart = `      <AppLayout hideBottomNav={false} header={null} className="bg-white p-0">
        <div className="relative min-h-full pb-24">
          <div className="absolute top-0 left-0 right-0 h-[380px] bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 z-0 rounded-b-[40px]" />
          
          <div className="relative z-10 pt-16 flex flex-col min-h-full">
            <div className="flex flex-col items-center mb-8 text-white px-6">
              <div className="w-24 h-24 rounded-full border-4 border-white/20 mb-4 bg-white/10 flex items-center justify-center overflow-hidden shadow-lg backdrop-blur-sm">
                <UserIcon size={40} className="text-white" />
              </div>
              <h2 className="text-[22px] font-bold tracking-wide">
                {user ? user.displayName?.split(" ")[0] || "User" : "Sign in to sync"}
              </h2>
              <p className="text-[14px] font-medium opacity-80 mt-1">
                {user ? user.email : "Local Account"}
              </p>
            </div>

            <div className="flex-1 bg-white rounded-t-[40px] px-8 py-8 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] min-h-[60vh]">
              <h1 className="text-[28px] font-bold text-gray-900 mb-8 tracking-tight">Settings</h1>

              <div className="space-y-8">
                <section>
                  <h3 className="text-[13px] font-bold text-gray-400 uppercase tracking-wider mb-2">Account</h3>
                  <div className="flex flex-col">
                    <Link to="/profile" className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Edit profile</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </Link>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-bold text-gray-400 uppercase tracking-wider mb-2">Features</h3>
                  <div className="flex flex-col">
                    <Link to="/accounts" className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Accounts & Balances</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </Link>
                    <Link to="/loans" className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Debts</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </Link>
                    <Link to="/recurring" className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Recurring Payments</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </Link>
                    <Link to="/categories" className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Categories</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </Link>
                    <Link to="/budgets" className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Budgets</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </Link>
                    <Link to="/savings" className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Savings Goals</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </Link>
                    <Link to="/investments" className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Investments</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </Link>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-bold text-gray-400 uppercase tracking-wider mb-2">Appearance</h3>
                  <div className="flex space-x-2 py-2">
                    <button
                      onClick={() => setTheme("light")}
                      className={\`flex-1 flex flex-row items-center justify-center space-x-2 py-3 rounded-[20px] transition-all \${theme === "light" ? "bg-gray-100 shadow-sm border border-gray-100 text-gray-900 font-bold" : "text-gray-500 hover:text-gray-900 font-medium"}\`}
                    >
                      <Sun size={18} />
                      <span className="text-[14px]">Light</span>
                    </button>
                    <button
                      onClick={() => setTheme("dark")}
                      className={\`flex-1 flex flex-row items-center justify-center space-x-2 py-3 rounded-[20px] transition-all \${theme === "dark" ? "bg-gray-100 shadow-sm border border-gray-100 text-gray-900 font-bold" : "text-gray-500 hover:text-gray-900 font-medium"}\`}
                    >
                      <Moon size={18} />
                      <span className="text-[14px]">Dark</span>
                    </button>
                    <button
                      onClick={() => setTheme("system")}
                      className={\`flex-1 flex flex-row items-center justify-center space-x-2 py-3 rounded-[20px] transition-all \${theme === "system" ? "bg-gray-100 shadow-sm border border-gray-100 text-gray-900 font-bold" : "text-gray-500 hover:text-gray-900 font-medium"}\`}
                    >
                      <Monitor size={18} />
                      <span className="text-[14px]">System</span>
                    </button>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-bold text-gray-400 uppercase tracking-wider mb-2">Notifications</h3>
                  <div className="flex flex-col">
                    <Link to="/settings/notifications" className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Push notifications</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </Link>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-bold text-gray-400 uppercase tracking-wider mb-2">Data & Sync</h3>
                  <div className="flex flex-col">
                    <button onClick={() => setShowManageData(true)} className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Manage Data</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </button>
                    <button onClick={handleResetData} className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-red-500">Reset All Data</span>
                      <ChevronRight size={18} className="text-red-300" />
                    </button>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-bold text-gray-400 uppercase tracking-wider mb-2">About</h3>
                  <div className="flex flex-col">
                    <button onClick={handleHelp} className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Help & Support</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </button>
                    <button onClick={() => setShowFeedbackForm(true)} className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">Feedback & Suggestions</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </button>
                    <button onClick={handleAbout} className="flex items-center justify-between py-4 border-b border-gray-100/60 hover:opacity-70 transition-opacity">
                      <span className="text-[16px] font-bold text-gray-800">About FinLens</span>
                      <ChevronRight size={18} className="text-gray-400" />
                    </button>
                  </div>
                </section>
                
                <div className="py-6 flex justify-center">
                  <span className="text-xs text-gray-400 font-medium tracking-widest uppercase">Version 3.4.0</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </AppLayout>
    </>
  );
}
`;

fs.writeFileSync('src/features/settings/pages/Settings.tsx', topPart + bottomPart);
console.log("SUCCESS!");
