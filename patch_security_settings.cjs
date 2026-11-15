const fs = require('fs');
const path = 'src/features/settings/pages/SecuritySettings.tsx';
let content = fs.readFileSync(path, 'utf8');

// We need to add a "recovery" mode to the PIN setup modal
content = content.replace(
  `const [pinMode, setPinMode] = useState<"create"|"confirm">("create");`,
  `const [pinMode, setPinMode] = useState<"create"|"confirm"|"recovery">("create");
  const [recoveryKey, setRecoveryKey] = useState("");`
);

content = content.replace(
  `          if (newVal === tempPin) {
            localStorage.setItem("app_pin", newVal);
            await refreshState();
            toast("PIN Lock enabled.", "success");
            setShowPinModal(false);
          } else {`,
  `          if (newVal === tempPin) {
            localStorage.setItem("app_pin", newVal);
            
            // Generate recovery key
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
            let rKey = '';
            for(let i=0; i<8; i++) {
              rKey += chars.charAt(Math.floor(Math.random() * chars.length));
            }
            const formattedKey = \`FL-\${rKey.substring(0,4)}-\${rKey.substring(4)}\`;
            localStorage.setItem("app_pin_recovery", formattedKey);
            setRecoveryKey(formattedKey);
            
            await refreshState();
            toast("PIN Lock enabled.", "success");
            setPinMode("recovery");
          } else {`
);

// We need to render the recovery screen inside the modal
const newModalContent = `
            {pinMode === "recovery" ? (
              <div className="text-center mt-2">
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4 text-green-600 dark:text-green-400">
                  <ShieldAlert size={32} />
                </div>
                <h3 className="text-xl font-bold text-text-primary mb-4">
                  Save Your Recovery Key
                </h3>
                <p className="text-sm text-text-secondary mb-6 leading-relaxed">
                  If you forget your PIN, you can use this key to reset it. Write it down and keep it safe.
                </p>
                <div className="bg-background rounded-xl p-4 border border-border mb-8 select-all cursor-text font-mono text-lg tracking-wider text-primary font-bold">
                  {recoveryKey}
                </div>
                <button
                  onClick={() => setShowPinModal(false)}
                  className="w-full h-14 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold transition-colors"
                >
                  I've saved it securely
                </button>
              </div>
            ) : (
              <>
                <div className="text-center mb-8 mt-2">
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 text-primary">
                    <KeyRound size={32} />
                  </div>
                  <h3 className="text-xl font-bold text-text-primary mb-2">
                    {pinMode === "create" ? "Create PIN" : "Confirm PIN"}
                  </h3>
                  <p className="text-sm text-text-secondary">
                    {pinMode === "create" ? "Enter a 4-digit PIN for App Lock" : "Re-enter to confirm"}
                  </p>
                </div>

                <div className="flex justify-center gap-4 mb-8">
                  {[0, 1, 2, 3].map((i) => (
                    <div 
                      key={i}
                      className={\`w-4 h-4 rounded-full border-2 transition-all \${
                        i < currentInput.length 
                          ? 'bg-primary border-primary' 
                          : 'border-border'
                      }\`}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-4">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                    <button
                      key={num}
                      onClick={() => handlePinInput(num.toString())}
                      className="h-14 rounded-xl bg-background hover:bg-border/50 text-text-primary text-xl font-medium transition-colors border border-border shadow-sm"
                    >
                      {num}
                    </button>
                  ))}
                  <div />
                  <button
                    onClick={() => handlePinInput("0")}
                    className="h-14 rounded-xl bg-background hover:bg-border/50 text-text-primary text-xl font-medium transition-colors border border-border shadow-sm"
                  >
                    0
                  </button>
                  <button
                    onClick={() => setCurrentInput(prev => prev.slice(0, -1))}
                    className="h-14 rounded-xl bg-transparent hover:bg-border/50 text-text-secondary flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft size={24} />
                  </button>
                </div>
              </>
            )}
`;

content = content.replace(/<div className="text-center mb-8 mt-2">[\s\S]*?(?=<\/div>\s*<\/div>\s*\)}\s*<\/div>\s*\);)/, newModalContent);

fs.writeFileSync(path, content);
console.log("SecuritySettings patched for recovery key.");
