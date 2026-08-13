const fs = require('fs');
let content = fs.readFileSync('src/features/settings/pages/NotificationSettings.tsx', 'utf-8');

const targetStr = `      <header className="px-5 pb-4 glass-header sticky top-0 z-10">
        <div className="flex items-center justify-between mb-2">
          <Link
            to="/settings"
            className="p-2 -ml-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-text-secondary transition-colors"
          >
            <ChevronLeft size={24} />
          </Link>
          <h1 className="text-xl font-bold text-text-primary absolute left-1/2 -translate-x-1/2">
            Notification Settings
          </h1>
          <div className="w-10"></div>
        </div>
      </header>`;

const replacementStr = `      <header className="px-5 pb-4 glass-header sticky top-0 z-10 flex items-center">
        <Link
          to="/settings"
          className="p-2 -ml-2 mr-2 text-text-primary hover:bg-surface rounded-full transition-colors"
        >
          <ChevronLeft size={24} />
        </Link>
        <h1 className="text-[28px] font-bold text-text-primary tracking-tight">
          Notifications
        </h1>
      </header>`;

content = content.replace(targetStr, replacementStr);
fs.writeFileSync('src/features/settings/pages/NotificationSettings.tsx', content);
console.log("Done");
