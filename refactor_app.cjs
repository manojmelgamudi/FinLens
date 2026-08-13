const fs = require('fs');

const content = fs.readFileSync('src/App.tsx', 'utf-8');

// 1. Add imports
let newContent = content.replace(
  'import { NotificationPopupHandler } from "@/src/features/notifications/components/NotificationPopupHandler";',
  `import { NotificationPopupHandler } from "@/src/features/notifications/components/NotificationPopupHandler";\nimport { PageTransition } from "@/src/features/core/components/PageTransition";\nimport { NavigationProvider } from "@/src/features/core/context/NavigationContext";`
);

// 2. Add withTransition helper before AnimatedRoutes
newContent = newContent.replace(
  'function RouteFallback() {',
  `const withTransition = (Component, disableSwipeBack = false) => (\n  <PageTransition disableSwipeBack={disableSwipeBack}>\n    <Suspense fallback={<RouteFallback />}>\n      <Component />\n    </Suspense>\n  </PageTransition>\n);\n\nfunction RouteFallback() {`
);

// 3. Remove old variants
newContent = newContent.replace(/const pageVariants = \{[\s\S]*?\};\nconst pageTransition = \{[\s\S]*?\};\n/, '');

// 4. Wrap BrowserRouter children with NavigationProvider
newContent = newContent.replace(
  '<BrowserRouter>',
  '<BrowserRouter>\n          <NavigationProvider>'
);
newContent = newContent.replace(
  '</BrowserRouter>',
  '</NavigationProvider>\n        </BrowserRouter>'
);

// 5. Refactor AnimatedRoutes
// I will just replace the whole AnimatedRoutes function body with a much cleaner one using regex.
const routesBlockMatch = newContent.match(/function AnimatedRoutes\(\) \{[\s\S]*?function Layout\(\) \{/);
if (routesBlockMatch) {
  const routesStr = `function AnimatedRoutes() {
  const location = useLocation();
  const showBottomNav = ["/", "/transactions", "/people", "/settings"].includes(location.pathname);
  
  return (
    <div className="relative flex-1 w-full h-full flex flex-col">
      <AnimatePresence initial={false}>
        <Routes location={location} key={location.pathname}>
          <Route path="/backup" element={withTransition(BackupSettings)} />
          <Route path="/profile" element={withTransition(Profile)} />
          <Route path="/" element={<Layout />}>
            <Route index element={withTransition(Home, true)} />
            <Route path="transactions" element={withTransition(TransactionsList, true)} />
            <Route path="people" element={withTransition(People, true)} />
            <Route path="settings" element={withTransition(Settings, true)} />
          </Route>
          <Route path="/settings/notifications" element={withTransition(NotificationSettings)} />
          <Route path="/loans" element={withTransition(LoansList)} />
          <Route path="/recurring" element={withTransition(RecurringList)} />
          <Route path="/accounts" element={withTransition(AccountsList)} />
          <Route path="/categories" element={withTransition(Categories)} />
          <Route path="/budgets" element={withTransition(BudgetsList)} />
          <Route path="/analytics" element={withTransition(Analytics)} />
          <Route path="/investments" element={withTransition(Investments)} />
          <Route path="/savings" element={withTransition(SavingsGoals)} />
          <Route path="/search" element={withTransition(GlobalSearch)} />
          <Route path="/import" element={withTransition(AiImport)} />
          <Route path="/add" element={withTransition(AddTransaction)} />
          <Route path="/edit/:id" element={withTransition(AddTransaction)} />
          <Route path="/person/:id" element={withTransition(PersonLedger)} />

          <Route path="/transactions/:id" element={<NotificationRouter type="transaction" />} />
          <Route path="/recurring/:id" element={<NotificationRouter type="bill" />} />
          <Route path="/budgets/:id" element={<NotificationRouter type="budget" />} />
          <Route path="/people/:id" element={<NotificationRouter type="person" />} />
          <Route path="/savings-goals/:id" element={<NotificationRouter type="saving" />} />
        </Routes>
      </AnimatePresence>
      <AnimatePresence>
        {showBottomNav && <BottomNav />}
      </AnimatePresence>
    </div>
  );
}
function Layout() {`;

  newContent = newContent.replace(routesBlockMatch[0], routesStr);
}

fs.writeFileSync('src/App.tsx', newContent);
console.log('App.tsx refactored successfully!');
