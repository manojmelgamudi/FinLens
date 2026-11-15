import React, { useState } from 'react';
import { DISTRIBUTION_CONFIG } from '@/src/config/distribution';
import { Apple, Smartphone, Globe, ShieldCheck, RefreshCw, Sparkles, Lock } from 'lucide-react';

export function LandingPage() {
  const isAndroid = /Android/i.test(navigator.userAgent);
  const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isDesktop = !isAndroid && !isIos;

  const [isDownloadingApk, setIsDownloadingApk] = useState(false);

  const handleDownloadApk = async () => {
    setIsDownloadingApk(true);
    try {
      const a = document.createElement('a');
      a.href = '/app-release.apk';
      a.download = 'app-release.apk';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.error("Failed to download APK:", err);
      alert("Failed to download the Android app. Please try again later.");
    } finally {
      setIsDownloadingApk(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060B19] text-white flex flex-col font-sans selection:bg-cyan-500/30 overflow-x-hidden relative">
      <style>{`
        html, body {
          background-color: #060B19 !important;
        }
      `}</style>
      {/* Background glow effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-cyan-600/20 rounded-full blur-[120px] -z-10 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-emerald-600/10 rounded-full blur-[100px] -z-10 pointer-events-none" />
      <div className="absolute top-1/2 left-0 w-[400px] h-[400px] bg-blue-600/10 rounded-full blur-[100px] -z-10 pointer-events-none" />

      {/* Header */}
      <header className="w-full max-w-5xl mx-auto px-6 py-8 flex items-center justify-between relative z-10">
        <div className="flex items-center space-x-3">
          <img src="/trimmed_logo.png" alt="FinLens Logo" className="w-8 h-8 object-contain rounded-lg" />
          <span className="text-xl font-semibold tracking-tight text-white/90">FinLens</span>
        </div>
        <a 
          href="mailto:support.finlens.info@gmail.com" 
          className="text-sm font-medium text-white/70 hover:text-white transition-colors"
        >
          Contact Us
        </a>
      </header>

      {/* Main Hero */}
      <main className="flex-1 flex flex-col items-center justify-center w-full max-w-5xl mx-auto px-6 py-12 lg:py-20">
        <div className="text-center max-w-3xl mb-16 animate-in fade-in slide-in-from-bottom-4 duration-700 ease-out">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-cyan-300 to-emerald-400 mb-6">
            <span className="block md:inline">One app.</span>{' '}
            <span className="block md:inline">Every way.</span>
          </h1>
          <h2 className="text-2xl md:text-3xl font-medium text-white/90 mb-6 tracking-tight">
            Your money, in focus.
          </h2>
          <p className="text-lg md:text-xl text-white/60 font-light leading-relaxed max-w-2xl mx-auto">
            Track. Understand. Plan. All your finances, beautifully organized in one place.
          </p>
        </div>

        {/* Download / Access Options */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mt-4">
          {/* Web Card */}
          <div className={`flex flex-col p-8 rounded-3xl border ${isDesktop ? 'bg-white/5 border-white/20 shadow-[0_0_30px_rgba(34,211,238,0.1)]' : 'bg-white/[0.02] border-white/10'} backdrop-blur-xl transition-all hover:bg-white/[0.06] hover:border-white/20 group`}>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500/20 to-indigo-500/20 flex items-center justify-center mb-6 border border-white/10 group-hover:scale-110 transition-transform">
              <Globe className="w-6 h-6 text-blue-400" />
            </div>
            <h3 className="text-2xl font-semibold mb-2">Web</h3>
            <p className="text-white/60 text-sm mb-8 flex-1">Use FinLens directly in your browser.</p>
            <a 
              href={DISTRIBUTION_CONFIG.webAppUrl}
              className="w-full py-3.5 bg-white text-black font-semibold rounded-xl text-center hover:bg-white/90 active:scale-95 transition-all text-sm"
            >
              Open FinLens
            </a>
          </div>

          {/* iOS Card */}
          <div className={`flex flex-col p-8 rounded-3xl border ${isIos ? 'bg-white/5 border-white/20 shadow-[0_0_30px_rgba(34,211,238,0.1)]' : 'bg-white/[0.02] border-white/10'} backdrop-blur-xl transition-all hover:bg-white/[0.06] hover:border-white/20 group`}>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center mb-6 border border-white/10 group-hover:scale-110 transition-transform">
              <svg viewBox="0 0 384 512" className="w-6 h-6 fill-cyan-400" xmlns="http://www.w3.org/2000/svg">
                <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/>
              </svg>
            </div>
            <h3 className="text-2xl font-semibold mb-2">iPhone</h3>
            <p className="text-white/60 text-sm mb-8 flex-1">Take FinLens with you on iOS.</p>
            <button 
              onClick={() => alert("The iPhone app is currently under development. Please use the Web version.")}
              className="w-full py-3.5 bg-white/20 text-white/50 font-semibold rounded-xl text-center cursor-not-allowed transition-all text-sm"
            >
              Download on the App Store
            </button>
          </div>

          {/* Android Card */}
          <div className={`flex flex-col p-8 rounded-3xl border ${isAndroid ? 'bg-white/5 border-white/20 shadow-[0_0_30px_rgba(34,211,238,0.1)]' : 'bg-white/[0.02] border-white/10'} backdrop-blur-xl transition-all hover:bg-white/[0.06] hover:border-white/20 group`}>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-green-500/20 flex items-center justify-center mb-6 border border-white/10 group-hover:scale-110 transition-transform">
              <svg viewBox="0 0 24 24" className="w-6 h-6 fill-emerald-400" xmlns="http://www.w3.org/2000/svg">
                <path d="M17.523 15.3414C17.523 15.3414 17.523 15.3414 17.523 15.3414C17.523 15.3414 17.523 15.3414 17.523 15.3414ZM17.5311 15.3414H17.5231V15.3414H17.5311ZM17.5311 15.3414C17.5311 15.3414 17.5311 15.3414 17.5311 15.3414C17.5311 15.3414 17.5311 15.3414 17.5311 15.3414ZM17.523 15.3414H17.5311H17.523ZM18.5997 10.7497L20.2523 7.88636L19.2638 7.31637L17.5614 10.264C15.9329 9.53982 14.0416 9.10237 12 9.10237C9.95837 9.10237 8.06708 9.53982 6.43859 10.264L4.73618 7.31637L3.7477 7.88636L5.40033 10.7497C2.44199 12.3789 0.407981 15.4262 0.0526428 18.9959H23.9474C23.592 15.4262 21.558 12.3789 18.5997 10.7497ZM6.6438 16.0361C6.01416 16.0361 5.5034 15.5253 5.5034 14.8957C5.5034 14.266 6.01416 13.7553 6.6438 13.7553C7.27344 13.7553 7.7842 14.266 7.7842 14.8957C7.7842 15.5253 7.27344 16.0361 6.6438 16.0361ZM17.3562 16.0361C16.7266 16.0361 16.2158 15.5253 16.2158 14.8957C16.2158 14.266 16.7266 13.7553 17.3562 13.7553C17.9858 13.7553 18.4966 14.266 18.4966 14.8957C18.4966 15.5253 17.9858 16.0361 17.3562 16.0361Z" />
              </svg>
            </div>
            <h3 className="text-2xl font-semibold mb-2">Android</h3>
            <p className="text-white/60 text-sm mb-8 flex-1">Get the native FinLens experience on Android.</p>
            <button 
              onClick={handleDownloadApk}
              disabled={isDownloadingApk}
              className={`w-full py-3.5 bg-white text-black font-semibold rounded-xl text-center transition-all text-sm ${isDownloadingApk ? 'opacity-70 cursor-wait' : 'hover:bg-white/90 active:scale-95'}`}
            >
              {isDownloadingApk ? 'Preparing Download...' : 'Download for Android'}
            </button>
          </div>
        </div>
      </main>

      {/* Trust Strip */}
      <footer className="w-full border-t border-white/5 bg-black/20 backdrop-blur-md py-10 mt-auto">
        <div className="max-w-5xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="flex flex-col items-center md:items-start text-center md:text-left">
            <ShieldCheck className="w-5 h-5 text-emerald-400 mb-3 opacity-80" />
            <h4 className="text-sm font-medium text-white/90 mb-1">Secure & Private</h4>
            <p className="text-xs text-white/50">Your financial data stays protected.</p>
          </div>
          <div className="flex flex-col items-center md:items-start text-center md:text-left">
            <RefreshCw className="w-5 h-5 text-blue-400 mb-3 opacity-80" />
            <h4 className="text-sm font-medium text-white/90 mb-1">Sync Everywhere</h4>
            <p className="text-xs text-white/50">Keep your finances available across devices.</p>
          </div>
          <div className="flex flex-col items-center md:items-start text-center md:text-left">
            <Sparkles className="w-5 h-5 text-cyan-400 mb-3 opacity-80" />
            <h4 className="text-sm font-medium text-white/90 mb-1">AI-Powered Insights</h4>
            <p className="text-xs text-white/50">Understand your spending with intelligent analysis.</p>
          </div>
          <div className="flex flex-col items-center md:items-start text-center md:text-left">
            <Lock className="w-5 h-5 text-indigo-400 mb-3 opacity-80" />
            <h4 className="text-sm font-medium text-white/90 mb-1">App Lock</h4>
            <p className="text-xs text-white/50">Protect access to your finances.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
