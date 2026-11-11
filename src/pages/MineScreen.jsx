import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { sounds } from '../utils/audio';

export const MineScreen = () => {
  const { setActiveTab, user, openModal, logoutUser } = useApp();
  const [copiedRef, setCopiedRef] = useState(false);

  const handleBack = () => {
    sounds.playClick();
    setActiveTab('home');
  };

  const copyRefId = () => {
    sounds.playSuccess();
    navigator.clipboard.writeText(user.refId || '87331485');
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleLogout = () => {
    sounds.playClick();
    if (confirm('Are you sure you want to securely log out?')) {
      logoutUser();
    }
  };

  const appServices = [
    {
      id: 'salary-chart',
      label: 'VIP Salary Chart',
      iconClass: 'fa-solid fa-ranking-star',
      iconColor: '#f59e0b',
      action: () => openModal('salaryChart'),
    },
    {
      id: 'team',
      label: 'My Team Members',
      iconClass: 'fa-solid fa-users',
      iconColor: '#10b981',
      action: () => openModal('team'),
    },
    {
      id: 'bank',
      label: 'Bank Account Details',
      iconClass: 'fa-solid fa-building-columns',
      iconColor: '#10b981',
      action: () => openModal('bankDetails'),
    },
    {
      id: 'support',
      label: '24/7 Online Customer Support',
      iconClass: 'fa-solid fa-headset',
      iconColor: '#10b981',
      action: () => openModal('support'),
    },
    {
      id: 'about',
      label: 'About Platform Enterprise',
      iconClass: 'fa-solid fa-id-card',
      iconColor: '#10b981',
      action: () => openModal('about'),
    },
    {
      id: 'channel',
      label: 'Join Official Group / Channel (@ARV_Exchange)',
      iconClass: 'fa-solid fa-paper-plane',
      iconColor: '#38bdf8',
      action: () => {
        sounds.playClick();
        window.open('https://t.me/ARV_Exchange', '_blank');
      },
    },
  ];

  return (
    <div className="w-100 min-vh-100 pb-24 text-white position-relative">
      {/* Top Header */}
      <div className="row mx-0 py-3 align-items-center bg-gradient-black">
        <div className="col-2 text-center">
          <a
            href="javascript:void(0);"
            onClick={handleBack}
            className="text-decoration-none d-inline-block"
          >
            <i className="fa-solid fa-arrow-left fs-5" style={{ color: 'var(--emerald-primary)' }}></i>
          </a>
        </div>
        <div className="col-10">
          <p className="fw-bold m-0 text-uppercase tracking-wider fs-6 text-white">
            ACCOUNT CENTER
          </p>
        </div>
      </div>

      <div className="px-3 pt-3 space-y-4">
        {/* User Profile Card */}
        <div
          className="rounded-3 p-3.5 d-flex align-items-center gap-3"
          style={{
            background: 'var(--surface-card)',
            border: 'var(--border-subtle)',
          }}
        >
          {/* Avatar with live green indicator */}
          <div className="position-relative">
            <div
              className="rounded-circle d-flex align-items-center justify-content-center"
              style={{
                width: '60px',
                height: '60px',
                background: '#162035',
                border: '2px solid rgba(255, 255, 255, 0.1)',
                color: '#94a3b8',
              }}
            >
              <i className="fa-solid fa-user fs-3"></i>
            </div>
            <span
              className="position-absolute rounded-circle"
              style={{
                bottom: '2px',
                right: '2px',
                width: '12px',
                height: '12px',
                backgroundColor: '#10b981',
                border: '2px solid var(--surface-card)',
              }}
            />
          </div>

          {/* User Details */}
          <div className="flex-1">
            <div className="fw-bold fs-5 text-white">{user.phone}</div>
            <div className="d-flex align-items-center gap-2 mt-1">
              <span
                className="badge px-2 py-0.5"
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#ffffff',
                  fontSize: '10px',
                  fontWeight: '700',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                }}
              >
                {user.vipLevel || 'VIP 0'}
              </span>
              <span
                onClick={copyRefId}
                className="text-muted d-flex align-items-center gap-1 cursor-pointer"
                style={{ fontSize: '11px', fontWeight: '500' }}
              >
                <span>Ref ID: <strong className="text-white">{user.refId || '87331485'}</strong></span>
                <i className={`fa-solid ${copiedRef ? 'fa-check text-success' : 'fa-copy'}`} style={{ fontSize: '10px' }}></i>
              </span>
            </div>
          </div>
        </div>

        {/* Section Subtitle */}
        <div className="pt-2">
          <span
            style={{
              color: 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: '700',
              letterSpacing: '0.8px',
              textTransform: 'uppercase',
            }}
          >
            APPLICATION SERVICES
          </span>
        </div>

        {/* Application Services List */}
        <div className="d-flex flex-column gap-2.5">
          {appServices.map((service) => (
            <div
              key={service.id}
              onClick={() => {
                sounds.playClick();
                service.action();
              }}
              className="d-flex align-items-center justify-content-between p-3 rounded-3 cursor-pointer"
              style={{
                background: 'var(--surface-card)',
                border: 'var(--border-subtle)',
              }}
            >
              <div className="d-flex align-items-center gap-3">
                <i
                  className={`${service.iconClass} fs-5`}
                  style={{ color: service.iconColor || '#10b981', width: '22px', textAlign: 'center' }}
                ></i>
                <span className="fw-bold text-white" style={{ fontSize: '13.5px' }}>
                  {service.label}
                </span>
              </div>
              <i className="fa-solid fa-chevron-right text-muted" style={{ fontSize: '11px' }}></i>
            </div>
          ))}
        </div>

        {/* Secure Log Out Button */}
        <div className="pt-3">
          <button
            onClick={handleLogout}
            className="btn w-100 py-3 fw-bold text-white d-flex align-items-center justify-content-center gap-2 rounded-3 shadow"
            style={{
              background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
              border: 'none',
              fontSize: '14px',
            }}
          >
            <i className="fa-solid fa-power-off"></i>
            <span>Secure Log Out</span>
          </button>
        </div>

        {/* Stealth Admin Console Link */}
        <div className="pt-2 pb-4 text-center">
          <button
            type="button"
            onClick={() => {
              window.location.hash = 'sir';
            }}
            className="btn btn-sm btn-link text-slate-700 text-decoration-none"
            style={{ fontSize: '11px', opacity: 0.35, color: '#475569' }}
          >
            ARV Enterprise Official Console
          </button>
        </div>
      </div>
    </div>
  );
};
