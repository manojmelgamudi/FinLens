const fs = require('fs');

const filesToFix = [
  {
    path: 'src/features/people/components/PeopleTransactionSheet.tsx',
    find: `type="date"\n                    required\n                    max={DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)}\n                    value={date}\n                    onChange={(e) => setDate(e.target.value)}`,
    replace: `type="date"\n                    required\n                    max={DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)}\n                    value={date}\n                    onChange={(e) => {\n                      const val = e.target.value;\n                      if (val && val > DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)) return;\n                      setDate(val);\n                    }}`
  },
  {
    path: 'src/features/accounts/pages/Accounts.tsx',
    find: `type="date"\n              required\n              max={DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)}\n              value={date}\n              onChange={(e) => setDate(e.target.value)}`,
    replace: `type="date"\n              required\n              max={DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)}\n              value={date}\n              onChange={(e) => {\n                const val = e.target.value;\n                if (val && val > DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)) return;\n                setDate(val);\n              }}`
  },
  {
    path: 'src/features/import/components/ImportTransactionEditor.tsx',
    find: `type="date" \n            value={date}\n            onChange={(e) => setDate(e.target.value)}`,
    replace: `type="date"\n            max={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]}\n            value={date}\n            onChange={(e) => {\n              const val = e.target.value;\n              const today = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];\n              if (val && val > today) return;\n              setDate(val);\n            }}`
  },
  {
    path: 'src/features/people/components/PersonStatementSheet.tsx',
    find: `type="date"\n                  value={startDate}\n                  onChange={(e) => setStartDate(e.target.value)}`,
    replace: `type="date"\n                  max={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]}\n                  value={startDate}\n                  onChange={(e) => {\n                    const val = e.target.value;\n                    const today = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];\n                    if (val && val > today) return;\n                    setStartDate(val);\n                  }}`
  },
  {
    path: 'src/features/people/components/PersonStatementSheet.tsx',
    find: `type="date"\n                  value={endDate}\n                  onChange={(e) => setEndDate(e.target.value)}`,
    replace: `type="date"\n                  max={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]}\n                  value={endDate}\n                  onChange={(e) => {\n                    const val = e.target.value;\n                    const today = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];\n                    if (val && val > today) return;\n                    setEndDate(val);\n                  }}`
  },
  {
    path: 'src/features/people/components/GroupSettlementSheet.tsx',
    find: `type="date"\n                required\n                value={date}\n                onChange={(e) => setDate(e.target.value)}`,
    replace: `type="date"\n                required\n                max={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]}\n                value={date}\n                onChange={(e) => {\n                  const val = e.target.value;\n                  const today = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];\n                  if (val && val > today) return;\n                  setDate(val);\n                }}`
  },
  {
    path: 'src/features/people/components/RepaymentOverviewSheet.tsx',
    find: `type="date"\n            value={date}\n            required\n            onChange={(e) => setDate(e.target.value)}`,
    replace: `type="date"\n            value={date}\n            required\n            max={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]}\n            onChange={(e) => {\n              const val = e.target.value;\n              const today = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];\n              if (val && val > today) return;\n              setDate(val);\n            }}`
  },
  {
    path: 'src/features/savings/pages/SavingsGoals.tsx',
    find: `type="date"\n                required\n                value={date}\n                onChange={(e) => setDate(e.target.value)}`,
    replace: `type="date"\n                required\n                max={new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]}\n                value={date}\n                onChange={(e) => {\n                  const val = e.target.value;\n                  const today = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0];\n                  if (val && val > today) return;\n                  setDate(val);\n                }}`
  },
  {
    path: 'src/features/investments/components/forms/RealEstateForm.tsx',
    find: `type="date"\n              max={getLocalTodayDate()}\n              value={investmentDate}\n              onChange={(e) => setInvestmentDate(e.target.value)}`,
    replace: `type="date"\n              max={getLocalTodayDate()}\n              value={investmentDate}\n              onChange={(e) => {\n                const val = e.target.value;\n                if (val && val > getLocalTodayDate()) return;\n                setInvestmentDate(val);\n              }}`
  },
  {
    path: 'src/features/investments/components/forms/FixedIncomeForm.tsx',
    find: `type="date"\n              max={getLocalTodayDate()}\n              value={investmentDate}\n              onChange={(e) => setInvestmentDate(e.target.value)}`,
    replace: `type="date"\n              max={getLocalTodayDate()}\n              value={investmentDate}\n              onChange={(e) => {\n                const val = e.target.value;\n                if (val && val > getLocalTodayDate()) return;\n                setInvestmentDate(val);\n              }}`
  },
  {
    path: 'src/features/investments/components/forms/GoldForm.tsx',
    find: `type="date"\n              max={getLocalTodayDate()}\n              value={investmentDate}\n              onChange={(e) => setInvestmentDate(e.target.value)}`,
    replace: `type="date"\n              max={getLocalTodayDate()}\n              value={investmentDate}\n              onChange={(e) => {\n                const val = e.target.value;\n                if (val && val > getLocalTodayDate()) return;\n                setInvestmentDate(val);\n              }}`
  },
  {
    path: 'src/features/recurring/components/PaymentActionSheet.tsx',
    find: `type="date"\n          max={getLocalTodayDate()}\n          value={confirmDate}\n          onChange={(e) => setConfirmDate(e.target.value)}`,
    replace: `type="date"\n          max={getLocalTodayDate()}\n          value={confirmDate}\n          onChange={(e) => {\n            const val = e.target.value;\n            if (val && val > getLocalTodayDate()) return;\n            setConfirmDate(val);\n          }}`
  }
];

filesToFix.forEach(({path: p, find, replace}) => {
  if (fs.existsSync(p)) {
    let content = fs.readFileSync(p, 'utf8');
    if (content.includes(find)) {
      content = content.replace(find, replace);
      fs.writeFileSync(p, content, 'utf8');
      console.log('Fixed', p);
    } else {
      console.log('Could not find match in', p);
    }
  } else {
    console.log('File not found', p);
  }
});
