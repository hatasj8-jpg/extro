import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { TrendingUp, Users, Shield, Zap, ChevronRight, Award } from 'lucide-react';
import { sounds } from '../utils/audio';

export const BannerCarousel = () => {
  const { openModal, setIsTradeModalOpen, setSelectedAsset, assets } = useApp();
  const [currentSlide, setCurrentSlide] = useState(0);

  const slides = [
    {
      id: 1,
      badge: "SHARE THE WEALTH",
      subBadge: "INVITE. REFER. EARN.",
      title: "EARN 10% DIRECT INCOME",
      subtitle: "ON ALL SUCCESSFUL TRADES!",
      actionText: "START TRADING NOW!",
      onClick: () => {
        sounds.playClick();
        setSelectedAsset(assets[0]);
        setIsTradeModalOpen(true);
      },
      gradient: "from-amber-950/40 via-slate-900 to-emerald-950/40",
      accentColor: "text-emerald-400",
      type: "trade"
    },
    {
      id: 2,
      badge: "AI PREDICTION ENGINE",
      subBadge: "99.4% SIGNAL PRECISION",
      title: "HIGH SPEED 30S OPTIONS",
      subtitle: "MAXIMIZE 185% RETURNS INSTANTLY!",
      actionText: "LAUNCH TERMINAL",
      onClick: () => {
        sounds.playClick();
        setIsTradeModalOpen(true);
      },
      gradient: "from-blue-950/40 via-slate-900 to-indigo-950/40",
      accentColor: "text-cyan-400",
      type: "ai"
    },
    {
      id: 3,
      badge: "MULTI-TIER AFFILIATE",
      subBadge: "L1: 10% | L2: 5% | L3: 2%",
      title: "BUILD WEALTH TOGETHER",
      subtitle: "DAILY SALARY & COMMISSION PAYOUTS",
      actionText: "VIEW TEAM REWARDS",
      onClick: () => {
        openModal('team');
      },
      gradient: "from-purple-950/40 via-slate-900 to-amber-950/40",
      accentColor: "text-amber-400",
      type: "refer"
    }
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const slide = slides[currentSlide];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-gradient-to-b from-[#131b2e] to-[#0c121e] p-4 text-white shadow-xl shadow-black/40">
      {/* Background Graphic Elements */}
      <div className="absolute top-0 right-0 w-44 h-44 bg-gradient-to-bl from-amber-500/10 via-emerald-500/5 to-transparent rounded-full blur-2xl pointer-events-none" />
      <div className="absolute -bottom-6 -left-6 w-36 h-36 bg-blue-500/10 rounded-full blur-xl pointer-events-none" />

      {/* Slide Content */}
      <div className="relative z-10 flex flex-col justify-between min-h-[148px]">
        {/* Top Badges */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300">
              <Users size={13} />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold tracking-wider text-amber-400 uppercase">
                {slide.badge}
              </span>
              <span className="text-[9px] font-medium text-slate-400 tracking-tight">
                {slide.subBadge}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-[9px] text-amber-300 font-mono font-semibold">
            <Award size={10} className="text-amber-400" />
            <span>ARV EXCHANGE</span>
          </div>
        </div>

        {/* Main Headings */}
        <div className="my-2">
          <h2 className="text-[17px] font-extrabold uppercase tracking-tight text-white leading-tight">
            <span className={slide.accentColor}>{slide.title.split(' ')[0]} </span>
            {slide.title.split(' ').slice(1).join(' ')}
          </h2>
          <p className="text-[12px] font-semibold text-slate-300 tracking-wide mt-0.5">
            {slide.subtitle}
          </p>
        </div>

        {/* Action Button & Candlestick Mini Graphic */}
        <div className="flex items-center justify-between pt-1">
          <button
            onClick={slide.onClick}
            className="group flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-extrabold text-[11px] tracking-wide shadow-lg shadow-amber-500/20 active:scale-95 transition-all"
          >
            <span>{slide.actionText}</span>
            <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
          </button>

          {/* Mini Decorative Candlesticks */}
          <div className="flex items-end gap-1 opacity-70">
            <div className="w-1.5 h-6 bg-emerald-500 rounded-sm relative"><div className="w-0.5 h-8 bg-emerald-400 absolute -top-1 left-0.5 -z-10" /></div>
            <div className="w-1.5 h-4 bg-emerald-500 rounded-sm relative"><div className="w-0.5 h-6 bg-emerald-400 absolute -top-1 left-0.5 -z-10" /></div>
            <div className="w-1.5 h-3 bg-red-500 rounded-sm relative"><div className="w-0.5 h-5 bg-red-400 absolute -top-1 left-0.5 -z-10" /></div>
            <div className="w-1.5 h-8 bg-emerald-400 rounded-sm relative"><div className="w-0.5 h-10 bg-emerald-300 absolute -top-1 left-0.5 -z-10" /></div>
            <div className="w-1.5 h-5 bg-amber-400 rounded-sm relative"><div className="w-0.5 h-7 bg-amber-300 absolute -top-1 left-0.5 -z-10" /></div>
          </div>
        </div>
      </div>

      {/* Pagination dots */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-20">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrentSlide(i)}
            className={`h-1 rounded-full transition-all duration-300 ${
              currentSlide === i ? 'w-5 bg-amber-400' : 'w-1.5 bg-slate-600'
            }`}
          />
        ))}
      </div>
    </div>
  );
};
