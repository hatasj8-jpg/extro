import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { sounds } from '../utils/audio';
import Swal from 'sweetalert2';

export const InviteScreen = () => {
  const { user, setActiveView, setActiveTab } = useApp();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const refCode = user?.refId || '';
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://wealthx7.com';
  const inviteLink = `${baseUrl}/?r=${refCode}`;

  const handleBack = () => {
    sounds.playClick();
    setActiveView('main');
  };

  const copyCode = () => {
    sounds.playSuccess();
    navigator.clipboard.writeText(refCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
    Swal.fire({
      icon: 'success',
      title: 'Invitation code copied!',
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 1500,
      background: '#0d1527',
      color: '#fff',
    });
  };

  const copyLink = () => {
    sounds.playSuccess();
    navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    Swal.fire({
      icon: 'success',
      title: 'Invitation link copied!',
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 1500,
      background: '#0d1527',
      color: '#fff',
    });
  };

  const handleSocialShare = (platform) => {
    sounds.playClick();
    const text = encodeURIComponent(`ARV Exchange AI Quantify & Option Trading - Daily Yield 6%\nJoin now using my invite link:\n${inviteLink}`);
    let url = '';

    if (platform === 'telegram') {
      url = `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${text}`;
    } else if (platform === 'whatsapp') {
      url = `https://api.whatsapp.com/send?text=${text}`;
    } else if (platform === 'twitter') {
      url = `https://twitter.com/intent/tweet?text=${text}`;
    } else if (platform === 'facebook') {
      url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteLink)}`;
    } else if (platform === 'linkedin') {
      url = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(inviteLink)}`;
    }

    if (url) {
      window.open(url, '_blank');
    }
  };

  return (
    <div
      className="w-100 min-vh-100 text-white position-relative pb-5"
      style={{
        backgroundColor: '#070f1e',
        background: 'linear-gradient(180deg, #070f1e 0%, #050a14 100%)',
      }}
    >
      {/* Top Header */}
      <div className="d-flex align-items-center justify-content-between px-3 py-3 border-bottom border-dark">
        <button
          onClick={handleBack}
          className="btn btn-link text-white p-0 text-decoration-none d-flex align-items-center gap-1"
        >
          <i className="fa-solid fa-chevron-left fs-5"></i>
        </button>
        <span className="fw-bold fs-6 text-white text-center flex-grow-1 me-4">
          Invite
        </span>
      </div>

      <div className="px-3 pt-3 text-center position-relative">
        {/* Title */}
        <h3 className="fw-black text-info mb-1" style={{ fontSize: '24px', letterSpacing: '0.5px' }}>
          Share friends
        </h3>
        <p className="text-secondary small mb-4" style={{ fontSize: '13px' }}>
          Receive invitation rewards
        </p>

        {/* Space Planets Graphic */}
        <div className="position-relative mx-auto my-3" style={{ height: '110px', width: '220px' }}>
          {/* Planet 1 (Orange) */}
          <div
            className="position-absolute rounded-circle shadow-lg"
            style={{
              left: '15px',
              top: '25px',
              width: '46px',
              height: '46px',
              background: 'radial-gradient(circle at 35% 35%, #fed7aa, #ea580c)',
              boxShadow: '0 0 20px rgba(234, 88, 12, 0.4)',
            }}
          />

          {/* Planet with Ring (Saturn Pink) */}
          <div
            className="position-absolute"
            style={{
              right: '20px',
              top: '10px',
              width: '56px',
              height: '56px',
            }}
          >
            <div
              className="rounded-circle w-100 h-100 shadow-lg"
              style={{
                background: 'radial-gradient(circle at 35% 35%, #f472b6, #9333ea)',
                boxShadow: '0 0 20px rgba(147, 51, 234, 0.4)',
              }}
            />
            {/* Ring */}
            <div
              className="position-absolute"
              style={{
                top: '50%',
                left: '-14px',
                width: '84px',
                height: '24px',
                border: '3px solid #fbbf24',
                borderRadius: '50%',
                transform: 'translateY(-50%) rotate(-25deg)',
                boxShadow: '0 0 10px rgba(251, 191, 36, 0.6)',
                pointerEvents: 'none',
              }}
            />
          </div>

          {/* Floating Stars */}
          <span className="position-absolute text-warning" style={{ top: '5px', left: '80px', fontSize: '10px' }}>✦</span>
          <span className="position-absolute text-info" style={{ bottom: '15px', right: '90px', fontSize: '12px' }}>★</span>
          <span className="position-absolute text-white" style={{ top: '40px', right: '5px', fontSize: '8px' }}>✦</span>
        </div>

        {/* Glass Card Container */}
        <div
          className="rounded-4 p-4 shadow-2xl mx-auto position-relative"
          style={{
            background: 'rgba(15, 23, 42, 0.85)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            backdropFilter: 'blur(16px)',
            maxWidth: '380px',
          }}
        >
          {/* QR Code */}
          <div className="d-flex justify-content-center mb-4">
            <div
              className="bg-white p-3 rounded-4 shadow-lg d-flex align-items-center justify-content-center"
              style={{ width: '150px', height: '150px' }}
            >
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=130x130&data=${encodeURIComponent(inviteLink)}`}
                alt="QR Code"
                className="w-100 h-100"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
          </div>

          {/* Invitation Code */}
          <div className="mb-3 text-start">
            <label className="text-muted small fw-semibold mb-1 d-block" style={{ fontSize: '12px' }}>
              Invitation code
            </label>
            <div
              className="d-flex align-items-center justify-content-between px-3 py-2.5 rounded-3"
              style={{
                background: '#131e32',
                border: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <span className="font-monospace fw-bold fs-6 text-white">{refCode}</span>
              <button
                onClick={copyCode}
                className="btn btn-sm btn-link text-info text-decoration-none fw-bold p-0"
                style={{ fontSize: '13px' }}
              >
                {copiedCode ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Invitation Link (Red outline border as shown in screenshot) */}
          <div className="mb-4 text-start">
            <label className="text-muted small fw-semibold mb-1 d-block" style={{ fontSize: '12px' }}>
              Invitation link
            </label>
            <div
              className="d-flex align-items-center justify-content-between px-3 py-2.5 rounded-3"
              style={{
                background: '#131e32',
                border: '1.5px solid #ef4444',
                boxShadow: '0 0 12px rgba(239, 68, 68, 0.2)',
              }}
            >
              <span
                className="text-white text-truncate font-monospace small me-2"
                style={{ fontSize: '12px', maxWidth: '220px' }}
              >
                {inviteLink}
              </span>
              <button
                onClick={copyLink}
                className="btn btn-sm btn-link text-info text-decoration-none fw-bold p-0 flex-shrink-0"
                style={{ fontSize: '13px' }}
              >
                {copiedLink ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Share To */}
          <div className="pt-1">
            <p className="text-secondary small mb-3 fw-bold" style={{ fontSize: '12px' }}>
              Share to
            </p>
            <div className="d-flex justify-content-center align-items-center gap-3">
              {/* Telegram */}
              <button
                onClick={() => handleSocialShare('telegram')}
                className="btn rounded-circle d-flex align-items-center justify-content-center p-0"
                style={{
                  width: '38px',
                  height: '38px',
                  background: 'rgba(56, 189, 248, 0.15)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  color: '#38bdf8',
                }}
              >
                <i className="fa-brands fa-telegram fs-5"></i>
              </button>

              {/* LinkedIn */}
              <button
                onClick={() => handleSocialShare('linkedin')}
                className="btn rounded-circle d-flex align-items-center justify-content-center p-0"
                style={{
                  width: '38px',
                  height: '38px',
                  background: 'rgba(14, 116, 144, 0.15)',
                  border: '1px solid rgba(14, 116, 144, 0.3)',
                  color: '#38bdf8',
                }}
              >
                <i className="fa-brands fa-linkedin-in fs-6"></i>
              </button>

              {/* Facebook */}
              <button
                onClick={() => handleSocialShare('facebook')}
                className="btn rounded-circle d-flex align-items-center justify-content-center p-0"
                style={{
                  width: '38px',
                  height: '38px',
                  background: 'rgba(59, 130, 246, 0.15)',
                  border: '1px solid rgba(59, 130, 246, 0.3)',
                  color: '#60a5fa',
                }}
              >
                <i className="fa-brands fa-facebook-f fs-6"></i>
              </button>

              {/* Twitter / X */}
              <button
                onClick={() => handleSocialShare('twitter')}
                className="btn rounded-circle d-flex align-items-center justify-content-center p-0"
                style={{
                  width: '38px',
                  height: '38px',
                  background: 'rgba(255, 255, 255, 0.1)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  color: '#ffffff',
                }}
              >
                <i className="fa-brands fa-x-twitter fs-6"></i>
              </button>

              {/* WhatsApp */}
              <button
                onClick={() => handleSocialShare('whatsapp')}
                className="btn rounded-circle d-flex align-items-center justify-content-center p-0"
                style={{
                  width: '38px',
                  height: '38px',
                  background: 'rgba(34, 197, 94, 0.15)',
                  border: '1px solid rgba(34, 197, 94, 0.3)',
                  color: '#22c55e',
                }}
              >
                <i className="fa-brands fa-whatsapp fs-5"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
