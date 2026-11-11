import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Search, TrendingUp, TrendingDown, ArrowUpRight } from 'lucide-react';
import { sounds } from '../utils/audio';

export const AssetList = () => {
  const { assets, setSelectedAsset, setIsTradeModalOpen } = useApp();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredAssets = assets.filter(
    (a) =>
      a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectAsset = (asset) => {
    sounds.playClick();
    setSelectedAsset(asset);
    setIsTradeModalOpen(true);
  };

  return (
    <div className="mt-3 mb-20">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-[12px] font-extrabold tracking-wider text-slate-300 uppercase">
          FIND ASSETS
        </h2>
        <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-500/20 px-2 py-0.5 rounded-full">
          {filteredAssets.length} Pairs Active
        </span>
      </div>

      {/* Search Bar */}
      <div className="relative mb-3">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
          <Search size={16} />
        </div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search asset pairs (e.g., BTC)..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0e1524] border border-slate-800 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 text-sm text-white placeholder-slate-500 outline-none transition-all"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs text-slate-400 hover:text-white"
          >
            Clear
          </button>
        )}
      </div>

      {/* Table Header */}
      <div className="grid grid-cols-12 text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1.5 mb-1.5">
        <div className="col-span-5">SYMBOL</div>
        <div className="col-span-4 text-right">VALUE</div>
        <div className="col-span-3 text-right">CHANGE</div>
      </div>

      {/* Asset Rows */}
      <div className="space-y-2">
        {filteredAssets.map((asset) => {
          const isPositive = asset.change >= 0;
          return (
            <div
              key={asset.id}
              onClick={() => handleSelectAsset(asset)}
              className="group cursor-pointer grid grid-cols-12 items-center p-3 rounded-2xl bg-[#0f1626]/90 hover:bg-[#162136] border border-slate-800/80 hover:border-slate-700 transition-all duration-200 active:scale-[0.99] shadow-sm"
            >
              {/* Symbol & Icon */}
              <div className="col-span-5 flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-white text-base shadow-md flex-shrink-0"
                  style={{ backgroundColor: asset.color }}
                >
                  {asset.icon}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-extrabold text-[13px] text-white tracking-tight group-hover:text-emerald-300 transition-colors">
                    {asset.name}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium truncate">
                    {asset.fullName}
                  </span>
                </div>
              </div>

              {/* Price Value */}
              <div className="col-span-4 text-right">
                <div className="font-extrabold text-[13px] text-white font-mono tracking-tight">
                  ${asset.price < 1 ? asset.price.toFixed(4) : asset.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[9px] text-slate-500 font-mono">
                  ≈ ₹{(asset.price * 87.5).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </div>
              </div>

              {/* Percentage Change Badge */}
              <div className="col-span-3 flex justify-end">
                <div
                  className={`flex items-center gap-0.5 px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono ${
                    isPositive
                      ? 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.15)]'
                      : 'bg-red-950/80 border border-red-500/40 text-red-400 shadow-[0_0_8px_rgba(239,68,68,0.15)]'
                  }`}
                >
                  <span>{isPositive ? `+${asset.change.toFixed(2)}%` : `${asset.change.toFixed(2)}%`}</span>
                </div>
              </div>
            </div>
          );
        })}

        {filteredAssets.length === 0 && (
          <div className="text-center py-8 text-slate-500 text-sm">
            No crypto pairs match "{searchQuery}"
          </div>
        )}
      </div>
    </div>
  );
};
