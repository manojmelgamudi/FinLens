const fs = require('fs');
const path = '/Users/saikiranmediga/Desktop/Finlens-31-july/FinLens_31_July/src/features/people/pages/PersonLedger.tsx';
let content = fs.readFileSync(path, 'utf8');

const oldHeader = `  const header = (
    <header className="px-4 pt-3 pb-3 glass-header sticky top-0 z-20 flex items-center justify-between border-b border-border/50">
        <div className="flex items-center">
          {" "}
          <button
            onClick={() => navigate(-1)}
            className="p-2 -ml-2 text-text-secondary"
          >
            {" "}
            <ChevronLeft size={28} strokeWidth={2.5} />{" "}
          </button>{" "}
          <div className="flex items-center ml-1 space-x-3">
            {" "}
            <div className="w-10 h-10 bg-surface border border-border shadow-sm rounded-full flex items-center justify-center text-text-primary font-bold text-lg overflow-hidden">
              {" "}
              {person.avatarUrl ? (
                <img
                  src={person.avatarUrl}
                  alt={person.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                person.name.charAt(0).toUpperCase()
              )}{" "}
            </div>{" "}
            <div className="flex flex-col">
              {" "}
              <h1 className="text-[17px] font-bold text-text-primary tracking-tight leading-none">
                {person.name}
              </h1>{" "}
              {person.phone && (
                <p className="text-[12px] text-text-secondary mt-1 leading-none">
                  {person.phone}
                </p>
              )}{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
        <div className="flex items-center space-x-1.5">
          {" "}
          {person.phone && (
            <>
              {" "}
              <a
                href={\`tel:\${person.phone}\`}
                className="p-2 bg-primary/10 text-primary rounded-full"
              >
                {" "}
                <Phone size={16} />{" "}
              </a>{" "}
              <a
                href={\`https://wa.me/\${person.phone?.replace(/\\D/g, "")}\`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 bg-[#25D366]/10 text-[#25D366] rounded-full"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                </svg>{" "}
              </a>
            </>
          )}{" "}
          <div className="relative">
            <button
              onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
              className="p-2 text-text-secondary bg-surface rounded-full border border-border"
            >
              <MoreVertical size={16} />
            </button>
            <AnimatePresence>
              {isMoreMenuOpen && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setIsMoreMenuOpen(false)}
                    className="fixed inset-0 z-[50]"
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -10 }}
                    className="absolute right-0 mt-2 w-56 bg-surface border border-border rounded-xl shadow-lg z-[100] overflow-hidden"
                  >
                    <button
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        setIsEditing(true);
                      }}
                      className="w-full text-left px-4 py-3 text-[15px] font-medium text-text-primary hover:bg-surface-secondary flex items-center"
                    >
                      <Pencil size={18} className="mr-3 text-text-secondary" />
                      Edit Details
                    </button>
                    <button
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        setIsStatementModalOpen(true);
                      }}
                      className="w-full text-left px-4 py-3 text-[15px] font-medium text-text-primary hover:bg-surface-secondary flex items-center"
                    >
                      <FileText size={18} className="mr-3 text-text-secondary" />
                      View Statement
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>
  );

  return (
    <AppLayout header={header} className="px-4 py-4 space-y-6 bg-[#F8F9FB]">`;

const newHeader = `  const header = (
    <div className="relative w-full bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[40px] z-0 overflow-hidden pt-[calc(env(safe-area-inset-top)+16px)] pb-10">
      {/* Decorative elements */}
      <div className="absolute top-[-10%] right-[-20%] w-[350px] h-[350px] rounded-full bg-white/10 blur-3xl mix-blend-overlay pointer-events-none"></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-[250px] h-[250px] rounded-full bg-white/10 blur-2xl mix-blend-overlay pointer-events-none"></div>

      <header className="px-4 flex flex-col w-full text-white relative z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <button
              onClick={() => navigate(-1)}
              className="p-2 -ml-2 rounded-full hover:bg-white/10 transition-colors"
            >
              <ChevronLeft size={28} strokeWidth={2.5} />
            </button>
            <div className="flex items-center ml-1 space-x-3">
              <div className="w-10 h-10 bg-white/20 border border-white/20 shadow-sm rounded-full flex items-center justify-center font-bold text-lg overflow-hidden">
                {person.avatarUrl ? (
                  <img
                    src={person.avatarUrl}
                    alt={person.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  person.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="flex flex-col">
                <h1 className="text-[17px] font-bold tracking-tight leading-none">
                  {person.name}
                </h1>
                {person.phone && (
                  <p className="text-[12px] mt-1 leading-none text-white/80">
                    {person.phone}
                  </p>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center space-x-1.5">
            {person.phone && (
              <>
                <a
                  href={\`tel:\${person.phone}\`}
                  className="p-2 bg-white/20 text-white rounded-full hover:bg-white/30 transition-colors"
                >
                  <Phone size={16} />
                </a>
                <a
                  href={\`https://wa.me/\${person.phone?.replace(/\\D/g, "")}\`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 bg-[#25D366] text-white rounded-full hover:bg-[#25D366]/90 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                  </svg>
                </a>
              </>
            )}
            <div className="relative">
              <button
                onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                className="p-2 bg-white/20 text-white rounded-full hover:bg-white/30 transition-colors"
              >
                <MoreVertical size={16} />
              </button>
              <AnimatePresence>
                {isMoreMenuOpen && (
                  <>
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setIsMoreMenuOpen(false)}
                      className="fixed inset-0 z-[50]"
                    />
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -10 }}
                      className="absolute right-0 mt-2 w-56 bg-surface border border-border rounded-xl shadow-lg z-[100] overflow-hidden text-text-primary"
                    >
                      <button
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          setIsEditing(true);
                        }}
                        className="w-full text-left px-4 py-3 text-[15px] font-medium hover:bg-surface-secondary flex items-center"
                      >
                        <Pencil size={18} className="mr-3 text-text-secondary" />
                        Edit Details
                      </button>
                      <button
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          setIsStatementModalOpen(true);
                        }}
                        className="w-full text-left px-4 py-3 text-[15px] font-medium hover:bg-surface-secondary flex items-center"
                      >
                        <FileText size={18} className="mr-3 text-text-secondary" />
                        View Statement
                      </button>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Outstanding Balance Area */}
        <div className="mt-8 flex flex-col items-center">
          <p className="text-[13px] font-bold text-white uppercase tracking-widest mb-2 bg-white/20 px-4 py-2 rounded-xl border border-white/20 shadow-sm backdrop-blur-sm">
            Outstanding Balance
          </p>
          <p className="text-[40px] font-bold tracking-tight text-white drop-shadow-sm">
            {overallBalance === 0
              ? "Settled Up"
              : \`\${overallBalance > 0 ? "+" : "-"}\${formatCurrency(Math.abs(overallBalance))}\`}
          </p>
          <p className="text-[12px] text-white/80 mt-1 font-medium">
            Includes personal loans & group balances
          </p>
          
          <div className="grid grid-cols-3 gap-6 mt-6 w-full px-4 text-center">
            <div>
              <p className="text-[11px] font-semibold text-white/70 uppercase tracking-wider mb-1">Lent</p>
              <p className="text-[16px] font-bold text-white">{formatCurrency(totalLoans)}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-white/70 uppercase tracking-wider mb-1">Borrowings</p>
              <p className="text-[16px] font-bold text-white">{formatCurrency(totalBorrowings)}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-white/70 uppercase tracking-wider mb-1">Payments</p>
              <p className="text-[16px] font-bold text-white">{formatCurrency(totalPayments)}</p>
            </div>
          </div>
        </div>
      </header>
    </div>
  );

  return (
    <AppLayout className="bg-[#F8F9FB] !px-0 !py-0">
      {header}
      
      <div className="px-4 py-4 space-y-6">`;

const replaceCode = () => {
    if (content.includes(oldHeader)) {
        content = content.replace(oldHeader, newHeader);
    } else {
        console.error("COULD NOT FIND OLD HEADER");
        process.exit(1);
    }
};

replaceCode();

const oldBalanceStr = `        {/* Outstanding Balance */}
        <div className="grid grid-cols-2 gap-3 mb-8">
          <div className="bg-surface p-4 rounded-2xl shadow-sm border border-border">
            <p className="text-[12px] font-medium text-text-secondary uppercase tracking-wider mb-1.5">
              Net Balance
            </p>
            <p
              className={\`text-[24px] font-bold tracking-tight leading-none \${
                overallBalance > 0
                  ? "text-success"
                  : overallBalance < 0
                  ? "text-danger"
                  : "text-text-primary"
              }\`}
            >
              {overallBalance > 0 ? "+" : ""}
              {formatCurrency(overallBalance)}
            </p>
          </div>
          <div className="bg-surface p-4 rounded-2xl shadow-sm border border-border">
            <p className="text-[12px] font-medium text-text-secondary uppercase tracking-wider mb-1.5">
              Total Lent
            </p>
            <p className="text-[24px] font-bold tracking-tight text-text-primary leading-none">
              {formatCurrency(totalLoans)}
            </p>
          </div>
        </div>`;

const removeOldBalance = () => {
    if (content.includes(oldBalanceStr)) {
        content = content.replace(oldBalanceStr, '');
    } else {
        console.error("COULD NOT FIND OLD BALANCE SECTION");
        process.exit(1);
    }
};

removeOldBalance();

// Finally, we need to add </div> before the final </AppLayout>
const oldFooter = `        />
      </AnimatePresence>
    </AppLayout>`;

const newFooter = `        />
      </AnimatePresence>
      </div>
    </AppLayout>`;

if (content.includes(oldFooter)) {
    content = content.replace(oldFooter, newFooter);
}

fs.writeFileSync(path, content, 'utf8');
console.log("Success");
