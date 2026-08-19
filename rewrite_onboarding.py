import re

with open("src/features/onboarding/pages/Onboarding.tsx", "r") as f:
    content = f.read()

# Replace imports
content = content.replace(
    'import { ChevronLeft, Check, PieChart, Users, Repeat, Image, FileText, FileSpreadsheet, MessageSquare } from "lucide-react";',
    'import { ChevronLeft, Check, PieChart, Users, Repeat, Image, FileText, FileSpreadsheet, MessageSquare, Smartphone } from "lucide-react";'
)

# Add state and install hooks
state_block = """  const [localName, setLocalName] = useState("");
  const { user, signInWithGoogle } = useAuth();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || (window.navigator as any).standalone === true;

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };"""
content = content.replace('  const [localName, setLocalName] = useState("");\n  const { user, signInWithGoogle } = useAuth();', state_block)

# Remove old nextStep
old_next_step = """  const nextStep = () => {
    if (currentStep < 6) {
      setDirection(1);
      setCurrentStep((prev) => prev + 1);
    } else {
      finishOnboarding();
    }
  };"""
content = content.replace(old_next_step, "")

# Rename pages to basePages
content = content.replace('  const pages = [', '  const basePages = [')

# Add pwaPage and pages logic
pages_logic = """    </div>
  ];

  const pwaPage = (
    <div key="page-pwa" className="flex flex-col items-center justify-center h-full text-left px-6 w-full">
      <div className="w-16 h-16 bg-surface/10 rounded-full flex items-center justify-center mb-6 backdrop-blur-md self-center">
        <Smartphone size={32} className="text-white" />
      </div>
      <h1 className="text-3xl font-bold text-white tracking-tight mb-2 text-center">Add FinLens to Your Home Screen</h1>
      <p className="text-[16px] text-white/80 font-medium leading-relaxed text-center mb-8">
        Add FinLens to your Home Screen for quick access and an app-like experience.
      </p>

      {deferredPrompt ? (
        <div className="flex flex-col items-center text-center mt-4 w-full">
           <button 
             onClick={handleInstallClick} 
             className="w-full max-w-[280px] py-4 bg-white text-emerald-600 rounded-[20px] font-bold text-[17px] shadow-lg hover:scale-95 transition-transform"
           >
             Install FinLens
           </button>
           <p className="text-white/70 text-sm mt-6 max-w-[240px]">Tap above to instantly install FinLens to your device.</p>
        </div>
      ) : (
        <div className="space-y-3 w-full max-w-[320px]">
          {[
            { step: "1", title: "Open FinLens in your browser", desc: "Use your preferred browser on your phone." },
            { step: "2", title: "Open the browser menu", desc: "Tap your browser's Share, Menu, or options button." },
            { step: "3", title: "Choose Add to Home Screen", desc: "Find the option to add FinLens to your device Home Screen." },
            { step: "4", title: "Open FinLens", desc: "Tap the FinLens icon on your Home Screen to launch it like an app." },
          ].map((item, i) => (
            <div key={i} className="flex items-start space-x-3 bg-surface/10 p-3 rounded-2xl backdrop-blur-md border border-white/10">
              <div className="w-6 h-6 rounded-full bg-surface text-emerald-600 flex items-center justify-center font-bold text-[13px] shrink-0 mt-0.5">
                {item.step}
              </div>
              <div>
                <h3 className="text-white font-semibold text-[15px] leading-tight">{item.title}</h3>
                <p className="text-white/70 text-[13px] leading-tight mt-1">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const pages = [...basePages];
  if (!isStandalone) {
    pages.splice(1, 0, pwaPage);
  }

  const nextStep = () => {
    if (currentStep < pages.length - 1) {
      setDirection(1);
      setCurrentStep((prev) => prev + 1);
    } else {
      finishOnboarding();
    }
  };

  return ("""
content = content.replace('    </div>\n  ];\n\n  return (', pages_logic)

# Replace remaining hardcoded 6s
content = content.replace('currentStep < 6 ? (', 'currentStep < pages.length - 1 ? (')
content = content.replace('currentStep < 6 && (', 'currentStep < pages.length - 1 && (')
content = content.replace('currentStep === 6 ?', 'currentStep === pages.length - 1 ?')

# The skip button appears on the second-to-last screen (the name screen)
# In basePages, this is index 5. If PWA page is added, this becomes index 6.
# It's better to just use pages.length - 2
content = content.replace('currentStep === 5 && (', 'currentStep === pages.length - 2 && (')

with open("src/features/onboarding/pages/Onboarding.tsx", "w") as f:
    f.write(content)

