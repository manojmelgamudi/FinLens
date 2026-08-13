const fs = require('fs');
let code = fs.readFileSync('src/features/home/pages/Home.tsx', 'utf-8');

const oldHeaderRegex = /<motion\.header[\s\S]*?<\/motion\.header>/;

const newHeader = `<motion.header 
        className="absolute top-0 left-0 right-0 px-5 glass-header z-10 overflow-hidden flex flex-col justify-end"
        initial={false}
        animate={{ 
          y: isHidden ? "-100%" : "0%",
          paddingBottom: isCompact ? 12 : 16
        }}
        transition={{ duration: 0.25, ease: "easeInOut" }}
      >
        <div className="flex items-center justify-between">
          <div className="flex flex-col justify-center h-full">
            <motion.h1 
              className="font-bold text-brand-gradient"
              initial={false}
              animate={{ 
                fontSize: isCompact ? "1.25rem" : "1.5rem",
                lineHeight: isCompact ? "1.75rem" : "2rem"
              }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
            >
              FinLens
            </motion.h1>
            <AnimatePresence>
              {!isCompact && (
                <motion.p 
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: "auto", marginTop: 2 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                  className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest origin-top"
                >
                  Finance, Clearly.
                </motion.p>
              )}
            </AnimatePresence>
          </div>
          <div className="flex items-center space-x-3">
            <Link
              to="/search"
              className="w-11 h-11 rounded-full bg-background border border-border text-text-primary flex items-center justify-center shadow-sm transition-colors hover:bg-surface"
            >
              <Search size={20} />
            </Link>
            <Link
              to="/analytics"
              className="w-11 h-11 rounded-full bg-primary/10 text-primary flex items-center justify-center shadow-sm"
            >
              <PieChart size={20} />
            </Link>
            <NotificationBadge />
          </div>
        </div>
      </motion.header>`;

code = code.replace(oldHeaderRegex, newHeader);

// Update the spacer
code = code.replace(
  /<div className="h-\[96px\] shrink-0 w-full" aria-hidden="true" \/>/,
  `<div className="shrink-0 w-full" style={{ height: "calc(env(safe-area-inset-top) + 94px)" }} aria-hidden="true" />`
);

fs.writeFileSync('src/features/home/pages/Home.tsx', code);
