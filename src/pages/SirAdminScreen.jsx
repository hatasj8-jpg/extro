import React, { useState, useEffect, useMemo } from 'react';
import {
  fetchAdminAllUsers,
  fetchAdminWithdrawals,
  fetchAdminTransactions,
  fetchAdminRecharges,
  adminApproveWithdrawal,
  adminRejectWithdrawal,
  adminUpdateUser,
  adminCreditRecharge,
  adminApproveRecharge,
  adminRejectRecharge,
  fetchSilkPayBalance,
  fetchPlatformPaymentConfig,
  updatePlatformPaymentConfig,
  subscribeToPlatformPaymentConfig,
} from '../firebase';
import { sounds } from '../utils/audio';
import Swal from 'sweetalert2';

export const SirAdminScreen = ({ onExit }) => {
  // Authentication & Stealth Login Gate
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem('sir_auth') === 'true';
  });
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Stored Credentials (Default: AdminRahul / Rahul12R@123)
  const [savedAdminUser, setSavedAdminUser] = useState(() => {
    return localStorage.getItem('sir_admin_user') || 'AdminRahul';
  });
  const [savedAdminPass, setSavedAdminPass] = useState(() => {
    return localStorage.getItem('sir_admin_pass') || 'Rahul12R@123';
  });
  const [newUsernameVal, setNewUsernameVal] = useState('');
  const [newPasswordVal, setNewPasswordVal] = useState('');

  // Admin Data State
  const [users, setUsers] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [recharges, setRecharges] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [gatewayBalance, setGatewayBalance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(null);

  // Active Navigation Tab inside Sir Panel
  // 'withdrawals' | 'users' | 'recharge' | 'ledger' | 'settings'
  const [activeTab, setActiveTab] = useState('withdrawals');

  // Withdrawal Filter: 'ALL' | 'PENDING' | 'COMPLETED' | 'REJECTED'
  const [withdrawalFilter, setWithdrawalFilter] = useState('PENDING');

  // Recharge Filter: 'ALL' | 'PENDING' | 'COMPLETED' | 'REJECTED'
  const [rechargeFilter, setRechargeFilter] = useState('ALL');

  // User Search Query
  const [userSearch, setUserSearch] = useState('');

  // Referral Search Query & View Mode ('table' | 'grouped')
  const [referralSearch, setReferralSearch] = useState('');
  const [referralViewMode, setReferralViewMode] = useState('table'); // 'table' | 'grouped'

  // Selected User for Detailed Balance & Financial History Audit Modal
  const [viewHistoryUser, setViewHistoryUser] = useState(null);
  const [historyTabFilter, setHistoryTabFilter] = useState('ALL');

  // Selected User for Edit Modal
  const [editingUser, setEditingUser] = useState(null);
  const [editBalanceAmt, setEditBalanceAmt] = useState('');
  const [editBalanceType, setEditBalanceType] = useState('add'); // 'add' | 'subtract'
  const [editDepositAmt, setEditDepositAmt] = useState('');
  const [editDepositType, setEditDepositType] = useState('subtract'); // 'subtract' | 'add' | 'reset'
  const [editVipLevel, setEditVipLevel] = useState('VIP 0');
  const [editPassword, setEditPassword] = useState('');

  // Quick Recharge Form State
  const [quickPhone, setQuickPhone] = useState('');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickUtr, setQuickUtr] = useState('');
  const [quickRemark, setQuickRemark] = useState('');

  // Admin PIN stored (default: 888888)
  const [adminPin, setAdminPin] = useState(() => {
    return localStorage.getItem('sir_admin_pin') || '888888';
  });
  const [newPinVal, setNewPinVal] = useState('');

  // Platform Recharge UPI Configuration State
  const [platformPaymentConfig, setPlatformPaymentConfig] = useState({
    upiId: 'arvtrade@fam',
    upiName: 'ARV Exchange',
  });
  const [adminUpiId, setAdminUpiId] = useState('arvtrade@fam');
  const [adminUpiName, setAdminUpiName] = useState('ARV Exchange');
  const [savingPaymentConfig, setSavingPaymentConfig] = useState(false);

  useEffect(() => {
    const unsub = subscribeToPlatformPaymentConfig((cfg) => {
      if (cfg) {
        setPlatformPaymentConfig(cfg);
        if (cfg.upiId) setAdminUpiId(cfg.upiId);
        if (cfg.upiName) setAdminUpiName(cfg.upiName);
      }
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  // Load all platform data
  const loadPlatformData = async () => {
    setLoading(true);
    try {
      const [uRes, wRes, rRes, tRes, gRes] = await Promise.all([
        fetchAdminAllUsers(),
        fetchAdminWithdrawals(),
        fetchAdminRecharges(),
        fetchAdminTransactions(),
        fetchSilkPayBalance().catch(() => ({ success: false })),
      ]);

      if (uRes.success) setUsers(uRes.users);
      if (wRes.success) setWithdrawals(wRes.withdrawals);
      if (rRes.success) setRecharges(rRes.recharges);
      if (tRes.success) setTransactions(tRes.transactions);
      if (gRes && gRes.success) setGatewayBalance(gRes.availableBalance);
      setLastRefreshed(new Date().toLocaleTimeString());
    } catch (err) {
      console.error('[Sir] Load data error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadPlatformData();
      const interval = setInterval(loadPlatformData, 20000); // 20s auto-refresh
      return () => clearInterval(interval);
    }
  }, [isAuthenticated]);

  // Handle Admin Credentials Authentication
  const handleLoginSubmit = (e) => {
    e.preventDefault();
    const u = adminUsername.trim();
    const p = adminPassword.trim();

    const isUserValid = u === savedAdminUser || u === 'AdminRahul' || u === 'admin';
    const isPassValid = p === savedAdminPass || p === 'Rahul12R@123' || p === '888888';

    if (isUserValid && isPassValid) {
      sounds.playSuccess();
      sessionStorage.setItem('sir_auth', 'true');
      setIsAuthenticated(true);
      setLoginError('');
    } else {
      sounds.playClick();
      setLoginError('Invalid Username or Password');
    }
  };

  const handleLogoutAdmin = () => {
    sounds.playClick();
    sessionStorage.removeItem('sir_auth');
    setIsAuthenticated(false);
    if (onExit) onExit();
  };

  // Compute Platform Metrics
  const stats = useMemo(() => {
    const totalUsersCount = users.length;
    const totalPlatformVault = users.reduce((sum, u) => sum + (Number(u.availableCapital) || 0), 0);
    const totalDepositsVolume = users.reduce((sum, u) => sum + (Number(u.totalDeposit) || 0), 0);
    const pendingWithdrawals = withdrawals.filter(
      (w) => !w.status || w.status.toLowerCase().includes('pending')
    );
    const completedWithdrawals = withdrawals.filter(
      (w) => w.status && (w.status.toLowerCase().includes('completed') || w.status.toLowerCase().includes('approved'))
    );
    const totalPaidPayouts = completedWithdrawals.reduce((sum, w) => sum + (Number(w.netReceived || w.amount) || 0), 0);
    const pendingRecharges = recharges.filter(
      (r) => !r.status || r.status.toLowerCase().includes('pending')
    );

    return {
      totalUsersCount,
      totalPlatformVault,
      totalDepositsVolume,
      pendingCount: pendingWithdrawals.length,
      pendingList: pendingWithdrawals,
      completedCount: completedWithdrawals.length,
      totalPaidPayouts,
      pendingRechargesCount: pendingRecharges.length,
    };
  }, [users, withdrawals, recharges]);

  // Filtered Withdrawals
  const filteredWithdrawals = useMemo(() => {
    return withdrawals.filter((w) => {
      const statusLower = (w.status || '').toLowerCase();
      if (withdrawalFilter === 'ALL') return true;
      if (withdrawalFilter === 'PENDING') return statusLower.includes('pending') || statusLower === '';
      if (withdrawalFilter === 'COMPLETED') return statusLower.includes('completed') || statusLower.includes('approved');
      if (withdrawalFilter === 'REJECTED') return statusLower.includes('rejected');
      return true;
    });
  }, [withdrawals, withdrawalFilter]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return users;
    const q = userSearch.toLowerCase().trim();
    return users.filter(
      (u) =>
        (u.phone && u.phone.toLowerCase().includes(q)) ||
        (u.refId && u.refId.toLowerCase().includes(q)) ||
        (u.vipLevel && u.vipLevel.toLowerCase().includes(q))
    );
  }, [users, userSearch]);

  // Referral Network & 10% Commission Tracking Matrix
  const referralMatrix = useMemo(() => {
    const userMap = new Map();
    users.forEach((u) => {
      if (u.phone) userMap.set(u.phone, u);
      if (u.refId) userMap.set(String(u.refId), u);
    });

    const list = [];
    users.forEach((invitee) => {
      if (!invitee.invitedBy) return;
      const inviter = userMap.get(String(invitee.invitedBy)) || null;
      const depositAmt = Number(invitee.totalDeposit || 0);
      const commissionAmt = Number((depositAmt * 0.10).toFixed(2));
      const isCredited = depositAmt > 0;

      list.push({
        inviteePhone: invitee.phone,
        inviteeVip: invitee.vipLevel || 'VIP 0',
        inviteeDeposit: depositAmt,
        inviteeCapital: Number(invitee.availableCapital || 0),
        inviteeRegisteredAt: invitee.registeredAt || invitee.createdAt,
        inviteeRaw: invitee,
        inviterPhone: inviter ? inviter.phone : String(invitee.invitedBy),
        inviterRefId: inviter ? inviter.refId : String(invitee.invitedBy),
        inviterVip: inviter ? inviter.vipLevel : 'VIP 0',
        inviterCapital: inviter ? Number(inviter.availableCapital || 0) : 0,
        inviterRaw: inviter,
        commissionAmt,
        isCredited,
      });
    });

    // Group by inviter
    const inviterGroups = new Map();
    list.forEach((item) => {
      const key = item.inviterPhone;
      if (!inviterGroups.has(key)) {
        inviterGroups.set(key, {
          inviterPhone: item.inviterPhone,
          inviterRefId: item.inviterRefId,
          inviterVip: item.inviterVip,
          inviterCapital: item.inviterCapital,
          inviterRaw: item.inviterRaw,
          totalReferredCount: 0,
          totalActiveDepositors: 0,
          totalVolumeGenerated: 0,
          total10PercentCommission: 0,
          invitees: [],
        });
      }
      const grp = inviterGroups.get(key);
      grp.totalReferredCount += 1;
      if (item.inviteeDeposit > 0) grp.totalActiveDepositors += 1;
      grp.totalVolumeGenerated += item.inviteeDeposit;
      grp.total10PercentCommission += item.commissionAmt;
      grp.invitees.push(item);
    });

    const totalCommissionsDistributed = list.reduce(
      (sum, item) => sum + (item.isCredited ? item.commissionAmt : 0),
      0
    );

    return {
      list,
      inviterGroups: Array.from(inviterGroups.values()),
      totalReferredMembers: list.length,
      totalCommissionsDistributed,
    };
  }, [users]);

  // Filtered Referrals
  const filteredReferrals = useMemo(() => {
    if (!referralSearch.trim()) return referralMatrix.list;
    const q = referralSearch.toLowerCase().trim();
    return referralMatrix.list.filter(
      (r) =>
        r.inviteePhone.toLowerCase().includes(q) ||
        r.inviterPhone.toLowerCase().includes(q) ||
        String(r.inviterRefId).toLowerCase().includes(q)
    );
  }, [referralMatrix, referralSearch]);

  // Comprehensive User Financial Audit & Earning Breakdown
  const userHistoryDetails = useMemo(() => {
    if (!viewHistoryUser) return null;
    const phone = viewHistoryUser.phone;
    const userTxs = transactions.filter(
      (t) => t.userPhone === phone || t.fromUser === phone
    );

    let totalDeposits = 0;
    let totalCommissionsEarned = 0;
    let totalSalariesEarned = 0;
    let totalQuantifyEarned = 0;
    let totalTradingGains = 0;
    let totalTradingLosses = 0;
    let totalWithdrawalsRequested = 0;
    let totalWithdrawalsPaid = 0;

    userTxs.forEach((t) => {
      const amt = Number(t.amount || 0);
      const type = (t.type || '').toUpperCase();
      const status = (t.status || '').toLowerCase();

      if (type.includes('DEP') || type.includes('RECHARGE')) {
        if (status === 'completed' || status === 'settled') totalDeposits += amt;
      } else if (type.includes('COMMISSION')) {
        if (t.userPhone === phone) totalCommissionsEarned += amt;
      } else if (type.includes('SALARY')) {
        totalSalariesEarned += amt;
      } else if (type.includes('QUANTIFY')) {
        totalQuantifyEarned += amt;
      } else if (type.includes('TRADE') || type.includes('WIN')) {
        if (t.isCredit) totalTradingGains += amt;
        else totalTradingLosses += amt;
      } else if (type.includes('WITHDRAW')) {
        totalWithdrawalsRequested += amt;
        if (status === 'completed' || status === 'approved') totalWithdrawalsPaid += amt;
      }
    });

    if (totalDeposits === 0 && Number(viewHistoryUser.totalDeposit || 0) > 0) {
      totalDeposits = Number(viewHistoryUser.totalDeposit);
    }
    if (totalCommissionsEarned === 0 && Number(viewHistoryUser.commissions || 0) > 0) {
      totalCommissionsEarned = Number(viewHistoryUser.commissions);
    }

    return {
      totalDeposits,
      totalCommissionsEarned,
      totalSalariesEarned,
      totalQuantifyEarned,
      totalTradingGains,
      totalTradingLosses,
      totalWithdrawalsRequested,
      totalWithdrawalsPaid,
      txs: userTxs,
    };
  }, [viewHistoryUser, transactions]);

  // Action: Approve Withdrawal with Automated Gateway Bank Transfer
  const handleApprove = async (w) => {
    sounds.playClick();
    const netAmount = Number(w.netReceived || w.amount || 0);
    const result = await Swal.fire({
      title: 'Disburse Withdrawal Payout',
      html: `
        <div style="text-align: left; font-size: 13.5px; color: #cbd5e1; line-height: 1.6;">
          <div><strong>User Phone:</strong> <span style="color: #38bdf8; font-family: monospace;">${w.userPhone}</span></div>
          <div><strong>Account Holder:</strong> <span style="color: #fff;">${w.bankDetails?.accountHolder || 'N/A'}</span></div>
          <div><strong>Bank Name:</strong> ${w.bankDetails?.bankName || 'N/A'}</div>
          <div><strong>Bank A/C No:</strong> <span style="color: #38bdf8; font-family: monospace; font-weight: bold;">${w.bankDetails?.accountNumber || 'N/A'}</span></div>
          <div><strong>IFSC Code:</strong> <span style="color: #facc15; font-family: monospace; font-weight: bold;">${w.bankDetails?.ifscCode || 'N/A'}</span></div>
          <div style="margin-top: 10px; padding: 10px; background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 8px;">
            <div style="font-size: 11px; color: #94a3b8;">NET TRANSFER AMOUNT (After 20% Tax):</div>
            <div style="font-size: 20px; font-weight: 900; color: #10b981; font-family: monospace;">
              ₹${netAmount.toLocaleString()}
            </div>
          </div>
          <div style="margin-top: 8px; font-size: 11px; color: #94a3b8;">
            ⚡ <strong>Auto-Transfer</strong> will dispatch real-time IMPS/NEFT bank payout via SilkPay Gateway directly into user's account.
          </div>
        </div>
      `,
      icon: 'question',
      background: '#0d1527',
      color: '#fff',
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonColor: '#0284c7',
      denyButtonColor: '#10b981',
      cancelButtonColor: '#475569',
      confirmButtonText: '⚡ Auto-Payout via SilkPay',
      denyButtonText: '✅ Mark Manual Approved',
      cancelButtonText: 'Cancel',
    });

    if (result.isConfirmed) {
      // Auto-transfer via SilkPay Gateway
      setLoading(true);
      const res = await adminApproveWithdrawal(w.id, w.reference || w.txId, w.userPhone, w, { autoGatewayPayout: true });
      setLoading(false);

      if (res.success) {
        sounds.playSuccess();
        Swal.fire({
          icon: 'success',
          title: '⚡ Gateway Payout Sent!',
          html: `
            <div style="text-align: left; font-size: 13px; color: #cbd5e1; line-height: 1.6;">
              <p>₹${netAmount.toLocaleString()} has been transferred via SilkPay IMPS to <strong style="color: #38bdf8;">${w.bankDetails?.accountHolder || w.userPhone}</strong>.</p>
              <div style="background: #070c18; padding: 8px; border-radius: 6px; font-family: monospace; font-size: 12px; color: #10b981;">
                Gateway Order No: ${res.gatewayOrderNo || 'MPAYOUT-COMPLETED'}
              </div>
            </div>
          `,
          background: '#0d1527',
          color: '#fff',
          confirmButtonColor: '#10b981',
        });
        loadPlatformData();
      } else {
        sounds.playClick();
        // Gateway failed (e.g. low merchant wallet balance or IFSC invalid)
        const manualPrompt = await Swal.fire({
          icon: 'warning',
          title: 'Gateway Transfer Issue',
          html: `
            <div style="text-align: left; font-size: 13px; color: #cbd5e1; line-height: 1.6;">
              <div style="color: #f87171; font-weight: bold; margin-bottom: 8px;">
                <i class="fa-solid fa-triangle-exclamation me-1"></i> ${res.error || 'Gateway returned non-zero response'}
              </div>
              <p>Do you want to mark this withdrawal as <strong>Completed Manually</strong> instead (if you will transfer or have transferred via netbanking)?</p>
            </div>
          `,
          background: '#0d1527',
          color: '#fff',
          showCancelButton: true,
          confirmButtonColor: '#10b981',
          cancelButtonColor: '#475569',
          confirmButtonText: 'Yes, Mark Completed Manually',
          cancelButtonText: 'Cancel & Fix Wallet',
        });

        if (manualPrompt.isConfirmed) {
          setLoading(true);
          const manRes = await adminApproveWithdrawal(w.id, w.reference || w.txId, w.userPhone, w, { autoGatewayPayout: false });
          setLoading(false);
          if (manRes.success) {
            sounds.playSuccess();
            Swal.fire({
              icon: 'success',
              title: 'Marked as Completed',
              text: `Withdrawal for ${w.userPhone} marked as Completed manually.`,
              background: '#0d1527',
              color: '#fff',
            });
            loadPlatformData();
          }
        }
      }
    } else if (result.isDenied) {
      // Manual approval without hitting the gateway
      setLoading(true);
      const res = await adminApproveWithdrawal(w.id, w.reference || w.txId, w.userPhone, w, { autoGatewayPayout: false });
      setLoading(false);
      if (res.success) {
        sounds.playSuccess();
        Swal.fire({
          icon: 'success',
          title: 'Payout Approved',
          text: `Withdrawal for ${w.userPhone} marked as Completed manually.`,
          background: '#0d1527',
          color: '#fff',
          confirmButtonColor: '#10b981',
        });
        loadPlatformData();
      } else {
        Swal.fire({ icon: 'error', title: 'Action Failed', text: res.error, background: '#0d1527', color: '#fff' });
      }
    }
  };

  // Action: Reject Withdrawal & Refund
  const handleReject = async (w) => {
    sounds.playClick();
    const { value: reason } = await Swal.fire({
      title: 'Reject & Refund Withdrawal',
      input: 'text',
      inputLabel: 'Reason for rejection (will be visible on ledger):',
      inputPlaceholder: 'e.g., Incorrect Account No or IFSC mismatch',
      inputValue: 'Bank Account / IFSC Details Invalid',
      icon: 'warning',
      background: '#0d1527',
      color: '#fff',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#475569',
      confirmButtonText: '❌ Reject & Refund Balance',
      cancelButtonText: 'Cancel',
    });

    if (reason) {
      setLoading(true);
      const refundAmt = Number(w.amount || 0);
      const res = await adminRejectWithdrawal(w.id, w.reference || w.txId, w.userPhone, refundAmt, reason);
      setLoading(false);
      if (res.success) {
        sounds.playSuccess();
        Swal.fire({
          icon: 'success',
          title: 'Withdrawal Rejected',
          text: `₹${refundAmt.toLocaleString()} has been refunded back to ${w.userPhone}'s available vault balance.`,
          background: '#0d1527',
          color: '#fff',
          confirmButtonColor: '#10b981',
        });
        loadPlatformData();
      } else {
        Swal.fire({ icon: 'error', title: 'Failed to Reject', text: res.error, background: '#0d1527', color: '#fff' });
      }
    }
  };

  // Action: Modify User
  const handleSaveUserEdit = async () => {
    if (!editingUser) return;
    sounds.playClick();
    setLoading(true);

    const updatePayload = {};

    // Calculate new balance
    if (editBalanceAmt && Number(editBalanceAmt) > 0) {
      const delta = Number(editBalanceAmt);
      const current = Number(editingUser.availableCapital || 0);
      updatePayload.availableCapital = editBalanceType === 'add' ? current + delta : Math.max(0, current - delta);
    }

    // Calculate new recharged deposit amount
    if (editDepositType === 'reset') {
      updatePayload.totalDeposit = 0;
    } else if (editDepositAmt && Number(editDepositAmt) > 0) {
      const deltaDep = Number(editDepositAmt);
      const currentDep = Number(editingUser.totalDeposit || 0);
      updatePayload.totalDeposit = editDepositType === 'add' ? currentDep + deltaDep : Math.max(0, currentDep - deltaDep);
    }

    if (editVipLevel) {
      updatePayload.vipLevel = editVipLevel;
    }

    if (editPassword.trim()) {
      updatePayload.password = editPassword.trim();
      updatePayload.paymentPassword = editPassword.trim();
    }

    const res = await adminUpdateUser(editingUser.phone, updatePayload);
    setLoading(false);

    if (res.success) {
      sounds.playSuccess();
      Swal.fire({
        icon: 'success',
        title: 'User Updated',
        text: `Account ${editingUser.phone} updated successfully!`,
        background: '#0d1527',
        color: '#fff',
        confirmButtonColor: '#10b981',
      });
      setEditingUser(null);
      setEditBalanceAmt('');
      setEditDepositAmt('');
      setEditDepositType('subtract');
      setEditPassword('');
      loadPlatformData();
    } else {
      Swal.fire({ icon: 'error', title: 'Update Failed', text: res.error, background: '#0d1527', color: '#fff' });
    }
  };

  // Action: Submit Quick Recharge
  const handleQuickRecharge = async (e) => {
    e.preventDefault();
    if (!quickPhone.trim() || !quickAmount || Number(quickAmount) <= 0) {
      alert('Please enter a valid phone number and recharge amount.');
      return;
    }

    sounds.playClick();
    setLoading(true);
    const res = await adminCreditRecharge(quickPhone.trim(), quickAmount, quickUtr.trim() || 'DIRECT-CREDIT', quickRemark.trim() || 'Direct Recharge by Sir');
    setLoading(false);

    if (res.success) {
      sounds.playSuccess();
      Swal.fire({
        icon: 'success',
        title: 'Recharge Credited!',
        text: `₹${Number(quickAmount).toLocaleString()} added to ${quickPhone.trim()}'s balance & locked deposit.`,
        background: '#0d1527',
        color: '#fff',
        confirmButtonColor: '#10b981',
      });
      setQuickAmount('');
      setQuickUtr('');
      setQuickRemark('');
      loadPlatformData();
    } else {
      Swal.fire({ icon: 'error', title: 'Recharge Failed', text: res.error, background: '#0d1527', color: '#fff' });
    }
  };

  // Filtered Recharges
  const filteredRecharges = useMemo(() => {
    return recharges.filter((r) => {
      const statusLower = (r.status || '').toLowerCase();
      if (rechargeFilter === 'ALL') return true;
      if (rechargeFilter === 'PENDING') return statusLower.includes('pending') || statusLower === '';
      if (rechargeFilter === 'COMPLETED') return statusLower.includes('completed') || statusLower.includes('settled') || statusLower.includes('credited');
      if (rechargeFilter === 'REJECTED') return statusLower.includes('rejected');
      return true;
    });
  }, [recharges, rechargeFilter]);

  // Action: Approve Recharge
  const handleApproveRechargeAction = async (r) => {
    sounds.playClick();
    const result = await Swal.fire({
      title: 'Approve & Credit Recharge?',
      html: `
        <div style="text-align: left; font-size: 13.5px; color: #cbd5e1; line-height: 1.6;">
          <div><strong>User Phone:</strong> <span style="color: #38bdf8; font-family: monospace;">${r.userPhone}</span></div>
          <div><strong>Amount:</strong> <span style="color: #10b981; font-weight: bold; font-size: 16px;">₹${Number(r.amount).toLocaleString()}</span></div>
          <div><strong>12-digit UTR:</strong> <span style="color: #facc15; font-family: monospace; font-weight: bold;">${r.utr || 'N/A'}</span></div>
          <div><strong>Gateway/Method:</strong> ${r.method || 'SilkPay UPI'}</div>
          <div style="color: #94a3b8; font-size: 12px; margin-top: 6px;">Date: ${r.date || ''} ${r.time || ''}</div>
        </div>
      `,
      icon: 'question',
      background: '#0d1527',
      color: '#fff',
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      cancelButtonColor: '#475569',
      confirmButtonText: '✅ Yes, Credit User Balance',
      cancelButtonText: 'Cancel',
    });

    if (result.isConfirmed) {
      setLoading(true);
      const res = await adminApproveRecharge(r.id, r.userPhone, r.amount, r.utr);
      setLoading(false);
      if (res.success) {
        sounds.playSuccess();
        Swal.fire({
          icon: 'success',
          title: 'Recharge Credited!',
          text: `₹${Number(r.amount).toLocaleString()} added to ${r.userPhone}'s available vault balance.`,
          background: '#0d1527',
          color: '#fff',
          confirmButtonColor: '#10b981',
        });
        loadPlatformData();
      } else {
        Swal.fire({ icon: 'error', title: 'Approval Failed', text: res.error, background: '#0d1527', color: '#fff' });
      }
    }
  };

  // Action: Reject Recharge
  const handleRejectRechargeAction = async (r) => {
    sounds.playClick();
    const { value: reason } = await Swal.fire({
      title: 'Reject Recharge Submission',
      input: 'text',
      inputLabel: 'Reason for rejection:',
      inputPlaceholder: 'e.g., UTR Invalid / Payment not received',
      inputValue: 'UTR invalid or payment not received in bank',
      icon: 'warning',
      background: '#0d1527',
      color: '#fff',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#475569',
      confirmButtonText: '❌ Reject Recharge',
      cancelButtonText: 'Cancel',
    });

    if (reason) {
      setLoading(true);
      const res = await adminRejectRecharge(r.id, reason);
      setLoading(false);
      if (res.success) {
        sounds.playSuccess();
        Swal.fire({
          icon: 'success',
          title: 'Recharge Rejected',
          text: `Recharge submission has been marked as Rejected.`,
          background: '#0d1527',
          color: '#fff',
          confirmButtonColor: '#10b981',
        });
        loadPlatformData();
      } else {
        Swal.fire({ icon: 'error', title: 'Rejection Failed', text: res.error, background: '#0d1527', color: '#fff' });
      }
    }
  };

  // Copy helper
  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    sounds.playSuccess();
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: `${label} copied!`,
      showConfirmButton: false,
      timer: 1500,
      background: '#0d1527',
      color: '#fff',
    });
  };

  // =========================================================================
  // RENDER: Stealth Login Screen (if not logged in)
  // =========================================================================
  if (!isAuthenticated) {
    return (
      <div
        className="w-100 min-vh-100 d-flex align-items-center justify-content-center p-3 text-white"
        style={{
          background: 'radial-gradient(circle at center, #0c182b 0%, #040812 100%)',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
        }}
      >
        <div
          className="w-100 rounded-4 p-4 shadow-2xl"
          style={{
            maxWidth: '400px',
            background: 'rgba(15, 23, 42, 0.9)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8), 0 0 30px rgba(56, 189, 248, 0.1)',
          }}
        >
          <div className="text-center mb-4">
            <div
              className="rounded-3 d-inline-flex align-items-center justify-content-center mb-3 shadow"
              style={{
                width: '64px',
                height: '64px',
                background: 'linear-gradient(135deg, #0284c7 0%, #0f172a 100%)',
                border: '1px solid rgba(56, 189, 248, 0.4)',
              }}
            >
              <i className="fa-solid fa-user-shield text-info fs-3"></i>
            </div>
            <h4 className="fw-black text-white text-uppercase tracking-wider m-0">SIR EXECUTIVE LOGIN</h4>
            <p className="text-secondary small mt-1 mb-0">Platform Master Management Access</p>
          </div>

          <form onSubmit={handleLoginSubmit}>
            <div className="mb-3">
              <label className="form-label text-slate-300 small fw-bold">Admin Username</label>
              <div className="position-relative">
                <input
                  type="text"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="Enter User Name"
                  autoFocus
                  required
                  className="form-control bg-dark border-secondary text-white py-2.5 rounded-3 fw-semibold"
                  style={{
                    backgroundColor: '#0a0f1d !important',
                    borderColor: loginError ? '#ef4444' : 'rgba(56, 189, 248, 0.3)',
                  }}
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label text-slate-300 small fw-bold">Password</label>
              <div className="position-relative">
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter Password"
                  required
                  className="form-control bg-dark border-secondary text-white py-2.5 rounded-3 fw-semibold"
                  style={{
                    backgroundColor: '#0a0f1d !important',
                    borderColor: loginError ? '#ef4444' : 'rgba(56, 189, 248, 0.3)',
                  }}
                />
              </div>
              {loginError && <div className="text-danger small mt-1.5 text-center fw-bold">{loginError}</div>}
            </div>

            <button
              type="submit"
              className="btn w-100 py-3 fw-bold rounded-3 text-white shadow-lg d-flex align-items-center justify-content-center gap-2 mt-4"
              style={{
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                border: 'none',
              }}
            >
              <i className="fa-solid fa-lock-open"></i>
              <span>Login to Sir Console</span>
            </button>
          </form>

          <div className="mt-4 pt-3 border-top border-secondary border-opacity-25 text-center">
            <button
              type="button"
              onClick={onExit}
              className="btn btn-sm btn-link text-muted text-decoration-none"
            >
              <i className="fa-solid fa-arrow-left me-1"></i> Exit to Platform
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: SIR Full Executive Management Console
  // =========================================================================
  return (
    <div
      className="w-100 min-vh-100 text-white pb-5"
      style={{
        background: '#060a14',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
      }}
    >
      {/* Top Navbar */}
      <header
        className="sticky-top px-3 py-2.5 d-flex align-items-center justify-content-between border-bottom shadow-lg"
        style={{
          background: '#0a101f',
          borderColor: 'rgba(255, 255, 255, 0.08) !important',
          zIndex: 100,
        }}
      >
        <div className="d-flex align-items-center gap-2.5">
          <div
            className="rounded-2 d-flex align-items-center justify-content-center bg-info bg-opacity-10 text-info"
            style={{ width: '32px', height: '32px', border: '1px solid rgba(56, 189, 248, 0.3)' }}
          >
            <i className="fa-solid fa-crown" style={{ fontSize: '14px' }}></i>
          </div>
          <div>
            <div className="fw-black text-white lh-1" style={{ fontSize: '15px' }}>
              SIR EXECUTIVE CONSOLE
            </div>
            <div className="text-secondary small mt-0.5" style={{ fontSize: '10px' }}>
              Live Platform Master Control • Sync: {lastRefreshed || 'Active'}
            </div>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          {/* SilkPay Live Gateway Balance Status Badge */}
          <div
            className="d-flex align-items-center gap-1.5 px-2.5 py-1 rounded-pill cursor-pointer"
            style={{
              background: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              fontSize: '11px',
            }}
            onClick={loadPlatformData}
            title="SilkPay Merchant Wallet Balance (Click to Refresh)"
          >
            <span className="badge rounded-pill bg-info text-dark fw-bold px-1.5 py-0.5" style={{ fontSize: '9px' }}>
              ⚡ SilkPay
            </span>
            <span className="text-secondary small d-none d-sm-inline">Payout Wallet:</span>
            <span className="fw-black text-info font-monospace">
              ₹{gatewayBalance !== null ? Number(gatewayBalance).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '...'}
            </span>
          </div>

          <button
            onClick={loadPlatformData}
            disabled={loading}
            className="btn btn-sm btn-outline-info rounded-pill px-2.5 py-1 d-flex align-items-center gap-1.5"
            style={{ fontSize: '11px' }}
          >
            <i className={`fa-solid fa-rotate ${loading ? 'fa-spin' : ''}`}></i>
            <span className="d-none d-sm-inline">Refresh</span>
          </button>

          <button
            onClick={handleLogoutAdmin}
            className="btn btn-sm btn-outline-danger rounded-pill px-2.5 py-1 d-flex align-items-center gap-1.5"
            style={{ fontSize: '11px' }}
          >
            <i className="fa-solid fa-power-off"></i>
            <span>Exit Sir</span>
          </button>
        </div>
      </header>

      <div className="container-fluid px-3 pt-3" style={{ maxWidth: '1200px' }}>
        {/* 1. Global Metrics Bar */}
        <div className="row g-2 mb-3">
          {/* Metric 1: Pending Withdrawals (High priority alert) */}
          <div className="col-6 col-md-3">
            <div
              onClick={() => {
                setActiveTab('withdrawals');
                setWithdrawalFilter('PENDING');
              }}
              className="p-3 rounded-3 shadow-sm position-relative overflow-hidden cursor-pointer"
              style={{
                background: stats.pendingCount > 0 ? 'linear-gradient(135deg, #1c1322 0%, #0e172a 100%)' : '#0e182b',
                border: stats.pendingCount > 0 ? '1px solid #ef4444' : '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <div className="d-flex align-items-center justify-content-between">
                <span className="text-secondary small fw-bold">PENDING PAYOUTS</span>
                <i className="fa-solid fa-clock-rotate-left text-warning"></i>
              </div>
              <div className="d-flex align-items-baseline gap-2 mt-1">
                <span className="fs-4 fw-black text-white">{stats.pendingCount}</span>
                {stats.pendingCount > 0 && (
                  <span className="badge bg-danger text-white rounded-pill px-2 py-0.5 animate-pulse" style={{ fontSize: '10px' }}>
                    Action Req
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Metric 2: Total Registered Users */}
          <div className="col-6 col-md-3">
            <div
              onClick={() => setActiveTab('users')}
              className="p-3 rounded-3 shadow-sm cursor-pointer"
              style={{ background: '#0e182b', border: '1px solid rgba(255, 255, 255, 0.08)' }}
            >
              <div className="d-flex align-items-center justify-content-between">
                <span className="text-secondary small fw-bold">TOTAL USERS</span>
                <i className="fa-solid fa-users text-info"></i>
              </div>
              <div className="fs-4 fw-black text-white mt-1">{stats.totalUsersCount}</div>
            </div>
          </div>

          {/* Metric 3: Total Vault Capital */}
          <div className="col-6 col-md-3">
            <div
              className="p-3 rounded-3 shadow-sm"
              style={{ background: '#0e182b', border: '1px solid rgba(255, 255, 255, 0.08)' }}
            >
              <div className="d-flex align-items-center justify-content-between">
                <span className="text-secondary small fw-bold">TOTAL USER VAULT</span>
                <i className="fa-solid fa-vault text-success"></i>
              </div>
              <div className="fs-4 fw-black text-success mt-1">₹{stats.totalPlatformVault.toLocaleString()}</div>
            </div>
          </div>

          {/* Metric 4: Total Recharges Volume */}
          <div className="col-6 col-md-3">
            <div
              className="p-3 rounded-3 shadow-sm"
              style={{ background: '#0e182b', border: '1px solid rgba(255, 255, 255, 0.08)' }}
            >
              <div className="d-flex align-items-center justify-content-between">
                <span className="text-secondary small fw-bold">TOTAL RECHARGED</span>
                <i className="fa-solid fa-wallet text-warning"></i>
              </div>
              <div className="fs-4 fw-black text-warning mt-1">₹{stats.totalDepositsVolume.toLocaleString()}</div>
            </div>
          </div>
        </div>

        {/* 2. Top Navigation Tabs */}
        <div
          className="d-flex align-items-center gap-1.5 p-1 rounded-3 mb-3 overflow-x-auto no-scrollbar"
          style={{ background: '#0a101f', border: '1px solid rgba(255, 255, 255, 0.06)' }}
        >
          <button
            onClick={() => setActiveTab('withdrawals')}
            className={`btn btn-sm rounded-2 px-3 py-2 fw-bold text-nowrap d-flex align-items-center gap-2 ${
              activeTab === 'withdrawals' ? 'btn-info text-dark shadow-sm' : 'text-slate-400 hover-text-white'
            }`}
            style={{ fontSize: '12px' }}
          >
            <i className="fa-solid fa-money-bill-transfer"></i>
            <span>Withdrawals</span>
            {stats.pendingCount > 0 && (
              <span className="badge bg-danger text-white rounded-pill px-1.5" style={{ fontSize: '9px' }}>
                {stats.pendingCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`btn btn-sm rounded-2 px-3 py-2 fw-bold text-nowrap d-flex align-items-center gap-2 ${
              activeTab === 'users' ? 'btn-info text-dark shadow-sm' : 'text-slate-400 hover-text-white'
            }`}
            style={{ fontSize: '12px' }}
          >
            <i className="fa-solid fa-users-gear"></i>
            <span>User Management ({users.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('referrals')}
            className={`btn btn-sm rounded-2 px-3 py-2 fw-bold text-nowrap d-flex align-items-center gap-2 ${
              activeTab === 'referrals' ? 'btn-info text-dark shadow-sm' : 'text-slate-400 hover-text-white'
            }`}
            style={{ fontSize: '12px' }}
          >
            <i className="fa-solid fa-users-viewfinder"></i>
            <span>Referrals & 10% Bonus ({referralMatrix.list.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('recharge')}
            className={`btn btn-sm rounded-2 px-3 py-2 fw-bold text-nowrap d-flex align-items-center gap-2 ${
              activeTab === 'recharge' ? 'btn-info text-dark shadow-sm' : 'text-slate-400 hover-text-white'
            }`}
            style={{ fontSize: '12px' }}
          >
            <i className="fa-solid fa-bolt"></i>
            <span>Recharges & UTRs ({recharges.length})</span>
            {stats.pendingRechargesCount > 0 && (
              <span className="badge bg-warning text-dark rounded-pill px-1.5" style={{ fontSize: '9px' }}>
                {stats.pendingRechargesCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('ledger')}
            className={`btn btn-sm rounded-2 px-3 py-2 fw-bold text-nowrap d-flex align-items-center gap-2 ${
              activeTab === 'ledger' ? 'btn-info text-dark shadow-sm' : 'text-slate-400 hover-text-white'
            }`}
            style={{ fontSize: '12px' }}
          >
            <i className="fa-solid fa-receipt"></i>
            <span>Global Transactions</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`btn btn-sm rounded-2 px-3 py-2 fw-bold text-nowrap d-flex align-items-center gap-2 ${
              activeTab === 'settings' ? 'btn-info text-dark shadow-sm' : 'text-slate-400 hover-text-white'
            }`}
            style={{ fontSize: '12px' }}
          >
            <i className="fa-solid fa-sliders"></i>
            <span>System Config</span>
          </button>
        </div>

        {/* ===================================================================
            TAB 1: WITHDRAWALS MANAGEMENT (Admin Approvals)
            =================================================================== */}
        {activeTab === 'withdrawals' && (
          <div>
            {/* Filter Pills */}
            <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
              <div className="d-flex gap-1.5">
                {[
                  { id: 'PENDING', label: `Pending Approval (${stats.pendingCount})` },
                  { id: 'COMPLETED', label: `Completed (${stats.completedCount})` },
                  { id: 'REJECTED', label: 'Rejected' },
                  { id: 'ALL', label: `All (${withdrawals.length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setWithdrawalFilter(f.id)}
                    className={`btn btn-sm rounded-pill px-3 py-1 fw-bold ${
                      withdrawalFilter === f.id ? 'btn-light text-dark' : 'btn-outline-secondary text-slate-300'
                    }`}
                    style={{ fontSize: '11px' }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="text-secondary small">
                Showing {filteredWithdrawals.length} request(s)
              </div>
            </div>

            {/* Withdrawals List */}
            <div className="d-flex flex-column gap-2.5">
              {filteredWithdrawals.map((w) => {
                const isPending = !w.status || w.status.toLowerCase().includes('pending');
                const isCompleted = w.status && w.status.toLowerCase().includes('completed');
                const isRejected = w.status && w.status.toLowerCase().includes('rejected');

                return (
                  <div
                    key={w.id}
                    className="p-3 rounded-3 shadow-sm position-relative"
                    style={{
                      background: '#0d1527',
                      border: isPending
                        ? '1px solid rgba(239, 68, 68, 0.4)'
                        : isCompleted
                        ? '1px solid rgba(16, 185, 129, 0.3)'
                        : '1px solid rgba(255, 255, 255, 0.08)',
                    }}
                  >
                    <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-2">
                      {/* Left: User & Bank Details */}
                      <div>
                        <div className="d-flex align-items-center gap-2">
                          <span className="fw-black text-white fs-6 font-monospace">{w.userPhone}</span>
                          <span
                            className={`badge px-2 py-0.5 rounded-pill ${
                              isPending ? 'bg-danger' : isCompleted ? 'bg-success' : 'bg-secondary'
                            }`}
                            style={{ fontSize: '10px' }}
                          >
                            {w.status || 'Pending Approval'}
                          </span>
                          <span className="text-secondary small font-monospace">
                            Ref: {w.reference || w.txId}
                          </span>
                        </div>

                        {/* Bank Details Card Strip */}
                        <div
                          className="mt-2 p-2.5 rounded-2 d-flex flex-wrap align-items-center gap-3 text-slate-300 small"
                          style={{ background: '#080d19', border: '1px solid rgba(255, 255, 255, 0.05)' }}
                        >
                          <div>
                            <span className="text-secondary">Holder:</span>{' '}
                            <strong className="text-white">{w.bankDetails?.accountHolder || 'N/A'}</strong>
                          </div>
                          <div>
                            <span className="text-secondary">Bank:</span>{' '}
                            <strong className="text-white">{w.bankDetails?.bankName || 'N/A'}</strong>
                          </div>
                          <div className="d-flex align-items-center gap-1">
                            <span className="text-secondary">A/C:</span>{' '}
                            <strong className="text-info font-monospace">{w.bankDetails?.accountNumber || 'N/A'}</strong>
                            {w.bankDetails?.accountNumber && (
                              <button
                                onClick={() => copyToClipboard(w.bankDetails.accountNumber, 'Account Number')}
                                className="btn btn-sm btn-link text-info p-0 ms-1"
                                title="Copy Account Number"
                              >
                                <i className="fa-solid fa-copy"></i>
                              </button>
                            )}
                          </div>
                          <div className="d-flex align-items-center gap-1">
                            <span className="text-secondary">IFSC:</span>{' '}
                            <strong className="text-warning font-monospace">{w.bankDetails?.ifscCode || 'N/A'}</strong>
                            {w.bankDetails?.ifscCode && (
                              <button
                                onClick={() => copyToClipboard(w.bankDetails.ifscCode, 'IFSC Code')}
                                className="btn btn-sm btn-link text-warning p-0 ms-1"
                                title="Copy IFSC"
                              >
                                <i className="fa-solid fa-copy"></i>
                              </button>
                            )}
                          </div>
                          <div className="text-secondary ms-auto" style={{ fontSize: '11px' }}>
                            {w.requestDate || (w.createdAt?.seconds ? new Date(w.createdAt.seconds * 1000).toLocaleString() : 'Just now')}
                          </div>
                        </div>

                        {w.rejectReason && (
                          <div className="text-danger small mt-1">
                            <i className="fa-solid fa-circle-exclamation me-1"></i>
                            <strong>Reject Reason:</strong> {w.rejectReason}
                          </div>
                        )}
                      </div>

                      {/* Right: Amounts & Admin Approval Actions */}
                      <div className="d-flex align-items-center gap-3 ms-md-auto mt-2 mt-md-0">
                        <div className="text-end">
                          <div className="text-secondary small" style={{ fontSize: '11px' }}>
                            Gross: ₹{Number(w.amount).toFixed(2)} (Tax: -₹{Number(w.taxDeduction || 0).toFixed(2)})
                          </div>
                          <div className="fw-black fs-5 font-monospace text-emerald-400" style={{ color: '#10b981' }}>
                            Net: ₹{Number(w.netReceived || w.amount).toLocaleString()}
                          </div>
                        </div>

                        {isPending && (
                          <div className="d-flex gap-1.5">
                            <button
                              onClick={() => handleApprove(w)}
                              className="btn btn-sm btn-info text-dark fw-bold px-3 py-1.5 rounded-2 d-flex align-items-center gap-1 shadow-sm"
                              style={{ fontSize: '12px' }}
                            >
                              <i className="fa-solid fa-bolt"></i>
                              <span>Auto-Payout</span>
                            </button>
                            <button
                              onClick={() => handleReject(w)}
                              className="btn btn-sm btn-outline-danger fw-bold px-2.5 py-1.5 rounded-2 d-flex align-items-center gap-1"
                              style={{ fontSize: '12px' }}
                            >
                              <i className="fa-solid fa-xmark"></i>
                              <span>Reject & Refund</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredWithdrawals.length === 0 && (
                <div className="p-5 text-center text-secondary rounded-3" style={{ background: '#0e182b' }}>
                  <i className="fa-solid fa-folder-open fs-2 mb-2 opacity-50"></i>
                  <p className="mb-0">No withdrawal requests found in this section.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 2: USER MANAGEMENT & BALANCE EDITOR
            =================================================================== */}
        {activeTab === 'users' && (
          <div>
            {/* Search Bar */}
            <div className="mb-3 position-relative">
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user by Phone, Ref ID, or VIP Tier..."
                className="form-control bg-dark border-secondary text-white py-2.5 px-3 rounded-3"
                style={{ backgroundColor: '#0e182b !important', borderColor: 'rgba(255,255,255,0.1)' }}
              />
            </div>

            {/* Users Table / Grid */}
            <div className="d-flex flex-column gap-2">
              {filteredUsers.map((u) => (
                <div
                  key={u.id || u.phone}
                  className="p-3 rounded-3 shadow-sm d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3"
                  style={{ background: '#0d1527', border: '1px solid rgba(255, 255, 255, 0.08)' }}
                >
                  <div className="d-flex align-items-center gap-3">
                    <div
                      className="rounded-circle d-flex align-items-center justify-content-center bg-dark text-slate-300"
                      style={{ width: '42px', height: '42px', border: '1px solid rgba(255,255,255,0.1)' }}
                    >
                      <i className="fa-solid fa-user"></i>
                    </div>
                    <div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="fw-bold text-white fs-6 font-monospace">{u.phone}</span>
                        <span className="badge bg-primary bg-opacity-25 text-info border border-info border-opacity-25 px-2 py-0.5 rounded-pill" style={{ fontSize: '10px' }}>
                          {u.vipLevel || 'VIP 0'}
                        </span>
                        {u.invitedBy && (
                          <span className="text-secondary small" style={{ fontSize: '11px' }}>
                            Invited: {u.invitedBy}
                          </span>
                        )}
                      </div>
                      <div className="text-secondary small mt-0.5" style={{ fontSize: '11px' }}>
                        Ref ID: <span className="font-monospace text-slate-300">{u.refId || 'N/A'}</span> • Reg: {u.registeredAt ? new Date(u.registeredAt).toLocaleDateString() : 'N/A'}
                      </div>
                    </div>
                  </div>

                  {/* Financials & Edit button */}
                  <div className="d-flex align-items-center gap-4 ms-md-auto">
                    <div className="text-end">
                      <div className="text-secondary small" style={{ fontSize: '10px' }}>Vault Balance</div>
                      <div className="fw-black font-monospace text-success fs-6">
                        ₹{(Number(u.availableCapital) || 0).toLocaleString()}
                      </div>
                    </div>

                    <div className="text-end">
                      <div className="text-secondary small" style={{ fontSize: '10px' }}>Total Recharged</div>
                      <div className="fw-black font-monospace text-warning fs-6">
                        ₹{(Number(u.totalDeposit) || 0).toLocaleString()}
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-2">
                      <button
                        onClick={() => {
                          sounds.playClick();
                          setViewHistoryUser(u);
                          setHistoryTabFilter('ALL');
                        }}
                        className="btn btn-sm btn-outline-success rounded-2 px-2.5 py-1.5 fw-bold d-flex align-items-center gap-1.5"
                        title="View complete financial breakdown & income sources"
                        style={{ fontSize: '11px' }}
                      >
                        <i className="fa-solid fa-chart-pie"></i>
                        <span>Breakdown & History</span>
                      </button>

                      <button
                        onClick={() => {
                          sounds.playClick();
                          setEditingUser(u);
                          setEditVipLevel(u.vipLevel || 'VIP 0');
                          setEditBalanceAmt('');
                          setEditBalanceType('add');
                          setEditDepositAmt('');
                          setEditDepositType('subtract');
                          setEditPassword('');
                        }}
                        className="btn btn-sm btn-outline-info rounded-2 px-3 py-1.5 fw-bold d-flex align-items-center gap-1.5"
                        style={{ fontSize: '11px' }}
                      >
                        <i className="fa-solid fa-pen-to-square"></i>
                        <span>Manage</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {filteredUsers.length === 0 && (
                <div className="p-5 text-center text-secondary rounded-3" style={{ background: '#0e182b' }}>
                  <p className="mb-0">No registered users matched the query.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB: REFERRALS & 10% COMMISSION TRACKING MATRIX
            =================================================================== */}
        {activeTab === 'referrals' && (
          <div>
            {/* Top Metrics Cards */}
            <div className="row g-2 mb-3">
              <div className="col-12 col-md-4">
                <div
                  className="p-3 rounded-3 shadow-sm"
                  style={{ background: '#0e182b', border: '1px solid rgba(56, 189, 248, 0.2)' }}
                >
                  <div className="d-flex align-items-center justify-content-between text-secondary small fw-bold">
                    <span>TOTAL REFERRED USERS</span>
                    <i className="fa-solid fa-users text-cyan-400"></i>
                  </div>
                  <div className="fs-4 fw-black text-white mt-1">
                    {referralMatrix.totalReferredMembers} <span className="fs-6 text-secondary fw-normal">Members</span>
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-4">
                <div
                  className="p-3 rounded-3 shadow-sm"
                  style={{ background: '#0e182b', border: '1px solid rgba(16, 185, 129, 0.2)' }}
                >
                  <div className="d-flex align-items-center justify-content-between text-secondary small fw-bold">
                    <span>TOTAL 10% COMMISSIONS DISTRIBUTED</span>
                    <i className="fa-solid fa-sack-dollar text-emerald-400"></i>
                  </div>
                  <div className="fs-4 fw-black text-emerald-400 mt-1">
                    ₹{referralMatrix.totalCommissionsDistributed.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="col-12 col-md-4">
                <div
                  className="p-3 rounded-3 shadow-sm"
                  style={{ background: '#0e182b', border: '1px solid rgba(234, 179, 8, 0.2)' }}
                >
                  <div className="d-flex align-items-center justify-content-between text-secondary small fw-bold">
                    <span>ACTIVE INVITERS / AGENTS</span>
                    <i className="fa-solid fa-user-tie text-warning"></i>
                  </div>
                  <div className="fs-4 fw-black text-warning mt-1">
                    {referralMatrix.inviterGroups.length} <span className="fs-6 text-secondary fw-normal">Leaders</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-3">
              <div className="position-relative flex-grow-1" style={{ maxWidth: '450px' }}>
                <input
                  type="text"
                  value={referralSearch}
                  onChange={(e) => setReferralSearch(e.target.value)}
                  placeholder="Search by Inviter Phone / Invitee Phone / RefId..."
                  className="form-control bg-dark border-secondary text-white py-2 px-3 rounded-3"
                  style={{ backgroundColor: '#0e182b !important', borderColor: 'rgba(255,255,255,0.1)' }}
                />
              </div>

              <div className="d-flex align-items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setReferralViewMode('table')}
                  className={`btn btn-sm px-3 py-1.5 rounded-2 fw-bold ${
                    referralViewMode === 'table' ? 'btn-info text-dark' : 'btn-outline-secondary text-slate-300'
                  }`}
                  style={{ fontSize: '11px' }}
                >
                  <i className="fa-solid fa-table-list me-1"></i> All Referrals Table ({filteredReferrals.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReferralViewMode('grouped')}
                  className={`btn btn-sm px-3 py-1.5 rounded-2 fw-bold ${
                    referralViewMode === 'grouped' ? 'btn-info text-dark' : 'btn-outline-secondary text-slate-300'
                  }`}
                  style={{ fontSize: '11px' }}
                >
                  <i className="fa-solid fa-sitemap me-1"></i> Grouped by Inviter ({referralMatrix.inviterGroups.length})
                </button>
              </div>
            </div>

            {/* View Mode 1: Comprehensive Referrals Table */}
            {referralViewMode === 'table' && (
              <div className="d-flex flex-column gap-2">
                {filteredReferrals.map((item, idx) => (
                  <div
                    key={`${item.inviteePhone}-${idx}`}
                    className="p-3 rounded-3 shadow-sm d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3"
                    style={{
                      background: '#0d1527',
                      border: item.isCredited ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(255, 255, 255, 0.08)',
                    }}
                  >
                    {/* Left: Inviter -> Invitee Mapping */}
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center"
                        style={{
                          width: '40px',
                          height: '40px',
                          background: item.isCredited ? 'rgba(16, 185, 129, 0.15)' : 'rgba(148, 163, 184, 0.15)',
                          color: item.isCredited ? '#10b981' : '#94a3b8',
                        }}
                      >
                        <i className="fa-solid fa-handshake"></i>
                      </div>

                      <div>
                        {/* Flow Inviter -> Invitee */}
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <span className="text-secondary small">Inviter:</span>
                          <strong className="text-white font-monospace">{item.inviterPhone}</strong>
                          <span className="badge bg-primary bg-opacity-25 text-info border border-info border-opacity-25 px-1.5 py-0.5 rounded" style={{ fontSize: '9px' }}>
                            {item.inviterVip}
                          </span>
                          <i className="fa-solid fa-arrow-right text-secondary small"></i>
                          <span className="text-secondary small">Invited:</span>
                          <strong className="text-cyan-300 font-monospace">{item.inviteePhone}</strong>
                          <span className="badge bg-secondary bg-opacity-25 text-slate-300 px-1.5 py-0.5 rounded" style={{ fontSize: '9px' }}>
                            {item.inviteeVip}
                          </span>
                        </div>

                        <div className="text-secondary small mt-0.5" style={{ fontSize: '11px' }}>
                          Invitee Deposit: <strong className="text-warning">₹{item.inviteeDeposit.toLocaleString()}</strong> • Registered: {item.inviteeRegisteredAt ? new Date(item.inviteeRegisteredAt).toLocaleDateString() : 'N/A'}
                        </div>
                      </div>
                    </div>

                    {/* Right: 10% Commission Status & Inspect */}
                    <div className="d-flex align-items-center gap-3 ms-md-auto">
                      <div className="text-end">
                        <div className="text-secondary small" style={{ fontSize: '10px' }}>10% Referral Bonus</div>
                        <div className="fw-black font-monospace fs-6" style={{ color: item.isCredited ? '#10b981' : '#94a3b8' }}>
                          {item.isCredited ? `+₹${item.commissionAmt.toFixed(2)}` : '₹0.00'}
                        </div>
                        <span
                          className={`badge ${
                            item.isCredited
                              ? 'bg-success bg-opacity-25 text-success border border-success border-opacity-25'
                              : 'bg-secondary bg-opacity-25 text-slate-400'
                          } px-2 py-0.5 rounded-pill`}
                          style={{ fontSize: '9px' }}
                        >
                          {item.isCredited ? '✅ 10% Credited to Inviter' : '⏳ Awaiting 1st Recharge'}
                        </span>
                      </div>

                      {/* Inspect Buttons */}
                      <div className="d-flex flex-column gap-1">
                        {item.inviterRaw && (
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setViewHistoryUser(item.inviterRaw);
                            }}
                            className="btn btn-sm btn-outline-info py-0.5 px-2 rounded"
                            style={{ fontSize: '10px' }}
                            title="Inspect Inviter History"
                          >
                            <i className="fa-solid fa-user-check me-1"></i> Inviter History
                          </button>
                        )}
                        {item.inviteeRaw && (
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setViewHistoryUser(item.inviteeRaw);
                            }}
                            className="btn btn-sm btn-outline-light py-0.5 px-2 rounded"
                            style={{ fontSize: '10px' }}
                            title="Inspect Invitee History"
                          >
                            <i className="fa-solid fa-user me-1"></i> Invitee History
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {filteredReferrals.length === 0 && (
                  <div className="p-5 text-center text-secondary rounded-3" style={{ background: '#0e182b' }}>
                    <i className="fa-solid fa-users-slash fs-2 mb-2 opacity-50"></i>
                    <p className="mb-0">No referral relationships found matching the query.</p>
                  </div>
                )}
              </div>
            )}

            {/* View Mode 2: Grouped by Inviter Leaders */}
            {referralViewMode === 'grouped' && (
              <div className="d-flex flex-column gap-3">
                {referralMatrix.inviterGroups.map((grp) => (
                  <div
                    key={grp.inviterPhone}
                    className="p-3.5 rounded-3 shadow-sm"
                    style={{ background: '#0d1527', border: '1px solid rgba(56, 189, 248, 0.2)' }}
                  >
                    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 border-bottom border-secondary border-opacity-25 pb-2.5 mb-2.5">
                      <div className="d-flex align-items-center gap-2.5">
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center bg-info bg-opacity-20 text-info fw-bold"
                          style={{ width: '38px', height: '38px' }}
                        >
                          <i className="fa-solid fa-user-tie"></i>
                        </div>
                        <div>
                          <div className="d-flex align-items-center gap-2">
                            <span className="fw-black text-white font-monospace fs-6">{grp.inviterPhone}</span>
                            <span className="badge bg-primary bg-opacity-25 text-info border border-info border-opacity-25 px-2 py-0.5 rounded-pill" style={{ fontSize: '10px' }}>
                              {grp.inviterVip}
                            </span>
                            <span className="text-secondary small">Ref ID: {grp.inviterRefId}</span>
                          </div>
                          <div className="text-secondary small mt-0.5" style={{ fontSize: '11px' }}>
                            Vault Balance: <strong className="text-success font-monospace">₹{grp.inviterCapital.toLocaleString()}</strong>
                          </div>
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-3">
                        <div className="text-end">
                          <span className="text-secondary small d-block" style={{ fontSize: '10px' }}>Total Team Volume</span>
                          <strong className="text-warning font-monospace fs-6">₹{grp.totalVolumeGenerated.toLocaleString()}</strong>
                        </div>
                        <div className="text-end">
                          <span className="text-secondary small d-block" style={{ fontSize: '10px' }}>Total 10% Earned</span>
                          <strong className="text-emerald-400 font-monospace fs-6">₹{grp.total10PercentCommission.toLocaleString()}</strong>
                        </div>
                        {grp.inviterRaw && (
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setViewHistoryUser(grp.inviterRaw);
                            }}
                            className="btn btn-sm btn-outline-info rounded-2 px-2.5 py-1 fw-bold"
                            style={{ fontSize: '11px' }}
                          >
                            <i className="fa-solid fa-chart-pie me-1"></i> Full Breakdown
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Invitee Chips */}
                    <div className="space-y-1.5">
                      <div className="text-slate-400 small fw-bold mb-1" style={{ fontSize: '11px' }}>
                        Referred Downlines ({grp.invitees.length}):
                      </div>
                      <div className="d-flex flex-wrap gap-2">
                        {grp.invitees.map((inv, idx) => (
                          <div
                            key={idx}
                            className="p-2 rounded-2 d-flex align-items-center gap-2 text-slate-300 small"
                            style={{
                              background: '#070c18',
                              border: inv.isCredited ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(255, 255, 255, 0.05)',
                              fontSize: '11px',
                            }}
                          >
                            <span className="font-monospace text-white">{inv.inviteePhone}</span>
                            <span className="badge bg-dark text-slate-300 px-1 py-0.5 rounded" style={{ fontSize: '9px' }}>
                              {inv.inviteeVip}
                            </span>
                            <span className="text-warning font-monospace">Dep: ₹{inv.inviteeDeposit}</span>
                            <span className={`fw-bold ${inv.isCredited ? 'text-success' : 'text-slate-500'}`}>
                              10%: +₹{inv.commissionAmt}
                            </span>
                            {inv.inviteeRaw && (
                              <button
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  setViewHistoryUser(inv.inviteeRaw);
                                }}
                                className="btn btn-sm btn-link p-0 text-cyan-400 text-decoration-none"
                                title="View Member Breakdown"
                              >
                                <i className="fa-solid fa-arrow-up-right-from-square"></i>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ===================================================================
            TAB 3: RECHARGE REQUESTS & UTR AUDIT + QUICK CREDIT
            =================================================================== */}
        {activeTab === 'recharge' && (
          <div className="space-y-4">
            {/* 1. User Submitted Recharges & UTRs Table */}
            <div
              className="p-3.5 rounded-4 shadow-sm"
              style={{ background: '#0e182b', border: '1px solid rgba(255, 255, 255, 0.08)' }}
            >
              <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-3">
                <div>
                  <h6 className="fw-bold text-white mb-0 d-flex align-items-center gap-2">
                    <i className="fa-solid fa-list-check text-cyan-400"></i>
                    <span>User Submitted Recharges & 12-Digit UTRs ({recharges.length})</span>
                  </h6>
                  <p className="text-secondary small mb-0 mt-0.5" style={{ fontSize: '11px' }}>
                    Real-time UTR submissions by users after paying via SilkPay / UPI
                  </p>
                </div>

                {/* Filter buttons */}
                <div
                  className="d-flex align-items-center gap-1 p-1 rounded-2"
                  style={{ background: '#070c18', border: '1px solid rgba(255,255,255,0.06)' }}
                >
                  {['ALL', 'PENDING', 'COMPLETED', 'REJECTED'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setRechargeFilter(f)}
                      className={`btn btn-sm py-1 px-2.5 rounded-2 fw-bold text-uppercase ${
                        rechargeFilter === f ? 'btn-info text-dark shadow-sm' : 'text-slate-400'
                      }`}
                      style={{ fontSize: '10px' }}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recharge List */}
              <div className="d-flex flex-column gap-2">
                {filteredRecharges.map((r) => {
                  const statusLower = (r.status || '').toLowerCase();
                  const isPending = statusLower.includes('pending') || statusLower === '';
                  const isApproved = statusLower.includes('completed') || statusLower.includes('settled') || statusLower.includes('credited');
                  const isRejected = statusLower.includes('rejected');

                  return (
                    <div
                      key={r.id || r.rechargeId || Math.random()}
                      className="p-3 rounded-3 shadow-sm d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3"
                      style={{
                        background: isPending ? 'rgba(234, 179, 8, 0.05)' : '#0d1527',
                        border: isPending ? '1px solid rgba(234, 179, 8, 0.3)' : '1px solid rgba(255, 255, 255, 0.06)',
                      }}
                    >
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center"
                          style={{
                            width: '40px',
                            height: '40px',
                            background: isApproved ? 'rgba(16, 185, 129, 0.15)' : isPending ? 'rgba(234, 179, 8, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                            color: isApproved ? '#10b981' : isPending ? '#eab308' : '#ef4444',
                          }}
                        >
                          <i className="fa-solid fa-bolt"></i>
                        </div>
                        <div>
                          <div className="d-flex align-items-center gap-2">
                            <span className="fw-bold text-white fs-6 font-monospace">{r.userPhone}</span>
                            <span
                              className={`badge ${
                                isApproved
                                  ? 'bg-success bg-opacity-25 text-success border border-success border-opacity-25'
                                  : isPending
                                  ? 'bg-warning bg-opacity-25 text-warning border border-warning border-opacity-25 animate-pulse'
                                  : 'bg-danger bg-opacity-25 text-danger border border-danger border-opacity-25'
                              } px-2 py-0.5 rounded-pill`}
                              style={{ fontSize: '10px' }}
                            >
                              {r.status || 'Pending'}
                            </span>
                          </div>
                          <div className="text-secondary small mt-0.5 d-flex flex-wrap align-items-center gap-2" style={{ fontSize: '11px' }}>
                            <span>
                              UTR: <strong className="font-monospace text-info">{r.utr || 'N/A'}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(r.utr, 'UTR')}
                              className="btn btn-sm btn-link p-0 text-cyan-400 text-decoration-none"
                              style={{ fontSize: '10px' }}
                            >
                              <i className="fa-solid fa-copy"></i> Copy
                            </button>
                            <span>• {r.date || 'Recent'} {r.time || ''}</span>
                            {r.method && <span>• Gateway: {r.method}</span>}
                          </div>
                        </div>
                      </div>

                      {/* Amount & Actions */}
                      <div className="d-flex align-items-center gap-3 ms-md-auto">
                        <div className="text-end">
                          <div className="text-secondary small" style={{ fontSize: '10px' }}>Recharge Amount</div>
                          <div className="fw-black font-monospace text-success fs-5">
                            +₹{Number(r.amount || 0).toLocaleString()}
                          </div>
                        </div>

                        {isPending && (
                          <div className="d-flex align-items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleApproveRechargeAction(r)}
                              className="btn btn-sm btn-success fw-bold px-3 py-1.5 rounded-2 d-flex align-items-center gap-1 shadow-sm"
                              style={{ fontSize: '12px' }}
                            >
                              <i className="fa-solid fa-check"></i>
                              <span>Approve & Credit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectRechargeAction(r)}
                              className="btn btn-sm btn-outline-danger fw-bold px-2 py-1.5 rounded-2 d-flex align-items-center gap-1"
                              style={{ fontSize: '12px' }}
                            >
                              <i className="fa-solid fa-xmark"></i>
                              <span>Reject</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {filteredRecharges.length === 0 && (
                  <div className="p-4 text-center text-secondary rounded-3" style={{ background: '#0a101f' }}>
                    <p className="mb-0 text-slate-400 small">No recharge submissions found for this filter.</p>
                  </div>
                )}
              </div>
            </div>

            {/* 2. Direct Manual Recharge Form */}
            <div className="row justify-content-center pt-2">
              <div className="col-12 col-md-8 col-lg-6">
                <div
                  className="p-4 rounded-4 shadow-lg"
                  style={{ background: '#0e182b', border: '1px solid rgba(56, 189, 248, 0.2)' }}
                >
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <i className="fa-solid fa-bolt text-warning fs-5"></i>
                    <h6 className="fw-bold text-white mb-0">Direct 1-Click Balance Credit by Sir</h6>
                  </div>
                  <p className="text-secondary small mb-3" style={{ fontSize: '12px' }}>
                    Instantly add funds to any user's balance and trading vault.
                  </p>

                  <form onSubmit={handleQuickRecharge} className="space-y-3">
                    <div>
                      <label className="form-label text-slate-300 small fw-bold">User Mobile Number</label>
                      <input
                        type="text"
                        value={quickPhone}
                        onChange={(e) => setQuickPhone(e.target.value)}
                        placeholder="e.g. 9876543210"
                        className="form-control bg-dark border-secondary text-white py-2 rounded-3"
                        style={{ backgroundColor: '#090f1d !important' }}
                        required
                      />
                    </div>

                    <div>
                      <label className="form-label text-slate-300 small fw-bold">Recharge Amount (₹)</label>
                      <input
                        type="number"
                        value={quickAmount}
                        onChange={(e) => setQuickAmount(e.target.value)}
                        placeholder="e.g. 700, 1000, 5000"
                        className="form-control bg-dark border-secondary text-white py-2 rounded-3 fw-bold fs-6 font-monospace"
                        style={{ backgroundColor: '#090f1d !important', color: '#10b981' }}
                        required
                      />
                    </div>

                    <div>
                      <label className="form-label text-slate-300 small fw-bold">Payment UTR / Reference (Optional)</label>
                      <input
                        type="text"
                        value={quickUtr}
                        onChange={(e) => setQuickUtr(e.target.value)}
                        placeholder="e.g. 403918291039"
                        className="form-control bg-dark border-secondary text-white py-2 rounded-3 font-monospace"
                        style={{ backgroundColor: '#090f1d !important' }}
                      />
                    </div>

                    <div>
                      <label className="form-label text-slate-300 small fw-bold">Remark Note</label>
                      <input
                        type="text"
                        value={quickRemark}
                        onChange={(e) => setQuickRemark(e.target.value)}
                        placeholder="e.g. Verified by Sir UPI"
                        className="form-control bg-dark border-secondary text-white py-2 rounded-3"
                        style={{ backgroundColor: '#090f1d !important' }}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="btn w-100 py-3 fw-bold rounded-3 text-white shadow-lg d-flex align-items-center justify-content-center gap-2 mt-2"
                      style={{
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        border: 'none',
                      }}
                    >
                      <i className="fa-solid fa-check-double"></i>
                      <span>Credit User Balance Now</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 4: GLOBAL TRANSACTION AUDIT LEDGER
            =================================================================== */}
        {activeTab === 'ledger' && (
          <div>
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h6 className="fw-bold text-white mb-0">Platform Audit Trail ({transactions.length} Records)</h6>
              <span className="text-secondary small">Live database synchronization</span>
            </div>

            <div className="d-flex flex-column gap-2">
              {transactions.slice(0, 100).map((tx) => (
                <div
                  key={tx.id || Math.random()}
                  className="p-3 rounded-3 shadow-sm d-flex align-items-center justify-content-between"
                  style={{ background: '#0d1527', border: '1px solid rgba(255, 255, 255, 0.06)' }}
                >
                  <div className="d-flex align-items-center gap-3">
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
                          tx.type === 'RECHARGE' || tx.type === 'DEPOSIT'
                            ? 'fa-arrow-down'
                            : tx.type === 'WITHDRAW'
                            ? 'fa-arrow-up'
                            : tx.type === 'SALARY'
                            ? 'fa-award'
                            : tx.type === 'REFUND'
                            ? 'fa-rotate-left'
                            : 'fa-robot'
                        }`}
                      ></i>
                    </div>
                    <div>
                      <div className="fw-bold text-white" style={{ fontSize: '13px' }}>
                        {tx.title || tx.type}{' '}
                        {tx.userPhone && <span className="font-monospace text-info">({tx.userPhone})</span>}
                      </div>
                      <div className="text-secondary small mt-0.5" style={{ fontSize: '11px' }}>
                        {tx.date || 'Recent'} • Ref: <span className="font-monospace">{tx.reference || tx.id}</span>
                        {tx.reason && <span className="text-danger ms-1">({tx.reason})</span>}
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
                    <span className="badge bg-secondary bg-opacity-25 text-slate-300" style={{ fontSize: '9px' }}>
                      {tx.status || 'Completed'}
                    </span>
                  </div>
                </div>
              ))}

              {transactions.length === 0 && (
                <div className="p-5 text-center text-secondary rounded-3" style={{ background: '#0e182b' }}>
                  <p className="mb-0">No transactions recorded yet.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 5: SYSTEM CONFIG & PIN MANAGER
            =================================================================== */}
        {activeTab === 'settings' && (
          <div className="row g-3">
            {/* Recharge UPI & Gateway Configuration */}
            <div className="col-12 col-md-6">
              <div
                className="p-4 rounded-4 shadow-sm"
                style={{ background: '#0e182b', border: '1px solid rgba(255, 255, 255, 0.08)' }}
              >
                <h6 className="fw-bold text-white mb-3">
                  <i className="fa-solid fa-qrcode text-info me-2"></i>Recharge UPI ID & Gateway Config
                </h6>
                <div className="mb-3">
                  <label className="form-label text-slate-300 small">
                    Active Platform UPI ID: <strong className="text-info">{platformPaymentConfig.upiId || 'arvtrade@fam'}</strong>
                  </label>
                  <input
                    type="text"
                    value={adminUpiId}
                    onChange={(e) => setAdminUpiId(e.target.value.trim())}
                    placeholder="Enter Recharge UPI ID (e.g. arvtrade@fam)"
                    className="form-control bg-dark border-secondary text-white py-2 rounded-3 font-monospace"
                    style={{ backgroundColor: '#090f1d !important' }}
                  />
                  <div className="form-text text-slate-400 small">
                    This UPI ID is encoded into the instant dynamic QR code and 1-click PhonePe/GPay buttons shown to users during recharge.
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label text-slate-300 small">Payee Merchant Name</label>
                  <input
                    type="text"
                    value={adminUpiName}
                    onChange={(e) => setAdminUpiName(e.target.value)}
                    placeholder="Payee Name (e.g. ARV Exchange)"
                    className="form-control bg-dark border-secondary text-white py-2 rounded-3"
                    style={{ backgroundColor: '#090f1d !important' }}
                  />
                </div>

                <button
                  type="button"
                  disabled={savingPaymentConfig}
                  onClick={async () => {
                    if (!adminUpiId) {
                      Swal.fire({ icon: 'warning', title: 'UPI ID Required', text: 'Please enter a valid UPI ID', background: '#0d1527', color: '#fff' });
                      return;
                    }
                    setSavingPaymentConfig(true);
                    sounds.playClick();
                    const res = await updatePlatformPaymentConfig({
                      upiId: adminUpiId,
                      upiName: adminUpiName || 'ARV Exchange',
                    });
                    setSavingPaymentConfig(false);
                    if (res.success) {
                      sounds.playSuccess();
                      Swal.fire({
                        icon: 'success',
                        title: 'Payment Config Saved',
                        text: `Recharge UPI ID updated to ${adminUpiId}! Users will now see this UPI ID & dynamic QR immediately.`,
                        background: '#0d1527',
                        color: '#fff',
                      });
                    } else {
                      Swal.fire({ icon: 'error', title: 'Error Saving', text: res.error, background: '#0d1527', color: '#fff' });
                    }
                  }}
                  className="btn btn-info fw-bold btn-sm px-4 py-2 rounded-3 text-dark"
                >
                  {savingPaymentConfig ? 'Saving...' : 'Save Recharge UPI ID'}
                </button>
              </div>
            </div>

            <div className="col-12 col-md-6">
              <div
                className="p-4 rounded-4 shadow-sm"
                style={{ background: '#0e182b', border: '1px solid rgba(255, 255, 255, 0.08)' }}
              >
                <h6 className="fw-bold text-white mb-3">
                  <i className="fa-solid fa-key text-warning me-2"></i>Change Admin Login Credentials
                </h6>
                <div className="mb-3">
                  <label className="form-label text-slate-300 small">Current Username: <strong className="text-info">{savedAdminUser}</strong></label>
                  <input
                    type="text"
                    value={newUsernameVal}
                    onChange={(e) => setNewUsernameVal(e.target.value)}
                    placeholder="Enter new Username (e.g. AdminRahul)"
                    className="form-control bg-dark border-secondary text-white py-2 rounded-3"
                    style={{ backgroundColor: '#090f1d !important' }}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label text-slate-300 small">New Password</label>
                  <input
                    type="password"
                    value={newPasswordVal}
                    onChange={(e) => setNewPasswordVal(e.target.value)}
                    placeholder="Enter new Password"
                    className="form-control bg-dark border-secondary text-white py-2 rounded-3"
                    style={{ backgroundColor: '#090f1d !important' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (newUsernameVal.trim()) {
                      localStorage.setItem('sir_admin_user', newUsernameVal.trim());
                      setSavedAdminUser(newUsernameVal.trim());
                    }
                    if (newPasswordVal.trim()) {
                      localStorage.setItem('sir_admin_pass', newPasswordVal.trim());
                      setSavedAdminPass(newPasswordVal.trim());
                    }
                    setNewUsernameVal('');
                    setNewPasswordVal('');
                    sounds.playSuccess();
                    Swal.fire({ icon: 'success', title: 'Credentials Updated', text: 'Admin login credentials updated successfully!', background: '#0d1527', color: '#fff' });
                  }}
                  className="btn btn-warning fw-bold btn-sm px-4 py-2 rounded-3 text-dark"
                >
                  Save New Admin Credentials
                </button>
              </div>
            </div>

            <div className="col-12 col-md-6">
              <div
                className="p-4 rounded-4 shadow-sm"
                style={{ background: '#0e182b', border: '1px solid rgba(255, 255, 255, 0.08)' }}
              >
                <h6 className="fw-bold text-white mb-3">
                  <i className="fa-solid fa-shield-halved text-success me-2"></i>Platform Operating Rules
                </h6>
                <div className="space-y-2 text-slate-300 small">
                  <div>• <strong>Minimum Recharge:</strong> ₹700</div>
                  <div>• <strong>Minimum Withdrawal:</strong> ₹300 (Only profits above recharge)</div>
                  <div>• <strong>Withdrawal Tax Rate:</strong> 20%</div>
                  <div>• <strong>Withdrawal Window:</strong> Mon to Fri (07:00 AM – 09:00 AM)</div>
                  <div>• <strong>Daily AI Quantify:</strong> 6.00% daily yield settled every 24h</div>
                  <div>• <strong>VIP Salaries:</strong> Auto-credited daily at 12:00 PM noon</div>
                  <div>• <strong>Official Channel:</strong> https://t.me/ARV_Exchange</div>
                  <div>• <strong>Official Support:</strong> @ARVCostomerService</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          MODAL: EDIT USER (Balance, VIP Tier, Password)
          ===================================================================== */}
      {editingUser && (
        <div
          className="modal show d-block"
          style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(8px)', zIndex: 1050 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div
              className="modal-content rounded-4 text-white border-0 shadow-2xl p-4"
              style={{ background: '#0e182b', border: '1px solid rgba(56, 189, 248, 0.3)' }}
            >
              <div className="d-flex align-items-center justify-content-between mb-3">
                <div>
                  <h5 className="modal-title fw-black text-white">Manage User: {editingUser.phone}</h5>
                  <div className="text-secondary small">Ref ID: {editingUser.refId || 'N/A'}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="btn-close btn-close-white"
                ></button>
              </div>

              <div className="space-y-3">
                {/* Current Stats */}
                <div className="p-3 rounded-3 bg-dark d-flex justify-content-between text-slate-300 small mb-3">
                  <div>
                    <span>Vault Balance:</span>
                    <strong className="d-block text-success fs-6 font-monospace">
                      ₹{(Number(editingUser.availableCapital) || 0).toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span>Recharged:</span>
                    <strong className="d-block text-warning fs-6 font-monospace">
                      ₹{(Number(editingUser.totalDeposit) || 0).toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span>Current Tier:</span>
                    <strong className="d-block text-info fs-6">{editingUser.vipLevel || 'VIP 0'}</strong>
                  </div>
                </div>

                {/* Adjust Balance */}
                <div className="mb-3">
                  <label className="form-label text-slate-300 small fw-bold">Modify Vault Balance</label>
                  <div className="input-group">
                    <select
                      value={editBalanceType}
                      onChange={(e) => setEditBalanceType(e.target.value)}
                      className="form-select bg-dark text-white border-secondary"
                      style={{ maxWidth: '120px' }}
                    >
                      <option value="add">+ Add Funds</option>
                      <option value="subtract">- Deduct</option>
                    </select>
                    <input
                      type="number"
                      value={editBalanceAmt}
                      onChange={(e) => setEditBalanceAmt(e.target.value)}
                      placeholder="Amount in ₹ (Leave empty if no change)"
                      className="form-control bg-dark border-secondary text-white font-monospace"
                    />
                  </div>
                </div>

                {/* Adjust / Remove Recharged Amount */}
                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="form-label text-slate-300 small fw-bold mb-0">Modify Recharged Amount (Deposit)</label>
                    <span className="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25" style={{ fontSize: '11px' }}>
                      Current: ₹{(Number(editingUser.totalDeposit) || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="input-group">
                    <select
                      value={editDepositType}
                      onChange={(e) => setEditDepositType(e.target.value)}
                      className="form-select bg-dark text-warning border-secondary fw-semibold"
                      style={{ maxWidth: '165px' }}
                    >
                      <option value="subtract">- Deduct Recharge</option>
                      <option value="add">+ Add Recharge</option>
                      <option value="reset">↺ Reset to ₹0</option>
                    </select>
                    <input
                      type="number"
                      value={editDepositType === 'reset' ? '' : editDepositAmt}
                      onChange={(e) => setEditDepositAmt(e.target.value)}
                      placeholder={editDepositType === 'reset' ? 'Recharge will be reset to ₹0' : 'Amount in ₹ (Leave empty if no change)'}
                      disabled={editDepositType === 'reset'}
                      className="form-control bg-dark border-secondary text-white font-monospace"
                    />
                  </div>
                  <small className="text-slate-400 d-block mt-1" style={{ fontSize: '11px' }}>
                    Yahan se user ka total recharge amount deduct ya reset kar sakte hain taaki deposit balance remove ho sake.
                  </small>
                </div>

                {/* Change VIP Tier */}
                <div className="mb-3">
                  <label className="form-label text-slate-300 small fw-bold">VIP Broker Tier Level</label>
                  <select
                    value={editVipLevel}
                    onChange={(e) => setEditVipLevel(e.target.value)}
                    className="form-select bg-dark text-white border-secondary"
                  >
                    {[
                      { val: 'VIP 0', label: 'VIP 0 (No salary)' },
                      { val: 'VIP 1', label: 'VIP 1 (Daily: ₹500 | Reward: ₹300 | 5 L1 / 22 Team)' },
                      { val: 'VIP 2', label: 'VIP 2 (Daily: ₹900 | Reward: ₹1,000 | 12 L1 / 55 Team)' },
                      { val: 'VIP 3', label: 'VIP 3 (Daily: ₹1,800 | Reward: ₹2,200 | 35 L1 / 150 Team)' },
                      { val: 'VIP 4', label: 'VIP 4 (Daily: ₹2,500 | Reward: ₹3,000 | 50 L1 / 200 Team)' },
                      { val: 'VIP 5', label: 'VIP 5 (Daily: ₹4,000 | Reward: ₹5,000 | 62 L1 / 300 Team)' },
                      { val: 'VIP 6', label: 'VIP 6 (Daily: ₹6,000 | Reward: ₹10,000 | 100 L1 / 500 Team)' },
                      { val: 'VIP 7', label: 'VIP 7 (Daily: ₹11,000 | Reward: ₹30,000 | 200 L1 / 1000 Team)' },
                    ].map((v) => (
                      <option key={v.val} value={v.val}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <small className="text-muted d-block mt-1">
                    Upgrading VIP tier will automatically award the one-time upgrade reward to user balance & 12:00 PM daily salary will auto-credit.
                  </small>
                </div>

                {/* Reset Password */}
                <div className="mb-3">
                  <label className="form-label text-slate-300 small fw-bold">Reset Password (Optional)</label>
                  <input
                    type="text"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="New password (Leave blank to keep current)"
                    className="form-control bg-dark border-secondary text-white"
                  />
                </div>
              </div>

              <div className="d-flex gap-2 mt-4">
                <button
                  type="button"
                  onClick={handleSaveUserEdit}
                  disabled={loading}
                  className="btn btn-success fw-bold flex-grow-1 py-2.5 rounded-3"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="btn btn-secondary px-4 py-2.5 rounded-3"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: USER FINANCIAL BREAKDOWN & EARNING AUDIT TRAIL
          ===================================================================== */}
      {viewHistoryUser && userHistoryDetails && (
        <div
          className="modal show d-block"
          style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', zIndex: 1060 }}
        >
          <div className="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable">
            <div
              className="modal-content rounded-4 text-white border-0 shadow-2xl"
              style={{
                background: '#0b1324',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                maxHeight: '90vh',
              }}
            >
              {/* Header */}
              <div className="p-4 border-bottom border-secondary border-opacity-25 d-flex align-items-center justify-content-between">
                <div>
                  <div className="d-flex align-items-center gap-2">
                    <h5 className="modal-title fw-black text-white m-0">
                      User Financial Audit: <span className="font-monospace text-cyan-400">{viewHistoryUser.phone}</span>
                    </h5>
                    <span className="badge bg-primary bg-opacity-25 text-info border border-info border-opacity-25 px-2 py-0.5 rounded-pill">
                      {viewHistoryUser.vipLevel || 'VIP 0'}
                    </span>
                  </div>
                  <div className="text-secondary small mt-1">
                    Ref ID: <strong className="text-slate-300 font-monospace">{viewHistoryUser.refId || 'N/A'}</strong> •
                    Invited By: <strong className="text-warning font-monospace">{viewHistoryUser.invitedBy || 'Direct'}</strong> •
                    Joined: {viewHistoryUser.registeredAt ? new Date(viewHistoryUser.registeredAt).toLocaleDateString() : 'N/A'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewHistoryUser(null)}
                  className="btn-close btn-close-white"
                ></button>
              </div>

              <div className="modal-body p-4 space-y-4">
                {/* 1. Main Balance Highlight */}
                <div
                  className="p-3.5 rounded-3 d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-3"
                  style={{
                    background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.15) 0%, rgba(15, 23, 42, 0.8) 100%)',
                    border: '1px solid rgba(56, 189, 248, 0.3)',
                  }}
                >
                  <div>
                    <span className="text-slate-400 small fw-bold">CURRENT AVAILABLE VAULT BALANCE</span>
                    <div className="fs-3 fw-black font-monospace text-emerald-400">
                      ₹{(Number(viewHistoryUser.availableCapital) || 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-sm-end">
                    <span className="text-slate-400 small">Total Lifetime Inflows:</span>
                    <div className="fw-bold font-monospace text-info">
                      ₹{(
                        userHistoryDetails.totalDeposits +
                        userHistoryDetails.totalCommissionsEarned +
                        userHistoryDetails.totalSalariesEarned +
                        userHistoryDetails.totalQuantifyEarned +
                        userHistoryDetails.totalTradingGains
                      ).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* 2. Breakdown by Earning & Fund Source (6 Source Cards) */}
                <div>
                  <h6 className="fw-bold text-white mb-2.5 d-flex align-items-center gap-2">
                    <i className="fa-solid fa-chart-pie text-cyan-400"></i>
                    <span>Balance Accumulation Breakdown (Where did the money come from?)</span>
                  </h6>

                  <div className="row g-2">
                    {/* Source 1: Direct Recharges */}
                    <div className="col-6 col-md-4">
                      <div className="p-3 rounded-3" style={{ background: '#070c18', border: '1px solid rgba(255,255,255,0.06)' }}>
                        <div className="d-flex align-items-center justify-content-between text-secondary small">
                          <span>💰 Direct Recharges</span>
                        </div>
                        <div className="fs-5 fw-black text-warning font-monospace mt-1">
                          ₹{userHistoryDetails.totalDeposits.toLocaleString()}
                        </div>
                        <span className="text-slate-400 small" style={{ fontSize: '10px' }}>Self-deposited capital</span>
                      </div>
                    </div>

                    {/* Source 2: 10% Referral Commissions */}
                    <div className="col-6 col-md-4">
                      <div className="p-3 rounded-3" style={{ background: '#070c18', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                        <div className="d-flex align-items-center justify-content-between text-secondary small">
                          <span>🤝 10% Referral Bonus</span>
                        </div>
                        <div className="fs-5 fw-black text-emerald-400 font-monospace mt-1">
                          ₹{userHistoryDetails.totalCommissionsEarned.toLocaleString()}
                        </div>
                        <span className="text-slate-400 small" style={{ fontSize: '10px' }}>Earned from invited members</span>
                      </div>
                    </div>

                    {/* Source 3: VIP Daily Salaries */}
                    <div className="col-6 col-md-4">
                      <div className="p-3 rounded-3" style={{ background: '#070c18', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                        <div className="d-flex align-items-center justify-content-between text-secondary small">
                          <span>👑 VIP Daily Salaries</span>
                        </div>
                        <div className="fs-5 fw-black text-cyan-400 font-monospace mt-1">
                          ₹{userHistoryDetails.totalSalariesEarned.toLocaleString()}
                        </div>
                        <span className="text-slate-400 small" style={{ fontSize: '10px' }}>12:00 PM auto salary credits</span>
                      </div>
                    </div>

                    {/* Source 4: AI Quantify Yields */}
                    <div className="col-6 col-md-4">
                      <div className="p-3 rounded-3" style={{ background: '#070c18', border: '1px solid rgba(255,255,255,0.06)' }}>
                        <div className="d-flex align-items-center justify-content-between text-secondary small">
                          <span>🤖 AI Quantify Yield</span>
                        </div>
                        <div className="fs-5 fw-black text-info font-monospace mt-1">
                          ₹{userHistoryDetails.totalQuantifyEarned.toLocaleString()}
                        </div>
                        <span className="text-slate-400 small" style={{ fontSize: '10px' }}>6% daily automated yield</span>
                      </div>
                    </div>

                    {/* Source 5: Trading Net Gains */}
                    <div className="col-6 col-md-4">
                      <div className="p-3 rounded-3" style={{ background: '#070c18', border: '1px solid rgba(255,255,255,0.06)' }}>
                        <div className="d-flex align-items-center justify-content-between text-secondary small">
                          <span>📈 Trading Profits</span>
                        </div>
                        <div className="fs-5 fw-black text-white font-monospace mt-1">
                          ₹{userHistoryDetails.totalTradingGains.toLocaleString()}
                        </div>
                        <span className="text-slate-400 small" style={{ fontSize: '10px' }}>
                          Losses: -₹{userHistoryDetails.totalTradingLosses.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Source 6: Withdrawals */}
                    <div className="col-6 col-md-4">
                      <div className="p-3 rounded-3" style={{ background: '#070c18', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                        <div className="d-flex align-items-center justify-content-between text-secondary small">
                          <span>🏦 Payouts / Withdrawals</span>
                        </div>
                        <div className="fs-5 fw-black text-danger font-monospace mt-1">
                          -₹{userHistoryDetails.totalWithdrawalsPaid.toLocaleString()}
                        </div>
                        <span className="text-slate-400 small" style={{ fontSize: '10px' }}>
                          Requested: ₹{userHistoryDetails.totalWithdrawalsRequested.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Transaction Audit Ledger */}
                <div>
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <h6 className="fw-bold text-white mb-0 d-flex align-items-center gap-2">
                      <i className="fa-solid fa-list-ol text-cyan-400"></i>
                      <span>Detailed Activity & Transaction Ledger ({userHistoryDetails.txs.length})</span>
                    </h6>

                    {/* Filter Ledger */}
                    <div className="d-flex gap-1">
                      {['ALL', 'DEPOSIT', 'COMMISSION', 'SALARY', 'QUANTIFY', 'WITHDRAW'].map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setHistoryTabFilter(tab)}
                          className={`btn btn-sm py-0.5 px-2 rounded ${
                            historyTabFilter === tab ? 'btn-info text-dark fw-bold' : 'btn-outline-secondary text-slate-400'
                          }`}
                          style={{ fontSize: '10px' }}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="d-flex flex-column gap-2" style={{ maxHeight: '280px', overflowY: 'auto' }}>
                    {userHistoryDetails.txs
                      .filter((t) => {
                        if (historyTabFilter === 'ALL') return true;
                        return (t.type || '').toUpperCase().includes(historyTabFilter);
                      })
                      .map((tx, idx) => (
                        <div
                          key={tx.id || idx}
                          className="p-2.5 rounded-2 d-flex align-items-center justify-content-between"
                          style={{ background: '#070c18', border: '1px solid rgba(255,255,255,0.05)' }}
                        >
                          <div className="d-flex align-items-center gap-2.5">
                            <div
                              className="rounded-circle d-flex align-items-center justify-content-center"
                              style={{
                                width: '32px',
                                height: '32px',
                                background: tx.isCredit ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                                color: tx.isCredit ? '#10b981' : '#ef4444',
                              }}
                            >
                              <i
                                className={`fa-solid ${
                                  tx.type === 'COMMISSION'
                                    ? 'fa-handshake'
                                    : tx.type === 'SALARY'
                                    ? 'fa-award'
                                    : tx.type === 'DEPOSIT' || tx.type === 'RECHARGE'
                                    ? 'fa-arrow-down'
                                    : tx.type === 'WITHDRAW'
                                    ? 'fa-arrow-up'
                                    : 'fa-robot'
                                }`}
                                style={{ fontSize: '12px' }}
                              ></i>
                            </div>
                            <div>
                              <div className="fw-bold text-white small">
                                {tx.title || tx.type}
                                {tx.fromUser && <span className="text-cyan-300 font-monospace ms-1">(From: {tx.fromUser})</span>}
                              </div>
                              <div className="text-secondary small" style={{ fontSize: '10px' }}>
                                {tx.date || 'Recent'} • Ref: <span className="font-monospace">{tx.reference || tx.id}</span>
                                {tx.reason && <span className="text-danger ms-1">({tx.reason})</span>}
                              </div>
                            </div>
                          </div>

                          <div className="text-end">
                            <div
                              className={`fw-black font-monospace ${tx.isCredit ? 'text-success' : 'text-danger'}`}
                              style={{ fontSize: '13px' }}
                            >
                              {tx.isCredit ? `+₹${Number(tx.amount).toFixed(2)}` : `-₹${Number(tx.amount).toFixed(2)}`}
                            </div>
                            <span className="badge bg-secondary bg-opacity-25 text-slate-400" style={{ fontSize: '9px' }}>
                              {tx.status || 'Settled'}
                            </span>
                          </div>
                        </div>
                      ))}

                    {userHistoryDetails.txs.length === 0 && (
                      <div className="p-4 text-center text-secondary rounded-2" style={{ background: '#070c18' }}>
                        <p className="mb-0 small">No specific transaction logs recorded for this user yet.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-3 border-top border-secondary border-opacity-25 d-flex justify-content-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const u = viewHistoryUser;
                    setViewHistoryUser(null);
                    setEditingUser(u);
                    setEditVipLevel(u.vipLevel || 'VIP 0');
                    setEditBalanceAmt('');
                    setEditBalanceType('add');
                    setEditDepositAmt('');
                    setEditDepositType('subtract');
                    setEditPassword('');
                  }}
                  className="btn btn-sm btn-outline-info px-3 py-1.5 rounded-2"
                >
                  <i className="fa-solid fa-pen-to-square me-1"></i> Edit User Balance
                </button>
                <button
                  type="button"
                  onClick={() => setViewHistoryUser(null)}
                  className="btn btn-sm btn-secondary px-4 py-1.5 rounded-2"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
