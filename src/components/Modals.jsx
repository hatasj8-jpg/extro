import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  X,
  QrCode,
  Copy,
  Check,
  ShieldCheck,
  Building,
  CreditCard,
  Landmark,
  Users,
  Send,
  Download,
  Headphones,
  Award,
  Sparkles,
  Percent,
  Clock,
  ChevronRight,
  ExternalLink,
  AlertTriangle,
  Lock
} from 'lucide-react';
import { sounds } from '../utils/audio';

export const Modals = () => {
  const {
    modalState,
    closeModal,
    finances,
    handleDeposit,
    submitManualRechargeUtr,
    initiatePayinOrder,
    verifyPayinOrder,
    handleWithdrawal,
    bankInfo,
    setBankInfo,
    user,
    isDemoMode,
    paymentConfig,
  } = useApp();

  // Deposit Form State (Minimum ₹700, SilkPay Collections / QR Gateway)
  const [depositAmount, setDepositAmount] = useState(700);
  const [depositUtr, setDepositUtr] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [payinLoading, setPayinLoading] = useState(false);
  const [activePayinOrder, setActivePayinOrder] = useState(null);
  const [isCheckingPayin, setIsCheckingPayin] = useState(false);

  // Withdraw Form State (Minimum ₹300, 20% Tax, Mon-Fri 7-9 AM, Profit only, Bank Account)
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawBank, setWithdrawBank] = useState({
    accountHolder: bankInfo?.accountHolder || '',
    bankName: bankInfo?.bankName || '',
    accountNumber: bankInfo?.accountNumber || '',
    ifscCode: bankInfo?.ifscCode || '',
  });

  useEffect(() => {
    if (bankInfo) {
      setWithdrawBank({
        accountHolder: bankInfo.accountHolder || (user?.phone ? `ARV_${user.phone.slice(-4)}` : 'ARV Trader'),
        bankName: bankInfo.bankName || '',
        accountNumber: bankInfo.accountNumber || '',
        ifscCode: bankInfo.ifscCode || '',
      });
    }
  }, [bankInfo, user?.phone]);

  // VIP Salary Chart modal tab
  const [salaryTab, setSalaryTab] = useState('salary'); // 'salary' | 'invite'

  // Bank Form State
  const [tempBank, setTempBank] = useState({ ...bankInfo });

  // Live Withdrawal Window Status
  const [windowState, setWindowState] = useState({ isOpen: false, isWeekday: true });

  useEffect(() => {
    const checkTime = () => {
      const now = new Date();
      const day = now.getDay(); // 0 = Sun, 1 = Mon ... 5 = Fri, 6 = Sat
      const isWeekday = day >= 1 && day <= 5;
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const startMin = 7 * 60; // 07:00 AM
      const endMin = 9 * 60; // 09:00 AM
      const isOpen = isWeekday && currentMinutes >= startMin && currentMinutes < endMin;
      setWindowState({ isOpen, isWeekday });
    };
    checkTime();
    const interval = setInterval(checkTime, 10000);
    return () => clearInterval(interval);
  }, []);

  // Support Chat State
  const [supportMessages, setSupportMessages] = useState([
    {
      sender: 'bot',
      text: 'Hello! Welcome to ARV 24/7 Official Support. How can we assist with your recharges, withdrawals, or trading today?',
      time: 'Just now',
    },
  ]);
  const [chatInput, setChatInput] = useState('');

  const handleSendChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    sounds.playClick();
    const userMsg = { sender: 'user', text: chatInput, time: 'Just now' };
    setSupportMessages((prev) => [...prev, userMsg]);
    const query = chatInput;
    setChatInput('');

    setTimeout(() => {
      let botReply =
        'Your request has been routed to our Official Telegram Support Desk. You can also connect directly on Telegram: @ARVCostomerService';
      if (query.toLowerCase().includes('deposit') || query.toLowerCase().includes('recharge')) {
        botReply =
          'Instant SilkPay Recharge: Minimum recharge is ₹700. Select your amount in the Recharge section to open the official gateway.';
      } else if (query.toLowerCase().includes('withdraw')) {
        botReply =
          'Withdrawal Rules: Open Monday to Friday from 07:00 AM to 09:00 AM. Only earned profits above your recharged principal can be withdrawn to your Bank Account (Min: ₹300, 20% tax applies).';
      } else if (query.toLowerCase().includes('salary')) {
        botReply =
          'Daily VIP broker salaries are credited automatically at 12:00 PM (noon). Check the VIP Salary Chart for full tier criteria.';
      }

      setSupportMessages((prev) => [
        ...prev,
        { sender: 'bot', text: botReply, time: 'Just now' },
      ]);
      sounds.playSuccess();
    }, 600);
  };

  const copyText = (txt, type) => {
    sounds.playSuccess();
    navigator.clipboard.writeText(txt);
    if (type === 'upi') {
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    }
  };

  const handleStartSilkPayin = async (customAmt) => {
    const amt = Number(customAmt || depositAmount);
    if (!amt || amt < 700) {
      alert('Minimum recharge amount is ₹700');
      return;
    }
    sounds.playClick();
    setPayinLoading(true);

    const activeUpiId = paymentConfig?.upiId || 'arvtrade@fam';
    const activeUpiName = paymentConfig?.upiName || 'ARV Exchange';

    try {
      const res = await initiatePayinOrder(amt);
      setPayinLoading(false);

      if (res && res.success && res.cashierUrl) {
        setActivePayinOrder(res);
        sounds.playSuccess();
        try {
          window.open(res.cashierUrl, '_blank');
        } catch (e) {
          console.warn('Popup blocked, falling back to embedded view');
        }
      } else {
        // Fallback to Instant Dynamic UPI QR mode without error popup
        const fallbackOrder = {
          merchantOrderNo: 'ORD-' + Date.now(),
          amount: amt,
          upiId: activeUpiId,
          upiName: activeUpiName,
          isFallbackUpi: true,
        };
        setActivePayinOrder(fallbackOrder);
        sounds.playSuccess();
      }
    } catch (err) {
      setPayinLoading(false);
      const fallbackOrder = {
        merchantOrderNo: 'ORD-' + Date.now(),
        amount: amt,
        upiId: activeUpiId,
        upiName: activeUpiName,
        isFallbackUpi: true,
      };
      setActivePayinOrder(fallbackOrder);
      sounds.playSuccess();
    }
  };
  const handleStartBladePayin = handleStartSilkPayin;

  // Auto-poll SilkPay transaction status when cashier is opened
  useEffect(() => {
    if (!activePayinOrder?.merchantOrderNo || !modalState.deposit) return;

    let isCancelled = false;
    let isVerifying = false;
    const interval = setInterval(async () => {
      if (isCancelled || isVerifying) return;
      isVerifying = true;
      try {
        const res = await verifyPayinOrder(activePayinOrder.merchantOrderNo, depositAmount);
        if (res?.success && !isCancelled) {
          isCancelled = true;
          clearInterval(interval);
          setActivePayinOrder(null);
          setDepositUtr('');
          closeModal('deposit');
          sounds.playSuccess();
          alert(`🎉 Payment of ₹${depositAmount.toLocaleString()} verified and credited!\nUTR: ${res.utr || activePayinOrder.merchantOrderNo}\nAccount balance updated.`);
        }
      } catch (e) {
        // quiet poll
      } finally {
        isVerifying = false;
      }
    }, 4000);

    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [activePayinOrder?.merchantOrderNo, modalState.deposit]);

  const handleCheckPayinStatus = async () => {
    if (!activePayinOrder?.merchantOrderNo) return;
    setIsCheckingPayin(true);
    sounds.playClick();

    const res = await verifyPayinOrder(activePayinOrder.merchantOrderNo, depositAmount);
    setIsCheckingPayin(false);

    if (res?.success) {
      sounds.playSuccess();
      alert(`🎉 Payment of ₹${depositAmount.toLocaleString()} verified successfully!\nUTR: ${res.utr || 'Confirmed'}\nAccount balance updated.`);
      closeModal('deposit');
      setActivePayinOrder(null);
      setDepositUtr('');
    } else {
      alert(res?.error || 'Payment not yet confirmed by gateway. Please complete payment in cashier or submit your 12-digit UPI UTR below.');
    }
  };

  const handleSubmitUtrCredit = async (e) => {
    if (e) e.preventDefault();
    if (!depositAmount || depositAmount < 700) {
      alert('Minimum recharge amount is ₹700');
      return;
    }

    const cleanUtr = depositUtr.trim();
    if (!cleanUtr || cleanUtr.length < 10) {
      alert('Please enter your 12-digit UPI UTR / Reference number from PhonePe, Paytm, or Google Pay.');
      return;
    }

    sounds.playClick();
    setPayinLoading(true);

    try {
      const res = await submitManualRechargeUtr(depositAmount, cleanUtr, 'SilkPay UPI');
      setPayinLoading(false);

      if (res && res.success) {
        sounds.playSuccess();
        if (res.autoVerified) {
          alert(`🎉 Recharge Verified by Gateway!\n\nAmount: ₹${depositAmount.toLocaleString()}\nUTR Reference: ${cleanUtr}\n\nYour account balance and trading capital have been credited.`);
        } else {
          alert(`📝 Recharge Request Submitted!\n\nAmount: ₹${depositAmount.toLocaleString()}\nUTR Reference: ${cleanUtr}\n\nStatus: Pending Admin Verification\nYour request has been submitted to Admin ('sir' panel). Once verified against bank records, your balance and 10% referral bonus will be credited.`);
        }
        closeModal('deposit');
        setActivePayinOrder(null);
        setDepositUtr('');
      } else {
        alert(res?.error || 'Could not process recharge submission. Please contact support.');
      }
    } catch (err) {
      setPayinLoading(false);
      alert('Error submitting recharge. Please try again.');
    }
  };

  const submitDeposit = (e) => {
    e.preventDefault();
    if (depositUtr.trim().length >= 10) {
      handleSubmitUtrCredit(e);
    } else {
      handleStartSilkPayin();
    }
  };

  // Financial calculations for withdrawal
  const currentTotalDeposit = Number(finances.totalDeposit || 0);
  const currentCapital = isDemoMode ? Number(finances.demoBalance || 50000) : Number(finances.availableCapital || 0);
  const maxWithdrawableProfit = Math.max(0, currentCapital - currentTotalDeposit);

  const numWithdrawAmt = Number(withdrawAmount) || 0;
  const withdrawTaxAmount = Number((numWithdrawAmt * 0.20).toFixed(2));
  const withdrawNetAmount = Number((numWithdrawAmt * 0.80).toFixed(2));

  const submitWithdraw = async (e) => {
    e.preventDefault();
    const amt = Number(withdrawAmount);
    if (!amt || amt < 300) {
      alert('Minimum withdrawal amount is ₹300');
      return;
    }
    if (!withdrawBank.accountNumber.trim()) {
      alert('Please enter your Bank Account Number');
      return;
    }
    if (!withdrawBank.ifscCode.trim()) {
      alert('Please enter your Bank IFSC Code');
      return;
    }
    if (amt > maxWithdrawableProfit) {
      alert(`Only earned profits (₹${maxWithdrawableProfit.toFixed(2)}) can be withdrawn. Your recharged principal of ₹${currentTotalDeposit.toLocaleString()} is locked.`);
      return;
    }

    const destinationPayload = {
      accountHolder: withdrawBank.accountHolder.trim() || (user?.phone ? `ARV_${user.phone.slice(-4)}` : 'ARV Trader'),
      bankName: withdrawBank.bankName.trim() || 'Bank Account',
      accountNumber: withdrawBank.accountNumber.trim(),
      ifscCode: withdrawBank.ifscCode.trim().toUpperCase(),
    };

    const ok = await handleWithdrawal(amt, destinationPayload);
    if (ok) {
      closeModal('withdraw');
      setWithdrawAmount('');
    }
  };

  const saveBank = (e) => {
    e.preventDefault();
    setBankInfo(tempBank);
    sounds.playSuccess();
    alert('Bank account details updated successfully!');
    closeModal('bankDetails');
  };

  return (
    <>
      {/* 1. RECHARGE MODAL - EXACT MATCH TO TARGET UI (BladePay Gateway) */}
      {modalState.deposit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-sm sm:max-w-md bg-[#131722] border border-slate-800 rounded-[28px] p-5 max-h-[92vh] overflow-y-auto no-scrollbar shadow-2xl relative text-slate-200">
            
            {activePayinOrder ? (
              /* =========================================================================
                 STEP 2: OFFICIAL GATEWAY CHECKOUT VIEW (SILKPAY API CASHIER & AUTO-VERIFY)
                 ========================================================================= */
              <div className="space-y-4">
                {/* Header with Back button */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setActivePayinOrder(null);
                    }}
                    className="flex items-center gap-1.5 text-xs font-bold text-cyan-400 hover:text-cyan-300 transition-all"
                  >
                    <span>← Change Amount</span>
                  </button>
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Official Payment Gateway
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePayinOrder(null);
                      closeModal('deposit');
                    }}
                    className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-all"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Amount & Order Ref Banner */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-cyan-950/60 to-blue-950/60 border border-cyan-500/30 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-slate-400 font-medium">Recharge Amount</div>
                    <div className="text-xl font-black text-cyan-300">₹{Number(activePayinOrder.amount || depositAmount).toLocaleString()}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Gateway Order</div>
                    <div className="text-xs font-mono font-bold text-slate-300">{activePayinOrder.merchantOrderNo}</div>
                  </div>
                </div>

                {/* Primary Direct Gateway Link Button */}
                {activePayinOrder.cashierUrl && (
                  <a
                    href={activePayinOrder.cashierUrl}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-black text-sm tracking-wide shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-center"
                  >
                    <ExternalLink size={16} className="stroke-[2.5]" />
                    <span>Pay with PhonePe / Paytm / GPay / QR</span>
                  </a>
                )}

                {/* Embedded Gateway Cashier Iframe */}
                {activePayinOrder.cashierUrl && (
                  <div className="rounded-2xl overflow-hidden border border-slate-700 bg-white shadow-xl">
                    <div className="bg-slate-900 px-3 py-1.5 flex items-center justify-between text-[11px] text-slate-300 border-b border-slate-800">
                      <span className="font-bold flex items-center gap-1">
                        <ShieldCheck size={13} className="text-emerald-400" />
                        <span>Secure SilkPay Cashier</span>
                      </span>
                      <a
                        href={activePayinOrder.cashierUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-cyan-400 hover:underline font-semibold"
                      >
                        Open Fullscreen ↗
                      </a>
                    </div>
                    <iframe
                      src={activePayinOrder.cashierUrl}
                      title="Payment Gateway Checkout"
                      className="w-full h-[360px] border-0 block bg-white"
                      allow="payment *; clipboard-read; clipboard-write; ambient-light-sensor;"
                    />
                  </div>
                )}

                {/* Instant Dynamic QR Code & 1-Click UPI Apps View (Fallback Mode) */}
                {!activePayinOrder.cashierUrl && (
                  <div className="space-y-3">
                    {/* Dynamic QR Code Card */}
                    <div className="p-4 rounded-2xl bg-white text-black flex flex-col items-center justify-center shadow-xl">
                      <div className="text-xs font-bold text-slate-800 mb-1">Scan QR Code with Any UPI App</div>
                      <div className="p-2 bg-white rounded-xl border-2 border-slate-200">
                        <img
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                            `upi://pay?pa=${activePayinOrder.upiId || 'arvtrade@fam'}&pn=${encodeURIComponent(activePayinOrder.upiName || 'ARV Exchange')}&am=${activePayinOrder.amount || depositAmount}&cu=INR&tn=${encodeURIComponent('Recharge ' + activePayinOrder.merchantOrderNo)}`
                          )}`}
                          alt="UPI QR Code"
                          className="w-48 h-48 block mx-auto rounded-lg"
                        />
                      </div>
                      <div className="text-[11px] font-bold text-slate-600 mt-2 flex items-center gap-1">
                        <Sparkles size={13} className="text-amber-500" />
                        <span>Amount to Pay: ₹{Number(activePayinOrder.amount || depositAmount).toLocaleString()}</span>
                      </div>
                    </div>

                    {/* UPI ID Copy Box */}
                    <div className="p-3 rounded-2xl bg-[#161d2d] border border-slate-700/60 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] text-slate-400 font-medium">Merchant UPI ID</div>
                        <div className="text-xs font-mono font-bold text-cyan-300">{activePayinOrder.upiId || 'arvtrade@fam'}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(activePayinOrder.upiId || 'arvtrade@fam', 'upi')}
                        className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-bold flex items-center gap-1 transition-all"
                      >
                        {copiedUpi ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                        <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    {/* 1-Click UPI App Launch Buttons */}
                    <div className="grid grid-cols-3 gap-2">
                      <a
                        href={`phonepe://pay?pa=${activePayinOrder.upiId || 'arvtrade@fam'}&pn=${encodeURIComponent(activePayinOrder.upiName || 'ARV Exchange')}&am=${activePayinOrder.amount || depositAmount}&cu=INR`}
                        className="py-2.5 px-2 rounded-xl bg-[#5f259f]/20 border border-[#5f259f]/50 hover:bg-[#5f259f]/40 text-center text-xs font-bold text-white transition-all flex flex-col items-center justify-center gap-1"
                      >
                        <span className="text-xs font-bold text-[#b388ff]">PhonePe</span>
                      </a>
                      <a
                        href={`paytmmp://pay?pa=${activePayinOrder.upiId || 'arvtrade@fam'}&pn=${encodeURIComponent(activePayinOrder.upiName || 'ARV Exchange')}&am=${activePayinOrder.amount || depositAmount}&cu=INR`}
                        className="py-2.5 px-2 rounded-xl bg-[#00baf2]/20 border border-[#00baf2]/50 hover:bg-[#00baf2]/40 text-center text-xs font-bold text-white transition-all flex flex-col items-center justify-center gap-1"
                      >
                        <span className="text-xs font-bold text-[#00baf2]">Paytm</span>
                      </a>
                      <a
                        href={`tez://upi/pay?pa=${activePayinOrder.upiId || 'arvtrade@fam'}&pn=${encodeURIComponent(activePayinOrder.upiName || 'ARV Exchange')}&am=${activePayinOrder.amount || depositAmount}&cu=INR`}
                        className="py-2.5 px-2 rounded-xl bg-[#ea4335]/20 border border-[#ea4335]/50 hover:bg-[#ea4335]/40 text-center text-xs font-bold text-white transition-all flex flex-col items-center justify-center gap-1"
                      >
                        <span className="text-xs font-bold text-[#ea4335]">Google Pay</span>
                      </a>
                    </div>
                  </div>
                )}

                {/* 12-Digit UTR Submission Box */}
                <div className="p-3.5 rounded-2xl bg-[#161d2d] border border-slate-700/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-cyan-300">
                      Step 2: Submit 12-Digit UPI UTR
                    </label>
                    <span className="text-[10px] text-slate-400">Manual Confirmation</span>
                  </div>
                  <input
                    type="text"
                    maxLength={16}
                    value={depositUtr}
                    onChange={(e) => setDepositUtr(e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
                    placeholder="Enter 12-digit UTR from payment receipt"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1422] border border-slate-700 text-xs font-mono font-bold text-emerald-400 placeholder-slate-500 outline-none focus:border-cyan-400 transition-all tracking-wider"
                  />
                  <button
                    type="button"
                    onClick={handleSubmitUtrCredit}
                    disabled={payinLoading || depositUtr.trim().length < 10}
                    className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-black rounded-xl text-xs shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50 transition-all"
                  >
                    {payinLoading ? (
                      <span className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Check size={14} className="stroke-[3]" />
                    )}
                    <span>Submit UTR & Claim Recharge</span>
                  </button>
                </div>

                {/* Auto Status Polling Indicator */}
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={handleCheckPayinStatus}
                    disabled={isCheckingPayin}
                    className="text-xs text-slate-400 hover:text-cyan-300 underline font-medium transition-all"
                  >
                    {isCheckingPayin ? 'Checking payment status with gateway...' : 'Checking payment status in background (Click to verify)'}
                  </button>
                </div>
              </div>
            ) : (
              /* =========================================================================
                 STEP 1: AMOUNT SELECTION & INITIALIZATION
                 ========================================================================= */
              <form onSubmit={submitDeposit} className="mt-4 space-y-4">
                {/* Section 1: Recharge method */}
                <div>
                  <label className="text-xs text-slate-400 font-medium block mb-2">
                    Recharge method
                  </label>
                  <div className="flex">
                    <button
                      type="button"
                      className="w-full py-3 px-4 rounded-2xl text-xs font-bold border border-cyan-400/80 bg-cyan-950/30 text-cyan-300 shadow-sm shadow-cyan-500/20 flex items-center justify-between transition-all"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-cyan-400 text-black font-black flex items-center justify-center text-[10px]">
                          SP
                        </div>
                        <span className="text-sm font-bold text-white">SilkPay UPI Fast QR</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-400 text-black uppercase">
                        Instant
                      </span>
                    </button>
                  </div>
                </div>

                {/* Section 2: Recharge amount */}
                <div>
                  <label className="text-xs text-slate-400 font-medium block mb-2">
                    Recharge amount (₹)
                  </label>

                  {/* Input Field */}
                  <div className="relative mb-3">
                    <input
                      type="number"
                      min="700"
                      step="100"
                      value={depositAmount || ''}
                      onChange={(e) => setDepositAmount(Number(e.target.value))}
                      placeholder="Please enter the recharge amount (Min ₹700)"
                      className="w-full px-4 py-3 rounded-2xl bg-[#1a2130] border border-slate-800/90 text-sm font-semibold text-white placeholder-slate-500 outline-none focus:border-cyan-500/60 transition-all"
                      required
                    />
                  </div>

                  {/* 3x3 Preset Grid */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {[700, 1000, 2000, 5000, 6000, 7000, 8000, 9000, 10000].map((amt) => {
                      const isSelected = Number(depositAmount) === amt;
                      return (
                        <button
                          type="button"
                          key={amt}
                          onClick={() => {
                            sounds.playClick();
                            setDepositAmount(amt);
                          }}
                          className={`py-3 rounded-2xl text-xs font-semibold transition-all flex items-center justify-center ${
                            isSelected
                              ? 'bg-[#1e2a3d] border border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/15'
                              : 'bg-[#1a2130] border border-slate-800/80 text-slate-300 hover:text-white hover:border-slate-700'
                          }`}
                        >
                          ₹{amt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Quick UTR Field for users who already made payment */}
                <div className="p-3.5 rounded-2xl bg-[#161d2d] border border-slate-700/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <span>💳 Already Paid? Enter 12-Digit UTR</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    maxLength={16}
                    value={depositUtr}
                    onChange={(e) => setDepositUtr(e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
                    placeholder="e.g. 431092817263 (Optional)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1422] border border-slate-700 text-xs font-mono font-bold text-emerald-400 placeholder-slate-500 outline-none focus:border-cyan-400 transition-all tracking-wider"
                  />
                </div>

                {/* Primary Proceed CTA Button */}
                <button
                  type="submit"
                  disabled={payinLoading}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 border border-cyan-400/30 text-white font-bold text-sm tracking-wide shadow-lg shadow-cyan-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {payinLoading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Generating UPI QR...
                    </span>
                  ) : depositUtr.trim().length >= 10 ? (
                    <span>Submit UTR & Credit Account</span>
                  ) : (
                    <span>Proceed & Open UPI QR Code</span>
                  )}
                </button>

                {/* Section 3: Notice */}
                <div className="pt-2 text-xs text-slate-400 space-y-2 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-medium text-slate-300">
                    <span className="text-slate-400">ⓘ</span>
                    <span>Notice</span>
                  </div>
                  <p className="m-0 text-[11px] text-slate-400">
                    1. The minimum recharge amount for ARV is <strong>RS 700</strong>, and there is no limit on the recharge amount and number of recharges.
                  </p>
                  <p className="m-0 text-[11px] text-slate-400">
                    2. When your payment fails, please contact our official Customer Support{' '}
                    <a
                      href="https://t.me/ARVCostomerService"
                      target="_blank"
                      rel="noreferrer"
                      className="text-cyan-400 font-bold underline"
                    >
                      @ARVCostomerService
                    </a>
                    .
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 2. WITHDRAW MODAL - BANK ACCOUNT ONLY & PROFIT WITHDRAWAL (Min ₹300, 20% Tax Deduction, Mon-Fri 7-9 AM, Manual Admin Approval) */}
      {modalState.withdraw && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-sm sm:max-w-md bg-[#131722] border border-slate-800 rounded-[28px] p-5 max-h-[92vh] overflow-y-auto no-scrollbar shadow-2xl relative text-slate-200">
            {/* Header: Chevron Back + Centered "Withdraw" */}
            <div className="relative flex items-center justify-center pb-3.5 border-b border-slate-800/80">
              <button
                type="button"
                onClick={() => closeModal('withdraw')}
                className="absolute left-0 p-1.5 rounded-full hover:bg-slate-800/80 text-slate-400 hover:text-white transition-all"
              >
                <X size={20} />
              </button>
              <h2 className="text-base font-bold text-white tracking-wide">
                Withdraw
              </h2>
            </div>

            {/* Withdrawal Window Time Status Banner */}
            <div
              className={`mt-3.5 p-3 rounded-2xl border flex items-center justify-between text-xs ${
                windowState.isOpen
                  ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-950/20 border-amber-500/30 text-amber-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Clock size={16} className={windowState.isOpen ? 'text-emerald-400' : 'text-amber-400'} />
                <div>
                  <div className="font-bold">
                    {windowState.isOpen ? '🟢 Withdrawal Window Active' : '🔴 Withdrawal Window Closed'}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Monday to Friday (07:00 AM – 09:00 AM IST)
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={submitWithdraw} className="mt-4 space-y-4">
              {/* Financial Balances Card (Withdrawable Profit vs Locked Principal) */}
              <div className="rounded-2xl bg-[#1a2130] border border-slate-800/90 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-semibold">
                      Withdrawable Profit (6% Yield)
                    </div>
                    <div className="text-xl font-bold font-mono text-cyan-300 mt-0.5">
                      ₹{maxWithdrawableProfit.toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setWithdrawAmount(maxWithdrawableProfit > 0 ? maxWithdrawableProfit : 0);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-cyan-950/50 hover:bg-cyan-900/50 text-cyan-300 font-bold text-xs border border-cyan-500/40 transition-all"
                  >
                    MAX
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Lock size={12} className="text-amber-400" />
                    <span>Locked Principal:</span>
                  </span>
                  <span className="font-mono font-semibold text-slate-300">
                    ₹{currentTotalDeposit.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Payout Method (Bank Account Transfer) */}
              <div>
                <label className="text-xs text-slate-400 font-medium block mb-2">
                  Payout method
                </label>
                <div className="w-full p-2.5 rounded-2xl border border-cyan-400/80 bg-cyan-950/30 text-white flex items-center justify-between shadow-sm shadow-cyan-500/15">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-xl bg-cyan-400 text-black flex items-center justify-center font-black text-xs">
                      <Landmark size={15} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-cyan-300">Bank Account Payout</div>
                      <div className="text-[10px] text-slate-400">Direct Bank NEFT / IMPS Settlement</div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-400 text-black uppercase">
                    Active
                  </span>
                </div>
              </div>

              {/* Bank Account Details Inputs */}
              <div className="space-y-3 p-3.5 rounded-2xl bg-[#1a2130] border border-slate-800/90">
                <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <CreditCard size={14} className="text-cyan-400" />
                  <span>Beneficiary Bank Account</span>
                </div>

                {/* Account Holder Name */}
                <div>
                  <label className="text-[11px] text-slate-400 font-medium block mb-1">
                    Account Holder Name
                  </label>
                  <input
                    type="text"
                    value={withdrawBank.accountHolder}
                    onChange={(e) => setWithdrawBank(prev => ({ ...prev, accountHolder: e.target.value }))}
                    placeholder="Enter account holder name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#121824] border border-slate-800 text-xs font-semibold text-white placeholder-slate-500 outline-none focus:border-cyan-500/60 transition-all"
                    required
                  />
                </div>

                {/* Bank Name */}
                <div>
                  <label className="text-[11px] text-slate-400 font-medium block mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={withdrawBank.bankName}
                    onChange={(e) => setWithdrawBank(prev => ({ ...prev, bankName: e.target.value }))}
                    placeholder="e.g. State Bank of India, HDFC Bank, ICICI"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#121824] border border-slate-800 text-xs font-semibold text-white placeholder-slate-500 outline-none focus:border-cyan-500/60 transition-all"
                    required
                  />
                </div>

                {/* Bank Account Number */}
                <div>
                  <label className="text-[11px] text-slate-400 font-medium block mb-1">
                    Bank Account Number
                  </label>
                  <input
                    type="text"
                    value={withdrawBank.accountNumber}
                    onChange={(e) => setWithdrawBank(prev => ({ ...prev, accountNumber: e.target.value }))}
                    placeholder="Enter full bank account number"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#121824] border border-slate-800 text-xs font-mono font-semibold text-white placeholder-slate-500 outline-none focus:border-cyan-500/60 transition-all"
                    required
                  />
                </div>

                {/* IFSC Code */}
                <div>
                  <label className="text-[11px] text-slate-400 font-medium block mb-1">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    value={withdrawBank.ifscCode}
                    onChange={(e) => setWithdrawBank(prev => ({ ...prev, ifscCode: e.target.value.toUpperCase() }))}
                    placeholder="e.g. SBIN0001234, HDFC0000456"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#121824] border border-slate-800 text-xs font-mono font-semibold text-white uppercase placeholder-slate-500 outline-none focus:border-cyan-500/60 transition-all"
                    required
                  />
                </div>
              </div>

              {/* Withdrawal Amount Input & Quick Presets */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs text-slate-400 font-medium">
                    Withdrawal amount (₹)
                  </label>
                  <span className="text-[11px] text-slate-400">
                    Min: ₹300
                  </span>
                </div>
                <input
                  type="number"
                  min="300"
                  max={maxWithdrawableProfit || 300}
                  value={withdrawAmount || ''}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="Min ₹300 (Only profit withdrawable)"
                  className="w-full px-4 py-3 rounded-2xl bg-[#1a2130] border border-slate-800/90 text-sm font-semibold text-white placeholder-slate-500 outline-none focus:border-cyan-500/60 transition-all"
                  required
                />

                {/* Preset Chips */}
                <div className="grid grid-cols-4 gap-2 mt-2.5">
                  {[300, 500, 1000, 2000].map((amt) => (
                    <button
                      type="button"
                      key={amt}
                      onClick={() => {
                        sounds.playClick();
                        setWithdrawAmount(amt);
                      }}
                      className="py-2 rounded-xl bg-[#1a2130] border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-700 transition-all"
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fee & Net Received Calculation Breakdown */}
              <div className="space-y-1.5 bg-[#1a2130] p-3 rounded-2xl border border-slate-800/80 text-xs">
                <div className="flex items-center justify-between text-slate-400">
                  <span>Gross Withdrawal:</span>
                  <span className="font-mono text-white font-semibold">₹{numWithdrawAmt.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between text-amber-400">
                  <span>Withdrawal Tax (20%):</span>
                  <span className="font-mono font-semibold">-₹{withdrawTaxAmount.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between text-cyan-300 pt-1.5 border-t border-slate-800 font-bold">
                  <span>Actual Net to Receive:</span>
                  <span className="font-mono text-sm font-bold">₹{withdrawNetAmount.toLocaleString()}</span>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#2c364d] to-[#252f44] hover:from-[#374461] hover:to-[#2e3b56] border border-slate-700/60 text-white font-bold text-sm tracking-wide shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <span>Submit Withdrawal Request</span>
              </button>

              {/* Section: Notice */}
              <div className="pt-2 text-xs text-slate-400 space-y-2 leading-relaxed">
                <div className="flex items-center gap-1.5 font-medium text-slate-300">
                  <span className="text-slate-400">ⓘ</span>
                  <span>Notice</span>
                </div>
                <p className="m-0 text-[11px] text-slate-400">
                  1. Monday to Friday <strong>07:00 AM – 09:00 AM</strong> only (2-hour daily window).
                </p>
                <p className="m-0 text-[11px] text-slate-400">
                  2. Only earned profits from daily 6% quantification can be withdrawn. Recharged principal remains locked to produce continuous daily earnings.
                </p>
                <p className="m-0 text-[11px] text-slate-400">
                  3. Minimum withdrawal is <strong>RS 300</strong> with standard 20% tax deduction.
                </p>
                <p className="m-0 text-[11px] text-slate-400">
                  4. Withdrawals are verified and processed manually by the admin team directly to your registered bank account.
                </p>
                <p className="m-0 text-[11px] text-slate-400">
                  5. For questions or support, contact{' '}
                  <a
                    href="https://t.me/ARVCostomerService"
                    target="_blank"
                    rel="noreferrer"
                    className="text-cyan-400 font-bold underline"
                  >
                    @ARVCostomerService
                  </a>
                  .
                </p>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. VIP SALARY CHART & REWARDS MODAL */}
      {modalState.salaryChart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-lg bg-[#0a0f19] border border-amber-500/40 rounded-3xl p-4 max-h-[92vh] overflow-y-auto no-scrollbar shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
                  <Award size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white uppercase tracking-wide">ARV VIP SALARY CHART</h3>
                  <span className="text-[10px] text-amber-300 font-bold flex items-center gap-1">
                    <Clock size={11} /> Daily Salary at 12:00 PM | 10% Commission
                  </span>
                </div>
              </div>
              <button
                onClick={() => closeModal('salaryChart')}
                className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="grid grid-cols-2 gap-2 my-3">
              <button
                type="button"
                onClick={() => setSalaryTab('salary')}
                className={`py-2 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 ${
                  salaryTab === 'salary'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-md'
                    : 'bg-[#101726] border border-slate-800 text-slate-300'
                }`}
              >
                <Award size={14} />
                <span>VIP Salary Table</span>
              </button>
              <button
                type="button"
                onClick={() => setSalaryTab('invite')}
                className={`py-2 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 ${
                  salaryTab === 'invite'
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-black shadow-md'
                    : 'bg-[#101726] border border-slate-800 text-slate-300'
                }`}
              >
                <Users size={14} />
                <span>Invite & Tree Rules</span>
              </button>
            </div>

            {/* Poster & Table Content */}
            <div className="space-y-3">
              {salaryTab === 'salary' ? (
                <div className="space-y-3">
                  {/* Clean Interactive VIP Salary & Reward Table */}
                  <div className="rounded-2xl overflow-hidden border border-amber-500/30 bg-[#070c18] p-2">
                    <div className="text-center font-black text-amber-300 text-xs py-1.5 uppercase tracking-wider bg-amber-500/10 rounded-xl mb-2">
                      ARV Official Broker Class Salary & Reward System
                    </div>
                    <div className="overflow-x-auto no-scrollbar">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-700 bg-[#0e172a] text-[11px] text-slate-300">
                            <th className="py-2 px-2.5 font-bold text-amber-400">Broker Class</th>
                            <th className="py-2 px-2 text-center font-bold">Team L1</th>
                            <th className="py-2 px-2 text-center font-bold">Team User</th>
                            <th className="py-2 px-2.5 text-right font-bold text-yellow-300 bg-amber-500/10">Daily Salary</th>
                            <th className="py-2 px-2.5 text-right font-bold text-emerald-400 bg-emerald-500/10">One-Time Reward</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80 font-mono text-[11px]">
                          {[
                            { vip: 'VIP 1', l1: '5', team: '22', salary: '₹500', reward: '₹300' },
                            { vip: 'VIP 2', l1: '12', team: '55', salary: '₹900', reward: '₹1,000' },
                            { vip: 'VIP 3', l1: '35', team: '150', salary: '₹1,800', reward: '₹2,200' },
                            { vip: 'VIP 4', l1: '50', team: '200', salary: '₹2,500', reward: '₹3,000' },
                            { vip: 'VIP 5', l1: '62', team: '300', salary: '₹4,000', reward: '₹5,000' },
                            { vip: 'VIP 6', l1: '100', team: '500', salary: '₹6,000', reward: '₹10,000' },
                            { vip: 'VIP 7', l1: '200', team: '1000', salary: '₹11,000', reward: '₹30,000' },
                          ].map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-800/40 transition-colors">
                              <td className="py-2 px-2.5 font-bold text-white font-sans">{row.vip}</td>
                              <td className="py-2 px-2 text-center text-slate-300">{row.l1}</td>
                              <td className="py-2 px-2 text-center text-slate-300">{row.team}</td>
                              <td className="py-2 px-2.5 text-right font-bold text-yellow-300 bg-amber-500/5">{row.salary}</td>
                              <td className="py-2 px-2.5 text-right font-bold text-emerald-400 bg-emerald-500/5">{row.reward}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Work Requirements & Notes for Brokers */}
                  <div className="p-3.5 rounded-2xl bg-[#0f1728] border border-slate-800 space-y-2 text-xs text-slate-300">
                    <div className="font-bold text-amber-300 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                      <span>⭐</span>
                      <span>Work Requirements & Notes for Brokers:</span>
                    </div>
                    <div className="space-y-1.5 text-[11px] leading-relaxed text-slate-300">
                      <div className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-amber-500 text-black flex items-center justify-center font-bold text-[9px] flex-shrink-0 mt-0.5">1</span>
                        <span>Actively promote platform activities and invite friends to join.</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-amber-500 text-black flex items-center justify-center font-bold text-[9px] flex-shrink-0 mt-0.5">2</span>
                        <span>When your team reaches the required members, contact Customer Service to upgrade to VIP. <strong>Daily salary is automatically paid at afternoon 12:00 PM.</strong></span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-amber-500 text-black flex items-center justify-center font-bold text-[9px] flex-shrink-0 mt-0.5">3</span>
                        <span><strong>10% First Deposit Commission</strong> is credited directly to your balance at <strong>12:00 PM</strong> daily.</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-2xl overflow-hidden border border-cyan-500/30 bg-[#070c18] p-3 text-center">
                    <div className="text-sm font-black text-cyan-300 uppercase tracking-wide">
                      📣 Invite Friends & Get 10% Commission
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Earn 10% direct commission on the first deposit of every user you invite!
                    </p>
                  </div>
                  {/* Team Rules Summary */}
                  <div className="p-3.5 rounded-2xl bg-[#0f1728] border border-slate-800 space-y-2 text-xs text-slate-300">
                    <div className="font-bold text-cyan-300 text-[11px] uppercase tracking-wider">
                      Team Commission Rules:
                    </div>
                    <p className="m-0 text-[11px] leading-relaxed">
                      • <strong>10% First Recharge Commission</strong> on all direct A-Level users you invite. Credited daily at 12:00 PM.
                    </p>
                    <p className="m-0 text-[11px] leading-relaxed">
                      • Reach <strong>22 recharge members (5 L1)</strong> to unlock <strong>VIP 1</strong>: ₹500 Daily Salary + ₹300 One-time Reward!
                    </p>
                    <p className="m-0 text-[11px] leading-relaxed">
                      • Reach <strong>1000 recharge members (200 L1)</strong> to unlock <strong>VIP 7</strong>: ₹11,000 Daily Salary + ₹30,000 One-time Reward!
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. TEAM / REFERRAL MODAL */}
      {modalState.team && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-[#0a0f19] border border-amber-500/30 rounded-3xl p-5 max-h-[90vh] overflow-y-auto no-scrollbar shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400">
                  <Users size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white uppercase">MY TEAM AFFILIATE</h3>
                  <span className="text-[10px] text-slate-400">Multi-Tier Revenue System</span>
                </div>
              </div>
              <button
                onClick={() => closeModal('team')}
                className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Referral Link / URL Box */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-amber-950/40 border border-amber-500/30">
                <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wide">My Referral Link / URL</div>
                <div className="flex items-center justify-between gap-2 mt-2 bg-[#121927] p-2 rounded-xl border border-slate-700/60">
                  <span className="text-xs font-mono text-cyan-300 truncate select-all">
                    {`${typeof window !== 'undefined' ? window.location.origin : 'https://wealthx7.com'}/?r=${user?.refId || ''}`}
                  </span>
                  <button
                    onClick={() => copyText(`${typeof window !== 'undefined' ? window.location.origin : 'https://wealthx7.com'}/?r=${user?.refId || ''}`, 'upi')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex-shrink-0 active:scale-95 transition-all"
                  >
                    <Copy size={13} />
                    <span>Copy</span>
                  </button>
                </div>
                <span className="text-[10px] text-slate-400 mt-1.5 block">
                  Share this invitation link with users to register directly. Unlimited invitations allowed.
                </span>
              </div>

              {/* 3 Tier Rates Breakdown */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-[#0f1728] border border-slate-800 p-2.5 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Tier 1</div>
                  <div className="text-lg font-black text-emerald-400 mt-0.5">10%</div>
                  <div className="text-[9px] text-slate-500">Direct First Dep</div>
                </div>
                <div className="rounded-xl bg-[#0f1728] border border-slate-800 p-2.5 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Tier 2</div>
                  <div className="text-lg font-black text-cyan-400 mt-0.5">0%</div>
                  <div className="text-[9px] text-slate-500">Sub-Affiliates</div>
                </div>
                <div className="rounded-xl bg-[#0f1728] border border-slate-800 p-2.5 text-center">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Tier 3</div>
                  <div className="text-lg font-black text-amber-400 mt-0.5">0%</div>
                  <div className="text-[9px] text-slate-500">Network Yield</div>
                </div>
              </div>

              {/* Button to view full salary chart */}
              <button
                type="button"
                onClick={() => {
                  closeModal('team');
                  modalState.salaryChart = true;
                }}
                className="w-full py-2.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-amber-500/30 transition-all"
              >
                <Award size={15} />
                <span>View Full VIP Salary Chart Posters</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. BANK DETAILS MODAL */}
      {modalState.bankDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-[#0a0f19] border border-slate-800 rounded-3xl p-5 max-h-[90vh] overflow-y-auto no-scrollbar shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Landmark size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white uppercase">BANK ACCOUNT SETTINGS</h3>
                  <span className="text-[10px] text-slate-400">For Direct Egress Settlements</span>
                </div>
              </div>
              <button
                onClick={() => closeModal('bankDetails')}
                className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={saveBank} className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 uppercase">Account Holder Name</label>
                <input
                  type="text"
                  value={tempBank.accountHolder}
                  onChange={(e) => setTempBank({ ...tempBank, accountHolder: e.target.value })}
                  className="w-full mt-1 px-4 py-2.5 rounded-xl bg-[#121a2c] border border-slate-700 text-xs font-semibold text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 uppercase">Bank Name</label>
                <input
                  type="text"
                  value={tempBank.bankName}
                  onChange={(e) => setTempBank({ ...tempBank, bankName: e.target.value })}
                  className="w-full mt-1 px-4 py-2.5 rounded-xl bg-[#121a2c] border border-slate-700 text-xs font-semibold text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 uppercase">Bank Account Number</label>
                <input
                  type="text"
                  value={tempBank.accountNumber}
                  onChange={(e) => setTempBank({ ...tempBank, accountNumber: e.target.value })}
                  className="w-full mt-1 px-4 py-2.5 rounded-xl bg-[#121a2c] border border-slate-700 text-xs font-mono font-semibold text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 uppercase">IFSC Code</label>
                <input
                  type="text"
                  value={tempBank.ifscCode}
                  onChange={(e) => setTempBank({ ...tempBank, ifscCode: e.target.value.toUpperCase() })}
                  placeholder="e.g. SBIN0001234"
                  className="w-full mt-1 px-4 py-2.5 rounded-xl bg-[#121a2c] border border-slate-700 text-xs font-mono font-semibold text-white outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full mt-2 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs tracking-wide shadow-md active:scale-95 transition-all"
              >
                SAVE BANK DETAILS
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 6. 24/7 SUPPORT & OFFICIAL TELEGRAM MODAL */}
      {modalState.support && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-[#0a0f19] border border-slate-800 rounded-3xl p-5 max-h-[90vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Headphones size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white uppercase">24/7 CUSTOMER SUPPORT</h3>
                  <span className="text-[10px] text-emerald-400">● Official Telegram Support</span>
                </div>
              </div>
              <button
                onClick={() => closeModal('support')}
                className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Direct Telegram Channel Button */}
            <div className="mt-3">
              <a
                href="https://t.me/ARVCostomerService"
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-blue-600 via-sky-500 to-blue-600 hover:from-blue-500 hover:to-sky-400 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 transition-all text-decoration-none"
              >
                <Send size={16} />
                <span>Contact Telegram: @ARVCostomerService</span>
                <ExternalLink size={13} />
              </a>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 my-3 overflow-y-auto space-y-3 p-2 no-scrollbar max-h-56">
              {supportMessages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] p-3 rounded-2xl text-xs ${
                      msg.sender === 'user'
                        ? 'bg-emerald-600 text-white rounded-br-none'
                        : 'bg-[#152033] text-slate-200 border border-slate-700/80 rounded-bl-none'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[9px] text-slate-500 mt-1">{msg.time}</span>
                </div>
              ))}
            </div>

            {/* Message Input */}
            <form onSubmit={handleSendChat} className="flex items-center gap-2 pt-2 border-t border-slate-800">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type your question..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#121a2c] border border-slate-700 text-xs text-white outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold active:scale-95 transition-all"
              >
                <Send size={16} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 7. ABOUT ENTERPRISE MODAL */}
      {modalState.about && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-[#0a0f19] border border-slate-800 rounded-3xl p-5 max-h-[90vh] overflow-y-auto no-scrollbar shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white uppercase">ABOUT ARV ENTERPRISE</h3>
                  <span className="text-[10px] text-slate-400">Reg. FinTech Node #847291</span>
                </div>
              </div>
              <button
                onClick={() => closeModal('about')}
                className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-slate-300 leading-relaxed">
              <p>
                <strong>ARV Financial Platform</strong> is an ultra-low latency quantitative trading & AI arbitrage protocol designed for mobile and web users worldwide.
              </p>
              <div className="rounded-xl bg-[#0f1728] p-3 border border-slate-800 space-y-1.5 font-mono text-[11px]">
                <div>• Enterprise Grade AES-256 SSL Encryption</div>
                <div>• Instant 1-second Tick Execution Engine</div>
                <div>• 100% Reserve Backed Vault Settlement</div>
                <div>• Automated UPI Fast QR Ingress & Payouts</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. CHANNEL MODAL */}
      {modalState.channel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-[#0a0f19] border border-sky-500/30 rounded-3xl p-5 max-h-[90vh] overflow-y-auto no-scrollbar shadow-2xl text-center">
            <div className="w-16 h-16 rounded-3xl bg-sky-500/20 border border-sky-400/40 text-sky-400 mx-auto flex items-center justify-center mb-3">
              <Send size={32} />
            </div>

            <h3 className="text-lg font-black text-white uppercase">OFFICIAL TELEGRAM CHANNEL</h3>
            <p className="text-xs text-slate-400 mt-1">
              Join active members for VIP signals, daily giveaways & 99.4% accuracy prediction alerts!
            </p>

            <div className="mt-5 space-y-2.5">
              <button
                onClick={() => {
                  sounds.playSuccess();
                  window.open('https://t.me/ARV_Exchange', '_blank');
                  closeModal('channel');
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-extrabold text-sm shadow-lg shadow-sky-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <Send size={18} />
                <span>JOIN TELEGRAM CHANNEL (@ARV_Exchange)</span>
              </button>

              <button
                onClick={() => closeModal('channel')}
                className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs hover:text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. TRADE RESULT POPUP */}
      {modalState.tradeResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div
            className={`w-full max-w-xs rounded-3xl p-6 text-center border shadow-2xl ${
              modalState.tradeResult.isWin
                ? 'bg-[#0b1a16] border-emerald-500 shadow-emerald-500/20'
                : 'bg-[#1a0f12] border-red-500 shadow-red-500/20'
            }`}
          >
            <div
              className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center text-3xl mb-3 shadow-lg ${
                modalState.tradeResult.isWin
                  ? 'bg-emerald-500/20 border-2 border-emerald-400 text-emerald-400'
                  : 'bg-red-500/20 border-2 border-red-400 text-red-400'
              }`}
            >
              {modalState.tradeResult.isWin ? '🏆' : '📉'}
            </div>

            <h3
              className={`text-2xl font-black uppercase tracking-tight ${
                modalState.tradeResult.isWin ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {modalState.tradeResult.isWin ? 'OPTION WIN!' : 'SETTLED LOSS'}
            </h3>

            <p className="text-xs text-slate-400 mt-1 font-semibold">
              {modalState.tradeResult.pair} ({modalState.tradeResult.direction === 'UP' ? '▲ BUY UP' : '▼ BUY DOWN'})
            </p>

            <div className="my-4 py-3 rounded-2xl bg-black/40 border border-slate-800">
              <div className="text-[11px] text-slate-400 uppercase font-bold">Settlement Profit</div>
              <div
                className={`text-3xl font-black font-mono tracking-tight mt-0.5 ${
                  modalState.tradeResult.isWin ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {modalState.tradeResult.isWin
                  ? `+₹${modalState.tradeResult.payout.toLocaleString()}`
                  : `-₹${modalState.tradeResult.amount.toLocaleString()}`}
              </div>
            </div>

            <button
              onClick={() => {
                sounds.playClick();
                closeModal('tradeResult');
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 text-black font-black text-xs tracking-wide active:scale-95 transition-all shadow-md"
            >
              CONTINUE TRADING
            </button>
          </div>
        </div>
      )}
    </>
  );
};
