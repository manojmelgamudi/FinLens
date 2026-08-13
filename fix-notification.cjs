const fs = require('fs');

let settingsContent = fs.readFileSync('src/features/settings/pages/Settings.tsx', 'utf-8');
settingsContent = settingsContent.replace(/Notification Settings/g, 'Notification');
fs.writeFileSync('src/features/settings/pages/Settings.tsx', settingsContent);

let notifContent = fs.readFileSync('src/features/settings/pages/NotificationSettings.tsx', 'utf-8');
const oldHeader = `<header className="px-5 pb-4 glass-header sticky top-0 z-10">
        <div className="flex items-center justify-between mb-2">
          <Link
            to="/settings"
            className="p-2 -ml-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-text-secondary transition-colors"
          >
            <ChevronLeft size={24} />
          </Link>
          <h1 className="text-xl font-bold text-text-primary absolute left-1/2 -translate-x-1/2">
            Notifications
          </h1>
          <div className="w-10"></div>
        </div>
      </header>`;
const newHeader = `<header className="px-5 pb-4 glass-header sticky top-0 z-10 flex items-center">
        <Link
          to="/settings"
          className="p-2 -ml-2 mr-2 text-text-primary hover:bg-surface rounded-full transition-colors"
        >
          <ChevronLeft size={24} />
        </Link>
        <h1 className="text-[28px] font-bold text-text-primary tracking-tight">
          Notification
        </h1>
      </header>`;
notifContent = notifContent.replace(oldHeader, newHeader);
fs.writeFileSync('src/features/settings/pages/NotificationSettings.tsx', notifContent);
console.log("Updated notification settings name and header");
