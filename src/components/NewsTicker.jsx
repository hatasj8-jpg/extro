import React from 'react';
import { Volume2 } from 'lucide-react';

export const NewsTicker = () => {
  return (
    <div className="relative overflow-hidden rounded-xl bg-[#0f1624] border border-slate-800/80 px-3 py-2 flex items-center gap-2.5 shadow-sm">
      <div className="flex-shrink-0 text-slate-400">
        <Volume2 size={16} className="text-slate-300 animate-pulse" />
      </div>

      <div className="overflow-hidden whitespace-nowrap flex-1">
        <div className="inline-block animate-marquee text-[11px] text-slate-300 font-medium">
          <span className="text-emerald-400 font-semibold">● Live Node:</span> with local payment methods seamlessly. | AI Prediction engine active with 99.4% precision | Instant UPI, IMPS & USDT Settlements | Join Telegram channel for daily 100% accurate binary signals | 10% Direct Refer Bonus automatically credited to vault.
        </div>
      </div>
    </div>
  );
};
