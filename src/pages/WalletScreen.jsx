import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { sounds } from '../utils/audio';

export const WalletScreen = () => {
  const { setActiveTab, finances, openModal, transactions, isDemoMode } = useApp();
  const [activeFilter, setActiveFilter] = useState('ALL');

  const handleBack = () => {
    sounds.playClick();
    setActiveTab('home');
  };

  const balance = isDemoMode ? (finances?.demoBalance ?? 50000) : (finances?.availableCapital ?? 0);
  const availableFunds = balance;
  const salaryIncome = finances?.accumulatedSalary ?? 0;
  const commissionIncome = finances?.commissions ?? finances?.referralCommissions ?? 0;

  const displayTransactions = transactions || [];

  const filteredTransactions = displayTransactions.filter((tx) => {
    if (activeFilter === 'ALL') return true;
    if (activeFilter === 'RECHARGE' || activeFilter === 'DEPOSIT') return tx.type === 'DEPOSIT' || tx.type === 'RECHARGE';
    if (activeFilter === 'WITHDRAW') return tx.type === 'WITHDRAW';
    if (activeFilter === 'QUANTIFY') return tx.type === 'QUANTIFY' || tx.type === 'COMMISSION' || tx.type === 'SALARY';
    return true;
  });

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
          onClick={handleBack}
          className="btn btn-link text-white p-0 text-decoration-none"
        >
          <i className="fa-solid fa-chevron-left fs-5"></i>
        </button>
        <h6 className="fw-bold m-0 text-white fs-6 text-center flex-grow-1 me-4">
          Wallet
        </h6>
      </div>

      <div className="px-3 pt-3">
        {/* 1. "My wallet" Card matching screenshot */}
        <div
          className="rounded-4 p-4 shadow-sm mb-3"
          style={{
            background: '#0e182b',
            border: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          {/* Card Title */}
          <div className="d-flex align-items-center gap-2 mb-3.5">
            <i className="fa-solid fa-wallet text-secondary fs-5"></i>
            <h6 className="fw-bold text-white mb-0" style={{ fontSize: '15px' }}>
              My wallet
            </h6>
          </div>

          {/* 2x2 Metrics Grid */}
          <div className="row g-3">
            {/* Balance */}
            <div className="col-6">
              <div className="text-secondary small fw-semibold mb-1" style={{ fontSize: '12px' }}>
                Balance
              </div>
              <div
                className="fw-black text-white"
                style={{ fontSize: '18px', fontFamily: 'monospace' }}
              >
                {balance.toFixed(2)} ₹
              </div>
            </div>

            {/* Available funds */}
            <div className="col-6">
              <div className="text-secondary small fw-semibold mb-1" style={{ fontSize: '12px' }}>
                Available funds
              </div>
              <div
                className="fw-black text-white"
                style={{ fontSize: '18px', fontFamily: 'monospace' }}
              >
                {availableFunds.toFixed(2)} ₹
              </div>
            </div>

            {/* Salary total income */}
            <div className="col-6">
              <div className="text-secondary small fw-semibold mb-1" style={{ fontSize: '12px' }}>
                Salary total income
              </div>
              <div
                className="fw-black text-white"
                style={{ fontSize: '18px', fontFamily: 'monospace' }}
              >
                {salaryIncome.toFixed(2)} ₹
              </div>
            </div>

            {/* Commission total income */}
            <div className="col-6">
              <div className="text-secondary small fw-semibold mb-1" style={{ fontSize: '12px' }}>
                Commission total income
              </div>
              <div
                className="fw-black text-white"
                style={{ fontSize: '18px', fontFamily: 'monospace' }}
              >
                {commissionIncome.toFixed(2)} ₹
              </div>
            </div>
          </div>
        </div>

        {/* 2. Quick Action Buttons: Deposit & Withdraw */}
        <div className="row g-2 mb-4">
          <div className="col-6">
            <button
              onClick={() => {
                sounds.playClick();
                openModal('deposit');
              }}
              className="btn w-100 py-2.5 rounded-3 fw-bold text-white shadow-sm d-flex align-items-center justify-content-center gap-2"
              style={{
                background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                border: 'none',
                fontSize: '13px',
              }}
            >
              <i className="fa-solid fa-arrow-down"></i>
              <span>Recharge</span>
            </button>
          </div>
          <div className="col-6">
            <button
              onClick={() => {
                sounds.playClick();
                openModal('withdraw');
              }}
              className="btn w-100 py-2.5 rounded-3 fw-bold text-white shadow-sm d-flex align-items-center justify-content-center gap-2"
              style={{
                background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                border: 'none',
                fontSize: '13px',
              }}
            >
              <i className="fa-solid fa-arrow-up"></i>
              <span>Withdraw</span>
            </button>
          </div>
        </div>

        {/* 3. Transaction Records Ledger Heading & Filter Tabs */}
        <div className="d-flex align-items-center justify-content-between mb-2">
          <h6 className="fw-bold text-white mb-0" style={{ fontSize: '14px' }}>
            Transaction History
          </h6>

          <div className="d-flex gap-1">
            {['ALL', 'RECHARGE', 'WITHDRAW', 'QUANTIFY'].map((filter) => (
              <button
                key={filter}
                onClick={() => {
                  sounds.playClick();
                  setActiveFilter(filter);
                }}
                className={`btn btn-sm px-2 py-0.5 rounded-pill ${
                  activeFilter === filter ? 'btn-info text-dark fw-bold' : 'text-muted'
                }`}
                style={{ fontSize: '10px' }}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        {/* 4. Transactions List */}
        <div className="d-flex flex-column gap-2">
          {filteredTransactions.map((tx) => (
            <div
              key={tx.id}
              className="p-3 rounded-3 shadow-sm d-flex align-items-center justify-content-between"
              style={{
                background: '#0e182b',
                border: '1px solid rgba(255, 255, 255, 0.06)',
              }}
            >
              <div className="d-flex align-items-center gap-2.5">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center"
                  style={{
                    width: '36px',
                    height: '36px',
                    background: tx.isCredit ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                    color: tx.isCredit ? '#10b981' : '#ef4444',
                  }}
                >
                  <i
                    className={`fa-solid ${
                      tx.type === 'DEPOSIT' || tx.type === 'RECHARGE'
                        ? 'fa-arrow-down'
                        : tx.type === 'WITHDRAW'
                        ? 'fa-arrow-up'
                        : tx.type === 'SALARY'
                        ? 'fa-award'
                        : 'fa-robot'
                    }`}
                  ></i>
                </div>
                <div>
                  <div className="fw-bold text-white" style={{ fontSize: '12px' }}>
                    {tx.title}
                  </div>
                  <div className="text-secondary small mt-0.5" style={{ fontSize: '10px' }}>
                    {tx.date} • <span className="font-monospace">{tx.reference}</span>
                  </div>
                </div>
              </div>

              <div className="text-end">
                <div
                  className={`fw-black font-monospace ${tx.isCredit ? 'text-success' : 'text-danger'}`}
                  style={{ fontSize: '14px' }}
                >
                  {tx.isCredit ? `+₹${Number(tx.amount).toFixed(2)}` : `-₹${Number(tx.amount).toFixed(2)}`}
                </div>
                <span
                  className="badge px-1.5 py-0.5 rounded-pill"
                  style={{
                    background: 'rgba(255, 255, 255, 0.08)',
                    color: '#94a3b8',
                    fontSize: '9px',
                  }}
                >
                  {tx.status}
                </span>
              </div>
            </div>
          ))}

          {filteredTransactions.length === 0 && (
            <div
              className="rounded-4 p-4 text-center text-muted"
              style={{
                background: '#0e182b',
                border: '1px solid rgba(255, 255, 255, 0.06)',
              }}
            >
              <p className="small mb-0">No transaction records found for this filter.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
