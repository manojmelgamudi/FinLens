const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/components/NotificationCenter.tsx', 'utf8');

code = code.replace(
/onOpen=\{\(\) \=\> \{\s*if \(\!notif\.read\) markAsRead\(notif\.id\);\s*if \(notif\.relatedRoute\) \{\s*setIsCenterOpen\(false\);\s*navigate\(notif\.relatedRoute\);\s*\}\s*\}\}/g,
`onOpen={() => {
                                    if (!notif.read) markAsRead(notif.id);
                                    if (notif.relatedRoute) {
                                      setIsCenterOpen(false);
                                      setTimeout(() => navigate(notif.relatedRoute!), 300);
                                    }
                                  }}`
);

code = code.replace(
/onClick=\{\(\) \=\> \{\s*if \(\!contextMenu\.notif\.read\) markAsRead\(contextMenu\.notif\.id\);\s*setIsCenterOpen\(false\);\s*navigate\(contextMenu\.notif\.relatedRoute\!\);\s*setContextMenu\(null\);\s*\}\}/g,
`onClick={() => {
                          if (!contextMenu.notif.read) markAsRead(contextMenu.notif.id);
                          setIsCenterOpen(false);
                          setContextMenu(null);
                          setTimeout(() => navigate(contextMenu.notif.relatedRoute!), 300);
                        }}`
);

fs.writeFileSync('src/features/notifications/components/NotificationCenter.tsx', code);
