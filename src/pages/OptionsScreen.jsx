import React from 'react';
import { useApp } from '../context/AppContext';
import { sounds } from '../utils/audio';

export const OptionsScreen = () => {
  const { setActiveTab, trades } = useApp();

  const handleBack = () => {
    sounds.playClick();
    setActiveTab('home');
  };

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
            OPTION TRADE
          </p>
        </div>
      </div>

      <div className="px-3 pt-3">
        {/* Subtitle */}
        <div className="text-center my-3">
          <span
            style={{
              color: 'var(--emerald-primary)',
              fontSize: '12px',
              fontWeight: '700',
              letterSpacing: '0.8px',
              textTransform: 'uppercase',
            }}
          >
            TRADING HISTORY LEDGER
          </span>
        </div>

        {/* Ledger Table Headers */}
        <div
          className="d-flex justify-content-between text-uppercase px-2 my-3"
          style={{
            fontSize: '11px',
            fontWeight: '700',
            color: '#cbd5e1',
          }}
        >
          <span style={{ width: '38%', textAlign: 'left' }}>Asset / Action</span>
          <span style={{ width: '28%', textAlign: 'center' }}>Settlement</span>
          <span style={{ width: '34%', textAlign: 'right' }}>Execution Time</span>
        </div>

        {/* Empty State or Trades List */}
        {trades.length === 0 ? (
          <div
            className="rounded-3 p-5 text-center mt-2"
            style={{
              background: 'var(--surface-card)',
              border: 'var(--border-subtle)',
              minHeight: '220px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Folder icon */}
            <div className="mb-3" style={{ opacity: 0.5 }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="#64748b">
                <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
              </svg>
            </div>

            <p
              className="mb-0"
              style={{
                color: '#64748b',
                fontSize: '13px',
                fontWeight: '500',
              }}
            >
              No historical trade records found for this account.
            </p>
          </div>
        ) : (
          <div className="space-y-2 mt-2">
            {trades.map((t) => {
              const isWin = t.status === 'WIN';
              return (
                <div
                  key={t.id}
                  className="d-flex justify-content-between align-items-center p-3 rounded-3"
                  style={{
                    background: 'var(--surface-card)',
                    border: 'var(--border-subtle)',
                    fontSize: '12px',
                  }}
                >
                  <div style={{ width: '38%' }}>
                    <div className="fw-bold text-white">{t.asset}</div>
                    <span
                      className={`badge px-1.5 py-0.5 mt-1 ${
                        t.direction === 'UP' || t.direction === 'Call'
                          ? 'bg-success text-white'
                          : 'bg-danger text-white'
                      }`}
                      style={{ fontSize: '9px' }}
                    >
                      {t.direction === 'UP' || t.direction === 'Call' ? '▲ CALL' : '▼ PUT'}
                    </span>
                  </div>

                  <div style={{ width: '28%', textAlign: 'center' }}>
                    <span
                      className={`fw-bold ${
                        isWin ? 'text-success' : 'text-danger'
                      }`}
                    >
                      {isWin ? `+₹${t.profit}` : `-₹${t.amount}`}
                    </span>
                  </div>

                  <div style={{ width: '34%', textAlign: 'right' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                      {t.time}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
