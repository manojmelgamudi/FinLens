const fs = require('fs');
const path = 'src/features/auth/components/LockScreen.tsx';
let content = fs.readFileSync(path, 'utf8');

// Add recoveryMode state and handle visibility state reset
content = content.replace(
  `  const [error, setError] = useState("");`,
  `  const [error, setError] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState("");`
);

content = content.replace(
  `    if (isLocked && !isChecking && appLockEnabled && !isPinLock) {`,
  `    if (isLocked) {
      setPin("");
      setError("");
      setRecoveryMode(false);
      setRecoveryInput("");
    }
    
    if (isLocked && !isChecking && appLockEnabled && !isPinLock) {`
);

content = content.replace(
  `  const handleLogout = async () => {
    if (window.confirm("Logging out will clear your PIN. Continue?")) {
      localStorage.removeItem("app_pin");
      await signOut();
    }
  };`,
  `  const handleLogout = async () => {
    if (window.confirm("Logging out will clear your PIN but you must sign in again. Continue?")) {
      localStorage.removeItem("app_pin");
      localStorage.removeItem("app_pin_recovery");
      await signOut();
      window.location.reload();
    }
  };

  const handleRecoverySubmit = async () => {
    const savedKey = localStorage.getItem("app_pin_recovery");
    if (savedKey && recoveryInput.trim().toUpperCase() === savedKey.toUpperCase()) {
      // Success! Clear PIN and unlock
      localStorage.removeItem("app_pin");
      localStorage.removeItem("app_pin_recovery");
      await verifyAndUnlock("override_with_recovery"); // we need to just force unlock
    } else {
      setError("Invalid recovery key");
    }
  };`
);

// We need to actually force unlock in handleRecoverySubmit. Let's just use window.location.reload() since PIN is removed, it will boot up unlocked!
content = content.replace(
  `      await verifyAndUnlock("override_with_recovery"); // we need to just force unlock`,
  `      window.location.reload();`
);

// Render the recovery UI
const recoveryUI = `
        {isPinLock && recoveryMode ? (
          <div className="flex flex-col items-center w-full max-w-sm px-6">
            <h3 className="text-xl font-bold text-white mb-4">Reset PIN</h3>
            <p className="text-sm text-white/80 mb-6 text-center">
              Enter the Recovery Key (e.g. FL-XXXX-XXXX) that was given to you when you set up your PIN.
            </p>
            <input
              type="text"
              value={recoveryInput}
              onChange={(e) => setRecoveryInput(e.target.value)}
              placeholder="FL-XXXX-XXXX"
              className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-white/50 text-center font-mono mb-4 uppercase"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck="false"
            />
            {error && <p className="text-red-300 text-sm font-medium mb-4">{error}</p>}
            <button
              onClick={handleRecoverySubmit}
              className="w-full bg-primary hover:bg-primary/90 text-white py-3 rounded-xl font-semibold transition-colors mb-4"
            >
              Verify Key
            </button>
            <div className="w-full h-px bg-white/20 my-4" />
            <button
              onClick={handleLogout}
              className="text-white/80 hover:text-white text-sm underline underline-offset-4"
            >
              Don't have the key? Log out to reset
            </button>
            <button
              onClick={() => { setRecoveryMode(false); setError(""); }}
              className="mt-6 text-white/60 hover:text-white text-sm"
            >
              Cancel
            </button>
          </div>
        ) : isPinLock ? (
`;

content = content.replace(
  `        {isPinLock ? (`,
  recoveryUI
);

content = content.replace(
  `                <button 
                  onClick={handleLogout}`,
  `                <button 
                  onClick={() => { setRecoveryMode(true); setError(""); }}`
);

content = content.replace(
  `Forgot PIN? Log out`,
  `Forgot PIN?`
);

fs.writeFileSync(path, content);
console.log("LockScreen patched for recovery key.");
