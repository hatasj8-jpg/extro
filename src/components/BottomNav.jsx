import React from 'react';
import { useApp } from '../context/AppContext';
import { sounds } from '../utils/audio';

export const BottomNav = () => {
  const { activeTab, setActiveTab, setActiveView } = useApp();

  const handleNavClick = (tabId) => {
    sounds.playClick();
    setActiveTab(tabId);
    setActiveView('main');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className="d-flex justify-content-around align-items-center position-fixed footer py-2 pb-2"
      style={{
        bottom: 0,
        left: '50%',
        transform: 'translateX(-50%)',
        width: '100%',
        maxWidth: '440px',
        zIndex: 2000,
        background: '#090e1a',
        borderTop: '1px solid rgba(255, 255, 255, 0.08)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
    >
      {/* 1. Home */}
      <a
        className={`link-size text-center text-decoration-none ${
          activeTab === 'home' ? 'active-link' : 'text-muted'
        }`}
        href="#home"
        onClick={(e) => {
          e.preventDefault();
          handleNavClick('home');
        }}
      >
        <i className="fa-solid fa-house d-block mb-1 fs-6"></i>
        <span style={{ fontSize: '10px', fontWeight: '600', letterSpacing: '0.2px' }}>Home</span>
      </a>

      {/* 2. Team */}
      <a
        className={`link-size text-center text-decoration-none ${
          activeTab === 'team' ? 'active-link' : 'text-muted'
        }`}
        href="#team"
        onClick={(e) => {
          e.preventDefault();
          handleNavClick('team');
        }}
      >
        <i className="fa-solid fa-users d-block mb-1 fs-6"></i>
        <span style={{ fontSize: '10px', fontWeight: '600', letterSpacing: '0.2px' }}>Team</span>
      </a>

      {/* 3. Quantify (Center Highlighted Tab) */}
      <a
        className={`link-size text-center text-decoration-none ${
          activeTab === 'quantify' ? 'active-link' : 'text-muted'
        }`}
        href="#quantify"
        onClick={(e) => {
          e.preventDefault();
          handleNavClick('quantify');
        }}
      >
        <div
          className="rounded-circle mx-auto mb-1 d-flex align-items-center justify-content-center shadow-sm"
          style={{
            width: '32px',
            height: '32px',
            background: activeTab === 'quantify' ? 'linear-gradient(135deg, #00df82, #059669)' : '#172235',
            color: activeTab === 'quantify' ? '#000000' : '#94a3b8',
            border: activeTab === 'quantify' ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.1)',
            fontWeight: '900',
            fontSize: '14px',
            transition: 'all 0.2s ease',
          }}
        >
          ¥
        </div>
        <span
          style={{
            fontSize: '10px',
            fontWeight: activeTab === 'quantify' ? '700' : '600',
            letterSpacing: '0.2px',
          }}
        >
          Quantify
        </span>
      </a>

      {/* 4. Wallet */}
      <a
        className={`link-size text-center text-decoration-none ${
          activeTab === 'wallet' ? 'active-link' : 'text-muted'
        }`}
        href="#wallet"
        onClick={(e) => {
          e.preventDefault();
          handleNavClick('wallet');
        }}
      >
        <i className="fa-solid fa-chart-pie d-block mb-1 fs-6"></i>
        <span style={{ fontSize: '10px', fontWeight: '600', letterSpacing: '0.2px' }}>Wallet</span>
      </a>

      {/* 5. Mine */}
      <a
        className={`link-size text-center text-decoration-none ${
          activeTab === 'mine' ? 'active-link' : 'text-muted'
        }`}
        href="#mine"
        onClick={(e) => {
          e.preventDefault();
          handleNavClick('mine');
        }}
      >
        <i className="fa-solid fa-user d-block mb-1 fs-6"></i>
        <span style={{ fontSize: '10px', fontWeight: '600', letterSpacing: '0.2px' }}>Mine</span>
      </a>
    </div>
  );
};
