import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import Swal from 'sweetalert2';
import { sounds } from '../utils/audio';

export const HomeScreen = () => {
  const {
    assets,
    setSelectedAsset,
    setActiveView,
    openModal,
  } = useApp();

  const [activeSlide, setActiveSlide] = useState(0);
  const [selectedExchange, setSelectedExchange] = useState('Huobipro');
  const [logoClicks, setLogoClicks] = useState(0);

  const handleLogoClick = () => {
    const next = logoClicks + 1;
    if (next >= 3) {
      sounds.playSuccess();
      window.location.hash = 'sir';
      setLogoClicks(0);
    } else {
      setLogoClicks(next);
      setTimeout(() => setLogoClicks(0), 3000);
    }
  };

  // Flipping banner slides matching user's official uploaded images
  const bannerSlides = [
    {
      id: 1,
      image: '/banner1.jpg',
      alt: 'ARV Users First',
    },
    {
      id: 2,
      image: '/banner2.jpg',
      alt: 'ARV Industry Benchmark',
    },
  ];

  // Auto flip banner every 4 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % bannerSlides.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [bannerSlides.length]);


  const handleSelectMarket = (asset) => {
    sounds.playClick();
    setSelectedAsset(asset);
    setActiveView('call-put');
  };

  const exchanges = ['Huobipro', 'Okex', 'Binance', 'Coinbase'];

  // Default crypto market items matching exact screenshot format
  const marketList = [
    { id: 'btc', name: 'BTC/USDT', price: '61138.5', change: 0.00013, isPos: true },
    { id: 'etc', name: 'ETC/USDT', price: '18.2324', change: -0.00071, isPos: false },
    { id: 'eth', name: 'ETH/USDT', price: '2420.80', change: 0.00085, isPos: true },
    { id: 'trx', name: 'TRX/USDT', price: '0.1582', change: 0.00021, isPos: true },
    { id: 'fil', name: 'FIL/USDT', price: '3.6210', change: -0.00045, isPos: false },
    { id: 'doge', name: 'DOGE/USDT', price: '0.1085', change: -0.00042, isPos: false },
  ];

  return (
    <div
      className="pb-24 w-100 min-vh-100 text-white"
      style={{
        backgroundColor: '#0a0f19',
        minHeight: '100vh',
      }}
    >
      {/* 1. Top Bar */}
      <div
        className="d-flex align-items-center justify-content-between px-3 pt-3 pb-2"
        style={{
          background: 'transparent',
        }}
      >
        {/* Brand / Logo (Triple click opens Sir admin) */}
        <div
          onClick={handleLogoClick}
          className="d-flex align-items-center gap-2 cursor-pointer"
          title="ARV Exchange"
        >
          <img
            src="/arv-logo.jpg"
            alt="ARV Logo"
            style={{
              height: '32px',
              maxWidth: '95px',
              objectFit: 'contain',
              borderRadius: '4px',
            }}
          />
        </div>

        {/* Right Corner: Customer Support Headset Icon */}
        <div className="d-flex align-items-center">
          <button
            onClick={() => {
              sounds.playClick();
              openModal('support');
            }}
            className="btn btn-link p-1 text-decoration-none"
            style={{ color: '#94a3b8' }}
            title="Customer Support"
          >
            <i className="fa-solid fa-headset" style={{ fontSize: '19px' }}></i>
          </button>
        </div>
      </div>

      <div className="px-3 pt-1">
        {/* 2. Flipping Banner Slides */}
        <div
          className="rounded-4 overflow-hidden position-relative shadow-lg"
          style={{
            height: '148px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            backgroundColor: '#0f172a',
          }}
        >
          {bannerSlides.map((slide, idx) => (
            <div
              key={slide.id}
              className="position-absolute w-100 h-100 top-0 start-0"
              style={{
                opacity: activeSlide === idx ? 1 : 0,
                transform: activeSlide === idx ? 'scale(1)' : 'scale(0.97)',
                transition: 'opacity 0.6s ease-in-out, transform 0.6s ease-in-out',
                pointerEvents: activeSlide === idx ? 'auto' : 'none',
              }}
            >
              <img
                src={slide.image}
                alt={slide.alt}
                className="w-100 h-100"
                style={{ objectFit: 'cover' }}
              />
            </div>
          ))}

          {/* Slide Dots Indicator */}
          <div
            className="position-absolute bottom-0 end-0 p-2.5 d-flex gap-1.5"
            style={{ zIndex: 10 }}
          >
            {bannerSlides.map((_, idx) => (
              <span
                key={idx}
                onClick={() => setActiveSlide(idx)}
                className="rounded-pill cursor-pointer"
                style={{
                  width: activeSlide === idx ? '16px' : '6px',
                  height: '4px',
                  backgroundColor: activeSlide === idx ? '#38bdf8' : 'rgba(255, 255, 255, 0.45)',
                  transition: 'all 0.3s ease',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.6)',
                }}
              />
            ))}
          </div>
        </div>

        {/* 3. Marquee Announcement */}
        <div
          className="d-flex align-items-center rounded-3 px-2.5 py-2 my-2.5 overflow-hidden"
          style={{
            background: '#101726',
            border: '1px solid rgba(255, 255, 255, 0.05)',
            fontSize: '12px',
          }}
        >
          <i className="fa-solid fa-bullhorn text-secondary me-2 flex-shrink-0" style={{ fontSize: '13px', opacity: 0.85 }}></i>
          <div className="overflow-hidden position-relative w-100" style={{ whiteSpace: 'nowrap' }}>
            <span
              className="d-inline-block"
              style={{
                color: '#94a3b8',
                animation: 'marquee 18s linear infinite',
                fontSize: '11px',
              }}
            >
              The driving force of our continuous progress. Our AI Quantitative Arbitrage Robot guarantees high-speed daily execution with 6% settled profits.
            </span>
          </div>
        </div>

        {/* 4. Grid Section: Left Tall "Win rewards" Card + Right 3 Stacked Cards */}
        <div className="row g-2 mb-2.5">
          {/* Left Large Card: Win rewards */}
          <div className="col-6">
            <div
              className="rounded-4 p-3 h-100 d-flex flex-column justify-content-between position-relative overflow-hidden shadow-sm"
              style={{
                background: '#121b2c',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                minHeight: '175px',
              }}
            >
              <div>
                <h6
                  className="fw-bold text-white mb-2"
                  style={{ fontSize: '13.5px', letterSpacing: '0.2px' }}
                >
                  Win rewards
                </h6>
                <button
                  onClick={() => {
                    sounds.playClick();
                    setActiveView('invite');
                  }}
                  className="btn btn-sm px-2.5 py-1 rounded-pill fw-bold text-dark shadow-sm border-0"
                  style={{
                    background: '#00e5ff',
                    fontSize: '11px',
                    fontWeight: '700',
                  }}
                >
                  Invite friends
                </button>
              </div>

              {/* 3D Gift Box Illustration matching screenshot */}
              <div className="d-flex justify-content-center align-items-end mt-2">
                <svg width="90" height="70" viewBox="0 0 95 75" fill="none">
                  {/* Left Small Gift Box */}
                  <g transform="translate(6, 22) rotate(-8)">
                    {/* Box body */}
                    <rect x="0" y="8" width="32" height="26" rx="4" fill="#38bdf8" />
                    {/* Ribbon Vertical */}
                    <rect x="12" y="8" width="7" height="26" fill="#f43f5e" />
                    {/* Box Lid */}
                    <rect x="-2" y="4" width="36" height="7" rx="3" fill="#0284c7" />
                    <rect x="12" y="4" width="7" height="7" fill="#e11d48" />
                    {/* Ribbon Bows */}
                    <ellipse cx="11" cy="2" rx="5" ry="3" fill="#fb7185" />
                    <ellipse cx="20" cy="2" rx="5" ry="3" fill="#fb7185" />
                  </g>

                  {/* Right Big Gift Box */}
                  <g transform="translate(36, 10)">
                    {/* Box body */}
                    <rect x="0" y="12" width="48" height="38" rx="5" fill="#38bdf8" />
                    {/* Ribbon Vertical */}
                    <rect x="19" y="12" width="10" height="38" fill="#fb7185" />
                    {/* Box Lid */}
                    <rect x="-3" y="6" width="54" height="9" rx="4" fill="#0ea5e9" />
                    <rect x="19" y="6" width="10" height="9" fill="#f43f5e" />
                    {/* Ribbon Bows */}
                    <ellipse cx="18" cy="3" rx="7" ry="4" fill="#fb7185" />
                    <ellipse cx="30" cy="3" rx="7" ry="4" fill="#fb7185" />
                    <circle cx="24" cy="4" r="3" fill="#f43f5e" />
                  </g>
                </svg>
              </div>
            </div>
          </div>

          {/* Right Column: 3 Stacked Cards matching screenshot */}
          <div className="col-6 d-flex flex-column gap-2">
            {/* 1. Recharge / Platform information */}
            <div
              onClick={() => {
                sounds.playClick();
                openModal('deposit');
              }}
              className="d-flex align-items-center gap-2 p-2 rounded-3 cursor-pointer shadow-sm flex-fill"
              style={{
                background: '#121b2c',
                border: '1px solid rgba(255, 255, 255, 0.06)',
              }}
            >
              <div
                className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                style={{
                  width: '34px',
                  height: '34px',
                  background: 'linear-gradient(135deg, #facc15 0%, #eab308 100%)',
                  boxShadow: '0 2px 6px rgba(234, 179, 8, 0.3)',
                }}
              >
                <i className="fa-solid fa-wallet text-black" style={{ fontSize: '13px' }}></i>
              </div>
              <span className="fw-semibold text-white" style={{ fontSize: '12px' }}>
                Recharge
              </span>
            </div>

            {/* 2. Customer service / White paper */}
            <div
              onClick={() => {
                sounds.playClick();
                openModal('support');
              }}
              className="d-flex align-items-center gap-2 p-2 rounded-3 cursor-pointer shadow-sm flex-fill"
              style={{
                background: '#121b2c',
                border: '1px solid rgba(255, 255, 255, 0.06)',
              }}
            >
              <div
                className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                style={{
                  width: '34px',
                  height: '34px',
                  background: 'linear-gradient(135deg, #fb923c 0%, #f97316 100%)',
                  boxShadow: '0 2px 6px rgba(249, 115, 22, 0.3)',
                }}
              >
                <i className="fa-solid fa-headset text-white" style={{ fontSize: '13px' }}></i>
              </div>
              <span className="fw-semibold text-white" style={{ fontSize: '12px' }}>
                Customer service
              </span>
            </div>

            {/* 3. Telegram channel / APP download */}
            <a
              href="https://t.me/ARV_Exchange"
              target="_blank"
              rel="noreferrer"
              onClick={() => sounds.playClick()}
              className="d-flex align-items-center gap-2 p-2 rounded-3 text-decoration-none shadow-sm flex-fill"
              style={{
                background: '#121b2c',
                border: '1px solid rgba(255, 255, 255, 0.06)',
              }}
            >
              <div
                className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                style={{
                  width: '34px',
                  height: '34px',
                  background: 'linear-gradient(135deg, #c084fc 0%, #a855f7 100%)',
                  boxShadow: '0 2px 6px rgba(168, 85, 247, 0.3)',
                }}
              >
                <i className="fa-brands fa-telegram text-white" style={{ fontSize: '14px' }}></i>
              </div>
              <span className="fw-semibold text-white" style={{ fontSize: '12px' }}>
                Telegram channel
              </span>
            </a>
          </div>
        </div>

        {/* Market Section */}
        <div
          className="rounded-4 p-3 shadow-sm mb-3"
          style={{
            background: '#121b2c',
            border: '1px solid rgba(255, 255, 255, 0.06)',
          }}
        >
          {/* Section Heading & Exchange Tabs */}
          <div className="mb-2">
            <h6 className="small fw-semibold text-muted mb-2" style={{ fontSize: '12px' }}>
              Market
            </h6>
            <div className="d-flex gap-1.5 flex-wrap">
              {exchanges.map((ex) => {
                const isSelected = selectedExchange === ex;
                return (
                  <button
                    key={ex}
                    onClick={() => {
                      sounds.playClick();
                      setSelectedExchange(ex);
                    }}
                    className="btn btn-sm px-2.5 py-1 rounded-pill fw-medium transition-all"
                    style={{
                      background: isSelected ? 'rgba(34, 211, 238, 0.12)' : 'transparent',
                      border: isSelected ? '1px solid #22d3ee' : '1px solid rgba(255, 255, 255, 0.08)',
                      fontSize: '11px',
                      color: isSelected ? '#22d3ee' : '#64748b',
                    }}
                  >
                    {ex}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Table Header matching screenshot */}
          <div
            className="row text-muted px-1 py-1.5 mx-0 border-bottom border-dark"
            style={{ fontSize: '11px', color: '#64748b' }}
          >
            <div className="col-4 p-0">Name</div>
            <div className="col-4 text-center p-0">Price</div>
            <div className="col-4 text-end p-0">Increase or decrease</div>
          </div>

          {/* Asset Rows matching screenshot */}
          <div className="d-flex flex-column pt-1">
            {marketList.map((item) => {
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelectMarket(item)}
                  className="row mx-0 py-2 align-items-center cursor-pointer border-bottom"
                  style={{
                    borderColor: 'rgba(255, 255, 255, 0.03)',
                    fontSize: '12px',
                  }}
                >
                  <div className="col-4 p-0">
                    <span className="fw-semibold text-white d-block">{item.name}</span>
                  </div>
                  <div className="col-4 text-center p-0">
                    <span className="font-monospace fw-semibold text-white" style={{ fontSize: '12px' }}>
                      {item.price}
                    </span>
                  </div>
                  <div className="col-4 text-end p-0">
                    <span
                      className="fw-bold d-inline-flex align-items-center gap-1 justify-content-end"
                      style={{
                        color: item.isPos ? '#22c55e' : '#ef4444',
                        fontSize: '11.5px',
                        fontFamily: 'monospace',
                      }}
                    >
                      {item.isPos ? (
                        <>
                          <i className="fa-solid fa-arrow-up" style={{ fontSize: '9px' }}></i>
                          +{item.change.toFixed(5)}%
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-arrow-down" style={{ fontSize: '9px' }}></i>
                          {item.change.toFixed(5)}%
                        </>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
