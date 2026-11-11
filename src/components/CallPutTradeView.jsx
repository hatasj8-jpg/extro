import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import Swal from 'sweetalert2';
import { sounds } from '../utils/audio';

export const CallPutTradeView = () => {
  const {
    selectedAsset,
    setActiveView,
    setActiveTab,
    placeTrade,
    isDemoMode,
    finances,
  } = useApp();

  const [isProcessing, setIsProcessing] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [currentBid, setCurrentBid] = useState('');
  const widgetContainerRef = useRef(null);

  const symbol = selectedAsset?.symbol || 'BTCUSDT';
  const pairName = selectedAsset?.name || 'BTC/USDT';

  // Embed the real TradingView Advanced Chart Widget
  useEffect(() => {
    if (!widgetContainerRef.current) return;
    widgetContainerRef.current.innerHTML = `
      <div class="tradingview-widget-container__widget h-100 w-100"></div>
    `;

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.async = true;
    script.innerHTML = JSON.stringify({
      allow_symbol_change: false,
      calendar: false,
      details: false,
      hide_side_toolbar: true,
      hide_top_toolbar: false,
      hide_legend: false,
      hide_volume: true,
      hotlist: false,
      interval: "15",
      locale: "en",
      save_image: false,
      style: "1",
      symbol: symbol,
      theme: "dark",
      timezone: "Asia/Kolkata",
      backgroundColor: "#070f0d",
      gridColor: "rgba(16, 185, 129, 0.04)",
      watchlist: [],
      withdateranges: true,
      compareSymbols: [],
      studies: [],
      autosize: true
    });

    widgetContainerRef.current.appendChild(script);
  }, [symbol]);

  // Handle Bid Click (Call / Put)
  const handleBid = (bidType) => {
    sounds.playClick();
    setCurrentBid(bidType);

    const amount = 500;
    const currentBalance = isDemoMode ? finances.demoBalance : finances.availableCapital;

    if (amount > currentBalance) {
      Swal.fire({
        icon: 'error',
        title: 'Order Rejected',
        text: 'Insufficient available funds. Please recharge capital into your vault.',
        background: 'var(--surface-card)',
        color: 'var(--text-primary)',
        confirmButtonColor: 'var(--emerald-primary)',
      });
      return;
    }

    placeTrade({
      asset: selectedAsset,
      direction: bidType,
      amount: amount,
      durationSeconds: 60,
    });

    setIsProcessing(true);
    setCountdown(60);
  };

  // Countdown timer for settlement
  useEffect(() => {
    if (!isProcessing) return;

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsProcessing(false);
          setActiveView('main');
          setActiveTab('wallet');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isProcessing, setActiveTab, setActiveView]);

  return (
    <div className="container-fluid px-0 min-vh-100 position-relative pb-5 w-100">
      <input
        type="hidden"
        name="csrfmiddlewaretoken"
        value="e3rULfDrezNLeMBLHbGWG8zgd03rYD7qe9yOV5nEpVDyl9PPzPl2lREtfWQZogp9"
      />

      {/* Processing Position Modal */}
      {isProcessing && (
        <div
          className="modal d-block"
          id="loader-modal"
          tabIndex="-1"
          role="dialog"
          style={{
            background: 'rgba(2, 12, 10, 0.85)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            zIndex: 9999,
          }}
        >
          <div className="modal-dialog modal-dialog-centered m-auto" role="document" style={{ maxWidth: '360px' }}>
            <div className="modal-content border-0 bg-transparent text-center">
              <div
                className="modal-body p-5 rounded-4 bg-gradient shadow"
                style={{
                  background: '#0d1624',
                  border: '1px solid rgba(16, 185, 129, 0.2)',
                }}
              >
                <div
                  className="spinner-border text-success mb-3"
                  role="status"
                  style={{ width: '3rem', height: '3rem' }}
                ></div>
                <p className="text-muted small text-uppercase tracking-wider mb-1">
                  Processing Position ({currentBid})
                </p>
                <p className="mb-3" style={{ color: 'var(--text-primary)', fontWeight: '500' }}>
                  Please wait for system settlement...
                </p>
                <p id="count-down" className="display-4 fw-bold text-gradient m-0">
                  {countdown}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Header */}
      <div className="row mx-0 py-3 align-items-center bg-gradient-black">
        <div className="col-2 text-center">
          <a
            href="javascript:void(0);"
            onClick={() => {
              sounds.playClick();
              setActiveView('main');
            }}
            className="text-decoration-none"
          >
            <i className="fa-solid fa-arrow-left fs-5" style={{ color: 'var(--emerald-primary)' }}></i>
          </a>
        </div>
        <div className="col-10">
          <p className="fw-bold m-0 text-uppercase tracking-wider fs-6 text-white">
            {pairName} <span style={{ color: '#94a3b8', fontWeight: '700', marginLeft: '4px' }}>MARGIN</span>
          </p>
        </div>
      </div>

      {/* TradingView Widget Container */}
      <div className="px-2 mt-2" style={{ height: 'calc(100vh - 150px)', width: '100%' }}>
        <div
          ref={widgetContainerRef}
          className="tradingview-widget-container h-100 rounded-3 overflow-hidden shadow"
          style={{ border: 'var(--border-subtle)' }}
        >
          <div className="tradingview-widget-container__widget h-100 w-100"></div>
        </div>
      </div>

      {/* Bottom Fixed Action Bar */}
      <div
        className="position-fixed bottom-0 p-3 bg-gradient-black z-3"
        style={{
          width: '100%',
          maxWidth: '440px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1000,
        }}
      >
        <div className="row g-3">
          <div className="col-6 d-grid">
            <button
              onClick={() => handleBid('Call')}
              className="btn bid bg-gradient-call-gray text-white py-2.5 shadow fw-bold d-flex align-items-center justify-content-center gap-2"
              role="button"
              value="Call"
              style={{ fontSize: '15px', borderRadius: '10px' }}
            >
              <i className="fa-solid fa-arrow-trend-up"></i>
              <span>Call</span>
            </button>
          </div>
          <div className="col-6 d-grid">
            <button
              onClick={() => handleBid('Put')}
              className="btn bid bg-gradient-danger text-white py-2.5 shadow fw-bold d-flex align-items-center justify-content-center gap-2"
              role="button"
              value="Put"
              style={{ fontSize: '15px', borderRadius: '10px' }}
            >
              <i className="fa-solid fa-arrow-trend-down"></i>
              <span>Put</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
