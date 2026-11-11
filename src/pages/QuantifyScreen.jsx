import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { sounds } from '../utils/audio';
import Swal from 'sweetalert2';

export const QuantifyScreen = () => {
  const { quantifyData, executeQuantify, finances, openModal } = useApp();
  const [isQuantifying, setIsQuantifying] = useState(false);
  const [quantifyProgress, setQuantifyProgress] = useState(0);
  const [statusText, setStatusText] = useState('Start quantifying');
  const [countdownText, setCountdownText] = useState('');

  const hasDeposited = (finances.availableCapital >= 700) || (finances.totalDeposit >= 700);
  const cooldownPeriod = 24 * 60 * 60 * 1000; // 24 hours
  const isCooldown = Boolean(
    quantifyData.lastClaimTimestamp &&
    Date.now() - quantifyData.lastClaimTimestamp < cooldownPeriod
  );

  // Live countdown timer for 24h limit
  useEffect(() => {
    const updateCountdown = () => {
      if (!quantifyData.lastClaimTimestamp) {
        setCountdownText('');
        return;
      }
      const elapsed = Date.now() - quantifyData.lastClaimTimestamp;
      const remaining = cooldownPeriod - elapsed;

      if (remaining > 0) {
        const hours = Math.floor(remaining / (1000 * 60 * 60));
        const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((remaining % (1000 * 60)) / 1000);
        setCountdownText(
          `${hours.toString().padStart(2, '0')}:${minutes
            .toString()
            .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
        );
      } else {
        setCountdownText('');
      }
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [quantifyData.lastClaimTimestamp, cooldownPeriod]);

  const handleStartQuantify = () => {
    if (isQuantifying) return;

    // Check if deposit requirement is met
    if (!hasDeposited) {
      sounds.playClick();
      Swal.fire({
        icon: 'warning',
        title: 'Recharge Required to Earn',
        html: `
          <div style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
            AI Quantitative Robot se <strong style="color: #00df82;">Daily 6% Profit</strong> earn karne ke liye minimum <strong>₹700</strong> recharge zaroori hai.<br/><br/>
            <span style="color: #38bdf8;">Apne account me funds recharge karein aur automated daily 6% earnings shuru karein!</span>
          </div>
        `,
        background: '#0d1527',
        color: '#fff',
        showCancelButton: true,
        confirmButtonColor: '#10b981',
        cancelButtonColor: '#334155',
        confirmButtonText: '⚡ Recharge Now (Min ₹700)',
        cancelButtonText: 'Cancel',
      }).then((res) => {
        if (res.isConfirmed) {
          openModal('deposit');
        }
      });
      return;
    }

    if (isCooldown && countdownText) {
      sounds.playClick();
      Swal.fire({
        icon: 'info',
        title: 'Daily Limit Reached',
        html: `
          <div style="color: #cbd5e1; font-size: 13.5px;">
            AI Quantitative Arbitrage can be claimed <strong>once every 24 hours</strong>.<br/>
            Next claim ready in: <strong style="color: #38bdf8; font-size: 18px; display: block; margin-top: 8px;">${countdownText}</strong>
          </div>
        `,
        background: '#0d1527',
        color: '#fff',
        confirmButtonColor: '#38bdf8',
        confirmButtonText: 'Understood',
      });
      return;
    }

    sounds.playClick();
    setIsQuantifying(true);
    setQuantifyProgress(0);
    setStatusText('AI scanning market depth...');

    let current = 0;
    const interval = setInterval(() => {
      current += 10;
      setQuantifyProgress(current);

      if (current === 30) {
        setStatusText('Analyzing Binance & OKX spreads...');
      } else if (current === 60) {
        setStatusText('Executing high-frequency arbitrage...');
      } else if (current === 90) {
        setStatusText('Settling 6% daily profits to vault...');
      } else if (current >= 100) {
        clearInterval(interval);
        const result = executeQuantify();
        setIsQuantifying(false);
        setStatusText('Start quantifying');

        if (result && result.success) {
          Swal.fire({
            icon: 'success',
            title: 'Quantifying Completed!',
            html: `<div style="color: #cbd5e1; font-size: 14px;">Daily AI Quantitative yield settled:<br/><strong style="color: #00df82; font-size: 22px;">+₹${result.profit.toFixed(2)}</strong><br/><small style="color: #94a3b8;">Next claim available in 24 hours</small></div>`,
            background: '#0d1527',
            color: '#fff',
            confirmButtonColor: '#10b981',
            confirmButtonText: 'Collect Profit',
          });
        }
      }
    }, 350);
  };

  const displayBalance = (finances.availableCapital ?? 0).toFixed(2);
  const displayTotalRevenue = (quantifyData.totalRevenue ?? 0).toFixed(2);
  const displayTodayEarnings = (quantifyData.todayEarnings ?? 0).toFixed(2);

  return (
    <div className="w-100 min-vh-100 pb-24 text-white position-relative" style={{ backgroundColor: '#070c18' }}>
      {/* Top Header */}
      <div className="row mx-0 py-3 align-items-center bg-gradient-black">
        <div className="col-12 text-center">
          <p className="fw-bold m-0 text-uppercase tracking-wider fs-6 text-white">
            AI QUANTITATIVE ROBOT
          </p>
        </div>
      </div>

      <div className="px-3 pt-4">
        {/* Glowing Bitcoin Center Orb with Swirling Orbital Rings */}
        <div className="d-flex justify-content-center align-items-center position-relative my-4" style={{ height: '240px' }}>
          {/* Layer 1: Outer Rotating Arcs */}
          <div
            className={`position-absolute ${isQuantifying ? 'spin-fast' : 'spin-slow'}`}
            style={{ width: '220px', height: '220px', pointerEvents: 'none' }}
          >
            <svg width="220" height="220" viewBox="0 0 220 220" fill="none">
              <path
                d="M110 15 A95 95 0 0 1 205 110"
                stroke="#38bdf8"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.85"
                filter="drop-shadow(0 0 8px #38bdf8)"
              />
              <path
                d="M110 205 A95 95 0 0 1 15 110"
                stroke="#10b981"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.85"
                filter="drop-shadow(0 0 8px #10b981)"
              />
            </svg>
          </div>

          {/* Layer 2: Mid Reverse Rotating Swirls */}
          <div
            className={`position-absolute ${isQuantifying ? 'spin-reverse-fast' : 'spin-reverse-slow'}`}
            style={{ width: '180px', height: '180px', pointerEvents: 'none' }}
          >
            <svg width="180" height="180" viewBox="0 0 180 180" fill="none">
              <path
                d="M90 20 C130 20 160 50 160 90 C160 110 140 130 90 90"
                stroke="#00df82"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.75"
              />
              <path
                d="M90 160 C50 160 20 130 20 90 C20 70 40 50 90 90"
                stroke="#38bdf8"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.75"
              />
              <circle cx="160" cy="90" r="3.5" fill="#38bdf8" filter="drop-shadow(0 0 6px #38bdf8)" />
              <circle cx="20" cy="90" r="3.5" fill="#10b981" filter="drop-shadow(0 0 6px #10b981)" />
            </svg>
          </div>

          {/* Layer 3: Inner Orbital Rings */}
          <div
            className={`position-absolute ${isQuantifying ? 'spin-fast' : 'spin-slow'}`}
            style={{ width: '140px', height: '140px', pointerEvents: 'none' }}
          >
            <svg width="140" height="140" viewBox="0 0 140 140" fill="none">
              <circle
                cx="70"
                cy="70"
                r="64"
                stroke="rgba(56, 189, 248, 0.35)"
                strokeWidth="1.5"
                strokeDasharray="8 12"
              />
            </svg>
          </div>

          {/* Center Glowing Bitcoin Badge */}
          <div
            className="rounded-circle d-flex align-items-center justify-content-center shadow-lg position-relative pulse-glow-coin cursor-pointer"
            onClick={handleStartQuantify}
            style={{
              width: '92px',
              height: '92px',
              background: 'radial-gradient(circle, #e0f2fe 0%, #38bdf8 45%, #059669 100%)',
              border: '3px solid rgba(255, 255, 255, 0.85)',
              zIndex: 5,
            }}
          >
            <span
              style={{
                fontSize: '44px',
                fontWeight: '900',
                color: '#042f2e',
                lineHeight: 1,
                fontFamily: 'sans-serif',
                textShadow: '0 1px 2px rgba(255,255,255,0.6)',
              }}
            >
              ₿
            </span>
          </div>
        </div>

        {/* Start Quantifying Button (With 24-hour limit state) */}
        <div className="mt-2 mb-4">
          <button
            onClick={handleStartQuantify}
            disabled={isQuantifying}
            className="btn w-100 py-3 fw-bold rounded-pill text-white shadow-lg d-flex flex-column align-items-center justify-content-center position-relative overflow-hidden"
            style={{
              background: isQuantifying
                ? 'linear-gradient(90deg, #0284c7 0%, #059669 100%)'
                : isCooldown && countdownText
                ? 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)'
                : 'linear-gradient(180deg, #38455e 0%, #202b3d 100%)',
              border: isCooldown && countdownText
                ? '1px solid rgba(56, 189, 248, 0.3)'
                : '1px solid rgba(255, 255, 255, 0.15)',
              fontSize: '15px',
              letterSpacing: '0.5px',
              transition: 'all 0.3s ease',
            }}
          >
            {isQuantifying && (
              <div
                className="position-absolute top-0 start-0 h-100"
                style={{
                  width: `${quantifyProgress}%`,
                  background: 'linear-gradient(90deg, rgba(56, 189, 248, 0.3), rgba(16, 185, 129, 0.4))',
                  transition: 'width 0.3s ease',
                  zIndex: 1,
                }}
              />
            )}
            <div className="position-relative d-flex align-items-center gap-2" style={{ zIndex: 2 }}>
              {isQuantifying && <div className="spinner-border spinner-border-sm text-light" role="status"></div>}
              {isQuantifying ? (
                <span>{statusText}</span>
              ) : isCooldown && countdownText ? (
                <div className="d-flex align-items-center gap-2">
                  <i className="fa-regular fa-clock text-info"></i>
                  <span>Claimed (Next in {countdownText})</span>
                </div>
              ) : (
                <span>Start quantifying</span>
              )}
            </div>
          </button>
        </div>

        {/* Quantitative Data Section Heading */}
        <div className="mb-2.5">
          <h6
            className="fw-bold mb-0"
            style={{
              color: '#94a3b8',
              fontSize: '14px',
              letterSpacing: '0.3px',
            }}
          >
            Quantitative data
          </h6>
        </div>

        {/* 4 Quantitative Data Metric Cards Grid matching screenshot */}
        <div className="row g-2.5">
          {/* Card 1: Total Revenue */}
          <div className="col-6">
            <div
              className="p-3.5 rounded-3 d-flex flex-column justify-content-between shadow-sm"
              style={{
                background: '#0d1527',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                minHeight: '95px',
              }}
            >
              <div
                className="fw-black"
                style={{
                  color: '#38bdf8',
                  fontSize: '22px',
                  lineHeight: '1.2',
                  fontFamily: 'monospace',
                }}
              >
                {displayTotalRevenue}
              </div>
              <div className="d-flex align-items-center gap-1.5 mt-2" style={{ color: '#94a3b8', fontSize: '11px' }}>
                <i className="fa-solid fa-folder-closed" style={{ fontSize: '11px', opacity: 0.7 }}></i>
                <span>Total revenue</span>
              </div>
            </div>
          </div>

          {/* Card 2: Trading Profit */}
          <div className="col-6">
            <div
              className="p-3.5 rounded-3 d-flex flex-column justify-content-between shadow-sm"
              style={{
                background: '#0d1527',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                minHeight: '95px',
              }}
            >
              <div
                className="fw-black"
                style={{
                  color: '#38bdf8',
                  fontSize: '22px',
                  lineHeight: '1.2',
                  fontFamily: 'monospace',
                }}
              >
                {quantifyData.tradingProfitRate}%
              </div>
              <div className="d-flex align-items-center gap-1.5 mt-2" style={{ color: '#94a3b8', fontSize: '11px' }}>
                <i className="fa-solid fa-chart-line" style={{ fontSize: '11px', opacity: 0.7 }}></i>
                <span>Trading Profit</span>
              </div>
            </div>
          </div>

          {/* Card 3: Balance */}
          <div className="col-6">
            <div
              className="p-3.5 rounded-3 d-flex flex-column justify-content-between shadow-sm"
              style={{
                background: '#0d1527',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                minHeight: '95px',
              }}
            >
              <div
                className="fw-black"
                style={{
                  color: '#38bdf8',
                  fontSize: '22px',
                  lineHeight: '1.2',
                  fontFamily: 'monospace',
                }}
              >
                {displayBalance}
              </div>
              <div className="d-flex align-items-center gap-1.5 mt-2" style={{ color: '#94a3b8', fontSize: '11px' }}>
                <i className="fa-solid fa-coins" style={{ fontSize: '11px', opacity: 0.7 }}></i>
                <span>Balance</span>
              </div>
            </div>
          </div>

          {/* Card 4: Today's Earnings */}
          <div className="col-6">
            <div
              className="p-3.5 rounded-3 d-flex flex-column justify-content-between shadow-sm"
              style={{
                background: '#0d1527',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                minHeight: '95px',
              }}
            >
              <div
                className="fw-black"
                style={{
                  color: '#38bdf8',
                  fontSize: '22px',
                  lineHeight: '1.2',
                  fontFamily: 'monospace',
                }}
              >
                {displayTodayEarnings}
              </div>
              <div className="d-flex align-items-center gap-1.5 mt-2" style={{ color: '#94a3b8', fontSize: '11px' }}>
                <i className="fa-solid fa-circle-plus" style={{ fontSize: '11px', opacity: 0.7 }}></i>
                <span>Today's earnings</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
