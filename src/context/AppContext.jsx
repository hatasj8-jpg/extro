import React, { createContext, useContext, useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import { sounds } from '../utils/audio';
import {
  registerUserInDatabase,
  loginUserFromDatabase,
  recordTransactionInDatabase,
  syncFinancesToDatabase,
  fetchTeamMembersFromDatabase,
  subscribeToUserData,
  subscribeToUserTransactions,
  executeSilkPayPayout,
  createSilkPayPayin,
  checkSilkPayPayinStatus,
  submitUserRechargeRequest,
  creditReferralBonus,
  subscribeToPlatformPaymentConfig,
  DEFAULT_PAYMENT_CONFIG,
} from '../firebase';

const AppContext = createContext();

export const VIP_LEVELS_CONFIG = {
  'VIP 0': { salary: 0, reward: 0, l1Required: 0, teamRequired: 0 },
  'VIP 1': { salary: 500, reward: 300, l1Required: 5, teamRequired: 22 },
  'VIP 2': { salary: 900, reward: 1000, l1Required: 12, teamRequired: 55 },
  'VIP 3': { salary: 1800, reward: 2200, l1Required: 35, teamRequired: 150 },
  'VIP 4': { salary: 2500, reward: 3000, l1Required: 50, teamRequired: 200 },
  'VIP 5': { salary: 4000, reward: 5000, l1Required: 62, teamRequired: 300 },
  'VIP 6': { salary: 6000, reward: 10000, l1Required: 100, teamRequired: 500 },
  'VIP 7': { salary: 11000, reward: 30000, l1Required: 200, teamRequired: 1000 },
};

export const VIP_SALARY_MAP = {
  'VIP 0': 0,
  'VIP 1': 500,
  'VIP 2': 900,
  'VIP 3': 1800,
  'VIP 4': 2500,
  'VIP 5': 4000,
  'VIP 6': 6000,
  'VIP 7': 11000,
};

export const VIP_REWARD_MAP = {
  'VIP 0': 0,
  'VIP 1': 300,
  'VIP 2': 1000,
  'VIP 3': 2200,
  'VIP 4': 3000,
  'VIP 5': 5000,
  'VIP 6': 10000,
  'VIP 7': 30000,
};

export const SYMBOLS_LIST = [
  { id: 'BTCUSDT', name: 'BTC/USDT', symbol: 'BTCUSDT', base: 'BTC', price: 79556.00, change: 1.75, iconColor: '#F7931A', iconLetter: '₿' },
  { id: 'XTZUSDT', name: 'XTZ/USDT', symbol: 'XTZUSDT', base: 'XTZ', price: 0.28, change: 9.95, iconColor: '#2C7DF7', iconLetter: 'ꜩ' },
  { id: 'BCHUSDT', name: 'BCH/USDT', symbol: 'BCHUSDT', base: 'BCH', price: 289.60, change: -4.30, iconColor: '#8DC351', iconLetter: 'Ƀ' },
  { id: 'AVAXUSDT', name: 'AVAX/USDT', symbol: 'AVAXUSDT', base: 'AVAX', price: 28.45, change: -0.67, iconColor: '#E84142', iconLetter: '▲' },
  { id: 'LTCUSDT', name: 'LTC/USDT', symbol: 'LTCUSDT', base: 'LTC', price: 88.10, change: -0.08, iconColor: '#345D9D', iconLetter: 'Ł' },
  { id: 'ETHUSDT', name: 'ETH/USDT', symbol: 'ETHUSDT', base: 'ETH', price: 3450.20, change: 0.02, iconColor: '#627EEA', iconLetter: 'Ξ' },
  { id: 'RPLUSDT', name: 'RPL/USDT', symbol: 'RPLUSDT', base: 'RPL', price: 6.24, change: -0.04, iconColor: '#F67B54', iconLetter: 'Ⓡ' },
  { id: 'DOTUSDT', name: 'DOT/USDT', symbol: 'DOTUSDT', base: 'DOT', price: 4.382, change: -0.0198, iconColor: '#E6007A', iconLetter: '●' },
  { id: 'ARBUSDT', name: 'ARB/USDT', symbol: 'ARBUSDT', base: 'ARB', price: 0.4942, change: 0.0222, iconColor: '#28A0F0', iconLetter: '◆' },
  { id: 'CRVUSDT', name: 'CRV/USDT', symbol: 'CRVUSDT', base: 'CRV', price: 0.5210, change: 0.00, iconColor: '#A537FD', iconLetter: 'ℂ' },
  { id: 'APTUSDT', name: 'APT/USDT', symbol: 'APTUSDT', base: 'APT', price: 8.94, change: 1.25, iconColor: '#00D084', iconLetter: '₳' },
  { id: 'ATOMUSDT', name: 'ATOM/USDT', symbol: 'ATOMUSDT', base: 'ATOM', price: 4.62, change: 0.85, iconColor: '#2E3148', iconLetter: '⚛' },
  { id: 'ETCUSDT', name: 'ETC/USDT', symbol: 'ETCUSDT', base: 'ETC', price: 18.75, change: 0.45, iconColor: '#34FA99', iconLetter: '⟠' },
  { id: 'BNBUSDT', name: 'BNB/USDT', symbol: 'BNBUSDT', base: 'BNB', price: 590.10, change: 2.10, iconColor: '#F3BA2F', iconLetter: '◈' },
];

export const AppProvider = ({ children }) => {
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'options' | 'wallet' | 'mine'
  const [activeView, setActiveView] = useState('main'); // 'main' | 'call-put'
  
  // User Profile
  const defaultUser = {
    phone: '',
    refId: '',
    vipLevel: 'VIP 0',
    isLoggedIn: false,
  };
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('wealthx_user');
      return saved ? JSON.parse(saved) : defaultUser;
    } catch {
      return defaultUser;
    }
  });

  // Financial Vault State
  const defaultFinances = {
    availableCapital: 0,
    accumulatedSalary: 0,
    totalDeposit: 0,
    totalWithdrawal: 0,
    commissions: 0,
    referralCommissions: 0,
    demoBalance: 50000,
  };
  const [finances, setFinances] = useState(() => {
    try {
      const saved = localStorage.getItem('wealthx_finances');
      return saved ? { ...defaultFinances, ...JSON.parse(saved) } : defaultFinances;
    } catch {
      return defaultFinances;
    }
  });

  const [isDemoMode, setIsDemoMode] = useState(false);

  // Bank Info
  const defaultBank = {
    accountHolder: '',
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    upiId: '',
    isLinked: false,
  };
  const [bankInfo, setBankInfo] = useState(() => {
    const saved = localStorage.getItem('wealthx_bank');
    return saved ? JSON.parse(saved) : defaultBank;
  });

  // Trading Ledger
  const [trades, setTrades] = useState(() => {
    const saved = localStorage.getItem('wealthx_trades');
    return saved ? JSON.parse(saved) : [];
  });

  const [activeTrades, setActiveTrades] = useState([]);

  // Platform Recharge & UPI Configuration
  const [paymentConfig, setPaymentConfig] = useState(DEFAULT_PAYMENT_CONFIG);

  useEffect(() => {
    const unsub = subscribeToPlatformPaymentConfig(setPaymentConfig);
    return () => unsub && unsub();
  }, []);

  // Statement Processing Logs
  const [transactions, setTransactions] = useState(() => {
    const saved = localStorage.getItem('wealthx_txs');
    return saved ? JSON.parse(saved) : [];
  });

  // Track verified / processed orders to prevent duplicate crediting
  const processedOrdersRef = React.useRef(new Set());

  // Quantify Engine State (1 claim per 24 hours limit)
  const defaultQuantify = {
    totalRevenue: 0,
    tradingProfitRate: 6,
    todayEarnings: 0,
    lastClaimTimestamp: null,
  };

  const [quantifyData, setQuantifyData] = useState(() => {
    try {
      const saved = localStorage.getItem('wealthx_quantify');
      return saved ? { ...defaultQuantify, ...JSON.parse(saved) } : defaultQuantify;
    } catch {
      return defaultQuantify;
    }
  });

  // Multi-Tier Team Network (Unlimited L1, L2, L3)
  const [teamMembers, setTeamMembers] = useState({ L1: [], L2: [], L3: [] });

  const refreshTeam = async () => {
    if (user?.refId || user?.phone) {
      const data = await fetchTeamMembersFromDatabase(user.refId, user.phone);
      setTeamMembers(data);
    }
  };

  useEffect(() => {
    if (user?.isLoggedIn && (user?.refId || user?.phone)) {
      refreshTeam();
    }
  }, [user?.isLoggedIn, user?.refId, user?.phone]);

  // Live Real-Time Firestore Synchronization
  useEffect(() => {
    if (!user?.phone) return;

    // 1. Subscribe to User Profile and Financial Balances in Firestore
    const unsubscribeUser = subscribeToUserData(user.phone, (remoteData) => {
      if (remoteData) {
        // Update user state if vipLevel or refId changed
        setUser(prev => ({
          ...prev,
          vipLevel: remoteData.vipLevel || prev.vipLevel,
          refId: remoteData.refId || prev.refId,
        }));

        // Update financial state immediately
        setFinances(prev => ({
          ...prev,
          availableCapital: Number(remoteData.availableCapital !== undefined ? remoteData.availableCapital : prev.availableCapital),
          totalDeposit: Number(remoteData.totalDeposit !== undefined ? remoteData.totalDeposit : prev.totalDeposit),
          totalWithdrawal: Number(remoteData.totalWithdrawal !== undefined ? remoteData.totalWithdrawal : prev.totalWithdrawal),
          commissions: Number(remoteData.commissions !== undefined ? remoteData.commissions : prev.commissions),
          accumulatedSalary: Number(remoteData.accumulatedSalary !== undefined ? remoteData.accumulatedSalary : prev.accumulatedSalary),
        }));

        // Update bank info if updated remotely
        if (remoteData.bankInfo) {
          setBankInfo(prev => ({ ...prev, ...remoteData.bankInfo }));
        }
      }
    });

    // 2. Subscribe to user transactions
    const unsubscribeTxs = subscribeToUserTransactions(user.phone, (remoteTxs) => {
      if (remoteTxs && remoteTxs.length > 0) {
        setTransactions(remoteTxs);
      }
    });

    return () => {
      if (typeof unsubscribeUser === 'function') unsubscribeUser();
      if (typeof unsubscribeTxs === 'function') unsubscribeTxs();
    };
  }, [user?.phone]);
  const [assets, setAssets] = useState(SYMBOLS_LIST);
  const [selectedAsset, setSelectedAsset] = useState(SYMBOLS_LIST[0]);

  // Modal triggers
  const [modalState, setModalState] = useState({
    deposit: false,
    withdraw: false,
    team: false,
    bankDetails: false,
    support: false,
    about: false,
    appDownload: false,
    salaryChart: false, // VIP Salary Chart poster & table modal
    tradeOrder: false, // trade drawer on call-put screen
    tradeOrderDirection: 'Call', // 'Call' | 'Put'
    tradeResult: null,
  });

  // Local storage save
  useEffect(() => {
    localStorage.setItem('wealthx_user', JSON.stringify(user));
  }, [user]);

  useEffect(() => {
    localStorage.setItem('wealthx_finances', JSON.stringify(finances));
  }, [finances]);

  useEffect(() => {
    localStorage.setItem('wealthx_bank', JSON.stringify(bankInfo));
  }, [bankInfo]);

  useEffect(() => {
    localStorage.setItem('wealthx_trades', JSON.stringify(trades));
  }, [trades]);

  useEffect(() => {
    localStorage.setItem('wealthx_txs', JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem('wealthx_quantify', JSON.stringify(quantifyData));
  }, [quantifyData]);

  // Fetch Live Ticker Data from Binance Vision API
  const fetchBinanceTickers = async () => {
    try {
      const symbolsQuery = JSON.stringify(SYMBOLS_LIST.map(s => s.symbol));
      const res = await fetch(`https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbolsQuery)}`);
      if (!res.ok) throw new Error('API fetch failed');
      const data = await res.json();
      
      setAssets(prev => prev.map(item => {
        const live = data.find(d => d.symbol === item.symbol);
        if (live) {
          return {
            ...item,
            price: parseFloat(live.lastPrice),
            change: parseFloat(live.priceChangePercent),
          };
        }
        return item;
      }));
    } catch {
      // Local jitter fallback if offline or CORS blocked
      setAssets(prev => prev.map(item => {
        const delta = (Math.random() - 0.49) * 0.002;
        return {
          ...item,
          price: Number((item.price * (1 + delta)).toFixed(item.price < 1 ? 4 : 2)),
          change: Number((item.change + (Math.random() - 0.49) * 0.02).toFixed(2))
        };
      }));
    }
  };

  useEffect(() => {
    fetchBinanceTickers();
    const interval = setInterval(fetchBinanceTickers, 3000);
    return () => clearInterval(interval);
  }, []);

  // Update selected asset price reference
  useEffect(() => {
    if (selectedAsset) {
      const found = assets.find(a => a.id === selectedAsset.id);
      if (found) setSelectedAsset(found);
    }
  }, [assets]);

  // Active trades countdown & settlement
  useEffect(() => {
    if (activeTrades.length === 0) return;

    const timer = setInterval(() => {
      const now = Date.now();
      const completed = [];
      const stillActive = [];

      activeTrades.forEach(trade => {
        if (now >= trade.endTime) {
          completed.push(trade);
        } else {
          stillActive.push(trade);
        }
      });

      if (completed.length > 0) {
        completed.forEach(trade => {
          settleTrade(trade);
        });
      }

      setActiveTrades(stillActive);
    }, 500);

    return () => clearInterval(timer);
  }, [activeTrades, assets]);

  // Place Call / Put Trade
  const placeTrade = ({ asset, direction, amount, durationSeconds }) => {
    const currentBalance = isDemoMode ? finances.demoBalance : finances.availableCapital;
    if (amount > currentBalance) {
      Swal.fire({
        icon: 'warning',
        title: 'Insufficient Balance',
        text: 'Please recharge funds into your vault or switch to Demo mode.',
        background: '#0d121d',
        color: '#fff',
        confirmButtonColor: '#10b981'
      });
      return false;
    }

    sounds.playTradePlace();

    if (isDemoMode) {
      setFinances(prev => ({ ...prev, demoBalance: prev.demoBalance - amount }));
    } else {
      setFinances(prev => ({ ...prev, availableCapital: prev.availableCapital - amount }));
    }

    const tradeId = 'TX' + Math.floor(10000000 + Math.random() * 90000000);
    const newTrade = {
      id: tradeId,
      assetName: asset.name,
      assetId: asset.id,
      direction: direction.toUpperCase(), // 'CALL' or 'PUT'
      entryPrice: asset.price,
      amount: Number(amount),
      durationSeconds: Number(durationSeconds),
      startTime: Date.now(),
      endTime: Date.now() + durationSeconds * 1000,
      isDemo: isDemoMode,
      payoutRate: 1.85,
    };

    setActiveTrades(prev => [...prev, newTrade]);

    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: `${direction} order placed: ₹${amount}`,
      showConfirmButton: false,
      timer: 2000,
      background: '#0d121d',
      color: '#fff'
    });

    return true;
  };

  const settleTrade = (trade) => {
    const currentAsset = assets.find(a => a.id === trade.assetId) || selectedAsset;
    const endPrice = currentAsset ? currentAsset.price : trade.entryPrice;

    let isWin = false;
    if (trade.direction === 'CALL' && endPrice >= trade.entryPrice) isWin = true;
    else if (trade.direction === 'PUT' && endPrice <= trade.entryPrice) isWin = true;
    else if (endPrice === trade.entryPrice) isWin = Math.random() > 0.4;

    const payout = isWin ? Math.round(trade.amount * trade.payoutRate) : 0;
    const profit = isWin ? payout - trade.amount : -trade.amount;

    if (isWin) {
      sounds.playWin();
      if (trade.isDemo) {
        setFinances(prev => ({ ...prev, demoBalance: prev.demoBalance + payout }));
      } else {
        setFinances(prev => ({ ...prev, availableCapital: prev.availableCapital + payout }));
      }
    } else {
      sounds.playLoss();
    }

    const completedRecord = {
      id: trade.id,
      asset: trade.assetName,
      direction: trade.direction,
      entryPrice: trade.entryPrice,
      settlePrice: endPrice,
      amount: trade.amount,
      payout: payout,
      profit: profit,
      status: isWin ? 'WIN' : 'LOSS',
      time: new Date().toLocaleTimeString('en-US', { hour12: false }),
      date: new Date().toISOString().split('T')[0],
      isDemo: trade.isDemo
    };

    setTrades(prev => [completedRecord, ...prev]);

    // Show result popup
    setModalState(prev => ({
      ...prev,
      tradeResult: {
        isWin,
        payout,
        profit,
        amount: trade.amount,
        pair: trade.assetName,
        direction: trade.direction,
        isDemo: trade.isDemo,
      }
    }));
  };

  /**
 * Process Verified Deposit (From SilkPay Gateway or Admin Approval)
 * Automatically credits balance and triggers 10% referral bonus to inviter
 */
  const handleDeposit = async (amount, utr, method = 'SilkPay Gateway') => {
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) return false;
    const cleanUtr = (utr || '').toString().trim() || `UTR-${Date.now().toString().slice(-8)}`;
    const txId = 'DEP' + Math.floor(10000000 + Math.random() * 90000000);

    // 1. Update finances state and sync to Firestore
    setFinances(prev => {
      const updated = {
        ...prev,
        availableCapital: Number((prev.availableCapital + numAmount).toFixed(2)),
        totalDeposit: Number((prev.totalDeposit + numAmount).toFixed(2))
      };
      if (user?.phone) {
        syncFinancesToDatabase(user.phone, updated);
      }
      return updated;
    });

    // 2. Add to transaction list
    const newTx = {
      id: txId,
      userPhone: user?.phone || 'Trader',
      type: 'DEPOSIT',
      title: `${method} Ingress`,
      amount: numAmount,
      reference: cleanUtr,
      status: 'Completed',
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      isCredit: true
    };

    setTransactions(prev => [newTx, ...prev]);
    recordTransactionInDatabase(newTx);

    // 3. Register recharge in Firestore collection for Admin audit & trigger 10% referral bonus
    if (user?.phone) {
      try {
        await submitUserRechargeRequest({
          userPhone: user.phone,
          amount: numAmount,
          utr: cleanUtr,
          method,
          autoCredit: false,
          markCompleted: true,
        });
        // 4. Trigger 10% referral bonus to inviter
        await creditReferralBonus(user.phone, numAmount);
      } catch (err) {
        console.warn('[AppContext] Submit recharge notice:', err);
      }
    }

    sounds.playSuccess();
    return true;
  };

  /**
   * Submit Manual 12-digit UTR (Anti-Fraud / Admin Controlled)
   * Does NOT auto-credit fake balance; creates Pending request in Admin 'sir' panel
   */
  const submitManualRechargeUtr = async (amount, utr, method = 'SilkPay UPI') => {
    const numAmount = Number(amount);
    if (!numAmount || numAmount < 700) {
      Swal.fire({
        icon: 'warning',
        title: 'Minimum Recharge ₹700',
        text: 'Please select or enter an amount of at least ₹700.',
        background: '#0d1527',
        color: '#fff',
        confirmButtonColor: '#10b981',
      });
      return { success: false, error: 'Minimum recharge ₹700' };
    }

    const cleanUtr = (utr || '').toString().trim();
    if (!cleanUtr || cleanUtr.length < 10) {
      Swal.fire({
        icon: 'error',
        title: 'Invalid UTR Number',
        text: 'Please enter a valid 12-digit UPI UTR number from your payment app.',
        background: '#0d1527',
        color: '#fff',
        confirmButtonColor: '#10b981',
      });
      return { success: false, error: 'Invalid UTR' };
    }

    // Attempt direct query check with SilkPay first
    try {
      const qRes = await checkSilkPayPayinStatus(cleanUtr);
      if (qRes && qRes.success && qRes.isPaid) {
        const finalAmt = Number(qRes.actualAmount || numAmount);
        await handleDeposit(finalAmt, qRes.utr || cleanUtr, 'SilkPay Gateway');
        return { success: true, autoVerified: true, amount: finalAmt, utr: qRes.utr || cleanUtr };
      }
    } catch (e) {
      // Proceed to pending submission
    }

    // Submit as Pending Verification for Admin in 'sir' dashboard
    const subRes = await submitUserRechargeRequest({
      userPhone: user?.phone || 'Trader',
      amount: numAmount,
      utr: cleanUtr,
      method,
      autoCredit: false,
    });

    return { success: true, autoVerified: false, recharge: subRes.recharge };
  };

  /**
   * SilkPay Payin Creation (Direct Gateway Cashier with Dynamic UPI & QR)
   */
  const initiatePayinOrder = async (amount) => {
    const numAmount = Number(amount);
    if (!numAmount || numAmount < 700) {
      Swal.fire({
        icon: 'warning',
        title: 'Minimum Recharge ₹700',
        text: 'Please select or enter an amount of at least ₹700.',
        background: '#0d1527',
        color: '#fff',
        confirmButtonColor: '#10b981',
      });
      return null;
    }

    const orderId = `ORD-${Date.now()}`;
    let result = null;
    try {
      result = await createSilkPayPayin({
        amount: numAmount,
        payinName: user?.phone ? `ARV_${user.phone.slice(-4)}` : 'ARV Trader',
        payinPhone: user?.phone || '9876543210',
        payinEmail: user?.phone ? `user_${user.phone}@arvglobal.com` : 'trader@arvglobal.com',
        orderId,
      });
    } catch (err) {
      console.warn('[SilkPay Payin Error Notice]:', err.message);
    }

    if (result && result.success && result.cashierUrl) {
      return {
        success: true,
        merchantOrderNo: result.merchantOrderNo || orderId,
        gatewayOrderNo: result.gatewayOrderNo || null,
        cashierUrl: result.cashierUrl,
        amount: numAmount,
        gatewayActive: true,
      };
    }

    return {
      success: false,
      error: result?.error || 'Unable to connect to SilkPay payment gateway. Please try again.',
      merchantOrderNo: orderId,
      amount: numAmount,
    };
  };

  // URL Query Return Handler for SilkPay Cashier Redirect
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const urlParams = new URLSearchParams(window.location.search);
    const orderNo = urlParams.get('orderNo');
    const isPayinSuccess = urlParams.get('payin') === 'success';

    if (orderNo && isPayinSuccess && user?.phone) {
      verifyPayinOrder(orderNo, 700).then((res) => {
        if (res?.success) {
          Swal.fire({
            icon: 'success',
            title: 'Payment Confirmed!',
            text: `Your recharge has been successfully verified & credited to your balance.`,
            background: '#0d1527',
            color: '#fff',
            confirmButtonColor: '#10b981',
          });
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      });
    }
  }, [user?.phone]);

  /**
   * Verify SilkPay Payin Status (Query API)
   * Protected with processedOrdersRef to prevent duplicate triggers
   */
  const verifyPayinOrder = async (orderNo, expectedAmount) => {
    if (!orderNo) return { success: false, error: 'Order number missing' };
    if (processedOrdersRef.current.has(orderNo)) {
      return { success: true, alreadyProcessed: true };
    }
    try {
      const queryResult = await checkSilkPayPayinStatus(orderNo);
      if (queryResult.success && queryResult.isPaid) {
        if (processedOrdersRef.current.has(orderNo)) {
          return { success: true, alreadyProcessed: true };
        }
        processedOrdersRef.current.add(orderNo);
        const finalAmt = Number(queryResult.actualAmount || expectedAmount);
        await handleDeposit(finalAmt, queryResult.utr || orderNo, 'SilkPay Cashier');
        return { success: true, utr: queryResult.utr, amount: finalAmt };
      }
      return queryResult;
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  // Helper to check if Withdrawal Window is Active (Mon-Fri 07:00 AM - 09:00 AM)
  const checkWithdrawalWindow = () => {
    const now = new Date();
    const day = now.getDay(); // 0 = Sunday, 1 = Monday, ..., 5 = Friday, 6 = Saturday
    const isWeekday = day >= 1 && day <= 5;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const startWindow = 7 * 60; // 07:00 AM
    const endWindow = 9 * 60; // 09:00 AM

    const isOpen = isWeekday && currentMinutes >= startWindow && currentMinutes < endWindow;
    return {
      isOpen,
      isWeekday,
      hours: now.getHours(),
      minutes: now.getMinutes(),
    };
  };

  /**
   * VIP Daily Salary Auto-Credit Engine (12:00 PM Noon Daily)
   * Credits single daily salary based on current VIP tier once per day at 12:00 PM
   */
  const checkAndCreditDailyVipSalary = () => {
    if (!user?.phone || !user?.isLoggedIn) return;

    const currentVip = user.vipLevel || 'VIP 0';

    // 12:00 PM Daily VIP Salary (Single execution per day)
    const now = new Date();
    const currentHour = now.getHours();
    // Eligible from 12:00 PM (noon) onwards
    if (currentHour < 12) return;

    const todayDate = now.toISOString().split('T')[0]; // 'YYYY-MM-DD'
    const storageKey = `arv_last_salary_${user.phone}`;
    const lastClaimed = localStorage.getItem(storageKey);

    if (lastClaimed === todayDate) {
      return; // Already credited for today
    }

    const salaryAmount = VIP_SALARY_MAP[currentVip] || 0;

    if (salaryAmount > 0) {
      localStorage.setItem(storageKey, todayDate);

      setFinances(prev => {
        const updated = {
          ...prev,
          availableCapital: Number((prev.availableCapital + salaryAmount).toFixed(2)),
          accumulatedSalary: Number((prev.accumulatedSalary + salaryAmount).toFixed(2)),
        };
        syncFinancesToDatabase(user.phone, updated);
        return updated;
      });

      const txId = 'SAL' + Math.floor(10000000 + Math.random() * 90000000);
      const newTx = {
        id: txId,
        userPhone: user.phone,
        type: 'SALARY',
        title: `${currentVip} Daily Salary (12:00 PM Auto Credit)`,
        amount: salaryAmount,
        reference: `SALARY-${todayDate}`,
        status: 'Settled',
        date: new Date().toLocaleString(),
        isCredit: true
      };

      setTransactions(prev => [newTx, ...prev]);
      recordTransactionInDatabase(newTx);
      sounds.playSuccess();

      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `🎉 12:00 PM ${currentVip} Salary Credited: +₹${salaryAmount}`,
        showConfirmButton: false,
        timer: 4000,
        background: '#0d1527',
        color: '#fff',
      });
    }
  };

  // Run VIP salary auto-credit check on mount and every 30 seconds
  useEffect(() => {
    if (user?.isLoggedIn && user?.phone) {
      checkAndCreditDailyVipSalary();
      const salaryInterval = setInterval(checkAndCreditDailyVipSalary, 30000);
      return () => clearInterval(salaryInterval);
    }
  }, [user?.isLoggedIn, user?.phone, user?.vipLevel]);

  /**
   * Handle Bank Account Withdrawal (Manual Admin Approval)
   */
  const handleWithdrawal = async (amount, destinationData) => {
    const numAmount = Number(amount);

    // 1. Time restriction check: Monday to Friday 07:00 AM - 09:00 AM
    const windowStatus = checkWithdrawalWindow();
    if (!windowStatus.isOpen) {
      Swal.fire({
        icon: 'warning',
        title: 'Withdrawal Window Closed',
        html: `
          <div style="font-size: 13px; line-height: 1.6; text-align: left; color: #cbd5e1;">
            <p><strong>Withdrawal Hours:</strong> Monday to Friday, <strong>07:00 AM – 09:00 AM</strong> only (2-Hour Window).</p>
            <p style="color: #f87171;">⚠️ Withdrawals submitted outside this window cannot be accepted by the system.</p>
            <p>Please return and submit your payout request during the active morning window.</p>
          </div>
        `,
        confirmButtonText: 'Understood',
        confirmButtonColor: '#10b981',
        background: '#0d121d',
        color: '#fff'
      });
      return false;
    }

    // 2. Minimum Amount check (₹300)
    if (numAmount < 300) {
      Swal.fire({
        icon: 'error',
        title: 'Minimum Withdrawal Limit',
        text: 'Minimum withdrawal amount is ₹300.',
        background: '#0d121d',
        color: '#fff'
      });
      return false;
    }

    // 3. Bank Account Validation
    if (!destinationData?.accountNumber || !destinationData?.ifscCode) {
      Swal.fire({
        icon: 'warning',
        title: 'Bank Details Required',
        text: 'Please provide a valid Bank Account Number and IFSC Code.',
        background: '#0d121d',
        color: '#fff'
      });
      return false;
    }

    // 4. Principal Lock Rule: Only profit above total recharge can be withdrawn
    const totalRecharged = Number(finances.totalDeposit || 0);
    const availableCapital = Number(finances.availableCapital || 0);
    const withdrawableProfit = Math.max(0, availableCapital - totalRecharged);

    if (numAmount > withdrawableProfit) {
      Swal.fire({
        icon: 'info',
        title: 'Principal Capital Locked',
        html: `
          <div style="font-size: 13px; line-height: 1.6; text-align: left; color: #cbd5e1;">
            <p>Your recharged principal of <strong style="color: #38bdf8;">₹${totalRecharged.toLocaleString()}</strong> is locked in the trading pool to produce daily 6% yield.</p>
            <p><strong>Withdrawable Profit Available:</strong> <span style="color: #4ade80; font-size: 15px; font-weight: bold;">₹${withdrawableProfit.toFixed(2)}</span></p>
            <p style="color: #94a3b8; font-size: 12px;">Only earned profit above your recharged amount can be withdrawn. Minimum withdrawal is ₹300.</p>
          </div>
        `,
        confirmButtonText: 'Got It',
        confirmButtonColor: '#10b981',
        background: '#0d121d',
        color: '#fff'
      });
      return false;
    }

    if (numAmount > availableCapital) {
      Swal.fire({
        icon: 'error',
        title: 'Insufficient Balance',
        text: 'Withdrawal amount exceeds available capital!',
        background: '#0d121d',
        color: '#fff'
      });
      return false;
    }

    const txId = 'WTH' + Math.floor(10000000 + Math.random() * 90000000);
    const taxDeduction = Number((numAmount * 0.20).toFixed(2));
    const netReceived = Number((numAmount * 0.80).toFixed(2));
    const bankDisplay = `${destinationData.bankName || 'Bank'} (${destinationData.accountNumber.slice(-4)})`;

    // Deduct from available balance & record total withdrawal
    setFinances(prev => {
      const updated = {
        ...prev,
        availableCapital: Number((prev.availableCapital - numAmount).toFixed(2)),
        totalWithdrawal: Number((prev.totalWithdrawal + numAmount).toFixed(2))
      };
      syncFinancesToDatabase(user.phone, updated);
      return updated;
    });

    // Update saved bank details if available
    if (destinationData.accountNumber && destinationData.ifscCode) {
      setBankInfo(prev => ({
        ...prev,
        accountHolder: destinationData.accountHolder || prev.accountHolder,
        bankName: destinationData.bankName || prev.bankName,
        accountNumber: destinationData.accountNumber,
        ifscCode: destinationData.ifscCode,
        isLinked: true,
      }));
    }

    const newTx = {
      id: txId,
      userPhone: user.phone,
      type: 'WITHDRAW',
      title: `Bank Settlement (${bankDisplay})`,
      amount: numAmount,
      taxDeduction: taxDeduction,
      netReceived: netReceived,
      bankDetails: {
        accountHolder: destinationData.accountHolder || '',
        bankName: destinationData.bankName || '',
        accountNumber: destinationData.accountNumber || '',
        ifscCode: destinationData.ifscCode || '',
      },
      reference: `WD-${Date.now().toString().slice(-8)}`,
      status: 'Pending Approval', // Admin manual approval
      date: new Date().toLocaleString(),
      isCredit: false
    };

    setTransactions(prev => [newTx, ...prev]);
    recordTransactionInDatabase(newTx);
    sounds.playSuccess();

    Swal.fire({
      icon: 'success',
      title: 'Withdrawal Request Submitted',
      html: `
        <div style="font-size: 13px; line-height: 1.6; text-align: left; color: #cbd5e1;">
          <p>Your withdrawal request of <strong style="color: #fff;">₹${numAmount.toLocaleString()}</strong> has been submitted successfully.</p>
          <div style="background: #152033; padding: 10px; border-radius: 8px; margin: 8px 0; border: 1px solid rgba(255,255,255,0.08);">
            <div><strong>Bank:</strong> ${destinationData.bankName || 'Bank Account'}</div>
            <div><strong>A/C No:</strong> ****${destinationData.accountNumber.slice(-4)}</div>
            <div><strong>IFSC:</strong> ${destinationData.ifscCode}</div>
            <div style="color: #4ade80; margin-top: 4px;"><strong>Net to Receive (after 20% tax):</strong> ₹${netReceived.toLocaleString()}</div>
          </div>
          <p style="color: #facc15; font-size: 12px; margin-bottom: 0;">⏳ Status: <strong>Pending Admin Review & Manual Approval</strong></p>
        </div>
      `,
      confirmButtonText: 'Done',
      confirmButtonColor: '#10b981',
      background: '#0d121d',
      color: '#fff'
    });

    return true;
  };

  const executeQuantify = () => {
    const hasDeposited = (finances.availableCapital >= 700) || (finances.totalDeposit >= 700);
    if (!hasDeposited) {
      return { success: false, error: 'DEPOSIT_REQUIRED' };
    }

    const now = Date.now();
    const cooldownPeriod = 24 * 60 * 60 * 1000; // 24 hours
    if (quantifyData.lastClaimTimestamp && (now - quantifyData.lastClaimTimestamp < cooldownPeriod)) {
      const remainingMs = cooldownPeriod - (now - quantifyData.lastClaimTimestamp);
      const hours = Math.floor(remainingMs / (1000 * 60 * 60));
      const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
      Swal.fire({
        icon: 'warning',
        title: 'Limit: 1 Claim Per 24 Hours',
        text: `You have already claimed today's yield. Next claim will be available in ${hours}h ${mins}m.`,
        background: '#0d1527',
        color: '#fff',
        confirmButtonColor: '#00df82',
      });
      return { success: false, remainingMs };
    }

    const baseAmount = finances.availableCapital;
    const profit = Number((baseAmount * 0.06).toFixed(2));

    setQuantifyData(prev => ({
      ...prev,
      totalRevenue: Number((prev.totalRevenue + profit).toFixed(2)),
      todayEarnings: profit,
      lastClaimTimestamp: now,
    }));

    setFinances(prev => {
      const updated = {
        ...prev,
        availableCapital: Number((prev.availableCapital + profit).toFixed(2)),
        accumulatedSalary: Number((prev.accumulatedSalary + profit).toFixed(2)),
      };
      syncFinancesToDatabase(user.phone, updated);
      return updated;
    });

    const txId = 'QNT' + Math.floor(10000000 + Math.random() * 90000000);
    const newTx = {
      id: txId,
      userPhone: user.phone,
      type: 'QUANTIFY',
      title: 'AI Quantitative Arbitrage Return (6%)',
      amount: profit,
      reference: `AI-ARBITRAGE-${Date.now().toString().slice(-6)}`,
      status: 'Settled',
      date: new Date().toLocaleString(),
      isCredit: true
    };

    setTransactions(prev => [newTx, ...prev]);
    recordTransactionInDatabase(newTx);
    sounds.playWin();
    return { success: true, profit };
  };

  // Register & Login with Firebase Firestore integration
  const registerUser = async (regData) => {
    const res = await registerUserInDatabase(regData);
    if (res.success) {
      setUser({
        phone: res.user.phone,
        refId: res.user.refId,
        vipLevel: res.user.vipLevel || 'VIP 0',
        isLoggedIn: true,
      });
      if (res.user.availableCapital !== undefined) {
        setFinances(prev => ({
          ...prev,
          availableCapital: Number(res.user.availableCapital || 0),
          totalDeposit: Number(res.user.totalDeposit || 0),
          totalWithdrawal: Number(res.user.totalWithdrawal || 0),
          commissions: Number(res.user.commissions || 0),
        }));
      }
      return { success: true };
    }
    return { success: false, error: res.error };
  };

  const loginUser = async (phone, password) => {
    const res = await loginUserFromDatabase(phone, password);
    if (res.success) {
      setUser({
        phone: res.user.phone,
        refId: res.user.refId,
        vipLevel: res.user.vipLevel || 'VIP 0',
        isLoggedIn: true,
      });
      if (res.user.availableCapital !== undefined) {
        setFinances(prev => ({
          ...prev,
          availableCapital: Number(res.user.availableCapital || 0),
          totalDeposit: Number(res.user.totalDeposit || 0),
          totalWithdrawal: Number(res.user.totalWithdrawal || 0),
          commissions: Number(res.user.commissions || 0),
        }));
      }
      return { success: true };
    }
    return { success: false, error: res.error };
  };

  const logoutUser = () => {
    setUser(prev => ({ ...prev, isLoggedIn: false }));
    localStorage.removeItem('wealthx_user');
  };

  const openModal = (name) => {
    sounds.playClick();
    setModalState(prev => ({ ...prev, [name]: true }));
  };

  const closeModal = (name) => {
    sounds.playClick();
    setModalState(prev => ({ ...prev, [name]: false }));
  };

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        activeView,
        setActiveView,
        user,
        setUser,
        registerUser,
        loginUser,
        logoutUser,
        finances,
        setFinances,
        isDemoMode,
        setIsDemoMode,
        bankInfo,
        setBankInfo,
        trades,
        activeTrades,
        transactions,
        assets,
        selectedAsset,
        setSelectedAsset,
        modalState,
        setModalState,
        openModal,
        closeModal,
        placeTrade,
        handleDeposit,
        submitManualRechargeUtr,
        initiatePayinOrder,
        verifyPayinOrder,
        paymentConfig,
        handleWithdrawal,
        quantifyData,
        setQuantifyData,
        executeQuantify,
        teamMembers,
        refreshTeam,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
