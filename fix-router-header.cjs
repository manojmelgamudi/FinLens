const fs = require('fs');
let content = fs.readFileSync('src/features/notifications/components/NotificationRouter.tsx', 'utf-8');

const targetStr = `      <div className="sticky top-0 z-10 glass-header px-6 pb-4 flex items-center justify-between">
        <button
          onClick={() => navigate(parentRoute, { replace: true })}
          className="p-2 -ml-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-text-secondary transition-colors"
        >
          <ArrowLeft size={24} />
        </button>
        <div className="text-lg font-bold text-text-primary capitalize">{type} Details</div>
        <div className="w-10"></div>
      </div>`;

const replacementStr = `      <header className="px-5 pb-4 glass-header sticky top-0 z-10 flex items-center">
        <button
          onClick={() => navigate(parentRoute, { replace: true })}
          className="p-2 -ml-2 mr-2 text-text-primary hover:bg-surface rounded-full transition-colors"
        >
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-[28px] font-bold text-text-primary tracking-tight capitalize">
          {type} Details
        </h1>
      </header>`;

content = content.replace(targetStr, replacementStr);
fs.writeFileSync('src/features/notifications/components/NotificationRouter.tsx', content);
console.log("Done");
