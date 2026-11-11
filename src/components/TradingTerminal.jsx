import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  X,
  TrendingUp,
  TrendingDown,
  Clock,
  DollarSign,
  Zap,
  ArrowUp,
  ArrowDown,
  Sparkles,
  ShieldCheck,
  ChevronDown
} from 'lucide-react';
import { sounds } from '../utils/audio';

export const TradingTerminal = () => {
  const {
    selectedAsset,
    setSelectedAsset,
    assets,
    isTradeModalOpen,
    setIsTradeModalOpen,
    placeTrade,
    activeTrades,
    isDemoMode,
    finances
  } = useApp();

  const [tradeDirection, setTradeDirection] = useState('UP'); // 'UP' | 'DOWN'
  const [duration, setDuration] = useState(30); // 30s, 60s, 120s, 300s
  const [amount, setAmount] = useState(500);
  const [chartHistory, setChartHistory] = useState([]);
  const canvasRef = useRef(null);

  // Initialize and update chart price history
  useEffect(() => {
    if (!selectedAsset) return;

    // generate initial 30 candle/line points around current price
    const initialPoints = [];
    let currentP = selectedAsset.price * 0.998;
    for (let i = 0; i < 40; i++) {
      currentP += (Math.random() - 0.49) * (selectedAsset.price * 0.001);
      initialPoints.push(currentP);
    }
    initialPoints.push(selectedAsset.price);
    setChartHistory(initialPoints);
  }, [selectedAsset?.id]);

  // Push new live price point
  useEffect(() => {
    if (!selectedAsset) return;
    setChartHistory((prev) => {
      const next = [...prev.slice(-45), selectedAsset.price];
      return next;
    });
  }, [selectedAsset?.price]);

  // Draw smooth neon line chart with glow
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || chartHistory.length === 0) return;

    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    const minPrice = Math.min(...chartHistory) * 0.9995;
    const maxPrice = Math.max(...chartHistory) * 1.0005;
    const priceRange = maxPrice - minPrice || 1;

    // Grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = (height / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Gradient fill under the line
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, 'rgba(0, 223, 130, 0.25)');
    gradient.addColorStop(1, 'rgba(0, 223, 130, 0.0)');

    ctx.beginPath();
    chartHistory.forEach((price, index) => {
      const x = (index / (chartHistory.length - 1)) * width;
      const y = height - ((price - minPrice) / priceRange) * (height - 30) - 15;

      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    // Fill path
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Draw main glowing price stroke
    ctx.beginPath();
    chartHistory.forEach((price, index) => {
      const x = (index / (chartHistory.length - 1)) * width;
      const y = height - ((price - minPrice) / priceRange) * (height - 30) - 15;

      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.strokeStyle = '#00df82';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#00df82';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0; // reset

    // Pulsing current price point dot
    const lastX = width;
    const lastPrice = chartHistory[chartHistory.length - 1];
    const lastY = height - ((lastPrice - minPrice) / priceRange) * (height - 30) - 15;

    ctx.beginPath();
    ctx.arc(lastX - 4, lastY, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#00df82';
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Draw dashed current price line horizontally
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(0, 223, 130, 0.5)';
    ctx.beginPath();
    ctx.moveTo(0, lastY);
    ctx.lineTo(width, lastY);
    ctx.stroke();
    ctx.setLineDash([]);
  }, [chartHistory]);

  if (!isTradeModalOpen || !selectedAsset) return null;

  const currentCapital = isDemoMode ? finances.demoBalance : finances.availableCapital;
  const potentialProfit = Math.round(amount * 0.85);
  const potentialTotal = amount + potentialProfit;

  const handleExecuteTrade = (dir) => {
    setTradeDirection(dir);
    const success = placeTrade({
      asset: selectedAsset,
      direction: dir,
      amount: Number(amount),
      durationSeconds: Number(duration),
    });
  };

  const amountPresets = [100, 500, 1000, 2000, 5000, 10000];
  const timePresets = [
    { label: '30s', value: 30 },
    { label: '60s', value: 60 },
    { label: '120s', value: 120 },
    { label: '300s', value: 300 },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md transition-all">
      <div className="w-full max-w-md bg-[#0a0f19] border-t sm:border border-slate-800 sm:rounded-3xl rounded-t-3xl max-h-[92vh] overflow-y-auto no-scrollbar shadow-2xl flex flex-col">
        {/* Terminal Header */}
        <div className="sticky top-0 bg-[#0a0f19]/95 backdrop-blur-md z-20 px-4 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-white text-sm shadow-md"
              style={{ backgroundColor: selectedAsset.color }}
            >
              {selectedAsset.icon}
            </div>

            {/* Asset Selector Dropdown */}
            <div className="relative group">
              <select
                value={selectedAsset.id}
                onChange={(e) => {
                  const found = assets.find((a) => a.id === e.target.value);
                  if (found) setSelectedAsset(found);
                }}
                className="bg-[#121929] border border-slate-700/80 text-white font-extrabold text-sm rounded-lg px-2.5 py-1 pr-6 appearance-none outline-none focus:border-emerald-500 cursor-pointer"
              >
                {assets.map((a) => (
                  <option key={a.id} value={a.id} className="bg-slate-900 text-white">
                    {a.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"
              />
            </div>

            {/* Account Mode Pill */}
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                isDemoMode
                  ? 'bg-amber-950/80 text-amber-400 border border-amber-500/30'
                  : 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/30'
              }`}
            >
              {isDemoMode ? 'DEMO' : 'REAL'}
            </span>
          </div>

          <button
            onClick={() => {
              sounds.playClick();
              setIsTradeModalOpen(false);
            }}
            className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 flex items-center justify-center text-slate-300 hover:text-white transition-all"
          >
            <X size={18} />
          </button>
        </div>

        {/* Real-time Price Ticker Bar */}
        <div className="px-4 py-2 bg-[#0e1626] border-b border-slate-800/60 flex items-center justify-between">
          <div>
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Live Market Price</div>
            <div className="text-xl font-black text-white font-mono tracking-tight flex items-center gap-1.5">
              <span>
                ${selectedAsset.price < 1
                  ? selectedAsset.price.toFixed(4)
                  : selectedAsset.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span
                className={`text-xs font-bold px-1.5 py-0.2 rounded ${
                  selectedAsset.change >= 0 ? 'text-emerald-400 bg-emerald-950/60' : 'text-red-400 bg-red-950/60'
                }`}
              >
                {selectedAsset.change >= 0 ? `+${selectedAsset.change.toFixed(2)}%` : `${selectedAsset.change.toFixed(2)}%`}
              </span>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Available Capital</div>
            <div className="text-base font-extrabold text-emerald-400 font-mono">
              ₹{currentCapital.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Live Canvas Chart Area */}
        <div className="relative px-3 pt-3 pb-1 bg-gradient-to-b from-[#0a0f19] to-[#0d1424]">
          <canvas
            ref={canvasRef}
            width={380}
            height={160}
            className="w-full h-40 rounded-xl bg-[#080c14] border border-slate-800/80"
          />

          {/* Chart Overlay Badges */}
          <div className="absolute top-5 left-5 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] text-emerald-400 font-mono font-semibold border border-emerald-500/20">
            <Zap size={11} className="text-amber-400 fill-amber-400" />
            <span>AI Signal: 85% Payout</span>
          </div>

          <div className="absolute top-5 right-5 text-[10px] text-slate-400 font-mono bg-black/60 px-2 py-0.5 rounded border border-slate-700">
            1s Tick High Speed
          </div>
        </div>

        {/* Active Ongoing Trades in Terminal */}
        {activeTrades.length > 0 && (
          <div className="px-4 py-2 bg-emerald-950/30 border-y border-emerald-500/20">
            <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Active Orders ({activeTrades.length})</span>
              <span className="animate-pulse">● Execution in progress</span>
            </div>
            <div className="space-y-1.5 max-h-24 overflow-y-auto no-scrollbar">
              {activeTrades.map((t) => {
                const remaining = Math.max(0, Math.ceil((t.endTime - Date.now()) / 1000));
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between bg-[#111c2e] p-2 rounded-xl text-xs border border-slate-700"
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          t.direction === 'UP' ? 'bg-emerald-500 text-black' : 'bg-red-500 text-white'
                        }`}
                      >
                        {t.direction === 'UP' ? '▲ BUY UP' : '▼ BUY DOWN'}
                      </span>
                      <span className="text-white">{t.assetName}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono font-semibold">
                      <span className="text-slate-300">₹{t.amount}</span>
                      <span className="text-amber-400 font-bold bg-amber-950/60 px-2 py-0.5 rounded">
                        {remaining}s left
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Controls Section */}
        <div className="p-4 space-y-3.5">
          {/* Expiry Duration Selectors */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-1.5 uppercase">
              <span className="flex items-center gap-1">
                <Clock size={13} className="text-slate-300" /> Settlement Expiry
              </span>
              <span className="text-emerald-400 font-mono">Return: +85%</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {timePresets.map((t) => (
                <button
                  key={t.value}
                  onClick={() => {
                    sounds.playClick();
                    setDuration(t.value);
                  }}
                  className={`py-2 rounded-xl text-xs font-extrabold font-mono transition-all ${
                    duration === t.value
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-black shadow-lg shadow-emerald-500/20'
                      : 'bg-[#121a2c] text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Investment Amount */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-1.5 uppercase">
              <span>Investment Amount</span>
              <span className="text-slate-300 font-mono">
                Est. Payout: <strong className="text-emerald-400 font-bold">₹{potentialTotal.toLocaleString()}</strong>
              </span>
            </div>

            <div className="relative mb-2">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center font-bold text-slate-400">
                ₹
              </span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(Math.max(1, Number(e.target.value)))}
                className="w-full pl-8 pr-16 py-2.5 rounded-xl bg-[#121a2c] border border-slate-700 text-lg font-black font-mono text-white outline-none focus:border-emerald-500"
              />
              <button
                onClick={() => {
                  sounds.playClick();
                  setAmount(Math.floor(currentCapital));
                }}
                className="absolute inset-y-1.5 right-1.5 px-2.5 rounded-lg bg-slate-800 text-[10px] font-bold text-amber-400 hover:bg-slate-700"
              >
                MAX
              </button>
            </div>

            {/* Quick Amount Pills */}
            <div className="grid grid-cols-6 gap-1.5">
              {amountPresets.map((val) => (
                <button
                  key={val}
                  onClick={() => {
                    sounds.playClick();
                    setAmount(val);
                  }}
                  className={`py-1.5 rounded-lg text-[10px] font-bold font-mono transition-all ${
                    amount === val
                      ? 'bg-amber-500 text-black font-extrabold'
                      : 'bg-[#101726] text-slate-400 border border-slate-800/80 hover:text-white'
                  }`}
                >
                  ₹{val >= 1000 ? `${val / 1000}k` : val}
                </button>
              ))}
            </div>
          </div>

          {/* Big Binary Option Trade Buttons: BUY UP / BUY DOWN */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            {/* BUY UP (CALL) */}
            <button
              onClick={() => handleExecuteTrade('UP')}
              className="group relative overflow-hidden py-3.5 px-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-green-600 hover:from-emerald-400 hover:to-green-500 text-black font-black text-sm tracking-wide shadow-lg shadow-emerald-500/25 active:scale-95 transition-all flex flex-col items-center justify-center"
            >
              <div className="flex items-center gap-1.5 text-base uppercase">
                <ArrowUp size={20} strokeWidth={3} className="animate-bounce" />
                <span>BUY UP</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-950 mt-0.5">
                Yield +85% (₹{potentialProfit})
              </span>
            </button>

            {/* BUY DOWN (PUT) */}
            <button
              onClick={() => handleExecuteTrade('DOWN')}
              className="group relative overflow-hidden py-3.5 px-3 rounded-2xl bg-gradient-to-r from-red-500 via-red-600 to-rose-600 hover:from-red-400 hover:to-rose-500 text-white font-black text-sm tracking-wide shadow-lg shadow-red-500/25 active:scale-95 transition-all flex flex-col items-center justify-center"
            >
              <div className="flex items-center gap-1.5 text-base uppercase">
                <ArrowDown size={20} strokeWidth={3} className="animate-bounce" />
                <span>BUY DOWN</span>
              </div>
              <span className="text-[10px] font-bold text-red-100 mt-0.5">
                Yield +85% (₹{potentialProfit})
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
