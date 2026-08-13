const fs = require('fs');
let code = fs.readFileSync('src/features/core/components/BottomNav.tsx', 'utf-8');

const importsRegex = /import React from "react";\nimport \{ Link, useLocation \} from "react-router-dom";/;
const newImports = `import React, { useState, useEffect, useRef } from "react";\nimport { Link, useLocation } from "react-router-dom";`;
code = code.replace(importsRegex, newImports);

const compStartRegex = /export function BottomNav\(\) \{\n  const \{ openAddSheet \} = useSheet\(\);\n  const location = useLocation\(\);/;
const newCompStart = `export function BottomNav() {
  const { openAddSheet } = useSheet();
  const location = useLocation();

  const [isHidden, setIsHidden] = useState(false);
  const lastScrollYRef = useRef(0);
  const upScrollAccumulator = useRef(0);
  const downScrollAccumulator = useRef(0);

  useEffect(() => {
    setIsHidden(false);
    lastScrollYRef.current = 0;
    upScrollAccumulator.current = 0;
    downScrollAccumulator.current = 0;
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target || !target.classList) return;
      if (
        target.tagName !== "MAIN" &&
        !target.classList.contains("overflow-y-auto")
      ) {
        return;
      }

      const currentScrollY = target.scrollTop;
      const diff = currentScrollY - lastScrollYRef.current;
      
      if (currentScrollY < 20) {
        setIsHidden(false);
        upScrollAccumulator.current = 0;
        downScrollAccumulator.current = 0;
      } else {
        if (diff > 0) {
          // Scrolling down
          downScrollAccumulator.current += diff;
          upScrollAccumulator.current = 0;
          if (downScrollAccumulator.current > 30) {
            setIsHidden(true);
          }
        } else {
          // Scrolling up
          upScrollAccumulator.current += Math.abs(diff);
          downScrollAccumulator.current = 0;
          if (upScrollAccumulator.current > 15) {
            setIsHidden(false);
          }
        }
      }
      lastScrollYRef.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, true);
    return () => {
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, []);`;
code = code.replace(compStartRegex, newCompStart);

const navRegex = /<nav className="fixed bottom-0 inset-x-0 z-\[70\] w-full bg-surface border-t border-border pb-safe">[\s\S]*?<\/nav>/;
const newNav = `<motion.nav 
      initial={false}
      animate={{ 
        y: isHidden ? "150%" : "0%",
        opacity: isHidden ? 0 : 1
      }}
      transition={{ duration: 0.25, ease: "easeInOut" }}
      className="fixed bottom-0 inset-x-0 z-[70] w-full max-w-md mx-auto pointer-events-none px-4 pb-safe mb-5"
    >
      <div className="flex items-center justify-between h-[64px] px-2 w-full glass-card rounded-[24px] pointer-events-auto shadow-lg relative overflow-hidden">
        {navItemsLeft.map(renderItem)}
        
        {/* Center Add Button */}
        <button
          onClick={openAddSheet}
          className="relative flex flex-col items-center justify-center flex-1 h-full"
        >
          <motion.div
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="w-12 h-12 flex items-center justify-center rounded-full bg-brand-gradient text-black"
          >
            <Plus size={28} strokeWidth={2.5} />
          </motion.div>
        </button>

        {navItemsRight.map(renderItem)}
      </div>
    </motion.nav>`;
code = code.replace(navRegex, newNav);

fs.writeFileSync('src/features/core/components/BottomNav.tsx', code);
