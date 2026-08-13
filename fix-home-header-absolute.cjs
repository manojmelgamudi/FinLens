const fs = require('fs');
let code = fs.readFileSync('src/features/home/pages/Home.tsx', 'utf-8');

// Replace the main wrapper div to be relative
code = code.replace(
  '<div className="flex flex-col h-full bg-background overflow-hidden">',
  '<div className="flex flex-col h-full bg-background overflow-hidden relative">'
);

// Replace the motion.header with absolute one
const oldHeaderRegex = /<motion\.header[\s\S]*?<\/motion\.header>/;

const newHeader = `<motion.header 
        className="absolute top-0 left-0 right-0 px-5 glass-header z-10 overflow-hidden flex flex-col justify-end"
        initial={false}
        animate={{ 
          height: isCompact ? 64 : 96,
          y: isHidden ? "-100%" : "0%",
          opacity: isHidden ? 0 : 1,
          paddingBottom: isCompact ? 12 : 16
        }}
        transition={{ duration: 0.25, ease: "easeInOut" }}
      >
        <div className="flex items-center justify-between">
          <div className="flex flex-col justify-center">
            <motion.h1 
              className="font-bold text-brand-gradient"
              initial={false}
              animate={{ 
                fontSize: isCompact ? "1.25rem" : "1.5rem", // text-xl vs text-2xl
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
                  className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest"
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

// Replace main tag
code = code.replace(
  /<main ref=\{scrollRef\} className="flex-1 overflow-y-auto no-scrollbar px-5 py-6 pb-28 space-y-5">/,
  `<main ref={scrollRef} className="flex-1 overflow-y-auto no-scrollbar px-5 pb-28 space-y-5">
        <div className="h-[96px] shrink-0 w-full" aria-hidden="true" />`
);

fs.writeFileSync('src/features/home/pages/Home.tsx', code);
