import React from 'react';
import { useApp } from '../context/AppContext';
import { ArrowDownLeft, ArrowUpRight, Users, Send } from 'lucide-react';

export const QuickActions = () => {
  const { openModal } = useApp();

  const actions = [
    {
      id: 'deposit',
      label: 'Recharge',
      icon: ArrowDownLeft,
      color: 'from-blue-600/30 to-indigo-600/30 border-blue-500/40 text-blue-400',
      glow: 'shadow-blue-500/20',
      onClick: () => openModal('deposit'),
    },
    {
      id: 'withdraw',
      label: 'Withdraw',
      icon: ArrowUpRight,
      color: 'from-cyan-600/30 to-blue-600/30 border-cyan-500/40 text-cyan-400',
      glow: 'shadow-cyan-500/20',
      onClick: () => openModal('withdraw'),
    },
    {
      id: 'team',
      label: 'Team',
      icon: Users,
      color: 'from-purple-600/30 to-pink-600/30 border-purple-500/40 text-purple-400',
      glow: 'shadow-purple-500/20',
      onClick: () => openModal('team'),
    },
    {
      id: 'channel',
      label: 'Channel',
      icon: Send,
      color: 'from-sky-600/30 to-blue-600/30 border-sky-500/40 text-sky-400',
      glow: 'shadow-sky-500/20',
      onClick: () => openModal('channel'),
    },
  ];

  return (
    <div className="grid grid-cols-4 gap-2.5 my-3">
      {actions.map((act) => {
        const Icon = act.icon;
        return (
          <button
            key={act.id}
            onClick={act.onClick}
            className="flex flex-col items-center justify-center p-2 rounded-2xl bg-[#101726]/80 hover:bg-[#162035] border border-slate-800/80 hover:border-slate-700 transition-all duration-200 active:scale-95 group shadow-md"
          >
            {/* Circular Glass Icon Button */}
            <div
              className={`w-13 h-13 rounded-full bg-gradient-to-br ${act.color} border flex items-center justify-center mb-2 shadow-inner group-hover:scale-105 transition-transform`}
            >
              <Icon size={22} strokeWidth={2.2} />
            </div>

            <span className="text-[12px] font-semibold text-slate-200 tracking-tight group-hover:text-white">
              {act.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
