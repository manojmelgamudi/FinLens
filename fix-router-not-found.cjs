const fs = require('fs');
let content = fs.readFileSync('src/features/notifications/components/NotificationRouter.tsx', 'utf-8');

const targetStr = `      <div className="flex-1 w-full max-w-md mx-auto h-full bg-background relative flex flex-col pt-[calc(env(safe-area-inset-top)+48px)] px-6">
        <button
          onClick={() => navigate(parentRoute, { replace: true })}
          className="absolute top-6 left-6 p-2 -ml-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-text-secondary transition-colors"
        >
          <ArrowLeft size={24} />
        </button>`;

const replacementStr = `      <div className="flex-1 w-full max-w-md mx-auto h-full bg-background relative flex flex-col">
        <header className="px-5 pb-4 glass-header sticky top-0 z-10 flex items-center">
          <button
            onClick={() => navigate(parentRoute, { replace: true })}
            className="p-2 -ml-2 mr-2 text-text-primary hover:bg-surface rounded-full transition-colors"
          >
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-[28px] font-bold text-text-primary tracking-tight">
            Not Found
          </h1>
        </header>
        <div className="flex-1 px-6 pt-12 pb-28 flex flex-col">`;

content = content.replace(targetStr, replacementStr);
content = content.replace(`        <div className="flex-1 flex flex-col items-center justify-center text-center max-w-sm mx-auto w-full">`, `        <div className="flex-1 flex flex-col items-center justify-center text-center max-w-sm mx-auto w-full">`);

fs.writeFileSync('src/features/notifications/components/NotificationRouter.tsx', content);
console.log("Done");
