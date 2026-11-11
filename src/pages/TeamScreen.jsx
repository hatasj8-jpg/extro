import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { sounds } from '../utils/audio';
import Swal from 'sweetalert2';

export const TeamScreen = () => {
  const { setActiveTab, setActiveView, teamMembers, user, refreshTeam } = useApp();
  const [activeLevel, setActiveLevel] = useState('L1');

  const l1List = teamMembers?.L1 || [];
  const l2List = teamMembers?.L2 || [];
  const l3List = teamMembers?.L3 || [];

  const l1Total = l1List.length;
  const l1Active = l1List.filter((m) => Number(m.rechargeAmount) > 0).length;

  const l2Total = l2List.length;
  const l2Active = l2List.filter((m) => Number(m.rechargeAmount) > 0).length;

  const l3Total = l3List.length;
  const l3Active = l3List.filter((m) => Number(m.rechargeAmount) > 0).length;

  const handleTabChange = (level) => {
    sounds.playClick();
    setActiveLevel(level);
  };

  const currentRecords = activeLevel === 'L1' ? l1List : activeLevel === 'L2' ? l2List : l3List;

  const handleCopyInviteLink = () => {
    sounds.playSuccess();
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://wealthx7.com';
    const link = `${baseUrl}/?r=${user?.refId || ''}`;
    navigator.clipboard.writeText(link);
    Swal.fire({
      icon: 'success',
      title: 'Invite link copied!',
      text: 'Share with unlimited friends to build your L1, L2, and L3 network.',
      background: '#0d1527',
      color: '#fff',
      timer: 2000,
      showConfirmButton: false,
    });
  };

  return (
    <div
      className="w-100 min-vh-100 pb-24 text-white position-relative"
      style={{ backgroundColor: '#070f1e' }}
    >
      {/* Top Header */}
      <div
        className="d-flex align-items-center justify-content-between px-3 py-3"
        style={{
          background: '#091022',
          borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <button
          onClick={() => {
            sounds.playClick();
            setActiveTab('home');
          }}
          className="btn btn-link text-white p-0 text-decoration-none"
        >
          <i className="fa-solid fa-chevron-left fs-5"></i>
        </button>
        <h6 className="fw-bold m-0 text-white fs-6 text-center flex-grow-1 me-4">
          Team
        </h6>
        <button
          onClick={() => {
            sounds.playClick();
            refreshTeam();
          }}
          className="btn btn-link text-muted p-0 text-decoration-none"
          title="Refresh Team Data"
        >
          <i className="fa-solid fa-rotate-right fs-6"></i>
        </button>
      </div>

      <div className="px-3 pt-3">
        {/* 1. Top Red-Bordered Stats Card (Dynamic Unlimited Data) */}
        <div
          className="rounded-4 p-3.5 mb-2.5"
          style={{
            background: '#0e182b',
            border: '2px solid rgba(239, 68, 68, 0.85)',
            boxShadow: '0 0 15px rgba(239, 68, 68, 0.15)',
          }}
        >
          <div className="row text-center mx-0">
            {/* L1 */}
            <div className="col-4 p-0">
              <div className="fw-black fs-5" style={{ letterSpacing: '0.5px' }}>
                <span style={{ color: '#38bdf8' }}>{l1Total}</span>
                <span style={{ color: '#ffffff', opacity: 0.7 }}>/</span>
                <span style={{ color: '#ef4444' }}>{l1Active}</span>
              </div>
              <div className="text-secondary small fw-bold mt-1" style={{ fontSize: '12px' }}>
                L1
              </div>
            </div>

            {/* L2 */}
            <div className="col-4 p-0">
              <div className="fw-black fs-5" style={{ letterSpacing: '0.5px' }}>
                <span style={{ color: '#38bdf8' }}>{l2Total}</span>
                <span style={{ color: '#ffffff', opacity: 0.7 }}>/</span>
                <span style={{ color: '#ef4444' }}>{l2Active}</span>
              </div>
              <div className="text-secondary small fw-bold mt-1" style={{ fontSize: '12px' }}>
                L2
              </div>
            </div>

            {/* L3 */}
            <div className="col-4 p-0">
              <div className="fw-black fs-5" style={{ letterSpacing: '0.5px' }}>
                <span style={{ color: '#38bdf8' }}>{l3Total}</span>
                <span style={{ color: '#ffffff', opacity: 0.7 }}>/</span>
                <span style={{ color: '#ef4444' }}>{l3Active}</span>
              </div>
              <div className="text-secondary small fw-bold mt-1" style={{ fontSize: '12px' }}>
                L3
              </div>
            </div>
          </div>
        </div>

        {/* Unlimited Invites Subtitle Banner */}
        <div
          className="d-flex align-items-center justify-content-between px-3 py-2 rounded-3 mb-3"
          style={{
            background: 'rgba(56, 189, 248, 0.08)',
            border: '1px solid rgba(56, 189, 248, 0.2)',
          }}
        >
          <div className="d-flex align-items-center gap-2">
            <i className="fa-solid fa-infinity text-info fs-6"></i>
            <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
              Unlimited Invites Allowed in L1, L2, L3
            </span>
          </div>
          <button
            onClick={handleCopyInviteLink}
            className="btn btn-sm btn-outline-info rounded-pill py-0 px-2.5 fw-bold"
            style={{ fontSize: '11px', height: '24px' }}
          >
            Copy Link
          </button>
        </div>

        {/* 2. Sub Tabs: L1, L2, L3 */}
        <div className="d-flex align-items-center gap-3 my-3">
          {['L1', 'L2', 'L3'].map((lvl) => {
            const isSelected = activeLevel === lvl;
            const count = lvl === 'L1' ? l1Total : lvl === 'L2' ? l2Total : l3Total;
            return (
              <button
                key={lvl}
                onClick={() => handleTabChange(lvl)}
                className="btn px-4 py-1.5 rounded-pill fw-bold transition-all"
                style={{
                  background: isSelected ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                  border: isSelected ? '1.5px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.1)',
                  color: isSelected ? '#38bdf8' : '#94a3b8',
                  fontSize: '13px',
                }}
              >
                {lvl} ({count})
              </button>
            );
          })}
        </div>

        {/* 3. Member Registration Cards List */}
        <div className="d-flex flex-column gap-2.5">
          {currentRecords.map((item, idx) => (
            <div
              key={item.id || idx}
              className="rounded-4 p-3.5 shadow-sm"
              style={{
                background: '#0e182b',
                border: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              {/* Phone */}
              <div
                className="fw-bold mb-3 d-flex align-items-center justify-content-between"
                style={{
                  color: '#fb923c',
                  fontSize: '16px',
                  letterSpacing: '0.5px',
                  fontFamily: 'monospace',
                }}
              >
                <span>{item.phone}</span>
                <span
                  className="badge bg-dark border border-secondary text-secondary"
                  style={{ fontSize: '10px' }}
                >
                  {activeLevel}
                </span>
              </div>

              {/* 3 Stats Data Columns */}
              <div className="row text-center mx-0 pt-1">
                {/* Recharge amount */}
                <div className="col-4 p-0 text-start">
                  <div className="fw-black text-white fs-6 font-monospace mb-1">
                    ₹{item.rechargeAmount || '0.00'}
                  </div>
                  <div className="text-secondary small fw-semibold" style={{ fontSize: '11px' }}>
                    Recharge amount
                  </div>
                </div>

                {/* Hierarchy */}
                <div className="col-3 p-0 text-center">
                  <div className="fw-black text-white fs-6 font-monospace mb-1">
                    {item.hierarchy || (activeLevel === 'L1' ? '1' : activeLevel === 'L2' ? '2' : '3')}
                  </div>
                  <div className="text-secondary small fw-semibold" style={{ fontSize: '11px' }}>
                    Hierarchy
                  </div>
                </div>

                {/* Registration time */}
                <div className="col-5 p-0 text-end">
                  <div className="fw-bold text-white mb-1" style={{ fontSize: '12px' }}>
                    {item.regTime || 'Recently'}
                  </div>
                  <div className="text-secondary small fw-semibold" style={{ fontSize: '11px' }}>
                    Registration time
                  </div>
                </div>
              </div>
            </div>
          ))}

          {currentRecords.length === 0 && (
            <div
              className="rounded-4 p-5 text-center text-muted"
              style={{
                background: '#0e182b',
                border: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <i className="fa-solid fa-users fs-2 mb-3 d-block opacity-40 text-info"></i>
              <h6 className="fw-bold text-white mb-1">No Team Members in {activeLevel} Yet</h6>
              <p className="small text-muted mb-3">
                Share your referral URL to invite unlimited users to your {activeLevel} team and earn commission!
              </p>
              <button
                onClick={handleCopyInviteLink}
                className="btn btn-sm btn-info text-dark fw-bold px-4 py-2 rounded-pill shadow"
              >
                <i className="fa-solid fa-share-nodes me-2"></i>
                Share Unlimited Invite Link
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
