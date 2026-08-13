const fs = require('fs');
let content = fs.readFileSync('src/features/notifications/components/NotificationRouter.tsx', 'utf-8');

// I inserted `<div className="flex-1 px-6 pt-12 pb-28 flex flex-col">` and never closed it.
// Where should I close it?
// The block ends with:
//         <div className="w-full space-y-3">
//           <button ...> Go Back </button>
//           <button ...> View Related Page </button>
//         </div>
//       </div>
//     </div>
//   );
// }
// Let's just find that part and close the div.
const target = `            <button
              onClick={() => navigate(parentRoute, { replace: true })}
              className="w-full py-4 bg-surface text-text-primary font-bold rounded-2xl border border-border hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              View Related Page
            </button>
          </div>
        </div>
      </div>
    );
  }`;

const replacement = `            <button
              onClick={() => navigate(parentRoute, { replace: true })}
              className="w-full py-4 bg-surface text-text-primary font-bold rounded-2xl border border-border hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              View Related Page
            </button>
          </div>
        </div>
      </div>
      </div>
    );
  }`;

content = content.replace(target, replacement);
fs.writeFileSync('src/features/notifications/components/NotificationRouter.tsx', content);
console.log("Done");
