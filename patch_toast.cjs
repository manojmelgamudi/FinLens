const fs = require('fs');
const file = 'src/features/timeline/pages/TransactionsList.tsx';
let content = fs.readFileSync(file, 'utf-8');

if (!content.includes('import { createPortal }')) {
  content = content.replace('import React, { useState, useEffect } from "react";', 'import React, { useState, useEffect } from "react";\nimport { createPortal } from "react-dom";');
}

const originalToast = `{/* Undo Toast */}
      <AnimatePresence>
        {lastDeletedId && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-24 left-4 right-4 z-50 flex items-center justify-between bg-surface border border-border shadow-2xl p-4 rounded-2xl"
          >
            <div className="flex items-center text-text-primary">
              <Trash2 size={20} className="mr-3 text-text-secondary" />
              <span className="text-[15px] font-medium">
                Transaction deleted
              </span>
            </div>
            <button
              onClick={handleUndo}
              className="flex items-center font-bold px-4 py-2 rounded-full bg-primary text-primary-foreground shadow-sm active:scale-95 transition-all"
            >
              <Undo2 size={16} className="mr-1.5" /> Undo
            </button>
          </motion.div>
        )}
      </AnimatePresence>`;

const regex = /\{\/\* Undo Toast \*\/\}.*?<\/AnimatePresence>/s;

if (regex.test(content)) {
  const replacement = `{/* Undo Toast */}
      {createPortal(
        <AnimatePresence>
          {lastDeletedId && (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.9 }}
              className="fixed bottom-24 left-4 right-4 z-50 flex items-center justify-between bg-surface border border-border shadow-2xl p-4 rounded-2xl"
            >
              <div className="flex items-center text-text-primary">
                <Trash2 size={20} className="mr-3 text-text-secondary" />
                <span className="text-[15px] font-medium">
                  Transaction deleted
                </span>
              </div>
              <button
                onClick={handleUndo}
                className="flex items-center font-bold px-4 py-2 rounded-full bg-primary text-primary-foreground shadow-sm active:scale-95 transition-all"
              >
                <Undo2 size={16} className="mr-1.5" /> Undo
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}`;

  content = content.replace(regex, replacement);
  fs.writeFileSync(file, content);
  console.log("Patched successfully!");
} else {
  console.log("Regex didn't match.");
}
