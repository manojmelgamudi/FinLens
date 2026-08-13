const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  'const [readIds, setReadIds] = useState<Set<string>>(new Set());',
  `const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const storedD = localStorage.getItem("finlens_dismissed_notifications");
    if (storedD) {
      try {
        setDismissedIds(new Set(JSON.parse(storedD)));
      } catch (e) {}
    }
  }, []);
  
  const deleteNotification = (id: string) => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem("finlens_dismissed_notifications", JSON.stringify(Array.from(next)));
      return next;
    });
  };
`
);

code = code.replace(/return result.filter\(g => g.items.length > 0\);/,
`    // Filter out dismissed
    const filteredResult = result.map(g => ({
      ...g,
      items: g.items.filter(i => !dismissedIds.has(i.id))
    }));
    return filteredResult.filter(g => g.items.length > 0);`
);

code = code.replace(/markAllAsRead,/g, 'markAllAsRead, deleteNotification,');

fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
