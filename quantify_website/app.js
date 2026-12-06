// Firestore Cloud Database Configuration
const FIRESTORE_CONFIG = {
  projectId: 'walthx-1b87d',
  apiKey: 'AIzaSyCuHEeFTtjzQkSXPYj0hwI_fYuND-rS4q8',
  baseRestUrl: 'https://firestore.googleapis.com/v1/projects/walthx-1b87d/databases/(default)/documents'
};

function jsonToFirestore(obj) {
  const fields = {};
  for (const k in obj) {
    const v = obj[k];
    if (v === null || v === undefined) {
      fields[k] = { nullValue: null };
    } else if (typeof v === 'boolean') {
      fields[k] = { booleanValue: v };
    } else if (typeof v === 'number') {
      fields[k] = Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    } else if (typeof v === 'string') {
      fields[k] = { stringValue: v };
    } else if (Array.isArray(v)) {
      fields[k] = { arrayValue: { values: v.map(item => (typeof item === 'object' ? { stringValue: JSON.stringify(item) } : { stringValue: String(item) })) } };
    } else if (typeof v === 'object') {
      const subFields = {};
      for (const subK in v) {
        const subV = v[subK];
        if (typeof subV === 'number') subFields[subK] = Number.isInteger(subV) ? { integerValue: String(subV) } : { doubleValue: subV };
        else if (typeof subV === 'boolean') subFields[subK] = { booleanValue: subV };
        else subFields[subK] = { stringValue: String(subV || '') };
      }
      fields[k] = { mapValue: { fields: subFields } };
    }
  }
  return { fields };
}

function firestoreValue(valObj) {
  if (!valObj) return null;
  if ('stringValue' in valObj) {
    const s = valObj.stringValue;
    if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))) {
      try { return JSON.parse(s); } catch(e) { return s; }
    }
    return s;
  }
  if ('integerValue' in valObj) return parseInt(valObj.integerValue, 10);
  if ('doubleValue' in valObj) return parseFloat(valObj.doubleValue);
  if ('booleanValue' in valObj) return valObj.booleanValue;
  if ('timestampValue' in valObj) return valObj.timestampValue;
  if ('mapValue' in valObj) {
    const res = {};
    const f = valObj.mapValue.fields || {};
    for (const k in f) res[k] = firestoreValue(f[k]);
    return res;
  }
  if ('arrayValue' in valObj) {
    const vals = valObj.arrayValue.values || [];
    return vals.map(v => firestoreValue(v));
  }
  if ('nullValue' in valObj) return null;
  return null;
}

function firestoreToJson(doc) {
  if (!doc || !doc.fields) return null;
  const obj = {};
  for (const k in doc.fields) {
    obj[k] = firestoreValue(doc.fields[k]);
  }
  return obj;
}

// ============================================================================
// LIVE CLOUD RELAY & REAL-TIME SYNCHRONIZATION (Instant Cross-Device Sync)
// Zero-limit, real-time broadcast via ntfy.sh SSE + Firestore Background Persistence
// ============================================================================
const LiveSync = {
  topic: 'extro_platform_master_sync_2026',
  sseUrl: 'https://ntfy.sh/extro_platform_master_sync_2026/sse',
  pubUrl: 'https://ntfy.sh/extro_platform_master_sync_2026',
  pollUrl: 'https://ntfy.sh/extro_platform_master_sync_2026/json?poll=1&since=24h',
  es: null,
  clientId: 'client_' + Math.random().toString(36).slice(2, 10),
  processedEventIds: new Set(),

  // Broadcast an event to all connected devices
  broadcast: async function(payload) {
    if (!payload || typeof window === 'undefined' || !window.fetch) return;
    try {
      payload._sender = this.clientId;
      payload._timestamp = Date.now();
      const bodyStr = JSON.stringify(payload);
      await fetch(this.pubUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Title': 'Extro Platform Sync'
        },
        body: bodyStr
      });
    } catch(err) {
      console.warn('[LiveSync Broadcast Notice]:', err);
    }
  },

  // Initialize: catch up on recent 24h events and connect SSE listener
  init: function() {
    if (typeof window === 'undefined') return;
    this.catchup();
    this.listen();
    window.addEventListener('focus', () => {
      this.catchup();
    });
  },

  // Catch up on recent events from past 24 hours
  catchup: function() {
    if (typeof window === 'undefined' || !window.fetch) return;
    fetch(this.pollUrl)
      .then(res => res.text())
      .then(text => {
        if (!text) return;
        const lines = text.trim().split('\n');
        lines.forEach(line => {
          try {
            const item = JSON.parse(line);
            if (item && item.id && !this.processedEventIds.has(item.id)) {
              this.processedEventIds.add(item.id);
              if (item.message) {
                const data = JSON.parse(item.message);
                this.applyEvent(data, false);
              }
            }
          } catch(e) {}
        });
        this.refreshCurrentView();
      })
      .catch(err => console.warn('[LiveSync Catchup Notice]:', err));
  },

  // Real-time EventSource listener
  listen: function() {
    if (typeof EventSource === 'undefined') return;
    if (this.es) {
      try { this.es.close(); } catch(e) {}
    }
    try {
      this.es = new EventSource(this.sseUrl);
      this.es.onmessage = (event) => {
        try {
          const item = JSON.parse(event.data);
          if (item && item.id) {
            if (this.processedEventIds.has(item.id)) return;
            this.processedEventIds.add(item.id);
          }
          if (item && item.message) {
            const data = JSON.parse(item.message);
            if (data._sender === this.clientId) return;
            this.applyEvent(data, true);
          }
        } catch(e) {}
      };
      this.es.onerror = () => {};
    } catch(err) {
      console.warn('[LiveSync SSE Notice]:', err);
    }
  },

  // Apply received events to local state
  applyEvent: function(data, isLive) {
    if (!data || !data.type) return;

    if (data.type === 'USER_REGISTERED' || data.type === 'USER_UPDATE') {
      const u = data.user;
      if (u && u.phone) {
        const users = DB.getUsers();
        users[u.phone] = Object.assign(users[u.phone] || {}, u);
        DB.setUsers(users);

        if (typeof currentUser !== 'undefined' && currentUser && currentUser.phone === u.phone) {
          currentUser = Object.assign(currentUser, u);
          DB.saveUser(currentUser);
          if (isLive && typeof showToast === 'function') {
            showToast(`Account updated! Current Vault Balance: ₹${(currentUser.balance || 0).toFixed(2)} ✓`);
          }
        }
      }
    } else if (data.type === 'FEES_ADDED') {
      const { userPhone, amount, reason, user } = data;
      const users = DB.getUsers();
      if (user && user.phone) {
        users[user.phone] = Object.assign(users[user.phone] || {}, user);
      } else if (users[userPhone]) {
        users[userPhone].balance = (users[userPhone].balance || 0) + (amount || 0);
        users[userPhone].availableCapital = users[userPhone].balance;
        users[userPhone].totalRecharged = (users[userPhone].totalRecharged || 0) + (amount || 0);
        users[userPhone].totalDeposit = users[userPhone].totalRecharged;
      }
      DB.setUsers(users);

      if (userPhone && amount > 0) {
        addTransaction(userPhone, `${reason || 'Admin Fees / Balance Credit'} (+₹${amount})`, amount, 'CREDIT');
      }

      if (typeof currentUser !== 'undefined' && currentUser && currentUser.phone === userPhone) {
        currentUser.balance = (currentUser.balance || 0) + (amount || 0);
        currentUser.availableCapital = currentUser.balance;
        currentUser.totalRecharged = (currentUser.totalRecharged || 0) + (amount || 0);
        currentUser.totalDeposit = currentUser.totalRecharged;
        DB.saveUser(currentUser);
        if (isLive && typeof showToast === 'function') {
          showToast(`🎉 ₹${amount} Added to your account! Vault Balance: ₹${currentUser.balance.toFixed(2)} ✓`);
        }
      }
    } else if (data.type === 'RECHARGE_NEW') {
      const r = data.recharge;
      if (r && r.id) {
        const recharges = DB.getRecharges();
        if (!recharges.some(x => x.id === r.id || x.docId === r.id)) {
          recharges.unshift(r);
          DB.setRecharges(recharges);
          if (isLive && typeof showToast === 'function') {
            showToast(`🔔 New Deposit Request from ${r.phone}: ₹${r.amount}`);
          }
        }
      }
    } else if (data.type === 'RECHARGE_STATUS') {
      const { rechargeId, docId, status, userPhone, amount, inviterPhone, inviterComm } = data;
      const recharges = DB.getRecharges();
      const req = recharges.find(r => r.id === rechargeId || r.docId === rechargeId || (docId && (r.id === docId || r.docId === docId)));
      if (req) {
        req.status = status;
        DB.setRecharges(recharges);
      }

      if (status === 'Completed' && userPhone && amount > 0) {
        const users = DB.getUsers();
        if (users[userPhone]) {
          users[userPhone].balance = (users[userPhone].balance || 0) + amount;
          users[userPhone].availableCapital = users[userPhone].balance;
          users[userPhone].totalRecharged = (users[userPhone].totalRecharged || 0) + amount;
          users[userPhone].totalDeposit = users[userPhone].totalRecharged;
          DB.setUsers(users);
        }
        if (inviterPhone && users[inviterPhone] && inviterComm > 0) {
          users[inviterPhone].balance = (users[inviterPhone].balance || 0) + inviterComm;
          users[inviterPhone].availableCapital = users[inviterPhone].balance;
          users[inviterPhone].totalIncome = (users[inviterPhone].totalIncome || 0) + inviterComm;
          users[inviterPhone].referralCommissions = (users[inviterPhone].referralCommissions || 0) + inviterComm;
          DB.setUsers(users);
        }

        if (typeof currentUser !== 'undefined' && currentUser) {
          if (currentUser.phone === userPhone) {
            currentUser.balance = (currentUser.balance || 0) + amount;
            currentUser.availableCapital = currentUser.balance;
            currentUser.totalRecharged = (currentUser.totalRecharged || 0) + amount;
            currentUser.totalDeposit = currentUser.totalRecharged;
            DB.saveUser(currentUser);
            if (isLive && typeof showToast === 'function') {
              showToast(`🎉 Your recharge of ₹${amount} has been APPROVED & CREDITED!`);
            }
          }
          if (inviterPhone && currentUser.phone === inviterPhone && inviterComm > 0) {
            currentUser.balance = (currentUser.balance || 0) + inviterComm;
            currentUser.availableCapital = currentUser.balance;
            currentUser.totalIncome = (currentUser.totalIncome || 0) + inviterComm;
            currentUser.referralCommissions = (currentUser.referralCommissions || 0) + inviterComm;
            DB.saveUser(currentUser);
            if (isLive && typeof showToast === 'function') {
              showToast(`🎉 10% Referral Commission ₹${inviterComm} received from ${userPhone}!`);
            }
          }
        }
      }
    } else if (data.type === 'WITHDRAWAL_NEW') {
      const w = data.withdrawal;
      if (w && w.id) {
        const withdrawals = DB.getWithdrawals();
        if (!withdrawals.some(x => x.id === w.id || x.docId === w.id)) {
          withdrawals.unshift(w);
          DB.setWithdrawals(withdrawals);
          if (isLive && typeof showToast === 'function') {
            showToast(`🔔 New Withdrawal Request from ${w.phone}: ₹${w.amount}`);
          }
        }
      }
    } else if (data.type === 'WITHDRAWAL_STATUS') {
      const { withdrawalId, status, userPhone, amount } = data;
      const withdrawals = DB.getWithdrawals();
      const req = withdrawals.find(w => w.id === withdrawalId || w.docId === withdrawalId);
      if (req) {
        req.status = status;
        DB.setWithdrawals(withdrawals);
      }
      if (status === 'Rejected' && userPhone && amount > 0) {
        const users = DB.getUsers();
        if (users[userPhone]) {
          users[userPhone].balance = (users[userPhone].balance || 0) + amount;
          users[userPhone].availableCapital = users[userPhone].balance;
          DB.setUsers(users);
        }
        if (typeof currentUser !== 'undefined' && currentUser && currentUser.phone === userPhone) {
          currentUser.balance = (currentUser.balance || 0) + amount;
          currentUser.availableCapital = currentUser.balance;
          DB.saveUser(currentUser);
          if (isLive && typeof showToast === 'function') {
            showToast(`Withdrawal of ₹${amount} was Rejected. Balance refunded.`);
          }
        }
      }
    }

    if (isLive) {
      this.refreshCurrentView();
    }
  },

  refreshCurrentView: function() {
    if (typeof renderAdminUsers === 'function' && document.getElementById('sir-sec-users')?.style.display === 'block') {
      renderAdminUsers();
    }
    if (typeof renderAdminRecharges === 'function' && document.getElementById('sir-sec-recharges')?.style.display === 'block') {
      renderAdminRecharges();
    }
    if (typeof renderAdminWithdrawals === 'function' && document.getElementById('sir-sec-withdrawals')?.style.display === 'block') {
      renderAdminWithdrawals();
    }
    const activeTab = document.querySelector('.tab-content.active');
    if (activeTab) {
      if (activeTab.id === 'tab-team' && typeof renderTeamTab === 'function') renderTeamTab();
      if (activeTab.id === 'tab-wallet' && typeof renderWalletTab === 'function') renderWalletTab();
      if (activeTab.id === 'tab-mine' && typeof renderMineTab === 'function') renderMineTab();
      if (activeTab.id === 'tab-home' && typeof renderHomeTab === 'function') renderHomeTab();
      if (activeTab.id === 'tab-quantify' && typeof renderQuantifyTab === 'function') renderQuantifyTab();
    }
  }
};

// Auto-initialize LiveSync on load
if (typeof window !== 'undefined') {
  LiveSync.init();
}

// Background Cloud Synchronization Engine (Firebase Firestore Cross-Device Sync)
const CloudSync = {
  isSyncingUsers: false,
  isSyncingRecharges: false,
  isSyncingWithdrawals: false,

  pushUser: async (user) => {
    if (!user || !user.phone || typeof window === 'undefined' || !window.fetch) return;
    try {
      const docId = encodeURIComponent(String(user.phone).trim());
      const payloadExtro = JSON.stringify(jsonToFirestore(user));
      
      const firestoreUserObj = {
        phone: String(user.phone).trim(),
        password: String(user.password || ''),
        paymentPassword: String(user.paymentPassword || user.password || ''),
        refId: String(user.refId || user.inviteCode || (user.phone === '9350825580' ? '40439084' : '')),
        invitedBy: String(user.invitedBy || user.referredBy || ''),
        availableCapital: Number(user.availableCapital !== undefined ? user.availableCapital : (user.balance || 0)),
        totalDeposit: Number(user.totalDeposit !== undefined ? user.totalDeposit : (user.totalRecharged || 0)),
        totalWithdrawal: Number(user.totalWithdrawal || 0),
        commissions: Number(user.commissions || 0),
        referralCommissions: Number(user.referralCommissions || 0),
        vipLevel: typeof user.vipLevel === 'number' ? `VIP ${user.vipLevel}` : (user.vipLevel || 'VIP 0'),
        updatedAt: new Date().toISOString()
      };
      if (user.registeredAt) firestoreUserObj.registeredAt = user.registeredAt;
      const payloadUsers = JSON.stringify(jsonToFirestore(firestoreUserObj));

      // Push to both 'users' and 'extro_users' collections
      const p1 = fetch(FIRESTORE_CONFIG.baseRestUrl + '/users/' + docId + '?key=' + FIRESTORE_CONFIG.apiKey, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: payloadUsers
      }).catch(() => {});

      const p2 = fetch(FIRESTORE_CONFIG.baseRestUrl + '/extro_users/' + docId + '?key=' + FIRESTORE_CONFIG.apiKey, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: payloadExtro
      }).catch(() => {});

      await Promise.allSettled([p1, p2]);
    } catch(e) {}
  },

  pullUsers: async (onUpdated) => {
    if (typeof window === 'undefined' || !window.fetch || CloudSync.isSyncingUsers) return;
    CloudSync.isSyncingUsers = true;
    try {
      const urlUsers = FIRESTORE_CONFIG.baseRestUrl + '/users?pageSize=300&key=' + FIRESTORE_CONFIG.apiKey;
      const urlExtro = FIRESTORE_CONFIG.baseRestUrl + '/extro_users?pageSize=300&key=' + FIRESTORE_CONFIG.apiKey;

      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 7000);

      const [resUsers, resExtro] = await Promise.allSettled([
        fetch(urlUsers, { signal: controller.signal }),
        fetch(urlExtro, { signal: controller.signal })
      ]);
      clearTimeout(tid);

      const localUsers = DB.getUsers();
      let changed = false;

      const processDocs = (documents) => {
        if (!Array.isArray(documents)) return;
        documents.forEach(doc => {
          const rUser = firestoreToJson(doc);
          if (rUser && rUser.phone) {
            const p = String(rUser.phone).trim();
            if (!p) return;

            const normalized = {
              phone: p,
              password: rUser.password || '',
              paymentPassword: rUser.paymentPassword || rUser.password || '',
              uid: rUser.uid || ('UID' + p.slice(-6)),
              refId: rUser.refId || rUser.inviteCode || (p === '9350825580' ? '40439084' : ''),
              inviteCode: rUser.refId || rUser.inviteCode || (p === '9350825580' ? '40439084' : ''),
              invitedBy: rUser.invitedBy || rUser.referredBy || '',
              referredBy: rUser.invitedBy || rUser.referredBy || '',
              balance: Number(rUser.availableCapital !== undefined ? rUser.availableCapital : (rUser.balance || 0)),
              availableCapital: Number(rUser.availableCapital !== undefined ? rUser.availableCapital : (rUser.balance || 0)),
              totalRecharged: Number(rUser.totalDeposit !== undefined ? rUser.totalDeposit : (rUser.totalRecharged || 0)),
              totalDeposit: Number(rUser.totalDeposit !== undefined ? rUser.totalDeposit : (rUser.totalRecharged || 0)),
              totalWithdrawal: Number(rUser.totalWithdrawal || 0),
              totalIncome: Number(rUser.commissions !== undefined ? rUser.commissions : (rUser.totalIncome || 0)),
              commissions: Number(rUser.commissions || 0),
              referralCommissions: Number(rUser.referralCommissions || 0),
              vipLevel: typeof rUser.vipLevel === 'string' ? parseInt(rUser.vipLevel.replace(/\D/g, '') || '0') : (Number(rUser.vipLevel) || 0),
              registeredAt: rUser.registeredAt || (rUser.createdAt ? new Date(rUser.createdAt).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB'))
            };

            if (rUser.bankCard) normalized.bankCard = rUser.bankCard;
            else if (rUser.bankDetails) {
              normalized.bankCard = {
                name: rUser.bankDetails.accountHolder || '',
                bankAcc: rUser.bankDetails.accountNumber || '',
                ifsc: rUser.bankDetails.ifscCode || '',
                bankName: rUser.bankDetails.bankName || 'Bank'
              };
            }

            if (!localUsers[p]) {
              localUsers[p] = normalized;
              changed = true;
            } else {
              for (let k in normalized) {
                if (localUsers[p][k] === undefined || localUsers[p][k] === null || localUsers[p][k] === '') {
                  localUsers[p][k] = normalized[k];
                  changed = true;
                } else if ((k === 'balance' || k === 'availableCapital' || k === 'totalRecharged' || k === 'totalDeposit' || k === 'vipLevel' || k === 'totalIncome') && normalized[k] > localUsers[p][k]) {
                  localUsers[p][k] = normalized[k];
                  changed = true;
                }
              }
            }
          }
        });
      };

      if (resUsers && resUsers.status === 'fulfilled' && resUsers.value && resUsers.value.ok) {
        const json1 = await resUsers.value.json();
        if (json1 && json1.documents) processDocs(json1.documents);
      }
      if (resExtro && resExtro.status === 'fulfilled' && resExtro.value && resExtro.value.ok) {
        const json2 = await resExtro.value.json();
        if (json2 && json2.documents) processDocs(json2.documents);
      }

      if (changed) {
        try { localStorage.setItem('extro_users', JSON.stringify(localUsers)); } catch(e) {}
        if (currentUser && localUsers[currentUser.phone]) {
          currentUser = localUsers[currentUser.phone];
        }
        if (typeof onUpdated === 'function') onUpdated();
      }
    } catch(e) {
      console.warn('[CloudSync pullUsers notice]:', e);
    } finally {
      CloudSync.isSyncingUsers = false;
    }
  },

  pushRecharge: async (recharge) => {
    if (!recharge || typeof window === 'undefined' || !window.fetch) return;
    try {
      const docId = encodeURIComponent(String(recharge.id || recharge.rechargeId || ('RCH-' + Date.now())).trim());
      const payload = {
        rechargeId: String(recharge.id || recharge.rechargeId || docId),
        userPhone: String(recharge.phone || recharge.userPhone || ''),
        amount: Number(recharge.amount || 0),
        utr: String(recharge.utr || ''),
        method: String(recharge.channel || recharge.method || 'SilkPay UPI'),
        status: recharge.status === 'Complete' ? 'Completed' : (recharge.status || 'Pending Verification'),
        date: String(recharge.date || new Date().toLocaleDateString('en-GB')),
        time: String(new Date().toLocaleTimeString()),
        createdAt: new Date().toISOString()
      };
      const body = JSON.stringify(jsonToFirestore(payload));
      await fetch(FIRESTORE_CONFIG.baseRestUrl + '/recharges/' + docId + '?key=' + FIRESTORE_CONFIG.apiKey, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: body
      });
    } catch(e) {
      console.warn('[CloudSync pushRecharge error]', e);
    }
  },

  pullRecharges: async (onUpdated) => {
    if (typeof window === 'undefined' || !window.fetch || CloudSync.isSyncingRecharges) return;
    CloudSync.isSyncingRecharges = true;
    try {
      const url = FIRESTORE_CONFIG.baseRestUrl + '/recharges?pageSize=200&key=' + FIRESTORE_CONFIG.apiKey;
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(tid);
      if (res && res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.documents)) {
          const cloudList = json.documents.map(doc => {
            const data = firestoreToJson(doc);
            const docName = doc.name ? doc.name.split('/').pop() : '';
            const statusRaw = String(data.status || 'Pending').trim();
            let normStatus = 'Pending';
            if (statusRaw.toLowerCase().includes('complet')) normStatus = 'Complete';
            else if (statusRaw.toLowerCase().includes('reject')) normStatus = 'Rejected';
            else normStatus = 'Pending';

            return {
              id: data.rechargeId || docName,
              docId: docName,
              phone: data.userPhone || data.phone || 'Guest',
              amount: Number(data.amount || 0),
              utr: data.utr || 'N/A',
              channel: data.method || data.channel || 'SilkPay UPI',
              status: normStatus,
              rawStatus: statusRaw,
              date: data.date ? (data.time ? `${data.date} ${data.time}` : data.date) : (data.createdAt ? new Date(data.createdAt).toLocaleString() : new Date().toLocaleString()),
              createdAt: data.createdAt
            };
          });

          const localRecharges = DB.getRecharges();
          const mergedMap = {};
          cloudList.forEach(r => {
            if (r.id) mergedMap[r.id] = r;
            if (r.docId) mergedMap[r.docId] = r;
            if (r.utr && r.utr.length >= 6) mergedMap['utr_' + r.utr] = r;
          });

          localRecharges.forEach(lr => {
            const utrKey = lr.utr ? 'utr_' + lr.utr : null;
            if (!mergedMap[lr.id] && (!utrKey || !mergedMap[utrKey])) {
              mergedMap[lr.id] = lr;
            } else {
              const cloudMatch = mergedMap[lr.id] || (utrKey ? mergedMap[utrKey] : null);
              if (cloudMatch && cloudMatch.status !== 'Pending') {
                lr.status = cloudMatch.status;
                lr.docId = cloudMatch.docId;
              }
            }
          });

          const finalArr = Object.values(mergedMap).filter((item, idx, self) =>
            self.findIndex(t => (t.id === item.id || (t.utr && item.utr && t.utr !== 'N/A' && t.utr === item.utr))) === idx
          );
          finalArr.sort((a, b) => (b.id > a.id ? 1 : -1));
          DB.setRecharges(finalArr);
          if (typeof onUpdated === 'function') onUpdated(finalArr);
        }
      }
    } catch(e) {
      console.warn('[CloudSync pullRecharges error]', e);
    } finally {
      CloudSync.isSyncingRecharges = false;
    }
  },

  pushWithdrawal: async (w) => {
    if (!w || typeof window === 'undefined' || !window.fetch) return;
    try {
      const docId = encodeURIComponent(String(w.id || ('WTH-' + Date.now())).trim());
      const payload = {
        txId: String(w.id || docId),
        reference: String(w.reference || w.id || docId),
        userPhone: String(w.phone || w.userPhone || ''),
        amount: Number(w.amount || 0),
        taxDeduction: Number(w.tax || 0),
        netReceived: Number(w.netAmount || 0),
        channel: String(w.channel || 'Bank Card'),
        status: w.status === 'Completed' ? 'Completed' : (w.status || 'Pending Approval'),
        requestDate: String(w.date || new Date().toLocaleString()),
        bankDetails: w.bankDetails || (w.bankCard ? {
          accountHolder: w.bankCard.name || '',
          accountNumber: w.bankCard.bankAcc || '',
          ifscCode: w.bankCard.ifsc || '',
          bankName: 'Bank'
        } : {}),
        usdtAddress: String(w.usdtAddress || ''),
        createdAt: new Date().toISOString()
      };
      const body = JSON.stringify(jsonToFirestore(payload));
      await fetch(FIRESTORE_CONFIG.baseRestUrl + '/withdrawals/' + docId + '?key=' + FIRESTORE_CONFIG.apiKey, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: body
      });
    } catch(e) {
      console.warn('[CloudSync pushWithdrawal error]', e);
    }
  },

  pullWithdrawals: async (onUpdated) => {
    if (typeof window === 'undefined' || !window.fetch || CloudSync.isSyncingWithdrawals) return;
    CloudSync.isSyncingWithdrawals = true;
    try {
      const url = FIRESTORE_CONFIG.baseRestUrl + '/withdrawals?pageSize=200&key=' + FIRESTORE_CONFIG.apiKey;
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(tid);
      if (res && res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.documents)) {
          const cloudList = json.documents.map(doc => {
            const data = firestoreToJson(doc);
            const docName = doc.name ? doc.name.split('/').pop() : '';
            const statusRaw = String(data.status || 'Pending').trim();
            let normStatus = 'Pending';
            if (statusRaw.toLowerCase().includes('complet')) normStatus = 'Completed';
            else if (statusRaw.toLowerCase().includes('reject')) normStatus = 'Rejected';
            else normStatus = 'Pending';

            return {
              id: data.txId || data.reference || docName,
              docId: docName,
              phone: data.userPhone || data.phone || '',
              amount: Number(data.amount || 0),
              tax: Number(data.taxDeduction || data.tax || 0),
              netAmount: Number(data.netReceived || data.netAmount || 0),
              channel: data.channel || (data.usdtAddress ? 'USDT (BEP20)' : 'Bank Card'),
              status: normStatus,
              rawStatus: statusRaw,
              date: data.requestDate || data.date || (data.createdAt ? new Date(data.createdAt).toLocaleString() : ''),
              bankDetails: data.bankDetails || null,
              usdtAddress: data.usdtAddress || '',
              createdAt: data.createdAt
            };
          });

          const localWithdrawals = DB.getWithdrawals();
          const mergedMap = {};
          cloudList.forEach(w => {
            if (w.id) mergedMap[w.id] = w;
            if (w.docId) mergedMap[w.docId] = w;
          });
          localWithdrawals.forEach(lw => {
            if (!mergedMap[lw.id]) {
              mergedMap[lw.id] = lw;
            } else {
              const cloudMatch = mergedMap[lw.id];
              if (cloudMatch && cloudMatch.status !== 'Pending') {
                lw.status = cloudMatch.status;
                lw.docId = cloudMatch.docId;
              }
            }
          });

          const finalArr = Object.values(mergedMap).filter((item, idx, self) =>
            self.findIndex(t => t.id === item.id) === idx
          );
          finalArr.sort((a, b) => (b.id > a.id ? 1 : -1));
          DB.setWithdrawals(finalArr);
          if (typeof onUpdated === 'function') onUpdated(finalArr);
        }
      }
    } catch(e) {
      console.warn('[CloudSync pullWithdrawals error]', e);
    } finally {
      CloudSync.isSyncingWithdrawals = false;
    }
  },

  updateRechargeStatus: async (identifier, newStatus) => {
    if (!identifier || typeof window === 'undefined' || !window.fetch) return;
    try {
      const recharges = DB.getRecharges();
      const match = recharges.find(r => r.id === identifier || r.docId === identifier);
      const targetDocId = (match && match.docId) ? match.docId : identifier;
      const docId = encodeURIComponent(String(targetDocId).trim());

      const payload = {
        status: newStatus === 'Complete' ? 'Completed' : newStatus,
        updatedAt: new Date().toISOString()
      };
      if (newStatus === 'Completed' || newStatus === 'Complete') {
        payload.approvedAt = new Date().toISOString();
      } else if (newStatus === 'Rejected') {
        payload.rejectedAt = new Date().toISOString();
        payload.rejectReason = 'Rejected by Admin';
      }

      const body = JSON.stringify(jsonToFirestore(payload));
      const url = FIRESTORE_CONFIG.baseRestUrl + '/recharges/' + docId + '?updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt&key=' + FIRESTORE_CONFIG.apiKey;
      await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: body
      });
    } catch(e) {
      console.warn('[CloudSync updateRechargeStatus error]', e);
    }
  },

  updateWithdrawalStatus: async (identifier, newStatus) => {
    if (!identifier || typeof window === 'undefined' || !window.fetch) return;
    try {
      const withdrawals = DB.getWithdrawals();
      const match = withdrawals.find(w => w.id === identifier || w.docId === identifier);
      const targetDocId = (match && match.docId) ? match.docId : identifier;
      const docId = encodeURIComponent(String(targetDocId).trim());

      const payload = {
        status: newStatus === 'Completed' ? 'Completed' : newStatus,
        updatedAt: new Date().toISOString()
      };
      if (newStatus === 'Completed' || newStatus === 'Complete') {
        payload.approvedAt = new Date().toISOString();
        payload.payoutStatus = 'PAID';
      } else if (newStatus === 'Rejected') {
        payload.rejectedAt = new Date().toISOString();
        payload.rejectReason = 'Rejected by Admin';
      }

      const body = JSON.stringify(jsonToFirestore(payload));
      const url = FIRESTORE_CONFIG.baseRestUrl + '/withdrawals/' + docId + '?updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt&key=' + FIRESTORE_CONFIG.apiKey;
      await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: body
      });
    } catch(e) {
      console.warn('[CloudSync updateWithdrawalStatus error]', e);
    }
  },

  startSyncInterval: () => {
    if (typeof window === 'undefined') return;
    // LiveSync handles real-time cross-device sync.
    // Poll LiveSync catchup every 60 seconds as a gentle fallback
    setInterval(() => {
      if (typeof LiveSync !== 'undefined' && LiveSync.catchup) {
        LiveSync.catchup();
      }
    }, 60000);
    window.addEventListener('focus', () => {
      if (typeof LiveSync !== 'undefined' && LiveSync.catchup) {
        LiveSync.catchup();
      }
    });
  }
};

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
    try {
      if (typeof CloudSync !== 'undefined' && CloudSync.pushUser) {
        if (typeof currentUser !== 'undefined' && currentUser && currentUser.phone && users[currentUser.phone]) {
          CloudSync.pushUser(users[currentUser.phone]);
        }
      }
    } catch(e) {}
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
    calcEl.innerText = `💵 Conversion: ₹${val.toFixed(0)} = ${grossUsdt} USDT | Net Receive (after 20% tax): ₹${netInr.toFixed(2)} = ${netUsdt} USDT (1 USDT = ₹100)`;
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

// Helper: Clean referral code string (extracts invite parameter if full URL passed)
function cleanReferralCode(input) {
  if (!input) return '';
  let str = String(input).trim();
  try {
    if (str.includes('http://') || str.includes('https://') || str.includes('?')) {
      const match = str.match(/[?&](invite|ref|code|r)=([^&#]+)/i);
      if (match && match[2]) {
        return decodeURIComponent(match[2]).trim();
      }
    }
  } catch(e) {}
  return str;
}

// Helper: Extract referral code from URL (handles ?invite=, ?ref=, ?code=, ?r= in query or hash or full href)
function getInviteFromUrl() {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    let invite = searchParams.get('invite') || searchParams.get('ref') || searchParams.get('code') || searchParams.get('r');
    if (invite) return cleanReferralCode(invite);

    if (window.location.hash && window.location.hash.includes('?')) {
      const hashSearch = window.location.hash.split('?')[1];
      const hashParams = new URLSearchParams(hashSearch);
      invite = hashParams.get('invite') || hashParams.get('ref') || hashParams.get('code') || hashParams.get('r');
      if (invite) return cleanReferralCode(invite);
    }

    const fullUrl = window.location.href;
    const match = fullUrl.match(/[?&](invite|ref|code|r)=([^&#]+)/i);
    if (match && match[2]) {
      return cleanReferralCode(decodeURIComponent(match[2]));
    }
  } catch(e) {}
  return '';
}

// Helper: Get or generate unique invitation code for a user
function getUserInviteCode(user) {
  if (!user) return '40439084';
  if (user.refId && String(user.refId).trim()) return String(user.refId).trim();
  if (user.inviteCode && String(user.inviteCode).trim()) return String(user.inviteCode).trim();
  if (user.phone === '9350825580') return '40439084';
  user.refId = String(Math.floor(10000000 + Math.random() * 90000000));
  user.inviteCode = user.refId;
  try {
    const users = DB.getUsers();
    if (users[user.phone]) {
      users[user.phone].refId = user.refId;
      users[user.phone].inviteCode = user.inviteCode;
      DB.setUsers(users);
    }
  } catch(e) {}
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

    if (inviteParam) {
      // User arrived via an invitation link (?invite=...)
      if (phone && users[phone]) {
        currentUser = users[phone];
        const myInviteCode = getUserInviteCode(currentUser);
        // If current logged-in user is NOT the owner of this invite code
        if (myInviteCode !== inviteParam && currentUser.phone !== inviteParam) {
          showMainApp();
          setTimeout(() => {
            const wantNew = confirm(`You opened an invitation link (Invite Code: ${inviteParam}).\n\nDo you want to register a NEW account under this invite link?\n\n• Click OK to Register New Account\n• Click Cancel to stay logged in as ${currentUser.phone}`);
            if (wantNew) {
              DB.setActivePhone('');
              currentUser = null;
              showAuthPage();
              showRegisterBox();
            }
          }, 350);
        } else {
          showMainApp();
        }
      } else {
        // Not logged in -> Directly show Register form with invite code prefilled
        showAuthPage();
        showRegisterBox();
      }
    } else if (phone && users[phone]) {
      currentUser = users[phone];
      getUserInviteCode(currentUser);
      showMainApp();
    } else {
      showAuthPage();
    }

    // Start background Firestore cross-device sync
    if (typeof CloudSync !== 'undefined') {
      CloudSync.pullUsers(() => {
        if (currentUser) {
          const activeTab = document.querySelector('.tab-content.active');
          if (activeTab && activeTab.id === 'tab-team') renderTeamTab();
          if (activeTab && activeTab.id === 'tab-mine') renderMineTab();
        }
      });
      CloudSync.startSyncInterval();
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
  
  // Primary Admin Account (Username: Rahul, Password: Rahul@2026)
  if (!users['Rahul']) {
    users['Rahul'] = {
      phone: 'Rahul',
      password: 'Rahul@2026',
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
  } else {
    users['Rahul'].password = 'Rahul@2026';
    users['Rahul'].isAdmin = true;
  }

  if (!users['admin']) {
    users['admin'] = {
      phone: 'admin',
      password: 'Rahul@2026',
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
  } else {
    users['admin'].password = 'Rahul@2026';
    users['admin'].isAdmin = true;
  }

  if (!users['9350825580']) {
    users['9350825580'] = {
      phone: '9350825580',
      password: 'Rahul123',
      paymentPassword: 'Rahul123',
      balance: 6868,
      availableCapital: 6868,
      totalIncome: 8510,
      todayIncome: 0,
      lastQuantifyDate: '',
      lastSalaryDate: '',
      totalRecharged: 0,
      totalDeposit: 0,
      commissions: 4220,
      referralCommissions: 4290,
      totalWithdrawal: 9375,
      vipLevel: 1,
      rawVipLevel: 'VIP 1',
      uid: '40439084',
      refId: '40439084',
      inviteCode: '40439084',
      referredBy: null,
      invitedBy: null,
      bankCard: null,
      isAdmin: true
    };
  } else {
    users['9350825580'].refId = '40439084';
    users['9350825580'].inviteCode = '40439084';
    users['9350825580'].isAdmin = true;
    if (!users['9350825580'].password) users['9350825580'].password = 'Rahul123';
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
  try {
    if (typeof CloudSync !== 'undefined' && CloudSync.pushUser) {
      CloudSync.pushUser(user);
    }
  } catch(e) {}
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

// Helper: Check if a user is recharged (via balance, totalRecharged, or approved DB recharge)
function isUserRecharged(u) {
  if (!u) return false;
  const totDep = Number(u.totalDeposit !== undefined ? u.totalDeposit : (u.totalRecharged || 0));
  const bal = Number(u.availableCapital !== undefined ? u.availableCapital : (u.balance || 0));
  if (totDep > 0 || bal > 0) return true;
  try {
    const recharges = DB.getRecharges();
    return recharges.some(r => (r.phone === u.phone || r.userPhone === u.phone) && (r.status === 'Complete' || r.status === 'Completed' || r.status === 'Approved'));
  } catch(e) {
    return false;
  }
}

// Helper: Check if a user was referred by targetUser (by phone, inviteCode, or uid)
function isReferredBy(user, targetUser) {
  if (!user || !targetUser) return false;
  const rawRef = String(user.invitedBy || user.referredBy || '').trim();
  if (!rawRef) return false;
  const ref = cleanReferralCode(rawRef).toLowerCase();
  if (!ref) return false;

  const targetPhone = String(targetUser.phone || '').trim().toLowerCase();
  const targetInvite = String(getUserInviteCode(targetUser) || '').trim().toLowerCase();
  const targetRefId = String(targetUser.refId || '').trim().toLowerCase();
  const targetUid = String(targetUser.uid || '').trim().toLowerCase();

  if (targetInvite && ref === targetInvite) return true;
  if (targetRefId && ref === targetRefId) return true;
  if (targetUid && ref === targetUid) return true;
  if (targetPhone && ref === targetPhone) return true;
  if (rawRef.toLowerCase() === targetPhone) return true;

  // Normalized phone comparison (last 10 digits)
  const normRef = ref.replace(/\D/g, '').slice(-10);
  const normPhone = targetPhone.replace(/\D/g, '').slice(-10);
  if (normRef && normPhone && normRef.length >= 8 && normRef === normPhone) return true;

  return false;
}

// Helper: Calculate L1, L2, L3 team members for any user
function getTeamForUser(targetUser, allUsers) {
  if (!targetUser || !allUsers) return { l1: [], l2: [], l3: [] };

  const teamL1 = [];
  const teamL2 = [];
  const teamL3 = [];

  for (let p in allUsers) {
    const u1 = allUsers[p];
    if (u1.phone === targetUser.phone) continue;
    if (isReferredBy(u1, targetUser)) {
      teamL1.push(u1);
    }
  }

  teamL1.forEach(l1User => {
    for (let p2 in allUsers) {
      const u2 = allUsers[p2];
      if (u2.phone === l1User.phone || u2.phone === targetUser.phone) continue;
      if (isReferredBy(u2, l1User)) {
        if (!teamL2.some(x => x.phone === u2.phone)) {
          teamL2.push(u2);
        }
      }
    }
  });

  teamL2.forEach(l2User => {
    for (let p3 in allUsers) {
      const u3 = allUsers[p3];
      if (u3.phone === l2User.phone || u3.phone === targetUser.phone) continue;
      if (isReferredBy(u3, l2User)) {
        if (!teamL3.some(x => x.phone === u3.phone)) {
          teamL3.push(u3);
        }
      }
    }
  });

  return { l1: teamL1, l2: teamL2, l3: teamL3 };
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
  inviteCode = cleanReferralCode(inviteCode);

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
    // Try normalized phone comparison (last 10 digits) if cleanCode looks like a phone number
    if (!referrerPhone && cleanCode.replace(/\D/g, '').length >= 8) {
      const normClean = cleanCode.replace(/\D/g, '').slice(-10);
      for (let p in users) {
        const u = users[p];
        const uPhoneNorm = String(u.phone || p).replace(/\D/g, '').slice(-10);
        if (uPhoneNorm && uPhoneNorm.length >= 8 && uPhoneNorm === normClean) {
          referrerPhone = u.phone || p;
          break;
        }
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
    paymentPassword: password,
    balance: 0,
    availableCapital: 0,
    totalIncome: 0,
    todayIncome: 0,
    lastQuantifyDate: '',
    lastSalaryDate: '',
    totalRecharged: 0,
    totalDeposit: 0,
    totalWithdrawal: 0,
    commissions: 0,
    referralCommissions: 0,
    vipLevel: 0,
    uid: uid,
    refId: myInviteCode,
    inviteCode: myInviteCode,
    referredBy: referrerPhone,
    invitedBy: referrerPhone,
    registeredAt: new Date().toISOString(),
    bankCard: null,
    isAdmin: false
  };

  users[phone] = newUser;
  DB.setUsers(users);
  DB.setActivePhone(phone);
  currentUser = newUser;

  try {
    if (typeof LiveSync !== 'undefined' && LiveSync.broadcast) {
      LiveSync.broadcast({ type: 'USER_REGISTERED', user: newUser });
    }
  } catch(e) {}

  try {
    if (typeof CloudSync !== 'undefined' && CloudSync.pushUser) {
      CloudSync.pushUser(newUser);
    }
  } catch(e) {}

  const inviterDisplay = referrerPhone ? referrerPhone : (inviteCode || 'Direct');
  alert(`🎉 REGISTRATION SUCCESSFUL!\n\n📱 Registered Account: ${phone}\n🔗 Inviter / Sponsor: ${inviterDisplay}\n\n⚠️ IMPORTANT NOTE:\nYou are now inside your NEW account (${phone}).\n\n• The Team tab below shows users invited by YOU.\n• To view this new user listed under your Inviter's team, please logout and login to your Inviter's account (${inviterDisplay})!`);
  showMainApp();
}

// Auth Logic: Login
function handleLogin(e) {
  e.preventDefault();
  const phoneInput = document.getElementById('login-phone').value.trim();
  const password = document.getElementById('login-password').value;

  const users = DB.getUsers();
  let userKey = phoneInput;

  // Case-insensitive user lookup
  if (!users[userKey]) {
    const foundKey = Object.keys(users).find(k => k.toLowerCase() === phoneInput.toLowerCase());
    if (foundKey) userKey = foundKey;
  }

  if (!users[userKey] || users[userKey].password !== password) {
    alert('Invalid phone number or password!');
    return;
  }

  DB.setActivePhone(userKey);
  currentUser = users[userKey];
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
  if (users[currentUser.phone]) {
    currentUser = users[currentUser.phone];
  }
  const teamL1 = [];
  const teamL2 = [];
  const teamL3 = [];

  // L1: users directly referred by currentUser (by phone, inviteCode, or uid)
  for (let p in users) {
    const u1 = users[p];
    if (!u1 || !u1.phone) continue;
    const u1Norm = String(u1.phone).replace(/\D/g, '').slice(-10);
    const currNorm = String(currentUser.phone).replace(/\D/g, '').slice(-10);
    if (u1Norm && currNorm && u1Norm === currNorm) continue;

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
  const l1Recharged = teamL1.filter(u => isUserRecharged(u)).length;
  const l2Recharged = teamL2.filter(u => isUserRecharged(u)).length;
  const l3Recharged = teamL3.filter(u => isUserRecharged(u)).length;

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

  const teamMyPhoneEl = document.getElementById('team-my-phone');
  const teamMySponsorEl = document.getElementById('team-my-sponsor');
  if (teamMyPhoneEl) {
    teamMyPhoneEl.innerText = currentUser.phone || '--';
  }
  if (teamMySponsorEl) {
    teamMySponsorEl.innerText = currentUser.referredBy ? currentUser.referredBy : 'Direct (Platform)';
  }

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
    const isRecharged = isUserRecharged(m);
    const rechAmt = Number(m.totalDeposit !== undefined ? m.totalDeposit : (m.totalRecharged || 0));
    const rechargeColor = isRecharged ? '#10b981' : '#0b1a30';
    const statusBadge = isRecharged
      ? `<span style="display:inline-block; font-size:10px; font-weight:800; color:#10b981; background:rgba(16,185,129,0.12); border:1px solid #10b981; padding:2px 6px; border-radius:4px; margin-top:2px;">✓ Recharged</span>`
      : `<span style="display:inline-block; font-size:10px; font-weight:700; color:#64748b; background:rgba(100,116,139,0.12); border:1px solid #cbd5e1; padding:2px 6px; border-radius:4px; margin-top:2px;">Registered (₹0)</span>`;

    const regDateStr = m.registeredAt ? (m.registeredAt.includes('T') ? m.registeredAt.split('T')[0] : m.registeredAt) : getTodayDateStr();

    tbody.innerHTML += `
      <tr>
        <td class="team-table-date" style="font-size:12px; color:#64748b !important; font-weight:600; padding:10px 8px;">${regDateStr}</td>
        <td style="padding:10px 8px;">
          <div class="team-table-phone" style="font-weight:900; font-size:14px; color:#0b1a30 !important; letter-spacing:0.5px;">${m.phone}</div>
          <div class="team-table-uid" style="font-size:11px; color:#475569 !important; font-weight:700;">UID: ${m.uid || m.refId || 'Member'}</div>
        </td>
        <td style="text-align:right; padding:10px 8px;">
          <div style="color:${rechargeColor} !important; font-weight:900; font-size:13px;">₹${rechAmt.toFixed(2)}</div>
          ${statusBadge}
        </td>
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
  const mineInviterEl = document.getElementById('mine-user-inviter');
  if (mineInviterEl) {
    mineInviterEl.innerText = currentUser.referredBy ? `Invited By: ${currentUser.referredBy}` : `Direct Member`;
  }

  document.getElementById('mine-total-bal').innerText = `${(currentUser.balance || 0).toFixed(2)} Rs`;
  document.getElementById('mine-today-inc').innerText = `${(currentUser.todayIncome || 0).toFixed(2)} Rs`;
  document.getElementById('mine-total-inc').innerText = `${(currentUser.totalIncome || 0).toFixed(2)} Rs`;

  const adminItem = document.getElementById('mine-admin-item');
  if (adminItem) {
    adminItem.style.display = (currentUser.isAdmin || currentUser.phone === 'admin' || currentUser.phone === 'Rahul' || currentUser.phone.toLowerCase() === 'rahul') ? 'flex' : 'none';
  }
}

/* ================= MODALS & ACTIONS ================= */

let currentWithdrawChannel = 'BANK';

function switchWithdrawChannel(channel) {
  currentWithdrawChannel = channel;
  const btnUsdt = document.getElementById('btn-withdraw-chan-usdt');
  const btnBank = document.getElementById('btn-withdraw-chan-bank');
  const boxUsdt = document.getElementById('withdraw-usdt-box');
  const boxBank = document.getElementById('withdraw-bank-box');
  const inputEl = document.getElementById('withdraw-amount-input');
  const labelEl = document.getElementById('withdraw-amount-label');
  const badgeEl = document.getElementById('withdraw-rate-badge');
  const rule1El = document.getElementById('withdraw-guideline-rule-1');

  if (btnUsdt) btnUsdt.classList.toggle('active', channel === 'USDT');
  if (btnBank) btnBank.classList.toggle('active', channel === 'BANK');

  if (boxUsdt) boxUsdt.style.display = (channel === 'USDT') ? 'block' : 'none';
  if (boxBank) boxBank.style.display = (channel === 'BANK') ? 'block' : 'none';

  if (channel === 'USDT') {
    if (labelEl) labelEl.innerText = 'Withdrawal Amount (Rs / USDT)';
    if (badgeEl) {
      badgeEl.style.display = 'inline-block';
      badgeEl.innerText = '1 USDT = ₹100';
    }
    if (inputEl) {
      inputEl.placeholder = 'Minimum $10 USDT (₹1,000)';
      inputEl.min = '1000';
    }
    if (rule1El) rule1El.innerHTML = '1. Minimum withdrawal amount is <b>Rs 1,000</b> ($10.00 USDT at $1 = ₹100 exchange rate).';
  } else {
    if (labelEl) labelEl.innerText = 'Withdrawal Amount (Rs)';
    if (badgeEl) badgeEl.style.display = 'none';
    if (inputEl) {
      inputEl.placeholder = 'Minimum ₹300';
      inputEl.min = '300';
    }
    if (rule1El) rule1El.innerHTML = '1. Minimum withdrawal amount is <b>Rs 300</b>.';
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

function copyPlatformUpiId() {
  const upiEl = document.getElementById('recharge-active-upi-id');
  const upi = upiEl ? upiEl.innerText.trim() : 'arvtrade@fam';
  if (navigator.clipboard) {
    navigator.clipboard.writeText(upi).then(() => {
      showToast('Platform UPI ID (' + upi + ') copied to clipboard! ✓');
    }).catch(() => {
      showToast('UPI: ' + upi);
    });
  } else {
    showToast('UPI: ' + upi);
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

    const newRecharge = {
      id: orderNo,
      rechargeId: orderNo,
      phone: currentUser ? currentUser.phone : 'Guest',
      userPhone: currentUser ? currentUser.phone : 'Guest',
      amount: amount,
      channel: channelName,
      method: channelName,
      gatewayOrderNo: orderNo,
      cashierUrl: '',
      utr: txHash,
      status: 'Pending',
      date: new Date().toLocaleDateString('en-GB'),
      time: new Date().toLocaleTimeString()
    };

    const recharges = DB.getRecharges();
    recharges.unshift(newRecharge);
    DB.setRecharges(recharges);

    if (typeof LiveSync !== 'undefined' && LiveSync.broadcast) {
      LiveSync.broadcast({
        type: 'RECHARGE_NEW',
        recharge: newRecharge
      });
    }

    if (typeof CloudSync !== 'undefined' && CloudSync.pushRecharge) {
      await CloudSync.pushRecharge(newRecharge);
    }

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
  let upiUtr = upiUtrInput ? upiUtrInput.value.trim() : '';

  // If user hasn't entered a UTR, auto-generate reference ID instead of blocking with confirm dialog
  if (!upiUtr || upiUtr.length < 6) {
    upiUtr = 'UPI-' + Date.now().toString().slice(-8);
  }

  const orderNo = 'UPI-' + Date.now().toString().slice(-8);
  const newRecharge = {
    id: orderNo,
    rechargeId: orderNo,
    phone: currentUser ? currentUser.phone : 'Guest',
    userPhone: currentUser ? currentUser.phone : 'Guest',
    amount: amount,
    channel: 'SilkPay-UPI',
    method: 'SilkPay-UPI',
    gatewayOrderNo: orderNo,
    cashierUrl: '',
    utr: upiUtr,
    status: 'Pending',
    date: new Date().toLocaleDateString('en-GB'),
    time: new Date().toLocaleTimeString()
  };

  const recharges = DB.getRecharges();
  recharges.unshift(newRecharge);
  DB.setRecharges(recharges);

  // Broadcast to LiveSync immediately
  if (typeof LiveSync !== 'undefined' && LiveSync.broadcast) {
    LiveSync.broadcast({
      type: 'RECHARGE_NEW',
      recharge: newRecharge
    });
  }

  if (typeof CloudSync !== 'undefined' && CloudSync.pushRecharge) {
    await CloudSync.pushRecharge(newRecharge);
  }

  if (currentUser) {
    addTransaction(currentUser.phone, 'SilkPay-UPI Recharge (Pending)', amount, 'CREDIT');
  }

  showToast(`UPI Deposit request of ₹${amount} submitted! Pending admin approval.`);
  if (upiUtrInput) upiUtrInput.value = '';
  closeModal('modal-recharge');
  renderWalletTab();
}

function handleWithdrawalSubmit(e) {
  e.preventDefault();

  const amount = parseFloat(document.getElementById('withdraw-amount-input').value);
  const confirmPassword = document.getElementById('withdraw-password-input').value;

  if (confirmPassword !== currentUser.password) {
    alert('Incorrect login password!');
    return;
  }

  if (currentWithdrawChannel === 'USDT') {
    if (!amount || amount < 1000) {
      alert('Minimum withdrawal amount for USDT is $10 USDT (₹1,000)!');
      return;
    }
  } else {
    if (!amount || amount < 300) {
      alert('Minimum bank withdrawal amount is ₹300!');
      return;
    }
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
      userPhone: currentUser.phone,
      channel: 'USDT (BEP20)',
      network: 'BEP20 (USDT)',
      usdtAddress: bep20Address,
      amount: amount,
      tax: tax,
      taxDeduction: tax,
      netAmount: netAmount,
      netReceived: netAmount,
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
      userPhone: currentUser.phone,
      channel: 'Bank Transfer',
      bankCard: currentUser.bankCard,
      bankDetails: {
        accountHolder: currentUser.bankCard.name || '',
        accountNumber: currentUser.bankCard.bankAcc || '',
        ifscCode: currentUser.bankCard.ifsc || '',
        bankName: 'Bank'
      },
      amount: amount,
      tax: tax,
      taxDeduction: tax,
      netAmount: netAmount,
      netReceived: netAmount,
      status: 'Pending',
      date: new Date().toLocaleString()
    };
  }

  const grossUsdt = (amount / USDT_RATE).toFixed(2);
  const taxUsdt = (tax / USDT_RATE).toFixed(2);
  const netUsdt = (netAmount / USDT_RATE).toFixed(2);

  currentUser.balance -= amount;
  currentUser.availableCapital = currentUser.balance;
  saveUser(currentUser);
  if (typeof CloudSync !== 'undefined' && CloudSync.pushUser) {
    CloudSync.pushUser(currentUser);
  }

  const withdrawals = DB.getWithdrawals();
  withdrawals.unshift(wReq);
  DB.setWithdrawals(withdrawals);

  // Instant Cross-Device Broadcast to Admin Console via LiveSync
  if (typeof LiveSync !== 'undefined' && LiveSync.broadcast) {
    LiveSync.broadcast({
      type: 'WITHDRAWAL_NEW',
      withdrawal: wReq
    });
  }

  if (typeof CloudSync !== 'undefined' && CloudSync.pushWithdrawal) {
    CloudSync.pushWithdrawal(wReq);
  }

  addTransaction(currentUser.phone, `Withdrawal Request (${channelName})`, -amount, 'DEBIT');

  const successMsg = currentWithdrawChannel === 'USDT'
    ? `Withdrawal request submitted successfully!\n\nChannel: ${channelName}\nNet Amount: ₹${netAmount.toFixed(2)} ($${netUsdt} USDT at $1 = ₹100)\nStatus: Pending Admin Approval`
    : `Withdrawal request submitted successfully!\n\nChannel: ${channelName}\nNet Amount: ₹${netAmount.toFixed(2)}\nStatus: Pending Admin Approval`;

  alert(successMsg);
  closeModal('modal-withdrawal');
  renderWalletTab();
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

/* ================= ADMIN PANEL LOGIC (SIR EXECUTIVE CONSOLE) ================= */

let currentAdminTab = 'withdrawals';
let currentWithdrawalSubFilter = 'pending';
let currentRechargeSubFilter = 'all';

function switchAdminTab(tab) {
  currentAdminTab = tab;
  
  // Style tab buttons
  document.querySelectorAll('.sir-tab-btn').forEach(btn => {
    btn.style.background = '#0d1829';
    btn.style.color = '#94a3b8';
    btn.classList.remove('active');
  });
  
  const activeBtn = document.getElementById(`admin-tab-${tab}`);
  if (activeBtn) {
    activeBtn.style.background = '#00f2fe';
    activeBtn.style.color = '#060d19';
    activeBtn.classList.add('active');
  }

  // Toggle sections
  document.querySelectorAll('.sir-tab-sec').forEach(sec => {
    sec.style.display = 'none';
  });
  
  const activeSec = document.getElementById(`sir-sec-${tab}`);
  if (activeSec) {
    activeSec.style.display = 'block';
  }

  // Render contents for tab
  if (tab === 'withdrawals') {
    filterAdminWithdrawals(currentWithdrawalSubFilter);
  } else if (tab === 'users') {
    renderAdminUsers();
  } else if (tab === 'referrals') {
    renderAdminReferrals();
  } else if (tab === 'recharges') {
    filterAdminRecharges(currentRechargeSubFilter);
  } else if (tab === 'txs') {
    renderAdminTransactions();
  } else if (tab === 'sysconfig') {
    loadAdminSysConfig();
  }
}

function openAdminPanel() {
  const refreshAdminUi = () => {
    const users = DB.getUsers();
    const recharges = DB.getRecharges();
    const withdrawals = DB.getWithdrawals();

    const userKeys = Object.keys(users);
    const pendingPayouts = withdrawals.filter(w => w.status === 'Pending' || w.status === 'Pending Approval' || w.status === 'Bank processing' || w.status === 'Processing');
    const pendingRecharges = recharges.filter(r => r.status === 'Pending');

    let totalVault = 0;
    userKeys.forEach(k => {
      const uBal = Number(users[k].availableCapital !== undefined ? users[k].availableCapital : (users[k].balance || 0));
      totalVault += uBal;
    });

    let totalRechargedSum = 0;
    recharges.filter(r => r.status === 'Complete' || r.status === 'Completed').forEach(r => {
      totalRechargedSum += (parseFloat(r.amount) || 0);
    });

    // Header Sync Time
    const syncTimeEl = document.getElementById('admin-sync-time');
    if (syncTimeEl) syncTimeEl.innerText = new Date().toLocaleTimeString();

    // Top Stat Cards
    const elPayouts = document.getElementById('admin-card-payouts');
    const elUsers = document.getElementById('admin-card-users');
    const elVault = document.getElementById('admin-card-vault');
    const elRecharged = document.getElementById('admin-card-recharged');

    if (elPayouts) elPayouts.innerText = pendingPayouts.length;
    if (elUsers) elUsers.innerText = userKeys.length;
    if (elVault) elVault.innerText = `₹${totalVault.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    if (elRecharged) elRecharged.innerText = `₹${totalRechargedSum.toLocaleString('en-IN')}`;

    // Tab Count Badges
    const cntWith = document.getElementById('sir-cnt-withdrawals');
    const cntUsers = document.getElementById('sir-cnt-users');
    const cntRef = document.getElementById('sir-cnt-referrals');
    const cntRec = document.getElementById('sir-cnt-recharges');

    if (cntWith) cntWith.innerText = pendingPayouts.length;
    if (cntUsers) cntUsers.innerText = userKeys.length;
    if (cntRef) cntRef.innerText = userKeys.filter(k => users[k].referredBy || users[k].invitedBy).length;
    if (cntRec) cntRec.innerText = pendingRecharges.length > 0 ? `${pendingRecharges.length} New` : recharges.length;

    // Refresh current visible section
    if (document.getElementById('sir-sec-withdrawals')?.style.display === 'block') {
      filterAdminWithdrawals(currentWithdrawalSubFilter || 'pending');
    } else if (document.getElementById('sir-sec-recharges')?.style.display === 'block') {
      filterAdminRecharges(currentRechargeSubFilter || 'pending');
    } else if (document.getElementById('sir-sec-users')?.style.display === 'block') {
      renderAdminUsers();
    }
  };

  refreshAdminUi();

  if (typeof CloudSync !== 'undefined') {
    if (CloudSync.pullUsers) CloudSync.pullUsers(refreshAdminUi);
    if (CloudSync.pullRecharges) CloudSync.pullRecharges(refreshAdminUi);
    if (CloudSync.pullWithdrawals) CloudSync.pullWithdrawals(refreshAdminUi);
  }

  switchAdminTab(currentAdminTab || 'withdrawals');
  openModal('modal-admin');
}

function filterAdminWithdrawals(subFilter) {
  currentWithdrawalSubFilter = subFilter;

  const filters = ['pending', 'completed', 'rejected', 'all'];
  filters.forEach(f => {
    const btn = document.getElementById(`btn-wsub-${f}`);
    if (btn) {
      if (f === subFilter) {
        btn.style.background = '#00f2fe';
        btn.style.color = '#060d19';
        btn.style.fontWeight = '900';
      } else {
        btn.style.background = '#0d1829';
        btn.style.color = '#94a3b8';
        btn.style.fontWeight = '700';
      }
    }
  });

  const withdrawals = DB.getWithdrawals();
  
  const pendingCount = withdrawals.filter(w => w.status === 'Pending' || w.status === 'Pending Approval' || w.status === 'Bank processing' || w.status === 'Processing').length;
  const completedCount = withdrawals.filter(w => w.status === 'Complete' || w.status === 'Completed' || w.status === 'Approved').length;
  
  const cntPendingEl = document.getElementById('cnt-wsub-pending');
  const cntCompletedEl = document.getElementById('cnt-wsub-completed');
  const cntAllEl = document.getElementById('cnt-wsub-all');

  if (cntPendingEl) cntPendingEl.innerText = pendingCount;
  if (cntCompletedEl) cntCompletedEl.innerText = completedCount;
  if (cntAllEl) cntAllEl.innerText = withdrawals.length;

  let filtered = withdrawals;
  if (subFilter === 'pending') {
    filtered = withdrawals.filter(w => w.status === 'Pending' || w.status === 'Pending Approval' || w.status === 'Bank processing' || w.status === 'Processing');
  } else if (subFilter === 'completed') {
    filtered = withdrawals.filter(w => w.status === 'Complete' || w.status === 'Completed' || w.status === 'Approved');
  } else if (subFilter === 'rejected') {
    filtered = withdrawals.filter(w => w.status === 'Rejected');
  }

  const showingEl = document.getElementById('sir-w-showing-text');
  if (showingEl) showingEl.innerText = `Showing ${filtered.length} request(s)`;

  renderAdminWithdrawalsCards(filtered);
}

function renderAdminWithdrawalsCards(list) {
  const container = document.getElementById('sir-withdrawals-cards-container');
  if (!container) return;
  container.innerHTML = '';

  if (!list || list.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:40px; color:#64748b; font-weight:700;">No withdrawal requests found for this filter.</div>`;
    return;
  }

  list.forEach(w => {
    const isPending = w.status === 'Pending' || w.status === 'Pending Approval' || w.status === 'Bank processing' || w.status === 'Processing';
    const isCompleted = w.status === 'Complete' || w.status === 'Completed' || w.status === 'Approved';
    
    let badgeBg = '#f59e0b';
    let badgeText = w.status || 'Pending Approval';
    if (isCompleted) {
      badgeBg = '#10b981';
      badgeText = 'Completed';
    } else if (w.status === 'Rejected') {
      badgeBg = '#ef4444';
      badgeText = 'Rejected';
    }

    const isBank = w.channel === 'Bank Transfer' || w.bank || !w.address;
    const grossAmt = parseFloat(w.amount) || 0;
    const taxAmt = parseFloat(w.tax) || (grossAmt * 0.20);
    const netAmt = parseFloat(w.netAmount) || (grossAmt - taxAmt);

    let detailsHtml = '';
    if (isBank && w.bank) {
      detailsHtml = `
        <div style="background:#060d19; border:1px solid #1e293b; border-radius:8px; padding:10px; margin-top:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div style="font-size:12px; color:#e2e8f0;">
            <span style="color:#94a3b8;">Holder:</span> <b style="color:#ffffff;">${w.bank.name || 'N/A'}</b> &nbsp;|&nbsp; 
            <span style="color:#94a3b8;">Bank:</span> <b style="color:#38bdf8;">${w.bank.bankName || 'Bank'}</b> &nbsp;|&nbsp; 
            <span style="color:#94a3b8;">A/C:</span> <b style="color:#38bdf8; font-family:monospace;">${w.bank.bankAcc || 'N/A'}</b>
            <button onclick="copyToClipboard('${w.bank.bankAcc}')" style="background:none; border:none; color:#38bdf8; cursor:pointer; margin-left:4px;"><i class="fa-regular fa-copy"></i></button> &nbsp;|&nbsp; 
            <span style="color:#94a3b8;">IFSC:</span> <b style="color:#f5a623; font-family:monospace;">${w.bank.ifsc || 'N/A'}</b>
            <button onclick="copyToClipboard('${w.bank.ifsc}')" style="background:none; border:none; color:#f5a623; cursor:pointer; margin-left:4px;"><i class="fa-regular fa-copy"></i></button>
          </div>
          <div style="font-size:11px; color:#64748b;">${w.date || ''}</div>
        </div>
      `;
    } else {
      const addr = w.address || w.bep20Address || 'N/A';
      detailsHtml = `
        <div style="background:#060d19; border:1px solid #1e293b; border-radius:8px; padding:10px; margin-top:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div style="font-size:12px; color:#e2e8f0;">
            <span style="color:#94a3b8;">Network:</span> <b style="color:#10b981;">USDT (BEP20)</b> &nbsp;|&nbsp; 
            <span style="color:#94a3b8;">Address:</span> <b style="color:#38bdf8; font-family:monospace;">${addr}</b>
            <button onclick="copyToClipboard('${addr}')" style="background:none; border:none; color:#38bdf8; cursor:pointer; margin-left:4px;"><i class="fa-regular fa-copy"></i></button>
          </div>
          <div style="font-size:11px; color:#64748b;">${w.date || ''}</div>
        </div>
      `;
    }

    container.innerHTML += `
      <div style="background:#0d1829; border:1px solid #1e293b; border-radius:12px; padding:14px; margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div style="display:flex; align-items:center; gap:10px;">
            <b style="font-size:15px; color:#ffffff; letter-spacing:0.5px;">${w.phone}</b>
            <span style="background:${badgeBg}; color:#060d19; font-size:10px; font-weight:900; padding:2px 8px; border-radius:10px; text-transform:uppercase;">${badgeText}</span>
            <span style="font-size:12px; color:#64748b; font-family:monospace;">Ref: ${w.id || ''}</span>
          </div>

          <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap;">
            <div style="text-align:right;">
              <div style="font-size:11px; color:#94a3b8;">Gross: ₹${grossAmt.toFixed(2)} (Tax: -₹${taxAmt.toFixed(2)})</div>
              <div style="font-size:18px; font-weight:900; color:#00f2fe;">Net: ₹${netAmt.toFixed(2)} <span style="font-size:12px; color:#a7f3d0;">($${(netAmt / USDT_RATE).toFixed(2)} USDT)</span></div>
            </div>

            ${isPending ? `
              <div style="display:flex; gap:8px;">
                <button onclick="adminAutoPayout('${w.id}')" style="background:#00f2fe; color:#060d19; border:none; padding:8px 14px; border-radius:8px; font-weight:900; font-size:12px; cursor:pointer; display:flex; align-items:center; gap:6px;">
                  <i class="fa-solid fa-bolt"></i> Auto-Payout
                </button>
                <button onclick="adminRejectWithdrawal('${w.id}')" style="background:transparent; border:1px solid #ef4444; color:#ef4444; padding:8px 14px; border-radius:8px; font-weight:800; font-size:12px; cursor:pointer; display:flex; align-items:center; gap:6px;">
                  <i class="fa-solid fa-xmark"></i> Reject & Refund
                </button>
              </div>
            ` : ''}
          </div>
        </div>
        ${detailsHtml}
      </div>
    `;
  });
}

function adminAutoPayout(wId) {
  const withdrawals = DB.getWithdrawals();
  const w = withdrawals.find(item => item.id === wId || item.docId === wId);
  if (!w || w.status === 'Completed' || w.status === 'Complete') return;

  w.status = 'Completed';
  DB.setWithdrawals(withdrawals);

  if (typeof CloudSync !== 'undefined' && CloudSync.updateWithdrawalStatus) {
    CloudSync.updateWithdrawalStatus(w.docId || w.id, 'Completed');
  }

  const users = DB.getUsers();
  if (users[w.phone]) {
    users[w.phone].totalWithdrawal = (users[w.phone].totalWithdrawal || 0) + w.amount;
    DB.setUsers(users);
    if (typeof CloudSync !== 'undefined' && CloudSync.pushUser) {
      CloudSync.pushUser(users[w.phone]);
    }
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.phone === w.phone) {
      currentUser = Object.assign(currentUser, users[w.phone]);
      DB.saveUser(currentUser);
    }
  }

  addTransaction(w.phone, 'Withdrawal Approved & Paid', -w.amount, 'DEBIT');

  // Broadcast to LiveSync immediately across all devices
  if (typeof LiveSync !== 'undefined' && LiveSync.broadcast) {
    LiveSync.broadcast({
      type: 'WITHDRAWAL_STATUS',
      withdrawalId: w.id,
      docId: w.docId,
      status: 'Completed',
      userPhone: w.phone,
      amount: w.amount
    });
  }

  showToast(`Withdrawal ₹${w.amount} approved & paid successfully! ✓`);
  openAdminPanel();
}

function adminRejectWithdrawal(wId) {
  const withdrawals = DB.getWithdrawals();
  const w = withdrawals.find(item => item.id === wId || item.docId === wId);
  if (!w || w.status === 'Rejected') return;

  w.status = 'Rejected';
  DB.setWithdrawals(withdrawals);

  if (typeof CloudSync !== 'undefined' && CloudSync.updateWithdrawalStatus) {
    CloudSync.updateWithdrawalStatus(w.docId || w.id, 'Rejected');
  }

  const users = DB.getUsers();
  if (users[w.phone]) {
    users[w.phone].balance = (users[w.phone].balance || 0) + w.amount;
    users[w.phone].availableCapital = users[w.phone].balance;
    DB.setUsers(users);
    if (typeof CloudSync !== 'undefined' && CloudSync.pushUser) {
      CloudSync.pushUser(users[w.phone]);
    }
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.phone === w.phone) {
      currentUser = Object.assign(currentUser, users[w.phone]);
      DB.saveUser(currentUser);
    }
  }

  addTransaction(w.phone, 'Withdrawal Rejected Refund', w.amount, 'CREDIT');

  // Broadcast to LiveSync immediately across all devices
  if (typeof LiveSync !== 'undefined' && LiveSync.broadcast) {
    LiveSync.broadcast({
      type: 'WITHDRAWAL_STATUS',
      withdrawalId: w.id,
      docId: w.docId,
      status: 'Rejected',
      userPhone: w.phone,
      amount: w.amount
    });
  }

  showToast('Withdrawal rejected & balance refunded to user. ✓');
  openAdminPanel();
}

function renderAdminUsers() {
  const query = (document.getElementById('sir-user-search-input')?.value || '').toLowerCase();
  const users = DB.getUsers();
  const container = document.getElementById('sir-users-cards-container');
  if (!container) return;

  container.innerHTML = '';
  const userPhones = Object.keys(users);

  let count = 0;
  userPhones.forEach(phone => {
    const u = users[phone];
    const uidStr = (u.uid || '').toString();
    const passStr = (u.password || '').toString();

    if (!query || phone.toLowerCase().includes(query) || uidStr.toLowerCase().includes(query) || passStr.toLowerCase().includes(query)) {
      count++;
      const inviteCode = getUserInviteCode(u);
      const regDate = u.regDate || '11/8/2026';

      container.innerHTML += `
        <div style="background:#0d1829; border:1px solid #1e293b; border-radius:12px; padding:12px 16px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div style="display:flex; align-items:center; gap:12px;">
            <div style="width:36px; height:36px; background:#1e293b; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:16px;">
              <i class="fa-solid fa-user"></i>
            </div>
            <div>
              <div style="display:flex; align-items:center; gap:8px;">
                <b style="font-size:15px; color:#ffffff;">${u.phone}</b>
                <span style="background:#0284c7; color:#ffffff; font-size:10px; font-weight:900; padding:1px 6px; border-radius:4px;">VIP ${u.vipLevel || 0}</span>
                <span style="font-size:11px; color:#94a3b8;">Invited: <b style="color:#38bdf8;">${u.referredBy || 'None'}</b></span>
              </div>
              <div style="font-size:11px; color:#64748b; margin-top:2px;">
                Ref ID: <span style="color:#cbd5e1; font-family:monospace;">${inviteCode}</span> &nbsp;•&nbsp; Reg: ${regDate} &nbsp;•&nbsp; Pass: <b style="color:#f5a623;">${u.password || '******'}</b>
              </div>
            </div>
          </div>

          <div style="display:flex; align-items:center; gap:20px; flex-wrap:wrap;">
            <div style="text-align:right;">
              <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Vault Balance</div>
              <div style="font-size:16px; font-weight:900; color:#10b981;">₹${(u.balance || 0).toFixed(2)}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Total Recharged</div>
              <div style="font-size:16px; font-weight:900; color:#f5a623;">₹${(u.totalRecharged || 0)}</div>
            </div>

            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button onclick="openAddFeesModal('${u.phone}')" style="background:#10b981; color:#060d19; border:none; padding:6px 12px; border-radius:6px; font-weight:900; font-size:11px; cursor:pointer; display:flex; align-items:center; gap:4px;">
                <i class="fa-solid fa-plus-circle"></i> + Add Fees
              </button>
              <button onclick="showUserBreakdown('${u.phone}')" style="background:transparent; border:1px solid #10b981; color:#10b981; padding:6px 12px; border-radius:6px; font-weight:800; font-size:11px; cursor:pointer; display:flex; align-items:center; gap:4px;">
                <i class="fa-solid fa-chart-pie"></i> Breakdown & History
              </button>
              <button onclick="openUserTeamModal('${u.phone}')" style="background:transparent; border:1px solid #f5a623; color:#f5a623; padding:6px 12px; border-radius:6px; font-weight:800; font-size:11px; cursor:pointer; display:flex; align-items:center; gap:4px;">
                <i class="fa-solid fa-users"></i> Team Info
              </button>
              <button onclick="quickAdjustBalance('${u.phone}')" style="background:transparent; border:1px solid #00f2fe; color:#00f2fe; padding:6px 12px; border-radius:6px; font-weight:800; font-size:11px; cursor:pointer; display:flex; align-items:center; gap:4px;">
                <i class="fa-solid fa-pen-to-square"></i> Manage
              </button>
            </div>
          </div>
        </div>
      `;
    }
  });

  if (count === 0) {
    container.innerHTML = `<div style="text-align:center; padding:30px; color:#64748b; font-weight:700;">No matching users found.</div>`;
  }
}

let editingUserPhone = null;

function showUserBreakdown(phone) {
  const users = DB.getUsers();
  const u = users[phone];
  if (!u) {
    alert('User not found!');
    return;
  }

  editingUserPhone = phone;

  const cardEl = document.getElementById('admin-breakdown-card');
  const txListEl = document.getElementById('admin-breakdown-tx-list');

  if (cardEl) {
    cardEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div>
          <b style="font-size:16px; color:#ffffff;">${phone}</b>
          <span style="background:#0284c7; color:#fff; font-size:10px; font-weight:900; padding:2px 6px; border-radius:4px; margin-left:6px;">VIP ${u.vipLevel || 0}</span>
          <div style="font-size:11px; color:#64748b; margin-top:4px;">
            UID: <b style="color:#38bdf8;">${u.uid || 'N/A'}</b> &nbsp;•&nbsp; 
            Invite Code: <b style="color:#f5a623;">${getUserInviteCode(u)}</b> &nbsp;•&nbsp; 
            Invited By: <b style="color:#cbd5e1;">${u.referredBy || 'Direct'}</b> &nbsp;•&nbsp; 
            Password: <b style="color:#f5a623;">${u.password || '******'}</b>
          </div>
        </div>
        <div style="display:flex; gap:16px;">
          <div style="text-align:right;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Vault Balance</div>
            <div style="font-size:16px; font-weight:900; color:#10b981;">₹${(u.balance || 0).toFixed(2)}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Total Recharged</div>
            <div style="font-size:16px; font-weight:900; color:#f5a623;">₹${(u.totalRecharged || 0)}</div>
          </div>
        </div>
      </div>
    `;
  }

  if (txListEl) {
    const txs = DB.getTransactions().filter(t => t.phone === phone);
    if (txs.length === 0) {
      txListEl.innerHTML = `<div style="text-align:center; padding:20px; color:#64748b;">No recent transactions for ${phone}.</div>`;
    } else {
      txListEl.innerHTML = '';
      txs.forEach(t => {
        const isCredit = t.amount >= 0 || (t.type && t.type.toLowerCase().includes('credit'));
        txListEl.innerHTML += `
          <div style="background:#0d1829; border:1px solid #1e293b; border-radius:8px; padding:8px 12px; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center; font-size:12px;">
            <div>
              <b style="color:#ffffff;">${t.type || 'Transaction'}</b>
              <div style="font-size:10px; color:#64748b; margin-top:2px;">${t.date}</div>
            </div>
            <div style="font-weight:900; color:${isCredit ? '#10b981' : '#ef4444'}; font-size:13px;">
              ${isCredit ? '+' : ''}${parseFloat(t.amount || 0).toFixed(2)} Rs
            </div>
          </div>
        `;
      });
    }
  }

  openModal('modal-admin-user-breakdown');
}

function quickAdjustBalance(phone) {
  openUserManageModal(phone);
}

function adminAdjustUserBalance() {
  openAddFeesModal(null);
}

function openAddFeesModal(phone) {
  const phoneInput = document.getElementById('addfees-user-phone');
  const amountInput = document.getElementById('addfees-amount');
  const reasonInput = document.getElementById('addfees-reason');
  if (phoneInput) phoneInput.value = phone || '';
  if (amountInput) amountInput.value = '';
  if (reasonInput) reasonInput.value = 'Fees / Balance Credit';
  openModal('modal-admin-add-fees');
  if (phoneInput && !phone) phoneInput.focus();
  else if (amountInput) amountInput.focus();
}

function selectAddFeesPreset(amount) {
  const amountInput = document.getElementById('addfees-amount');
  if (amountInput) {
    amountInput.value = amount;
    amountInput.focus();
  }
}

async function handleAddFeesSubmit(e) {
  if (e) e.preventDefault();
  const phoneInput = document.getElementById('addfees-user-phone');
  const amountInput = document.getElementById('addfees-amount');
  const reasonInput = document.getElementById('addfees-reason');

  const query = (phoneInput?.value || '').trim();
  const amount = parseFloat(amountInput?.value) || 0;
  const reason = (reasonInput?.value || '').trim() || 'Admin Fees / Balance Credit';

  if (!query) {
    alert('Please enter a user phone number or UID.');
    return;
  }
  if (amount <= 0) {
    alert('Please enter a valid amount greater than 0.');
    return;
  }

  const users = DB.getUsers();
  let targetUser = null;
  const qClean = query.toLowerCase();

  for (let p in users) {
    const u = users[p];
    if (
      p.toLowerCase() === qClean || 
      (u.phone && u.phone.toLowerCase() === qClean) || 
      (u.uid && String(u.uid).toLowerCase() === qClean) || 
      (u.inviteCode && String(u.inviteCode).toLowerCase() === qClean)
    ) {
      targetUser = u;
      break;
    }
  }

  if (!targetUser) {
    const proceed = confirm(`User "${query}" was not found in registered accounts. Would you like to create and credit phone ${query}?`);
    if (!proceed) return;
    targetUser = {
      phone: query,
      password: 'User@2026',
      balance: 0,
      availableCapital: 0,
      totalIncome: 0,
      totalRecharged: 0,
      regDate: getTodayDateStr(),
      registeredAt: new Date().toISOString()
    };
    users[query] = targetUser;
  }

  targetUser.balance = (targetUser.balance || 0) + amount;
  targetUser.availableCapital = targetUser.balance;
  targetUser.totalRecharged = (targetUser.totalRecharged || 0) + amount;
  targetUser.totalDeposit = targetUser.totalRecharged;

  DB.setUsers(users);

  // Add ledger transaction
  addTransaction(targetUser.phone, `${reason} (+₹${amount})`, amount, 'CREDIT');

  // If currentUser is this user, update session immediately
  if (typeof currentUser !== 'undefined' && currentUser && currentUser.phone === targetUser.phone) {
    currentUser = Object.assign(currentUser, targetUser);
    DB.saveUser(currentUser);
  }

  // Push to Firestore in background
  if (typeof CloudSync !== 'undefined' && CloudSync.pushUser) {
    CloudSync.pushUser(targetUser);
  }

  // Broadcast to LiveSync immediately across all devices!
  if (typeof LiveSync !== 'undefined' && LiveSync.broadcast) {
    await LiveSync.broadcast({
      type: 'FEES_ADDED',
      userPhone: targetUser.phone,
      amount: amount,
      reason: reason,
      user: targetUser
    });
  }

  showToast(`Successfully credited ₹${amount} to ${targetUser.phone}! ✓`);
  closeModal('modal-admin-add-fees');
  if (typeof renderAdminUsers === 'function') renderAdminUsers();
  if (typeof openAdminPanel === 'function') openAdminPanel();
}

function openUserManageModal(phone) {
  const users = DB.getUsers();
  const u = users[phone];
  if (!u) {
    alert('User not found!');
    return;
  }

  editingUserPhone = phone;

  const phoneEl = document.getElementById('manage-user-phone-display');
  const passEl = document.getElementById('manage-user-pass');
  const balEl = document.getElementById('manage-user-balance');
  const incEl = document.getElementById('manage-user-totalincome');
  const rechEl = document.getElementById('manage-user-totalrecharged');
  const vipEl = document.getElementById('manage-user-viplevel');
  const refEl = document.getElementById('manage-user-referredby');
  const bankNameEl = document.getElementById('manage-user-bank-name');
  const bankAccEl = document.getElementById('manage-user-bank-acc');
  const bankIfscEl = document.getElementById('manage-user-bank-ifsc');

  if (phoneEl) phoneEl.innerText = `${u.phone} (UID: ${u.uid || 'N/A'})`;
  if (passEl) passEl.value = u.password || '';
  if (balEl) balEl.value = u.balance || 0;
  if (incEl) incEl.value = u.totalIncome || 0;
  if (rechEl) rechEl.value = u.totalRecharged || 0;
  if (vipEl) vipEl.value = u.vipLevel || 0;
  if (refEl) refEl.value = u.referredBy || '';

  const bank = u.bankCard || {};
  if (bankNameEl) bankNameEl.value = bank.name || '';
  if (bankAccEl) bankAccEl.value = bank.bankAcc || '';
  if (bankIfscEl) bankIfscEl.value = bank.ifsc || '';

  openModal('modal-admin-user-manage');
}

function addQuickBalanceToManage(delta, label) {
  const balEl = document.getElementById('manage-user-balance');
  if (!balEl) return;
  const currentVal = parseFloat(balEl.value) || 0;
  balEl.value = Math.max(0, currentVal + delta);
  showToast(`${delta >= 0 ? 'Added' : 'Subtracted'} ₹${Math.abs(delta)} (${label || 'Quick Change'})`);
}

function saveUserManageChanges(e) {
  if (e) e.preventDefault();
  if (!editingUserPhone) return;

  const users = DB.getUsers();
  const u = users[editingUserPhone];
  if (!u) return;

  const oldBal = u.balance || 0;

  const newPass = document.getElementById('manage-user-pass')?.value.trim();
  const newBal = parseFloat(document.getElementById('manage-user-balance')?.value) || 0;
  const newInc = parseFloat(document.getElementById('manage-user-totalincome')?.value) || 0;
  const newRech = parseFloat(document.getElementById('manage-user-totalrecharged')?.value) || 0;
  const newVip = parseInt(document.getElementById('manage-user-viplevel')?.value) || 0;
  const newRef = document.getElementById('manage-user-referredby')?.value.trim();

  const bankName = document.getElementById('manage-user-bank-name')?.value.trim();
  const bankAcc = document.getElementById('manage-user-bank-acc')?.value.trim();
  const bankIfsc = document.getElementById('manage-user-bank-ifsc')?.value.trim();

  u.password = newPass || u.password;
  u.balance = newBal;
  u.availableCapital = newBal;
  u.totalIncome = newInc;
  u.totalRecharged = newRech;
  u.totalDeposit = newRech;
  u.vipLevel = newVip;
  u.referredBy = newRef;
  u.invitedBy = newRef;

  if (bankName || bankAcc || bankIfsc) {
    u.bankCard = {
      name: bankName || '',
      bankAcc: bankAcc || '',
      ifsc: bankIfsc || '',
      bankName: 'Bank Account'
    };
  }

  DB.setUsers(users);

  if (typeof currentUser !== 'undefined' && currentUser && currentUser.phone === u.phone) {
    currentUser = Object.assign(currentUser, u);
    DB.saveUser(currentUser);
  }

  if (typeof CloudSync !== 'undefined' && CloudSync.pushUser) {
    CloudSync.pushUser(u);
  }

  // Log transaction if balance changed
  const balDiff = newBal - oldBal;
  if (Math.abs(balDiff) > 0.01) {
    addTransaction(u.phone, `Admin Manual Update (${balDiff > 0 ? 'Credit' : 'Debit'})`, balDiff, balDiff > 0 ? 'CREDIT' : 'DEBIT');
  }

  // Real-time broadcast to all devices
  if (typeof LiveSync !== 'undefined' && LiveSync.broadcast) {
    LiveSync.broadcast({
      type: 'USER_UPDATE',
      user: u
    });
  }

  showToast(`Successfully updated account details for ${u.phone}! ✓`);
  closeModal('modal-admin-user-manage');
  if (typeof openAdminPanel === 'function') openAdminPanel();
}

function renderAdminReferrals() {
  const users = DB.getUsers();
  const txs = DB.getTransactions();
  const container = document.getElementById('sir-referrals-cards-container');
  if (!container) return;

  container.innerHTML = '';

  let referredCount = 0;
  let totalCommDistributed = 0;
  const agentsSet = new Set();

  txs.filter(t => t.type && t.type.includes('Referral Comm')).forEach(t => {
    totalCommDistributed += (parseFloat(t.amount) || 0);
  });

  const referralCards = [];

  for (let phone in users) {
    const u = users[phone];
    if (u.referredBy) {
      referredCount++;
      agentsSet.add(u.referredBy);
      const inviter = users[u.referredBy] || { phone: u.referredBy, vipLevel: 0 };

      referralCards.push({
        inviterPhone: inviter.phone,
        inviterVip: inviter.vipLevel || 0,
        invitedPhone: u.phone,
        invitedVip: u.vipLevel || 0,
        deposit: u.totalRecharged || 0,
        regDate: u.regDate || '11/8/2026',
        comm: (u.totalRecharged || 0) * 0.10
      });
    }
  }

  const membersEl = document.getElementById('sir-ref-stat-members');
  const commEl = document.getElementById('sir-ref-stat-comm');
  const agentsEl = document.getElementById('sir-ref-stat-agents');

  if (membersEl) membersEl.innerText = `${referredCount} Members`;
  if (commEl) commEl.innerText = `₹${totalCommDistributed.toLocaleString('en-IN')}`;
  if (agentsEl) agentsEl.innerText = `${agentsSet.size} Leaders`;

  if (referralCards.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:30px; color:#64748b; font-weight:700;">No referral records found yet.</div>`;
    return;
  }

  referralCards.forEach(card => {
    container.innerHTML += `
      <div style="background:#0d1829; border:1px solid #1e293b; border-radius:12px; padding:12px 16px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
        <div style="display:flex; align-items:center; gap:12px;">
          <div style="width:36px; height:36px; background:#1e293b; border-radius:8px; display:flex; align-items:center; justify-content:center; color:#38bdf8;">
            <i class="fa-solid fa-handshake"></i>
          </div>
          <div>
            <div style="font-size:14px; color:#ffffff;">
              Inviter: <b style="color:#ffffff;">${card.inviterPhone}</b> <span style="background:#0284c7; color:#fff; font-size:10px; padding:1px 5px; border-radius:3px;">VIP ${card.inviterVip}</span>
              &nbsp;➔&nbsp; 
              Invited: <b style="color:#38bdf8;">${card.invitedPhone}</b> <span style="background:#0284c7; color:#fff; font-size:10px; padding:1px 5px; border-radius:3px;">VIP ${card.invitedVip}</span>
            </div>
            <div style="font-size:11px; color:#64748b; margin-top:3px;">
              Invitee Deposit: <b style="color:#f5a623;">₹${card.deposit}</b> &nbsp;•&nbsp; Registered: ${card.regDate}
            </div>
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
          <div style="text-align:right;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">10% Referral Bonus</div>
            <div style="font-size:15px; font-weight:900; color:#10b981;">₹${card.comm.toFixed(2)}</div>
            <div style="font-size:10px; color:#f59e0b; font-weight:700;">${card.deposit > 0 ? '✓ Bonus Credited' : '⏳ Awaiting 1st Recharge'}</div>
          </div>

          <div style="display:flex; flex-direction:column; gap:4px;">
            <button onclick="showUserBreakdown('${card.inviterPhone}')" style="background:#060d19; border:1px solid #334155; color:#38bdf8; padding:4px 10px; border-radius:4px; font-size:10px; font-weight:700; cursor:pointer;">
              <i class="fa-solid fa-user"></i> Inviter History
            </button>
            <button onclick="showUserBreakdown('${card.invitedPhone}')" style="background:#060d19; border:1px solid #334155; color:#38bdf8; padding:4px 10px; border-radius:4px; font-size:10px; font-weight:700; cursor:pointer;">
              <i class="fa-solid fa-user-check"></i> Invitee History
            </button>
          </div>
        </div>
      </div>
    `;
  });
}

function renderAdminRecharges() {
  filterAdminRecharges(currentRechargeSubFilter || 'all');
}

function renderAdminWithdrawals() {
  filterAdminWithdrawals(currentWithdrawalSubFilter || 'pending');
}

function filterAdminRecharges(subFilter) {
  currentRechargeSubFilter = subFilter;

  const filters = ['all', 'pending', 'completed', 'rejected'];
  filters.forEach(f => {
    const btn = document.getElementById(`btn-rsub-${f}`);
    if (btn) {
      if (f === subFilter) {
        btn.style.background = '#00f2fe';
        btn.style.color = '#060d19';
        btn.style.fontWeight = '900';
      } else {
        btn.style.background = '#0d1829';
        btn.style.color = '#94a3b8';
        btn.style.fontWeight = '700';
      }
    }
  });

  const recharges = DB.getRecharges();
  let filtered = recharges;

  if (subFilter === 'pending') {
    filtered = recharges.filter(r => (r.status || '').toLowerCase() === 'pending');
  } else if (subFilter === 'completed') {
    filtered = recharges.filter(r => (r.status || '').toLowerCase() === 'completed' || (r.status || '').toLowerCase() === 'complete');
  } else if (subFilter === 'rejected') {
    filtered = recharges.filter(r => (r.status || '').toLowerCase() === 'rejected');
  }

  renderAdminRechargesCards(filtered);
}

function renderAdminRechargesCards(list) {
  const container = document.getElementById('sir-recharges-cards-container');
  if (!container) return;

  container.innerHTML = '';

  if (!list || list.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:30px; color:#64748b; font-weight:700;">No recharge records found.</div>`;
    return;
  }

  list.forEach(r => {
    const isPending = (r.status || '').toLowerCase() === 'pending';
    const isCompleted = (r.status || '').toLowerCase() === 'complete' || (r.status || '').toLowerCase() === 'completed';

    let badgeBg = '#f59e0b';
    let badgeText = r.status || 'Pending';
    if (isCompleted) {
      badgeBg = '#10b981';
      badgeText = 'Completed';
    } else if (r.status === 'Rejected') {
      badgeBg = '#ef4444';
      badgeText = 'Rejected';
    }

    container.innerHTML += `
      <div style="background:#0d1829; border:1px solid #1e293b; border-radius:12px; padding:12px 16px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
        <div style="display:flex; align-items:center; gap:12px;">
          <div style="width:36px; height:36px; background:#1e293b; border-radius:50%; display:flex; align-items:center; justify-content:center; color:${isCompleted ? '#10b981' : '#ef4444'}; font-size:16px;">
            <i class="fa-solid fa-bolt"></i>
          </div>
          <div>
            <div style="display:flex; align-items:center; gap:8px;">
              <b style="font-size:15px; color:#ffffff;">${r.phone}</b>
              <span style="background:${badgeBg}; color:#060d19; font-size:10px; font-weight:900; padding:1px 6px; border-radius:4px; text-transform:uppercase;">${badgeText}</span>
            </div>
            <div style="font-size:11px; color:#64748b; margin-top:2px;">
              UTR: <span style="color:#38bdf8; font-family:monospace;">${r.utr || 'N/A'}</span>
              <button onclick="copyToClipboard('${r.utr}')" style="background:none; border:none; color:#38bdf8; cursor:pointer; margin-left:4px;"><i class="fa-regular fa-copy"></i> Copy</button>
              &nbsp;•&nbsp; ${r.date || ''} &nbsp;•&nbsp; Gateway: ${r.channel || 'SilkPay UPI'}
            </div>
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:16px;">
          <div style="text-align:right;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Recharge Amount</div>
            <div style="font-size:18px; font-weight:900; color:#10b981;">+₹${r.amount}</div>
          </div>

          ${isPending ? `
            <div style="display:flex; gap:6px;">
              <button onclick="adminApproveRecharge('${r.id}')" style="background:#10b981; color:#fff; border:none; padding:6px 12px; border-radius:6px; font-weight:800; font-size:11px; cursor:pointer;">Approve</button>
              <button onclick="adminRejectRecharge('${r.id}')" style="background:#ef4444; color:#fff; border:none; padding:6px 12px; border-radius:6px; font-weight:800; font-size:11px; cursor:pointer;">Reject</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  });
}

function adminApproveRecharge(rechargeId) {
  const recharges = DB.getRecharges();
  const req = recharges.find(r => r.id === rechargeId || r.docId === rechargeId);
  if (!req || (req.status !== 'Pending' && req.status !== 'pending')) return;

  req.status = 'Completed';
  DB.setRecharges(recharges);

  // Sync approval to Firestore recharges collection
  if (typeof CloudSync !== 'undefined' && CloudSync.updateRechargeStatus) {
    CloudSync.updateRechargeStatus(req.docId || req.id, 'Completed');
  }

  const users = DB.getUsers();
  const phone = req.phone || req.userPhone;
  const user = users[phone];
  let inviterPhone = null;
  let inviterComm = 0;

  if (user) {
    user.balance = (user.balance || 0) + req.amount;
    user.availableCapital = user.balance;
    user.totalRecharged = (user.totalRecharged || 0) + req.amount;
    user.totalDeposit = user.totalRecharged;

    let inviter = null;
    const refTarget = user.referredBy || user.invitedBy;
    if (refTarget) {
      if (users[refTarget]) {
        inviter = users[refTarget];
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
      inviterPhone = inviter.phone;
      inviterComm = req.amount * 0.10;
      inviter.balance = (inviter.balance || 0) + inviterComm;
      inviter.availableCapital = inviter.balance;
      inviter.totalIncome = (inviter.totalIncome || 0) + inviterComm;
      inviter.referralCommissions = (inviter.referralCommissions || 0) + inviterComm;

      addTransaction(inviter.phone, `10% Referral Comm from ${user.phone}`, inviterComm, 'CREDIT');
      if (typeof CloudSync !== 'undefined' && CloudSync.pushUser) {
        CloudSync.pushUser(inviter);
      }
    }

    DB.setUsers(users);
    addTransaction(user.phone, 'Recharge Approval', req.amount, 'CREDIT');
    if (typeof CloudSync !== 'undefined' && CloudSync.pushUser) {
      CloudSync.pushUser(user);
    }

    if (typeof currentUser !== 'undefined' && currentUser && currentUser.phone === user.phone) {
      currentUser = Object.assign(currentUser, user);
      DB.saveUser(currentUser);
    }
  }

  // Real-time broadcast to all devices via LiveSync
  if (typeof LiveSync !== 'undefined' && LiveSync.broadcast) {
    LiveSync.broadcast({
      type: 'RECHARGE_STATUS',
      rechargeId: req.id,
      docId: req.docId,
      status: 'Completed',
      userPhone: phone,
      amount: req.amount,
      inviterPhone: inviterPhone,
      inviterComm: inviterComm
    });
  }

  showToast(`Recharge ₹${req.amount} Approved & Credited! ✓`);
  openAdminPanel();
}

function adminRejectRecharge(rechargeId) {
  const recharges = DB.getRecharges();
  const req = recharges.find(r => r.id === rechargeId || r.docId === rechargeId);
  if (!req) return;

  req.status = 'Rejected';
  DB.setRecharges(recharges);

  if (typeof CloudSync !== 'undefined' && CloudSync.updateRechargeStatus) {
    CloudSync.updateRechargeStatus(req.docId || req.id, 'Rejected');
  }

  if (typeof LiveSync !== 'undefined' && LiveSync.broadcast) {
    LiveSync.broadcast({
      type: 'RECHARGE_STATUS',
      rechargeId: req.id,
      docId: req.docId,
      status: 'Rejected',
      userPhone: req.phone || req.userPhone,
      amount: req.amount
    });
  }

  showToast('Recharge request rejected. ✓');
  openAdminPanel();
}

function renderAdminTransactions() {
  const txs = DB.getTransactions();
  const container = document.getElementById('sir-txs-cards-container');
  if (!container) return;

  container.innerHTML = '';

  if (txs.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:30px; color:#64748b; font-weight:700;">No global transactions recorded.</div>`;
    return;
  }

  txs.slice(0, 50).forEach(t => {
    const isCredit = t.direction === 'CREDIT' || t.amount > 0;
    container.innerHTML += `
      <div style="background:#0d1829; border:1px solid #1e293b; border-radius:8px; padding:10px 14px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; font-size:12px;">
        <div>
          <b style="color:#ffffff;">${t.phone}</b> &nbsp;•&nbsp; <span style="color:#cbd5e1;">${t.type}</span>
          <div style="font-size:10px; color:#64748b; margin-top:2px;">${t.date}</div>
        </div>
        <div style="font-weight:900; font-size:14px; color:${isCredit ? '#10b981' : '#ef4444'};">
          ${isCredit ? '+' : ''}${parseFloat(t.amount).toFixed(2)} Rs
        </div>
      </div>
    `;
  });
}

function loadAdminSysConfig() {
  const upiInput = document.getElementById('sys-upi-id-input');
  const payeeInput = document.getElementById('sys-payee-name-input');
  const bep20Input = document.getElementById('sys-bep20-addr-input');
  const trc20Input = document.getElementById('sys-trc20-addr-input');
  const userAdminInput = document.getElementById('sys-admin-user-input');

  if (upiInput) upiInput.value = UPI_CONFIG.id || 'arvtrade@fam';
  if (payeeInput) payeeInput.value = UPI_CONFIG.name || 'ARV Exchange';
  if (bep20Input) bep20Input.value = USDT_BEP20_ADDRESS || '0x1C57D1C1b8e8cAc12E3cD3382339455585b299aB';
  if (trc20Input) trc20Input.value = USDT_TRC20_ADDRESS || 'TCnWkW8jHYUUHYLXMyvZoPPefGcRYCD5x7';
  if (userAdminInput) userAdminInput.value = localStorage.getItem('admin_user') || 'AdminRahul';
}

function saveAdminUpiConfig() {
  const newUpi = document.getElementById('sys-upi-id-input')?.value.trim();
  const newPayee = document.getElementById('sys-payee-name-input')?.value.trim();

  if (!newUpi || !newPayee) {
    alert('Please fill in both UPI ID and Payee Merchant Name.');
    return;
  }

  UPI_CONFIG.id = newUpi;
  UPI_CONFIG.name = newPayee;
  localStorage.setItem('sys_upi_id', newUpi);
  localStorage.setItem('sys_payee_name', newPayee);

  showToast('Recharge UPI ID & Merchant Name updated successfully!');
}

function saveAdminUsdtConfig() {
  const bep20 = document.getElementById('sys-bep20-addr-input')?.value.trim();
  const trc20 = document.getElementById('sys-trc20-addr-input')?.value.trim();

  if (!bep20 || !trc20) {
    alert('Please fill in both BEP20 and TRC20 wallet addresses.');
    return;
  }

  USDT_BEP20_ADDRESS = bep20;
  USDT_TRC20_ADDRESS = trc20;
  localStorage.setItem('sys_bep20_addr', bep20);
  localStorage.setItem('sys_trc20_addr', trc20);

  showToast('USDT Deposit Wallet addresses updated successfully!');
}

function saveAdminCredentials() {
  const newAdminUser = document.getElementById('sys-admin-user-input')?.value.trim();
  const newAdminPass = document.getElementById('sys-admin-pass-input')?.value.trim();

  if (!newAdminUser || !newAdminPass) {
    alert('Please enter both Admin Username and New Password.');
    return;
  }

  localStorage.setItem('admin_user', newAdminUser);
  localStorage.setItem('admin_pass', newAdminPass);

  showToast('Admin Credentials updated successfully!');
}

function copyToClipboard(text) {
  if (!text || text === 'N/A') return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('Copied to clipboard! ✓');
    });
  } else {
    showToast('Copied to clipboard! ✓');
  }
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


/* ================= USER TEAM INSPECTION MODAL FUNCTIONS ================= */

let currentCheckTeamData = { l1: [], l2: [], l3: [] };
let currentCheckTeamLevel = 'L1';
let currentCheckTeamTargetUser = null;

function openUserTeamModal(phoneOrQuery) {
  const users = DB.getUsers();
  let targetUser = null;

  if (phoneOrQuery) {
    const q = String(phoneOrQuery).trim().toLowerCase();
    const qNorm = q.replace(/\D/g, '').slice(-10);

    for (let p in users) {
      const u = users[p];
      const pNorm = String(u.phone || '').replace(/\D/g, '').slice(-10);
      if (
        p.toLowerCase() === q ||
        (u.phone && u.phone.toLowerCase() === q) ||
        (qNorm && pNorm && pNorm === qNorm) ||
        (u.uid && String(u.uid).toLowerCase() === q) ||
        (u.inviteCode && String(u.inviteCode).toLowerCase() === q)
      ) {
        targetUser = u;
        break;
      }
    }
  }

  if (!targetUser && phoneOrQuery) {
    alert(`User "${phoneOrQuery}" not found!`);
    return;
  }

  const inputEl = document.getElementById('check-team-search-input');
  if (inputEl && targetUser) inputEl.value = targetUser.phone;

  renderUserTeamModalData(targetUser);
  openModal('modal-check-team');
}

function adminInspectUserTeamByInput() {
  const query = document.getElementById('check-team-search-input')?.value.trim();
  if (!query) {
    alert('Please enter a Phone Number, UID, or Invite Code to search.');
    return;
  }
  openUserTeamModal(query);
}

function renderUserTeamModalData(targetUser) {
  currentCheckTeamTargetUser = targetUser;
  const userCardEl = document.getElementById('check-team-user-card');
  
  if (!targetUser) {
    if (userCardEl) {
      userCardEl.innerHTML = `<div style="text-align:center; color:#94a3b8;">Enter a phone number above to inspect team details.</div>`;
    }
    return;
  }

  const users = DB.getUsers();
  currentCheckTeamData = getTeamForUser(targetUser, users);

  const l1 = currentCheckTeamData.l1;
  const l2 = currentCheckTeamData.l2;
  const l3 = currentCheckTeamData.l3;

  const l1Recharged = l1.filter(u => isUserRecharged(u)).length;
  const l2Recharged = l2.filter(u => isUserRecharged(u)).length;
  const l3Recharged = l3.filter(u => isUserRecharged(u)).length;

  let l1DepositSum = 0; l1.forEach(u => l1DepositSum += (u.totalRecharged || 0));
  let l2DepositSum = 0; l2.forEach(u => l2DepositSum += (u.totalRecharged || 0));
  let l3DepositSum = 0; l3.forEach(u => l3DepositSum += (u.totalRecharged || 0));

  if (userCardEl) {
    userCardEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div>
          <b style="font-size:16px; color:#ffffff;">${targetUser.phone}</b>
          <span style="background:#0284c7; color:#fff; font-size:10px; font-weight:900; padding:2px 6px; border-radius:4px; margin-left:6px;">VIP ${targetUser.vipLevel || 0}</span>
          <div style="font-size:11px; color:#64748b; margin-top:2px;">
            UID: <b style="color:#38bdf8;">${targetUser.uid || 'N/A'}</b> &nbsp;•&nbsp; Invite Code: <b style="color:#f5a623;">${targetUser.inviteCode || 'N/A'}</b> &nbsp;•&nbsp; Invited By: <b style="color:#cbd5e1;">${targetUser.referredBy || 'Direct'}</b>
          </div>
        </div>
        <div style="display:flex; gap:16px;">
          <div style="text-align:right;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Vault Balance</div>
            <div style="font-size:15px; font-weight:900; color:#10b981;">₹${(targetUser.balance || 0).toFixed(2)}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Total Recharged</div>
            <div style="font-size:15px; font-weight:900; color:#f5a623;">₹${(targetUser.totalRecharged || 0)}</div>
          </div>
        </div>
      </div>
    `;
  }

  const chkL1Recharged = document.getElementById('chk-l1-recharged');
  const chkL1Total = document.getElementById('chk-l1-total');
  const chkL1Deposit = document.getElementById('chk-l1-deposit');

  const chkL2Recharged = document.getElementById('chk-l2-recharged');
  const chkL2Total = document.getElementById('chk-l2-total');
  const chkL2Deposit = document.getElementById('chk-l2-deposit');

  const chkL3Recharged = document.getElementById('chk-l3-recharged');
  const chkL3Total = document.getElementById('chk-l3-total');
  const chkL3Deposit = document.getElementById('chk-l3-deposit');

  if (chkL1Recharged) chkL1Recharged.innerText = l1Recharged;
  if (chkL1Total) chkL1Total.innerText = l1.length;
  if (chkL1Deposit) chkL1Deposit.innerText = `Total Deposit: ₹${l1DepositSum.toLocaleString('en-IN')}`;

  if (chkL2Recharged) chkL2Recharged.innerText = l2Recharged;
  if (chkL2Total) chkL2Total.innerText = l2.length;
  if (chkL2Deposit) chkL2Deposit.innerText = `Total Deposit: ₹${l2DepositSum.toLocaleString('en-IN')}`;

  if (chkL3Recharged) chkL3Recharged.innerText = l3Recharged;
  if (chkL3Total) chkL3Total.innerText = l3.length;
  if (chkL3Deposit) chkL3Deposit.innerText = `Total Deposit: ₹${l3DepositSum.toLocaleString('en-IN')}`;

  switchCheckTeamLevel(currentCheckTeamLevel || 'L1');
}

function switchCheckTeamLevel(lvl) {
  currentCheckTeamLevel = lvl;

  ['L1', 'L2', 'L3'].forEach(l => {
    const btn = document.getElementById(`chk-tab-btn-${l.toLowerCase()}`);
    if (btn) {
      if (l === lvl) {
        btn.style.background = '#00f2fe';
        btn.style.color = '#060d19';
      } else {
        btn.style.background = '#0d1829';
        btn.style.color = '#94a3b8';
      }
    }
  });

  const container = document.getElementById('chk-team-members-container');
  if (!container) return;
  container.innerHTML = '';

  let list = [];
  let lvlLabel = 'Team A (L1)';
  if (lvl === 'L1') { list = currentCheckTeamData.l1 || []; lvlLabel = 'Team A (L1)'; }
  else if (lvl === 'L2') { list = currentCheckTeamData.l2 || []; lvlLabel = 'Team B (L2)'; }
  else if (lvl === 'L3') { list = currentCheckTeamData.l3 || []; lvlLabel = 'Team C (L3)'; }

  if (list.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:30px; color:#64748b; font-weight:700;">No members in ${lvlLabel} yet.</div>`;
    return;
  }

  list.forEach(m => {
    const isRecharged = (m.totalRecharged || 0) > 0 || (m.balance || 0) > 0;
    container.innerHTML += `
      <div style="background:#0d1829; border:1px solid #1e293b; border-radius:8px; padding:10px 14px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; font-size:12px;">
        <div>
          <b style="color:#ffffff;">${m.phone}</b>
          <span style="background:#0284c7; color:#fff; font-size:9px; padding:1px 5px; border-radius:3px; margin-left:4px;">VIP ${m.vipLevel || 0}</span>
          <span style="background:${isRecharged ? '#10b981' : '#f59e0b'}; color:#060d19; font-weight:800; font-size:9px; padding:1px 5px; border-radius:3px; margin-left:4px;">${isRecharged ? 'Recharged' : 'Registered'}</span>
          <div style="font-size:10px; color:#64748b; margin-top:2px;">Reg Date: ${m.regDate || '11/8/2026'} &nbsp;•&nbsp; Pass: ${m.password || '******'}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:12px; font-weight:800; color:#10b981;">₹${(m.balance || 0).toFixed(2)}</div>
          <div style="font-size:10px; color:#f5a623;">Recharged: ₹${m.totalRecharged || 0}</div>
        </div>
      </div>
    `;
  });
}

