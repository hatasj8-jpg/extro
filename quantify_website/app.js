/**
 * Extro Exchange Application Logic
 * Pure JS State Management with LocalStorage
 */

// Initialize LocalStorage DB with Defensive Error Handling
const DB = {
  getUsers: () => {
    try {
      const val = localStorage.getItem('extro_users');
      return val ? JSON.parse(val) : {};
    } catch(e) {
      console.error('DB.getUsers Error:', e);
      return {};
    }
  },
  setUsers: (users) => {
    try { localStorage.setItem('extro_users', JSON.stringify(users)); } catch(e) {}
  },
  getActivePhone: () => {
    try { return localStorage.getItem('extro_active_phone') || ''; } catch(e) { return ''; }
  },
  setActivePhone: (phone) => {
    try { localStorage.setItem('extro_active_phone', phone || ''); } catch(e) {}
  },
  getRecharges: () => {
    try {
      const val = localStorage.getItem('extro_recharges');
      return val ? JSON.parse(val) : [];
    } catch(e) {
      return [];
    }
  },
  setRecharges: (data) => {
    try { localStorage.setItem('extro_recharges', JSON.stringify(data)); } catch(e) {}
  },
  getWithdrawals: () => {
    try {
      const val = localStorage.getItem('extro_withdrawals');
      return val ? JSON.parse(val) : [];
    } catch(e) {
      return [];
    }
  },
  setWithdrawals: (data) => {
    try { localStorage.setItem('extro_withdrawals', JSON.stringify(data)); } catch(e) {}
  },
  getTransactions: () => {
    try {
      const val = localStorage.getItem('extro_transactions');
      return val ? JSON.parse(val) : [];
    } catch(e) {
      return [];
    }
  },
  setTransactions: (data) => {
    try { localStorage.setItem('extro_transactions', JSON.stringify(data)); } catch(e) {}
  }
};

// Extro Exchange VIP Salary & Promotion Config
const VIP_CONFIG = [
  { level: 0, teamL1: 0, teamUser: 0, salary: 0, reward: 0 },
  { level: 1, teamL1: 5, teamUser: 22, salary: 500, reward: 300 },
  { level: 2, teamL1: 12, teamUser: 55, salary: 900, reward: 1000 },
  { level: 3, teamL1: 35, teamUser: 150, salary: 1800, reward: 2200 },
  { level: 4, teamL1: 50, teamUser: 200, salary: 2500, reward: 3000 },
  { level: 5, teamL1: 62, teamUser: 300, salary: 4000, reward: 5000 },
  { level: 6, teamL1: 100, teamUser: 500, salary: 6000, reward: 10000 },
  { level: 7, teamL1: 200, teamUser: 1000, salary: 11000, reward: 30000 }
];

// Global USDT Exchange Rate Configuration ($1 USDT = ₹100 INR)
const USDT_RATE = 100;

function updateRechargeUsdtCalc() {
  const inputEl = document.getElementById('recharge-amount-input');
  const calcEl = document.getElementById('recharge-usdt-calc');
  if (!inputEl || !calcEl) return;

  const val = parseFloat(inputEl.value) || 0;
  const usdtVal = (val / USDT_RATE).toFixed(2);

  if (currentRechargeChannel === 'BEP20' || currentRechargeChannel === 'TRC20') {
    calcEl.style.display = 'block';
    calcEl.innerText = `💵 Live Conversion: ₹${val.toFixed(0)} = $${usdtVal} USDT (Rate: $1 = ₹100)`;
  } else {
    calcEl.style.display = 'none';
  }
}

function updateWithdrawUsdtCalc() {
  const inputEl = document.getElementById('withdraw-amount-input');
  const calcEl = document.getElementById('withdraw-usdt-calc');
  if (!inputEl || !calcEl) return;

  const val = parseFloat(inputEl.value) || 0;
  const grossUsdt = (val / USDT_RATE).toFixed(2);
  const netInr = val * 0.80;
  const netUsdt = (netInr / USDT_RATE).toFixed(2);

  if (currentWithdrawChannel === 'USDT') {
    calcEl.style.display = 'block';
    calcEl.innerText = `💵 Conversion: ₹${val.toFixed(0)} = $${grossUsdt} USDT | Net Receive (after 20% tax): ₹${netInr.toFixed(2)} = $${netUsdt} USDT ($1 = ₹100)`;
  } else {
    calcEl.style.display = 'block';
    calcEl.innerText = `💵 Conversion: Gross ₹${val.toFixed(0)} | Net Receive (after 20% tax): ₹${netInr.toFixed(2)}`;
  }
}

// Helper: Get Today Date String (YYYY-MM-DD)
function getTodayDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Current Logged-In User Object
let currentUser = null;

// Banner Slide Index
let currentBannerIdx = 0;
const bannerImages = ['banner1.jpg', 'banner2.jpg'];

// Helper: Extract referral code from URL (handles ?invite=, ?ref=, ?code=, ?r= in query or hash or full href)
function getInviteFromUrl() {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    let invite = searchParams.get('invite') || searchParams.get('ref') || searchParams.get('code') || searchParams.get('r');
    if (invite) return invite.trim();

    if (window.location.hash && window.location.hash.includes('?')) {
      const hashSearch = window.location.hash.split('?')[1];
      const hashParams = new URLSearchParams(hashSearch);
      invite = hashParams.get('invite') || hashParams.get('ref') || hashParams.get('code') || hashParams.get('r');
      if (invite) return invite.trim();
    }

    const fullUrl = window.location.href;
    const match = fullUrl.match(/[?&](invite|ref|code|r)=([^&#]+)/i);
    if (match && match[2]) {
      return decodeURIComponent(match[2]).trim();
    }
  } catch(e) {}
  return '';
}

// Helper: Get or generate unique invitation code for a user
function getUserInviteCode(user) {
  if (!user) return '568052';
  if (!user.inviteCode) {
    user.inviteCode = String(Math.floor(100000 + Math.random() * 900000));
    try {
      const users = DB.getUsers();
      if (users[user.phone]) {
        users[user.phone].inviteCode = user.inviteCode;
        DB.setUsers(users);
      }
    } catch(e) {}
  }
  return user.inviteCode;
}

// Initialize Application
function initApp() {
  try {
    seedDefaultData();

    // Auto-fill invite code from URL parameter or sessionStorage if available
    let inviteParam = getInviteFromUrl();
    if (inviteParam) {
      try { sessionStorage.setItem('extro_invite', inviteParam); } catch(e) {}
    } else {
      try { inviteParam = (sessionStorage.getItem('extro_invite') || '').trim(); } catch(e) {}
    }

    if (inviteParam) {
      const regInviteEl = document.getElementById('reg-invite');
      const regHintEl = document.getElementById('reg-invite-hint');
      if (regInviteEl) regInviteEl.value = inviteParam;
      if (regHintEl) {
        regHintEl.style.display = 'block';
        regHintEl.innerText = `✓ Inviter Code Linked: ${inviteParam}`;
      }
    }

    const phone = DB.getActivePhone();
    const users = DB.getUsers();

    if (phone && users[phone]) {
      currentUser = users[phone];
      getUserInviteCode(currentUser);
      showMainApp();
    } else {
      showAuthPage();
    }

    // Auto banner carousel slider
    setInterval(rotateBanner, 4000);
  } catch (err) {
    console.error('initApp Startup Error:', err);
    showAuthPage();
  }
}

function rotateBanner() {
  currentBannerIdx = (currentBannerIdx + 1) % bannerImages.length;
  const slideImg = document.getElementById('banner-slide-img');
  const dots = document.querySelectorAll('.banner-dot');
  if (slideImg) {
    slideImg.src = bannerImages[currentBannerIdx];
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === currentBannerIdx);
    });
  }
}

function setBannerSlide(idx) {
  currentBannerIdx = idx;
  const slideImg = document.getElementById('banner-slide-img');
  const dots = document.querySelectorAll('.banner-dot');
  if (slideImg) {
    slideImg.src = bannerImages[currentBannerIdx];
    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === currentBannerIdx);
    });
  }
}

// Seed Demo Users & Admin if empty
function seedDefaultData() {
  const users = DB.getUsers();
  if (!users['admin']) {
    users['admin'] = {
      phone: 'admin',
      password: 'admin',
      balance: 100000,
      totalIncome: 12500,
      todayIncome: 0,
      lastQuantifyDate: '',
      lastSalaryDate: '',
      totalRecharged: 50000,
      vipLevel: 5,
      uid: '800001',
      inviteCode: '888888',
      referredBy: null,
      bankCard: null,
      isAdmin: true
    };
  }
  if (!users['9876543210']) {
    users['9876543210'] = {
      phone: '9876543210',
      password: '123',
      balance: 1000,
      totalIncome: 120,
      todayIncome: 0,
      lastQuantifyDate: '',
      lastSalaryDate: '',
      totalRecharged: 1000,
      vipLevel: 1,
      uid: '705815',
      inviteCode: '568052',
      referredBy: 'admin',
      bankCard: {
        name: 'Demo User',
        bankAcc: '918273645012',
        ifsc: 'SBIN0001234',
        bankName: 'State Bank of India'
      },
      isAdmin: false
    };
  }
  if (!users['9812345671']) {
    users['9812345671'] = {
      phone: '9812345671',
      password: '123',
      balance: 700,
      totalIncome: 42,
      todayIncome: 0,
      lastQuantifyDate: '',
      lastSalaryDate: '',
      totalRecharged: 700,
      vipLevel: 1,
      uid: '705816',
      inviteCode: '568053',
      referredBy: '9876543210',
      bankCard: null,
      isAdmin: false
    };
  }
  if (!users['9812345672']) {
    users['9812345672'] = {
      phone: '9812345672',
      password: '123',
      balance: 0,
      totalIncome: 0,
      todayIncome: 0,
      lastQuantifyDate: '',
      lastSalaryDate: '',
      totalRecharged: 0,
      vipLevel: 0,
      uid: '705817',
      inviteCode: '568054',
      referredBy: '568052',
      bankCard: null,
      isAdmin: false
    };
  }
  if (!users['9812345673']) {
    users['9812345673'] = {
      phone: '9812345673',
      password: '123',
      balance: 1000,
      totalIncome: 60,
      todayIncome: 0,
      lastQuantifyDate: '',
      lastSalaryDate: '',
      totalRecharged: 1000,
      vipLevel: 1,
      uid: '705818',
      inviteCode: '568055',
      referredBy: '9812345671',
      bankCard: null,
      isAdmin: false
    };
  }
  DB.setUsers(users);
}

// Save Current User Changes
function saveUser(user) {
  const users = DB.getUsers();
  users[user.phone] = user;
  DB.setUsers(users);
  currentUser = user;
}

// Switch Bottom Nav Tabs
function switchTab(tabName) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

  const targetTab = document.getElementById(`tab-${tabName}`);
  const targetNav = document.getElementById(`nav-${tabName}`);

  if (targetTab) targetTab.classList.add('active');
  if (targetNav) targetNav.classList.add('active');

  // Refresh tab data
  if (tabName === 'home') renderHomeTab();
  if (tabName === 'team') renderTeamTab();
  if (tabName === 'quantify') renderQuantifyTab();
  if (tabName === 'wallet') renderWalletTab();
  if (tabName === 'mine') renderMineTab();
}

// Helper: Check if a user was referred by targetUser (by phone, inviteCode, or uid)
function isReferredBy(user, targetUser) {
  if (!user || !user.referredBy || !targetUser) return false;
  const ref = String(user.referredBy).trim().toLowerCase();
  if (!ref) return false;

  const targetPhone = String(targetUser.phone || '').trim().toLowerCase();
  const targetInvite = String(targetUser.inviteCode || '').trim().toLowerCase();
  const targetUid = String(targetUser.uid || '').trim().toLowerCase();

  return (
    (targetPhone && ref === targetPhone) ||
    (targetInvite && ref === targetInvite) ||
    (targetUid && ref === targetUid)
  );
}

// Show/Hide App Containers
function showAuthPage() {
  document.getElementById('auth-container').style.display = 'block';
  document.getElementById('main-app-container').style.display = 'none';

  let savedInvite = getInviteFromUrl();
  if (savedInvite) {
    try { sessionStorage.setItem('extro_invite', savedInvite); } catch(e) {}
  } else {
    try { savedInvite = (sessionStorage.getItem('extro_invite') || '').trim(); } catch(e) {}
  }

  const regInviteEl = document.getElementById('reg-invite');
  const regHintEl = document.getElementById('reg-invite-hint');
  if (regInviteEl && savedInvite) {
    regInviteEl.value = savedInvite;
    if (regHintEl) {
      regHintEl.style.display = 'block';
      regHintEl.innerText = `✓ Inviter Code Linked: ${savedInvite}`;
    }
  }

  // If user came via an invitation link/code, open Register form directly!
  if (savedInvite) {
    showRegisterBox();
  } else {
    showLoginBox();
  }
}

function showRegisterBox() {
  const loginBox = document.getElementById('auth-login-box');
  const regBox = document.getElementById('auth-reg-box');
  if (loginBox) loginBox.style.display = 'none';
  if (regBox) regBox.style.display = 'block';

  try {
    let savedInvite = getInviteFromUrl();
    if (!savedInvite) savedInvite = (sessionStorage.getItem('extro_invite') || '').trim();

    if (savedInvite) {
      const regInviteEl = document.getElementById('reg-invite');
      const regHintEl = document.getElementById('reg-invite-hint');
      if (regInviteEl && !regInviteEl.value) regInviteEl.value = savedInvite;
      if (regHintEl) {
        regHintEl.style.display = 'block';
        regHintEl.innerText = `✓ Inviter Code Linked: ${savedInvite}`;
      }
    }
  } catch(e) {}
}

function showLoginBox() {
  const loginBox = document.getElementById('auth-login-box');
  const regBox = document.getElementById('auth-reg-box');
  if (loginBox) loginBox.style.display = 'block';
  if (regBox) regBox.style.display = 'none';
}

function showMainApp() {
  document.getElementById('auth-container').style.display = 'none';
  document.getElementById('main-app-container').style.display = 'block';
  switchTab('home');
}

// Auth Logic: Register
function handleRegister(e) {
  e.preventDefault();
  const phone = document.getElementById('reg-phone').value.trim();
  const password = document.getElementById('reg-password').value;
  const confirmPassword = document.getElementById('reg-confirm-password').value;
  let inviteCode = document.getElementById('reg-invite').value.trim();

  if (!inviteCode) {
    try { inviteCode = (sessionStorage.getItem('extro_invite') || '').trim(); } catch(e) {}
  }

  if (!phone || phone.length < 10) {
    alert('Please enter a valid phone number');
    return;
  }
  if (!password) {
    alert('Please enter login password');
    return;
  }
  if (password !== confirmPassword) {
    alert('Login Password and Confirm Password do not match!');
    return;
  }

  const users = DB.getUsers();
  if (users[phone]) {
    alert('This Phone Number is already registered! Please login.');
    return;
  }

  // Find inviter (match against inviteCode, phone, uid, or user key)
  let referrerPhone = null;
  if (inviteCode) {
    const cleanCode = String(inviteCode).trim();
    for (let p in users) {
      const u = users[p];
      if (
        (u.inviteCode && String(u.inviteCode).trim().toLowerCase() === cleanCode.toLowerCase()) ||
        (u.phone && String(u.phone).trim().toLowerCase() === cleanCode.toLowerCase()) ||
        (u.uid && String(u.uid).trim().toLowerCase() === cleanCode.toLowerCase()) ||
        (p && String(p).trim().toLowerCase() === cleanCode.toLowerCase())
      ) {
        referrerPhone = u.phone || p;
        break;
      }
    }
    if (!referrerPhone) {
      referrerPhone = cleanCode;
    }
  }

  // Generate random UID & Invite Code
  const uid = String(Math.floor(100000 + Math.random() * 900000));
  const myInviteCode = String(Math.floor(100000 + Math.random() * 900000));

  const newUser = {
    phone: phone,
    password: password,
    balance: 0,
    totalIncome: 0,
    todayIncome: 0,
    lastQuantifyDate: '',
    lastSalaryDate: '',
    totalRecharged: 0,
    vipLevel: 0,
    uid: uid,
    inviteCode: myInviteCode,
    referredBy: referrerPhone,
    bankCard: null,
    isAdmin: false
  };

  users[phone] = newUser;
  DB.setUsers(users);
  DB.setActivePhone(phone);
  currentUser = newUser;

  alert('Registration successful! Welcome to Extro Exchange.');
  showMainApp();
}

// Auth Logic: Login
function handleLogin(e) {
  e.preventDefault();
  const phone = document.getElementById('login-phone').value.trim();
  const password = document.getElementById('login-password').value;

  const users = DB.getUsers();
  if (!users[phone] || users[phone].password !== password) {
    alert('Invalid phone number or password!');
    return;
  }

  DB.setActivePhone(phone);
  currentUser = users[phone];
  alert('Login successful!');
  showMainApp();
}

// Logout & Reset Session
function handleLogout() {
  if (confirm('Are you sure you want to logout?')) {
    DB.setActivePhone('');
    currentUser = null;
    showAuthPage();
  }
}

/* ================= SCREEN RENDERING ================= */

// 1. HOME TAB
function renderHomeTab() {
  if (!currentUser) return;
}

// Active Team Level State ('L1', 'L2', 'L3')
let currentTeamLevel = 'L1';

function switchTeamLevel(level, btnEl) {
  currentTeamLevel = level;
  document.querySelectorAll('.team-tab-btn').forEach(btn => btn.classList.remove('active'));
  if (btnEl) {
    btnEl.classList.add('active');
  } else {
    const targetBtn = document.getElementById(`team-btn-${level.toLowerCase()}`);
    if (targetBtn) targetBtn.classList.add('active');
  }
  renderTeamTab();
}

// 2. TEAM TAB
function renderTeamTab() {
  if (!currentUser) return;
  const users = DB.getUsers();
  const teamL1 = [];
  const teamL2 = [];
  const teamL3 = [];

  // L1: users directly referred by currentUser (by phone, inviteCode, or uid)
  for (let p in users) {
    const u1 = users[p];
    if (u1.phone === currentUser.phone) continue;
    if (isReferredBy(u1, currentUser)) {
      teamL1.push(u1);
    }
  }

  // L2: users referred by any L1 member
  teamL1.forEach(l1User => {
    for (let p2 in users) {
      const u2 = users[p2];
      if (u2.phone === l1User.phone || u2.phone === currentUser.phone) continue;
      if (isReferredBy(u2, l1User)) {
        if (!teamL2.some(x => x.phone === u2.phone)) {
          teamL2.push(u2);
        }
      }
    }
  });

  // L3: users referred by any L2 member
  teamL2.forEach(l2User => {
    for (let p3 in users) {
      const u3 = users[p3];
      if (u3.phone === l2User.phone || u3.phone === currentUser.phone) continue;
      if (isReferredBy(u3, l2User)) {
        if (!teamL3.some(x => x.phone === u3.phone)) {
          teamL3.push(u3);
        }
      }
    }
  });

  // Calculate recharged users count per level
  const l1Recharged = teamL1.filter(u => (u.totalRecharged || 0) > 0 || (u.balance || 0) > 0).length;
  const l2Recharged = teamL2.filter(u => (u.totalRecharged || 0) > 0 || (u.balance || 0) > 0).length;
  const l3Recharged = teamL3.filter(u => (u.totalRecharged || 0) > 0 || (u.balance || 0) > 0).length;

  const elL1 = document.getElementById('team-count-l1');
  const elL2 = document.getElementById('team-count-l2');
  const elL3 = document.getElementById('team-count-l3');

  const elRechargedL1 = document.getElementById('team-recharged-l1');
  const elRechargedL2 = document.getElementById('team-recharged-l2');
  const elRechargedL3 = document.getElementById('team-recharged-l3');

  if (elL1) elL1.innerText = `${teamL1.length}`;
  if (elL2) elL2.innerText = `${teamL2.length}`;
  if (elL3) elL3.innerText = `${teamL3.length}`;

  if (elRechargedL1) elRechargedL1.innerText = `${l1Recharged}`;
  if (elRechargedL2) elRechargedL2.innerText = `${l2Recharged}`;
  if (elRechargedL3) elRechargedL3.innerText = `${l3Recharged}`;

  const tbody = document.getElementById('team-members-tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  let currentList = [];
  let levelName = 'Team A (L1)';
  if (currentTeamLevel === 'L1') {
    currentList = teamL1;
    levelName = 'Team A (L1)';
  } else if (currentTeamLevel === 'L2') {
    currentList = teamL2;
    levelName = 'Team B (L2)';
  } else if (currentTeamLevel === 'L3') {
    currentList = teamL3;
    levelName = 'Team C (L3)';
  }

  if (currentList.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; padding:18px; color:#6b7280; font-size:12px;">No ${levelName} members yet</td></tr>`;
    return;
  }

  currentList.forEach(m => {
    const maskedPhone = m.phone.length > 5 
      ? m.phone.substring(0, 3) + '****' + m.phone.substring(m.phone.length - 2)
      : m.phone;
    tbody.innerHTML += `
      <tr>
        <td>${getTodayDateStr()}</td>
        <td>${maskedPhone}</td>
        <td style="color:#f5a623; font-weight:bold;">₹${(m.totalRecharged || 0).toFixed(2)}</td>
      </tr>
    `;
  });
}

// 3. QUANTIFY TAB (Daily 6% Profit, Calendar Reset after 12:00 AM Midnight)
function renderQuantifyTab() {
  if (!currentUser) return;

  const todayStr = getTodayDateStr();
  const btn = document.getElementById('btn-start-quantify');
  const totalIncomeEl = document.getElementById('quantify-total-income');
  const todayIncomeEl = document.getElementById('quantify-today-income');

  totalIncomeEl.innerText = `₹${(currentUser.totalIncome || 0).toFixed(2)}`;
  
  if ((currentUser.balance || 0) <= 0) {
    todayIncomeEl.innerText = '₹0.00';
    btn.disabled = false;
    btn.innerText = 'Click Quantification';
  } else if (currentUser.lastQuantifyDate === todayStr) {
    todayIncomeEl.innerText = `₹${(currentUser.todayIncome || 0).toFixed(2)}`;
    btn.disabled = true;
    btn.innerText = 'Completed Today (Resets Midnight)';
  } else {
    todayIncomeEl.innerText = '₹0.00';
    btn.disabled = false;
    btn.innerText = 'Click Quantification';
  }
}

// Handle Quantify Click
function executeQuantification() {
  if (!currentUser) return;

  const currentBal = currentUser.balance || 0;

  // Block quantification if user has no balance or deposit
  if (currentBal <= 0) {
    alert('Quantification Failed! ⚠️\nNo active deposit balance found. Please recharge (Minimum ₹700) to start daily 6% quantification!');
    openModal('modal-recharge');
    return;
  }

  const todayStr = getTodayDateStr();

  if (currentUser.lastQuantifyDate === todayStr) {
    alert('You have already completed quantification today! Try again after 12:00 AM midnight.');
    return;
  }

  const btn = document.getElementById('btn-start-quantify');
  btn.disabled = true;
  btn.innerText = 'Quantifying... Extro AI Scan...';

  setTimeout(() => {
    // 6% daily profit based on actual deposit/balance
    const profit = currentBal * 0.06;

    currentUser.balance = (currentUser.balance || 0) + profit;
    currentUser.todayIncome = profit;
    currentUser.totalIncome = (currentUser.totalIncome || 0) + profit;
    currentUser.lastQuantifyDate = todayStr;

    saveUser(currentUser);

    addTransaction(currentUser.phone, 'Extro AI Quantify Profit (6%)', profit, 'CREDIT');

    alert(`Quantification Successful! 🎉\n6% Daily Profit Credited: +₹${profit.toFixed(2)}`);
    renderQuantifyTab();
  }, 1500);
}

// Active Wallet Filter State
let currentWalletFilter = 'ALL';

function setWalletFilter(filter, btnEl) {
  currentWalletFilter = filter;
  document.querySelectorAll('.wallet-filter-btn').forEach(btn => btn.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderWalletTab();
}

// 4. WALLET TAB
function renderWalletTab() {
  if (!currentUser) return;

  const totalBalEl = document.getElementById('wallet-total-bal');
  const todayIncEl = document.getElementById('wallet-today-inc');
  const totalIncEl = document.getElementById('wallet-total-inc');

  if (totalBalEl) totalBalEl.innerText = `₹${(currentUser.balance || 0).toFixed(2)}`;
  if (todayIncEl) todayIncEl.innerText = `₹${(currentUser.todayIncome || 0).toFixed(2)}`;
  if (totalIncEl) totalIncEl.innerText = `₹${(currentUser.totalIncome || 0).toFixed(2)}`;

  // Render Filtered Transaction History
  const historyContainer = document.getElementById('wallet-history-list');
  if (!historyContainer) return;

  const allTxs = DB.getTransactions().filter(t => t.phone === currentUser.phone);
  let filteredTxs = [];

  if (currentWalletFilter === 'ALL') {
    filteredTxs = allTxs;
  } else if (currentWalletFilter === 'DEPOSIT') {
    filteredTxs = allTxs.filter(t => t.type.toLowerCase().includes('recharge') || t.type.toLowerCase().includes('deposit') || t.type.toLowerCase().includes('approval'));
  } else if (currentWalletFilter === 'WITHDRAWAL') {
    filteredTxs = allTxs.filter(t => t.type.toLowerCase().includes('withdrawal'));
  } else if (currentWalletFilter === 'TRADE_PROFIT') {
    filteredTxs = allTxs.filter(t => t.type.toLowerCase().includes('quantify') || t.type.toLowerCase().includes('profit') || t.type.toLowerCase().includes('trade'));
  } else if (currentWalletFilter === 'REWARD') {
    filteredTxs = allTxs.filter(t => t.type.toLowerCase().includes('referral') || t.type.toLowerCase().includes('bonus') || t.type.toLowerCase().includes('salary') || t.type.toLowerCase().includes('comm') || t.type.toLowerCase().includes('reward'));
  }

  historyContainer.innerHTML = '';

  if (filteredTxs.length === 0) {
    historyContainer.innerHTML = `
      <div style="background:#ffffff; padding:20px; text-align:center; border-radius:10px; border:1px solid #e5e7eb; color:#888; font-size:12px;">
        <i class="fa-solid fa-receipt" style="font-size:24px; color:#d1d5db; margin-bottom:6px;"></i><br>
        No ${currentWalletFilter === 'ALL' ? 'transaction' : currentWalletFilter.toLowerCase().replace('_', ' ')} records found.
      </div>`;
    return;
  }

  filteredTxs.forEach(t => {
    const isCredit = t.direction === 'CREDIT' || t.amount > 0;
    historyContainer.innerHTML += `
      <div style="background:#ffffff; padding:12px 14px; border-radius:10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; border:1px solid #e5e7eb; box-shadow:0 2px 6px rgba(0,0,0,0.02);">
        <div>
          <div style="font-weight:700; font-size:13px; color:#0b1a30;">${t.type}</div>
          <div style="font-size:11px; color:#6b7280; margin-top:2px;">${t.date}</div>
        </div>
        <div style="font-weight:800; font-size:14px; color:${isCredit ? '#10b981' : '#ef4444'};">
          ${isCredit ? '+' : ''}${parseFloat(t.amount).toFixed(2)} Rs
        </div>
      </div>
    `;
  });
}

// Handle Change Password Form Submission
function handleChangePasswordSubmit(e) {
  e.preventDefault();
  if (!currentUser) return;

  const newPass = document.getElementById('change-new-pass').value;
  const confirmPass = document.getElementById('change-confirm-pass').value;

  if (!newPass || newPass.trim() === '') {
    showToast('Please enter a valid password!');
    return;
  }

  if (newPass !== confirmPass) {
    showToast('New Password and Confirm Password do not match!');
    return;
  }

  currentUser.password = newPass;
  saveUser(currentUser);

  showToast('Login Password updated successfully! ✓');
  closeModal('modal-change-pass');
  document.getElementById('change-new-pass').value = '';
  document.getElementById('change-confirm-pass').value = '';
}

// 5. MINE TAB
function renderMineTab() {
  if (!currentUser) return;

  const maskedPhone = currentUser.phone.length > 5 
    ? currentUser.phone.substring(0, 3) + '**' + currentUser.phone.substring(currentUser.phone.length - 2)
    : currentUser.phone;

  document.getElementById('mine-user-phone').innerText = maskedPhone;
  document.getElementById('mine-user-uid').innerText = `UID:${currentUser.uid}`;
  document.getElementById('mine-user-vip').innerText = `VIP${currentUser.vipLevel || 0}`;

  document.getElementById('mine-total-bal').innerText = `${(currentUser.balance || 0).toFixed(2)} Rs`;
  document.getElementById('mine-today-inc').innerText = `${(currentUser.todayIncome || 0).toFixed(2)} Rs`;
  document.getElementById('mine-total-inc').innerText = `${(currentUser.totalIncome || 0).toFixed(2)} Rs`;

  const adminItem = document.getElementById('mine-admin-item');
  if (adminItem) {
    adminItem.style.display = (currentUser.isAdmin || currentUser.phone === 'admin') ? 'flex' : 'none';
  }
}

/* ================= MODALS & ACTIONS ================= */

let currentWithdrawChannel = 'USDT';

function switchWithdrawChannel(channel) {
  currentWithdrawChannel = channel;
  const btnUsdt = document.getElementById('btn-withdraw-chan-usdt');
  const btnBank = document.getElementById('btn-withdraw-chan-bank');
  const boxUsdt = document.getElementById('withdraw-usdt-box');
  const boxBank = document.getElementById('withdraw-bank-box');

  if (btnUsdt) btnUsdt.classList.toggle('active', channel === 'USDT');
  if (btnBank) btnBank.classList.toggle('active', channel === 'BANK');

  if (boxUsdt) boxUsdt.style.display = (channel === 'USDT') ? 'block' : 'none';
  if (boxBank) boxBank.style.display = (channel === 'BANK') ? 'block' : 'none';

  if (channel === 'BANK') {
    updateBankWithdrawalView();
  }
  updateWithdrawUsdtCalc();
}

function updateBankWithdrawalView() {
  const boundBox = document.getElementById('withdraw-bank-details-bound');
  const unboundBox = document.getElementById('withdraw-bank-details-unbound');
  
  if (currentUser && currentUser.bankCard && currentUser.bankCard.bankAcc) {
    if (boundBox) boundBox.style.display = 'block';
    if (unboundBox) unboundBox.style.display = 'none';
    const holderEl = document.getElementById('withdraw-bank-holder');
    const accEl = document.getElementById('withdraw-bank-acc');
    const ifscEl = document.getElementById('withdraw-bank-ifsc');
    if (holderEl) holderEl.innerText = currentUser.bankCard.name || '-';
    if (accEl) accEl.innerText = currentUser.bankCard.bankAcc || '-';
    if (ifscEl) ifscEl.innerText = currentUser.bankCard.ifsc || '-';
  } else {
    if (boundBox) boundBox.style.display = 'none';
    if (unboundBox) unboundBox.style.display = 'block';
  }
}

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) {
    console.warn(`Modal element '${modalId}' not found.`);
    return;
  }
  if (modalId === 'modal-recharge') {
    updateRechargeUsdtCalc();
  }
  if (modalId === 'modal-withdrawal' && currentUser) {
    const totEl = document.getElementById('withdraw-modal-tot-bal');
    const availEl = document.getElementById('withdraw-modal-avail-bal');
    const addrEl = document.getElementById('withdraw-address-input');
    if (totEl) totEl.innerText = `₹${(currentUser.balance || 0).toFixed(2)}`;
    if (availEl) availEl.innerText = `₹${(currentUser.balance || 0).toFixed(2)}`;
    if (addrEl && currentUser.bep20Address) {
      addrEl.value = currentUser.bep20Address;
    }
    switchWithdrawChannel(currentWithdrawChannel || 'USDT');
  }
  modal.classList.add('active');
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.remove('active');
}

/* ================= SILKPAY LIVE GATEWAY CONFIGURATION ================= */
const SILKPAY_CONFIG = {
  apiToken: 'gw_a4a4a98bbf2d5f0d90bde3e0aebd2b127c027d4221096525ffc490d0ff7ad0df',
  createUrl: 'https://api.silkpay.live/merchant/api/payin/create',
  queryUrl: 'https://api.silkpay.live/merchant/api/payin/query',
  statusUrl: 'https://api.silkpay.live/merchant/api/payin/status'
};

let activePayinOrder = null;
let cashierTimerInterval = null;

// Create SilkPay Payin Cashier Session (Browser CORS Friendly)
async function createSilkPayOrder(amount) {
  const merchantOrderNo = 'ORD-' + Date.now();
  const targetUrl = `${SILKPAY_CONFIG.createUrl}?api_token=${SILKPAY_CONFIG.apiToken}`;
  
  const params = new URLSearchParams({
    merchantOrderNo: merchantOrderNo,
    amount: (amount || 700).toFixed(2),
    currency: 'INR',
    payinName: currentUser ? `User_${currentUser.phone}` : 'John Doe',
    payinPhone: currentUser ? currentUser.phone : '9876543210',
    payinEmail: currentUser ? `${currentUser.phone}@extroexchange.online` : 'user@extroexchange.online',
    notifyUrl: `${window.location.origin}/api/payin-webhook`,
    returnUrl: `${window.location.origin}`
  });

  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });

    const result = await response.json();

    if (result && (result.code === 0 || result.code === '0') && result.data && result.data.cashierUrl) {
      return {
        success: true,
        merchantOrderNo: merchantOrderNo,
        gatewayOrderNo: result.data.gatewayOrderNo || merchantOrderNo,
        cashierUrl: result.data.cashierUrl
      };
    } else {
      console.error('SilkPay Order Error Result:', result);
    }
  } catch (err) {
    console.error('SilkPay fetch error:', err);
  }

  return {
    success: false,
    merchantOrderNo: merchantOrderNo,
    message: 'Unable to connect to SilkPay Gateway.'
  };
}

function openCashierGatewayModal(amount, orderNo, cashierUrl) {
  if (cashierUrl && cashierUrl.startsWith('http')) {
    window.location.href = cashierUrl;
  } else {
    showToast('Redirecting to Payment Gateway...');
  }
}

// Query SilkPay Order Status
async function querySilkPayStatus(orderNo) {
  try {
    const res = await fetch(`${SILKPAY_CONFIG.statusUrl}/${orderNo}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${SILKPAY_CONFIG.apiToken}`
      }
    });
    return await res.json();
  } catch (err) {
    console.error('SilkPay Query Status Error:', err);
    return null;
  }
}

let currentRechargeChannel = 'UPI';

function switchRechargeChannel(channel) {
  currentRechargeChannel = channel;
  
  const btnUpi = document.getElementById('btn-chan-upi');
  const btnBep20 = document.getElementById('btn-chan-bep20');
  const btnTrc20 = document.getElementById('btn-chan-trc20');
  
  if (btnUpi) btnUpi.classList.toggle('active', channel === 'UPI');
  if (btnBep20) btnBep20.classList.toggle('active', channel === 'BEP20');
  if (btnTrc20) btnTrc20.classList.toggle('active', channel === 'TRC20');
  
  const presetsBox = document.getElementById('recharge-presets-box');
  const upiBox = document.getElementById('upi-deposit-box');
  const usdtBox = document.getElementById('usdt-deposit-box');
  const amountLabel = document.getElementById('recharge-amount-label');
  const amountHint = document.getElementById('recharge-amount-hint');
  const submitBtn = document.getElementById('recharge-submit-btn');
  const usdtTitle = document.getElementById('usdt-channel-title');
  const usdtQrImg = document.getElementById('usdt-qr-img');
  const usdtAddrEl = document.getElementById('usdt-wallet-address');

  if (channel === 'UPI') {
    if (presetsBox) presetsBox.style.display = 'grid';
    if (upiBox) upiBox.style.display = 'block';
    if (usdtBox) usdtBox.style.display = 'none';
    if (amountLabel) amountLabel.innerText = 'Payment Amount (₹)';
    if (amountHint) amountHint.innerText = 'Single recharge limit: 700 Rs - 100,000 Rs';
    if (submitBtn) submitBtn.innerText = 'Submit UPI Recharge';
  } else if (channel === 'BEP20') {
    if (presetsBox) presetsBox.style.display = 'none';
    if (upiBox) upiBox.style.display = 'none';
    if (usdtBox) usdtBox.style.display = 'block';
    if (amountLabel) amountLabel.innerText = 'Payment Amount (₹ / USDT Equivalent)';
    if (amountHint) amountHint.innerText = 'Min deposit: $10 USDT (₹1,000) [Rate: $1 = ₹100]';
    if (submitBtn) submitBtn.innerText = 'Submit BEP20 Deposit Request';
    if (usdtTitle) usdtTitle.innerText = 'USDT (BEP20 / Binance Smart Chain) [$1 = ₹100]';
    if (usdtQrImg) usdtQrImg.src = 'usdt_bep20_qr.jpg';
    if (usdtAddrEl) usdtAddrEl.innerText = '0x1C57D1C1b8e8cAc12E3cD3382339455585b299aB';
    const amountInput = document.getElementById('recharge-amount-input');
    if (amountInput && parseFloat(amountInput.value) < 1000) amountInput.value = 1000;
  } else if (channel === 'TRC20') {
    if (presetsBox) presetsBox.style.display = 'none';
    if (upiBox) upiBox.style.display = 'none';
    if (usdtBox) usdtBox.style.display = 'block';
    if (amountLabel) amountLabel.innerText = 'Payment Amount (₹ / USDT Equivalent)';
    if (amountHint) amountHint.innerText = 'Min deposit: $10 USDT (₹1,000) [Rate: $1 = ₹100]';
    if (submitBtn) submitBtn.innerText = 'Submit TRC20 Deposit Request';
    if (usdtTitle) usdtTitle.innerText = 'USDT (TRC20 / TRON Network) [$1 = ₹100]';
    if (usdtQrImg) usdtQrImg.src = 'usdt_trc20_qr.jpg';
    if (usdtAddrEl) usdtAddrEl.innerText = 'TCnWkW8jHYUUHYLXMyvZoPPefGcRYCD5x7';
    const amountInput = document.getElementById('recharge-amount-input');
    if (amountInput && parseFloat(amountInput.value) < 1000) amountInput.value = 1000;
  }
  updateRechargeUsdtCalc();
}

function copyUSDTAddress() {
  const addrEl = document.getElementById('usdt-wallet-address');
  const addr = addrEl ? addrEl.innerText.trim() : '';
  if (!addr) return;
  
  if (navigator.clipboard) {
    navigator.clipboard.writeText(addr).then(() => {
      showToast('USDT Address Copied to Clipboard!');
    }).catch(() => {
      showToast('Address: ' + addr);
    });
  } else {
    showToast('Address: ' + addr);
  }
}

function selectPresetAmount(amount) {
  document.getElementById('recharge-amount-input').value = amount;
  document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
  if (event && event.target) event.target.classList.add('active');
}

async function handleRechargeSubmit(e) {
  e.preventDefault();
  const amount = parseFloat(document.getElementById('recharge-amount-input').value);

  // Handle USDT BEP20 / TRC20 manual submission
  if (currentRechargeChannel === 'BEP20' || currentRechargeChannel === 'TRC20') {
    if (!amount || amount < 1000) {
      showToast('Minimum USDT deposit limit is $10 USDT (₹1,000)!');
      return;
    }

    const txInput = document.getElementById('recharge-txhash-input');
    const txHash = txInput ? txInput.value.trim() : '';

    if (!txHash || txHash.length < 6) {
      showToast('Please enter a valid TxHash / Transaction Reference ID!');
      return;
    }

    const orderNo = 'USDT-' + Date.now().toString().slice(-8);
    const channelName = currentRechargeChannel === 'BEP20' ? 'USDT (BEP20)' : 'USDT (TRC20)';

    const recharges = DB.getRecharges();
    recharges.unshift({
      id: orderNo,
      phone: currentUser ? currentUser.phone : 'Guest',
      amount: amount,
      channel: channelName,
      gatewayOrderNo: orderNo,
      cashierUrl: '',
      utr: txHash,
      status: 'Pending',
      date: new Date().toLocaleString()
    });
    DB.setRecharges(recharges);

    if (currentUser) {
      addTransaction(currentUser.phone, `${channelName} Recharge (Pending)`, amount, 'CREDIT');
    }

    showToast('USDT Deposit request submitted! Pending admin approval.');
    if (txInput) txInput.value = '';
    closeModal('modal-recharge');
    renderWalletTab();
    return;
  }

  // Handle UPI Channel
  if (!amount || amount < 700) {
    showToast('Minimum UPI recharge amount is ₹700!');
    return;
  }
  const upiUtrInput = document.getElementById('recharge-upi-utr-input');
  const upiUtr = upiUtrInput ? upiUtrInput.value.trim() : '';

  // If user entered a UTR, submit immediately for Admin Manual Approval
  if (upiUtr && upiUtr.length >= 6) {
    const orderNo = 'UPI-' + Date.now().toString().slice(-8);
    const recharges = DB.getRecharges();
    recharges.unshift({
      id: orderNo,
      phone: currentUser ? currentUser.phone : 'Guest',
      amount: amount,
      channel: 'SilkPay-UPI',
      gatewayOrderNo: orderNo,
      cashierUrl: '',
      utr: upiUtr,
      status: 'Pending',
      date: new Date().toLocaleString()
    });
    DB.setRecharges(recharges);

    if (currentUser) {
      addTransaction(currentUser.phone, 'SilkPay-UPI Recharge (Pending)', amount, 'CREDIT');
    }

    showToast('UPI Deposit request submitted! Pending admin approval.');
    if (upiUtrInput) upiUtrInput.value = '';
    closeModal('modal-recharge');
    renderWalletTab();
    return;
  }

  // Attempt SilkPay Gateway connection
  const submitBtn = (e && e.target && e.target.querySelector) 
    ? e.target.querySelector('button[type="submit"]') 
    : document.querySelector('#modal-recharge button[type="submit"]');
  const originalBtnText = submitBtn ? submitBtn.innerText : 'Recharge';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = 'Connecting to Gateway...';
  }

  const orderRes = await createSilkPayOrder(amount);

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.innerText = originalBtnText;
  }

  if (orderRes && orderRes.cashierUrl) {
    // Save Order to Local Storage DB
    const recharges = DB.getRecharges();
    recharges.unshift({
      id: orderRes.merchantOrderNo,
      phone: currentUser ? currentUser.phone : '9876543210',
      amount: amount,
      channel: 'SilkPay Live Gateway',
      gatewayOrderNo: orderRes.gatewayOrderNo || orderRes.merchantOrderNo,
      cashierUrl: orderRes.cashierUrl,
      utr: 'SilkPay Gateway',
      status: 'Pending',
      date: new Date().toLocaleString()
    });
    DB.setRecharges(recharges);

    showToast('Redirecting directly to SilkPay Gateway checkout...');
    window.location.href = orderRes.cashierUrl;
  } else {
    showToast('Gateway Connection Error. Please try again.');
    alert('Payment Gateway Error: Unable to open SilkPay cashier page. Please try again or check your internet connection.');
  }
}

function handleWithdrawalSubmit(e) {
  e.preventDefault();

  const amount = parseFloat(document.getElementById('withdraw-amount-input').value);
  const confirmPassword = document.getElementById('withdraw-password-input').value;

  if (confirmPassword !== currentUser.password) {
    alert('Incorrect login password!');
    return;
  }

  if (!amount || amount < 300) {
    alert('Minimum withdrawal amount is ₹300!');
    return;
  }

  if (amount > currentUser.balance) {
    alert('Insufficient balance for withdrawal!');
    return;
  }

  const tax = amount * 0.20;
  const netAmount = amount - tax;

  let channelName = '';
  let destinationInfo = '';
  let wReq = {};

  if (currentWithdrawChannel === 'USDT') {
    const bep20AddressInput = document.getElementById('withdraw-address-input');
    const bep20Address = bep20AddressInput ? bep20AddressInput.value.trim() : '';

    if (!bep20Address) {
      alert('Please enter a valid BEP20 wallet address!');
      return;
    }

    channelName = 'USDT (BEP20)';
    destinationInfo = `Network: USDT (BEP20)\nAddress: ${bep20Address}`;
    currentUser.bep20Address = bep20Address;

    wReq = {
      id: 'W' + Date.now(),
      phone: currentUser.phone,
      channel: 'USDT (BEP20)',
      network: 'BEP20 (USDT)',
      address: bep20Address,
      amount: amount,
      tax: tax,
      netAmount: netAmount,
      status: 'Pending',
      date: new Date().toLocaleString()
    };
  } else { // BANK Channel
    if (!currentUser.bankCard || !currentUser.bankCard.bankAcc) {
      alert('Please bind your Bank Card before requesting a bank withdrawal!');
      closeModal('modal-withdrawal');
      openModal('modal-bank');
      return;
    }

    channelName = 'Bank Transfer';
    destinationInfo = `Channel: Bank Card\nAccount Holder: ${currentUser.bankCard.name}\nBank Acc: ${currentUser.bankCard.bankAcc}\nIFSC: ${currentUser.bankCard.ifsc}`;

    wReq = {
      id: 'W' + Date.now(),
      phone: currentUser.phone,
      channel: 'Bank Transfer',
      bank: currentUser.bankCard,
      amount: amount,
      tax: tax,
      netAmount: netAmount,
      status: 'Pending',
      date: new Date().toLocaleString()
    };
  }

  const grossUsdt = (amount / USDT_RATE).toFixed(2);
  const taxUsdt = (tax / USDT_RATE).toFixed(2);
  const netUsdt = (netAmount / USDT_RATE).toFixed(2);

  const confirmMsg = currentWithdrawChannel === 'USDT'
    ? `Withdrawal Details:\n${destinationInfo}\nGross Amount: ₹${amount} ($${grossUsdt} USDT)\n20% Tax Fee: ₹${tax} ($${taxUsdt} USDT)\nNet Receive: ₹${netAmount.toFixed(2)} ($${netUsdt} USDT)\nExchange Rate: $1 = ₹100\n\nSubmit withdrawal request for Admin approval?`
    : `Withdrawal Details:\n${destinationInfo}\nGross Amount: ₹${amount}\n20% Tax Fee: ₹${tax}\nNet Receive: ₹${netAmount.toFixed(2)}\n\nSubmit withdrawal request for Admin approval?`;

  if (confirm(confirmMsg)) {
    currentUser.balance -= amount;
    saveUser(currentUser);

    const withdrawals = DB.getWithdrawals();
    withdrawals.unshift(wReq);
    DB.setWithdrawals(withdrawals);

    addTransaction(currentUser.phone, `Withdrawal Request (${channelName})`, -amount, 'DEBIT');

    const successMsg = currentWithdrawChannel === 'USDT'
      ? `Withdrawal request submitted successfully!\n\nChannel: ${channelName}\nNet Amount: ₹${netAmount.toFixed(2)} ($${netUsdt} USDT at $1 = ₹100)\nStatus: Pending Admin Approval`
      : `Withdrawal request submitted successfully!\n\nChannel: ${channelName}\nNet Amount: ₹${netAmount.toFixed(2)}\nStatus: Pending Admin Approval`;

    alert(successMsg);
    closeModal('modal-withdrawal');
    renderWalletTab();
  }
}

function handleBankCardSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('bank-name-input').value.trim();
  const bankAcc = document.getElementById('bank-acc-input').value.trim();
  const ifsc = document.getElementById('bank-ifsc-input').value.trim();

  if (!name || !bankAcc || !ifsc) {
    alert('Please fill in all bank details.');
    return;
  }

  currentUser.bankCard = {
    name: name,
    bankAcc: bankAcc,
    ifsc: ifsc,
    bankName: 'Bank Account'
  };

  saveUser(currentUser);
  alert('Bank Card bound successfully!');
  closeModal('modal-bank');
}

function claimVipSalary() {
  if (!currentUser) return;
  const d = new Date();
  const currentHour = d.getHours();
  const todayStr = getTodayDateStr();

  if (currentHour < 11) {
    alert('Extro VIP Salary time is 11:00 AM / 12:00 PM daily. Please check back after 11 AM.');
    return;
  }

  if (currentUser.lastSalaryDate === todayStr) {
    alert('You have already claimed today\'s VIP Salary!');
    return;
  }

  const vipInfo = VIP_CONFIG.find(v => v.level === currentUser.vipLevel) || VIP_CONFIG[0];
  if (vipInfo.salary === 0) {
    alert('Your current VIP level has ₹0 daily salary. Build your team to upgrade VIP Level!');
    return;
  }

  currentUser.balance += vipInfo.salary;
  currentUser.totalIncome += vipInfo.salary;
  currentUser.lastSalaryDate = todayStr;
  saveUser(currentUser);

  addTransaction(currentUser.phone, `Extro VIP ${currentUser.vipLevel} Daily Salary`, vipInfo.salary, 'CREDIT');

  alert(`Extro VIP ${currentUser.vipLevel} Daily Salary of ₹${vipInfo.salary} credited successfully! 🎉`);
  renderWalletTab();
}

function addTransaction(phone, type, amount, direction) {
  const txs = DB.getTransactions();
  txs.unshift({
    phone: phone,
    type: type,
    amount: amount,
    direction: direction,
    date: new Date().toLocaleString()
  });
  DB.setTransactions(txs);
}

function renderFundingRecords() {
  const txs = DB.getTransactions().filter(t => t.phone === currentUser.phone);
  const container = document.getElementById('funding-records-list');
  container.innerHTML = '';

  if (txs.length === 0) {
    container.innerHTML = `<p style="text-align:center; padding:20px; color:#888;">No transaction history found.</p>`;
    return;
  }

  txs.forEach(t => {
    const isCredit = t.direction === 'CREDIT' || t.amount > 0;
    container.innerHTML += `
      <div style="background:#fff; padding:12px; border-radius:8px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; box-shadow: 0 2px 6px rgba(0,0,0,0.05);">
        <div>
          <div style="font-weight:700; font-size:13px; color:#222;">${t.type}</div>
          <div style="font-size:11px; color:#888; margin-top:2px;">${t.date}</div>
        </div>
        <div style="font-weight:800; font-size:14px; color:${isCredit ? '#10b981' : '#ef4444'};">
          ${isCredit ? '+' : ''}${parseFloat(t.amount).toFixed(2)} Rs
        </div>
      </div>
    `;
  });
}

// Toast Notification Helper
function showToast(msg) {
  const toast = document.getElementById('toast-container');
  const toastMsg = document.getElementById('toast-msg');
  if (!toast || !toastMsg) return;

  toastMsg.innerText = msg;
  toast.classList.add('show');

  setTimeout(() => {
    toast.classList.remove('show');
  }, 2200);
}

// Open Professional Share & Referral Modal
function openShareModal() {
  if (!currentUser) return;
  const inviteCode = getUserInviteCode(currentUser);
  const inviteLink = `${window.location.origin}${window.location.pathname}?invite=${inviteCode}`;

  const codeEl = document.getElementById('share-modal-code');
  const linkEl = document.getElementById('share-modal-link');
  if (codeEl) codeEl.value = inviteCode;
  if (linkEl) linkEl.value = inviteLink;

  openModal('modal-share');
}

// Copy Text from Input Box
function copyTextFromInput(inputId, labelName) {
  const inputEl = document.getElementById(inputId);
  if (!inputEl) return;

  inputEl.select();
  inputEl.setSelectionRange(0, 99999);

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(inputEl.value).then(() => {
      showToast(`${labelName} copied successfully! ✓`);
    }).catch(() => {
      document.execCommand('copy');
      showToast(`${labelName} copied successfully! ✓`);
    });
  } else {
    document.execCommand('copy');
    showToast(`${labelName} copied successfully! ✓`);
  }
}

// Copy Full Invitation Message
function copyFullInviteMessage() {
  if (!currentUser) return;
  const inviteCode = getUserInviteCode(currentUser);
  const inviteLink = `${window.location.origin}${window.location.pathname}?invite=${inviteCode}`;
  const fullMsg = `🌟 Join Extro Exchange - AI Quantitative Platform! 🌟\n\n📈 Earn 6% Daily Compounding Profits!\n💰 Instant 10% Referral Bonus on Deposits!\n\n👇 Register now using my link:\n${inviteLink}\n\nInvitation Code: ${inviteCode}`;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(fullMsg).then(() => {
      showToast(`Full Invitation Message copied! ✓`);
    }).catch(() => {
      showToast(`Full Invitation Message copied! ✓`);
    });
  } else {
    showToast(`Full Invitation Message copied! ✓`);
  }
}

function copyInviteLink() {
  openShareModal();
}

/* ================= ADMIN PANEL LOGIC ================= */

let currentAdminTab = 'recharge';

function switchAdminTab(tab) {
  currentAdminTab = tab;
  document.querySelectorAll('.admin-tab-btn').forEach(btn => {
    btn.style.color = '#94a3b8';
    btn.style.borderBottom = 'none';
  });
  const activeBtn = document.getElementById(`admin-tab-${tab}`);
  if (activeBtn) {
    activeBtn.style.color = '#f5a623';
    activeBtn.style.borderBottom = '2px solid #f5a623';
  }

  document.querySelectorAll('.admin-tab-section').forEach(sec => {
    sec.style.display = 'none';
  });
  const activeSec = document.getElementById(`admin-sec-${tab}`);
  if (activeSec) {
    activeSec.style.display = 'block';
  }
}

function openAdminPanel() {
  const users = DB.getUsers();
  const recharges = DB.getRecharges();
  const withdrawals = DB.getWithdrawals();

  // Compute stat card figures
  const userKeys = Object.keys(users);
  const pendingRecharges = recharges.filter(r => r.status === 'Pending');
  const pendingWithdrawals = withdrawals.filter(w => w.status === 'Pending' || w.status === 'Bank processing');
  
  let totalBal = 0;
  userKeys.forEach(k => { totalBal += (users[k].balance || 0); });

  const statUsers = document.getElementById('admin-stat-users');
  const statRecharges = document.getElementById('admin-stat-recharges');
  const statWithdrawals = document.getElementById('admin-stat-withdrawals');
  const statBalance = document.getElementById('admin-stat-balance');

  if (statUsers) statUsers.innerText = userKeys.length;
  if (statRecharges) statRecharges.innerText = pendingRecharges.length;
  if (statWithdrawals) statWithdrawals.innerText = pendingWithdrawals.length;
  if (statBalance) statBalance.innerText = `₹${totalBal.toFixed(2)}`;

  const tabCntRec = document.getElementById('admin-tab-cnt-recharge');
  const tabCntWith = document.getElementById('admin-tab-cnt-withdrawal');
  const tabCntUsers = document.getElementById('admin-tab-cnt-users');

  if (tabCntRec) tabCntRec.innerText = pendingRecharges.length;
  if (tabCntWith) tabCntWith.innerText = pendingWithdrawals.length;
  if (tabCntUsers) tabCntUsers.innerText = userKeys.length;

  renderAdminRecharges(recharges);
  renderAdminWithdrawals(withdrawals);
  renderAdminUsers(users);

  openModal('modal-admin');
}

function renderAdminRecharges(recharges) {
  const tbody = document.getElementById('admin-recharges-tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (recharges.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:16px; color:#94a3b8;">No recharge requests found.</td></tr>`;
    return;
  }

  recharges.forEach(r => {
    const isPending = r.status === 'Pending';
    const badgeBg = isPending ? '#f5a623' : (r.status === 'Complete' ? '#10b981' : '#ef4444');
    
    tbody.innerHTML += `
      <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
        <td style="padding:10px;">
          <b style="color:#38bdf8;">${r.phone}</b><br>
          <small style="color:#94a3b8; font-size:10px;">${r.date || ''}</small>
        </td>
        <td style="padding:10px;">
          <span style="font-size:11px; font-weight:700; color:#e2e8f0;">${r.channel || 'UPI'}</span><br>
          <small style="color:#f5a623; font-size:10px; word-break:break-all;">UTR: ${r.utr || 'N/A'}</small>
        </td>
        <td style="padding:10px; font-weight:800; color:#f5a623;">₹${r.amount}</td>
        <td style="padding:10px;">
          <span style="background:${badgeBg}; color:#0b1a30; font-weight:800; font-size:10px; padding:3px 8px; border-radius:4px; display:inline-block;">${r.status}</span>
        </td>
        <td style="padding:10px; text-align:right;">
          ${isPending ? `
            <div style="display:flex; gap:4px; justify-content:flex-end;">
              <button onclick="adminApproveRecharge('${r.id}')" style="background:#10b981; color:#fff; border:none; padding:5px 10px; border-radius:4px; font-weight:bold; font-size:11px; cursor:pointer;">Approve</button>
              <button onclick="adminRejectRecharge('${r.id}')" style="background:#ef4444; color:#fff; border:none; padding:5px 10px; border-radius:4px; font-weight:bold; font-size:11px; cursor:pointer;">Reject</button>
            </div>
          ` : '<span style="color:#94a3b8; font-size:11px;">Processed</span>'}
        </td>
      </tr>
    `;
  });
}

function adminApproveRecharge(rechargeId) {
  const recharges = DB.getRecharges();
  const req = recharges.find(r => r.id === rechargeId);
  if (!req || req.status !== 'Pending') return;

  req.status = 'Complete';
  DB.setRecharges(recharges);

  const users = DB.getUsers();
  const user = users[req.phone];
  if (user) {
    user.balance = (user.balance || 0) + req.amount;
    user.totalRecharged = (user.totalRecharged || 0) + req.amount;

    let inviter = null;
    if (user.referredBy) {
      if (users[user.referredBy]) {
        inviter = users[user.referredBy];
      } else {
        for (let p in users) {
          if (isReferredBy(user, users[p])) {
            inviter = users[p];
            break;
          }
        }
      }
    }

    if (inviter) {
      const comm = req.amount * 0.10;
      inviter.balance = (inviter.balance || 0) + comm;
      inviter.totalIncome = (inviter.totalIncome || 0) + comm;

      addTransaction(inviter.phone, `10% Referral Comm from ${user.phone}`, comm, 'CREDIT');
    }

    DB.setUsers(users);
    addTransaction(user.phone, 'Recharge Approval', req.amount, 'CREDIT');
  }

  showToast(`Recharge ₹${req.amount} Approved & Credited!`);
  openAdminPanel();
}

function adminRejectRecharge(rechargeId) {
  const recharges = DB.getRecharges();
  const req = recharges.find(r => r.id === rechargeId);
  if (!req) return;

  req.status = 'Rejected';
  DB.setRecharges(recharges);
  showToast('Recharge request rejected.');
  openAdminPanel();
}

function renderAdminWithdrawals(withdrawals) {
  const container = document.getElementById('admin-withdrawals-list');
  if (!container) return;
  container.innerHTML = '';

  if (withdrawals.length === 0) {
    container.innerHTML = `<p style="text-align:center; padding:16px; color:#94a3b8;">No withdrawal requests found.</p>`;
    return;
  }

  withdrawals.forEach(w => {
    const isPending = w.status === 'Pending' || w.status === 'Pending Approval';
    const isProcessing = w.status === 'Bank processing' || w.status === 'Processing';
    const isDone = w.status === 'Complete' || w.status === 'Approved';

    const isBank = w.channel === 'Bank Transfer' || w.bank || !w.address;
    const channelLabel = isBank ? 'Bank Card' : 'USDT (BEP20)';
    const destinationDetail = isBank
      ? (w.bank ? `Name: ${w.bank.name} | Acc: ${w.bank.bankAcc} | IFSC: ${w.bank.ifsc}` : 'Bank Card Not Bound')
      : `BEP20 Address: ${w.address || 'N/A'}`;

    container.innerHTML += `
      <div style="background:#152642; border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:12px; margin-bottom:10px; font-size:12px;">
        <div style="display:flex; justify-content:space-between; margin-bottom:6px; align-items:center;">
          <span style="font-weight:800; color:#38bdf8;">User: ${w.phone}</span>
          <span style="background:${isDone ? '#10b981' : (isProcessing ? '#3b82f6' : '#f5a623')}; color:#0b1a30; font-weight:800; padding:2px 8px; border-radius:4px; font-size:10px;">${w.status}</span>
        </div>
        <div style="color:#e2e8f0; margin-bottom:4px;">Withdrawal Channel: <b style="color:#f5a623;">${channelLabel}</b></div>
        <div style="color:#e2e8f0; margin-bottom:4px; background:#0b1a30; padding:6px 8px; border-radius:6px; font-family:monospace; word-break:break-all;">
          Details: <span style="color:#38bdf8; font-weight:bold;">${destinationDetail}</span>
        </div>
        <div style="color:#e2e8f0; margin-bottom:4px; margin-top:6px;">Gross: <b>₹${w.amount}</b> | Tax 20%: <b>₹${w.tax}</b> | Net Payable: <b style="color:#10b981;">₹${(w.netAmount || (w.amount * 0.8)).toFixed(2)}</b></div>
        <div style="margin-top:8px; display:flex; gap:6px; flex-wrap:wrap;">
          <button onclick="setWithdrawalStatus('${w.id}', 'Pending')" style="background:#f59e0b; color:#fff; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;">Pending</button>
          <button onclick="setWithdrawalStatus('${w.id}', 'Complete')" style="background:#10b981; color:#fff; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;">Approve & Complete</button>
          <button onclick="adminRejectWithdrawal('${w.id}')" style="background:#ef4444; color:#fff; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-weight:bold; font-size:11px;">Reject & Refund</button>
        </div>
      </div>
    `;
  });
}

function setWithdrawalStatus(wId, newStatus) {
  const withdrawals = DB.getWithdrawals();
  const w = withdrawals.find(item => item.id === wId);
  if (w) {
    w.status = newStatus;
    DB.setWithdrawals(withdrawals);
    showToast(`Withdrawal status updated: ${newStatus}`);
    openAdminPanel();
  }
}

function adminRejectWithdrawal(wId) {
  const withdrawals = DB.getWithdrawals();
  const w = withdrawals.find(item => item.id === wId);
  if (w && w.status !== 'Rejected') {
    w.status = 'Rejected';
    DB.setWithdrawals(withdrawals);

    const users = DB.getUsers();
    if (users[w.phone]) {
      users[w.phone].balance += w.amount;
      DB.setUsers(users);
      addTransaction(w.phone, 'Withdrawal Rejected Refund', w.amount, 'CREDIT');
    }

    showToast('Withdrawal rejected & balance refunded.');
    openAdminPanel();
  }
}

function filterAdminUsers() {
  const query = (document.getElementById('admin-user-search')?.value || '').toLowerCase();
  const users = DB.getUsers();
  const container = document.getElementById('admin-users-list');
  if (!container) return;

  container.innerHTML = '';
  for (let phone in users) {
    const u = users[phone];
    if (phone.toLowerCase().includes(query) || (u.uid && u.uid.toString().includes(query))) {
      container.innerHTML += `
        <div style="background:#152642; border-bottom:1px solid rgba(255,255,255,0.05); padding:10px 12px; font-size:12px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <b style="color:#ffffff;">${u.phone}</b> <span style="color:#f5a623; font-weight:700;">(VIP${u.vipLevel || 0})</span><br>
            <small style="color:#94a3b8; font-size:10px;">Pass: ${u.password || '******'} | UID: ${u.uid || 'N/A'}</small>
          </div>
          <div style="text-align:right;">
            <div style="color:#10b981; font-weight:800; font-size:13px;">₹${(u.balance || 0).toFixed(2)}</div>
            <button onclick="quickAdjustBalance('${u.phone}')" style="background:#f5a623; color:#0b1a30; border:none; padding:3px 8px; border-radius:4px; font-weight:bold; font-size:10px; cursor:pointer; margin-top:2px;">Edit Bal</button>
          </div>
        </div>
      `;
    }
  }
}

function renderAdminUsers(users) {
  filterAdminUsers();
}

function quickAdjustBalance(phone) {
  const amountStr = prompt(`Enter balance adjustment amount for user ${phone} (+ for add, - for subtract):`);
  const amount = parseFloat(amountStr);
  if (isNaN(amount) || amount === 0) return;

  const users = DB.getUsers();
  if (users[phone]) {
    users[phone].balance = Math.max(0, (users[phone].balance || 0) + amount);
    DB.setUsers(users);
    addTransaction(phone, 'Admin Manual Adjustment', amount, amount > 0 ? 'CREDIT' : 'DEBIT');
    showToast(`Updated balance for ${phone}`);
    openAdminPanel();
  }
}

function adminAdjustUserBalance() {
  const phone = prompt('Enter User Phone Number:');
  const users = DB.getUsers();
  if (!phone || !users[phone]) {
    alert('User not found!');
    return;
  }

  const action = prompt('Enter Action:\n1 = Add Balance/Bonus\n2 = Remove Balance/Bonus\n3 = Add Salary');
  const amount = parseFloat(prompt('Enter Amount in ₹:'));

  if (isNaN(amount) || amount <= 0) {
    alert('Invalid amount');
    return;
  }

  if (action === '1') {
    users[phone].balance += amount;
    addTransaction(phone, 'Admin Bonus/Credit', amount, 'CREDIT');
    showToast(`Added ₹${amount} to ${phone}`);
  } else if (action === '2') {
    users[phone].balance = Math.max(0, users[phone].balance - amount);
    addTransaction(phone, 'Admin Debit', -amount, 'DEBIT');
    showToast(`Removed ₹${amount} from ${phone}`);
  } else if (action === '3') {
    users[phone].balance += amount;
    users[phone].totalIncome += amount;
    addTransaction(phone, 'Admin Salary Credit', amount, 'CREDIT');
    showToast(`Added Salary ₹${amount} to ${phone}`);
  }

  DB.setUsers(users);
  openAdminPanel();
}

function adminRunAutoSalary() {
  const users = DB.getUsers();
  const todayStr = getTodayDateStr();
  let count = 0;

  for (let phone in users) {
    const u = users[phone];
    if (u.vipLevel > 0) {
      const vip = VIP_CONFIG.find(v => v.level === u.vipLevel);
      if (vip && vip.salary > 0 && u.lastSalaryDate !== todayStr) {
        u.balance += vip.salary;
        u.totalIncome += vip.salary;
        u.lastSalaryDate = todayStr;
        addTransaction(u.phone, `Auto VIP ${u.vipLevel} Daily Salary`, vip.salary, 'CREDIT');
        count++;
      }
    }
  }

  DB.setUsers(users);
  alert(`Auto Salary Run Complete! Distributed salary to ${count} VIP users for today.`);
}

// Projection modal dynamic view
function showProjectionModal(amount) {
  const imgMap = {
    '10000': 'projection_10k.jpg',
    '30000': 'projection_30k.jpg',
    '50000': 'projection_50k.jpg'
  };
  const imgPath = imgMap[amount] || 'projection_10k.jpg';
  document.getElementById('projection-modal-img').src = imgPath;
  document.getElementById('projection-capital-title').innerText = `Starting Capital: ₹${Number(amount).toLocaleString()}`;
  openModal('modal-projection');
}

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', initApp);
