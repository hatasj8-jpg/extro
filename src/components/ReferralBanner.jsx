import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Copy, Check, Users, ShieldCheck } from 'lucide-react';
import { sounds } from '../utils/audio';

export const ReferralBanner = () => {
  const { user } = useApp();
  const [copied, setCopied] = useState(false);

  const inviteLink = `https://wealthx7.com/register?ref=${user.refId || '39317793'}`;

  const copyToClipboard = () => {
    sounds.playSuccess();
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0d1627] via-[#101b30] to-[#0d1627] border border-emerald-500/30 p-3.5 my-3 shadow-lg">
      <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

      <div className="flex items-center gap-3">
        {/* Left Circular Emblem */}
        <div className="flex-shrink-0 flex flex-col items-center justify-center w-16 h-16 rounded-full bg-[#0a101d] border-2 border-emerald-400/50 p-1 text-center shadow-[0_0_15px_rgba(0,223,130,0.15)]">
          <span className="text-[7px] font-bold text-amber-400 uppercase tracking-tighter leading-none">
            SHARE THE WEALTH
          </span>
          <div className="my-0.5 text-emerald-400">
            <Users size={16} />
          </div>
          <span className="text-[6.5px] font-bold text-emerald-300 uppercase tracking-tighter leading-none">
            INVITE. REFER. EARN.
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-extrabold uppercase text-emerald-400 leading-tight">
              EARN 10% DIRECT INCOME.
            </h3>
            <span className="text-[9px] font-mono font-semibold text-slate-400">
              TRADECO
            </span>
          </div>
          <p className="text-[10px] font-semibold text-slate-300 mt-0.5 leading-tight">
            FOR EVERY NEW TRADER YOU REFER!
          </p>

          {/* Copy Button */}
          <div className="mt-2 flex items-center gap-2">
            <button
              onClick={copyToClipboard}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-300 font-bold text-[10px] tracking-wide active:scale-95 transition-all shadow-sm"
            >
              {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
              <span>{copied ? 'LINK COPIED!' : 'CLICK TO COPY INVIT LINK'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer subtext */}
      <div className="mt-2 pt-2 border-t border-slate-800/80 text-[8px] text-slate-400 uppercase tracking-tight flex items-center justify-between">
        <span>UNLIMITED POTENTIAL ON EACH SUCCESSFUL TRADE.</span>
        <span className="text-emerald-400 font-semibold">MAXIMIZE NETWORK</span>
      </div>
    </div>
  );
};
