import React from 'react';
import { useApp } from '../context/AppContext';
import { Volume2, VolumeX, ShieldCheck } from 'lucide-react';
import { sounds } from '../utils/audio';

export const Header = () => {
  const { isDemoMode, setIsDemoMode, finances, soundsEnabled, setSoundsEnabled } = useApp();

  return (
    <header className="sticky top-0 z-30 bg-[#090d16]/95 backdrop-blur-md border-b border-slate-800/80 px-4 py-3 flex items-center justify-between">
      {/* Brand Logo */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-slate-900 border border-slate-700/80 overflow-hidden shadow-md">
          <img
            src="/arv-logo.jpg"
            alt="ARV Logo"
            className="w-full h-full object-contain"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = 'https://i.ibb.co/vzB76xT/arv-logo.jpg';
            }}
          />
          <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-[#090d16]" />
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="font-black tracking-wider text-base text-white">
              ARV EXCHANGE
            </span>
          </div>
          <span className="text-[9px] text-cyan-400 tracking-widest font-mono font-bold">QUANTIFY NODE</span>
        </div>
      </div>

      {/* Center/Right Status & Account Switcher */}
      <div className="flex items-center gap-2.5">
        {/* Real / Demo Toggle Pill */}
        <div className="bg-slate-900/90 p-0.5 rounded-full border border-slate-700/60 flex items-center text-[11px] font-semibold">
          <button
            onClick={() => {
              sounds.playClick();
              setIsDemoMode(false);
            }}
            className={`px-2.5 py-1 rounded-full transition-all duration-200 ${
              !isDemoMode
                ? 'bg-emerald-500 text-black font-bold shadow-[0_0_10px_rgba(16,185,129,0.4)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Real
          </button>
          <button
            onClick={() => {
              sounds.playClick();
              setIsDemoMode(true);
            }}
            className={`px-2.5 py-1 rounded-full transition-all duration-200 ${
              isDemoMode
                ? 'bg-amber-500 text-black font-bold shadow-[0_0_10px_rgba(245,158,11,0.4)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Demo
          </button>
        </div>

        {/* Live Indicator */}
        <div className="flex items-center gap-1.5 bg-emerald-950/70 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded-full text-xs font-semibold shadow-[0_0_8px_rgba(16,185,129,0.2)]">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>Live</span>
        </div>
      </div>
    </header>
  );
};
