const fs = require('fs');
let content = fs.readFileSync('src/features/settings/pages/Settings.tsx', 'utf-8');

const insertStr = `          <section>
            <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1">
              Notifications
            </h2>
            <div className="bg-surface rounded-[24px] border border-border shadow-sm overflow-hidden">
              <Link
                to="/settings/notifications"
                className="w-full p-5 flex items-center justify-between hover:bg-background/50 transition-colors"
              >
                <div className="flex items-center text-text-primary">
                  <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary mr-4">
                    <Bell size={20} />
                  </div>
                  <span className="text-[17px] font-bold">
                    Notification Settings
                  </span>
                </div>
                <ChevronRight size={20} className="text-text-secondary/50" />
              </Link>
            </div>
          </section>

`;

// Find the section that contains Data & Sync.
const sections = content.split('<section>');
let newSections = [];
for (let i = 0; i < sections.length; i++) {
  if (sections[i].includes('Data & Sync')) {
    newSections.push(insertStr + '<section>' + sections[i]);
  } else {
    newSections.push(i === 0 ? sections[i] : '<section>' + sections[i]);
  }
}

content = newSections.join('');

fs.writeFileSync('src/features/settings/pages/Settings.tsx', content);
console.log("Done");
