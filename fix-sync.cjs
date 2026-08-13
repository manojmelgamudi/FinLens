const fs = require('fs');
let code = fs.readFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', 'utf-8');

code = code.replace(
  '  }, []);',
  `  }, []);\n\n  useEffect(() => {\n    const handleUpdate = () => {\n      const stored = localStorage.getItem("finlens_read_notifications");\n      if (stored) {\n        try {\n          setReadIds(new Set(JSON.parse(stored)));\n        } catch (e) {}\n      }\n      const storedD = localStorage.getItem("finlens_dismissed_notifications");\n      if (storedD) {\n        try {\n          setDismissedIds(new Set(JSON.parse(storedD)));\n        } catch (e) {}\n      }\n    };\n    window.addEventListener("finlens_notifications_updated", handleUpdate);\n    return () => window.removeEventListener("finlens_notifications_updated", handleUpdate);\n  }, []);`
);

code = code.replace(
  /localStorage\.setItem\("finlens_read_notifications", JSON\.stringify\(Array\.from\(next\)\)\);/g,
  'localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(next)));\n      window.dispatchEvent(new Event("finlens_notifications_updated"));'
);

code = code.replace(
  /localStorage\.setItem\("finlens_dismissed_notifications", JSON\.stringify\(Array\.from\(next\)\)\);/g,
  'localStorage.setItem("finlens_dismissed_notifications", JSON.stringify(Array.from(next)));\n      window.dispatchEvent(new Event("finlens_notifications_updated"));'
);

code = code.replace(
  /localStorage\.setItem\("finlens_read_notifications", JSON\.stringify\(Array\.from\(allIds\)\)\);/g,
  'localStorage.setItem("finlens_read_notifications", JSON.stringify(Array.from(allIds)));\n    window.dispatchEvent(new Event("finlens_notifications_updated"));'
);

code = code.replace(
  /localStorage\.setItem\("finlens_dismissed_notifications", JSON\.stringify\(Array\.from\(allIds\)\)\);/g,
  'localStorage.setItem("finlens_dismissed_notifications", JSON.stringify(Array.from(allIds)));\n    window.dispatchEvent(new Event("finlens_notifications_updated"));'
);


fs.writeFileSync('src/features/notifications/hooks/useDynamicNotifications.ts', code);
