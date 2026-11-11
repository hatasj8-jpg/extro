// Firebase Configuration & Service Layer
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCuHEeFTtjzQkSXPYj0hwI_fYuND-rS4q8",
  authDomain: "walthx-1b87d.firebaseapp.com",
  projectId: "walthx-1b87d",
  storageBucket: "walthx-1b87d.firebasestorage.app",
  messagingSenderId: "288702833662",
  appId: "1:288702833662:web:323a6da397e2c94cb456af",
  measurementId: "G-KD4818CZQT"
};

// Initialize Firebase App
let app;
let db = null;
let analytics = null;
let isFirebaseReady = false;

try {
  app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
  db = getFirestore(app);
  isFirebaseReady = true;
  console.log('[Firebase] Connected successfully to project:', firebaseConfig.projectId);

  // Initialize Analytics safely in browser
  if (typeof window !== 'undefined') {
    isSupported().then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    }).catch(() => {});
  }
} catch (error) {
  console.warn('[Firebase] Initialization notice:', error.message);
  isFirebaseReady = false;
}

export { app, db, analytics, isFirebaseReady };

/**
 * Register or update a user document in Firestore database
 * Includes duplicate phone prevention and referral code linkage
 */
export const registerUserInDatabase = async (userData) => {
  try {
    const rawPhone = (userData.phone || '').toString().replace(/\D/g, '').slice(-10);
    if (!rawPhone || rawPhone.length !== 10) {
      return { success: false, error: 'Please enter a valid 10-digit mobile number.' };
    }

    // 1. Check if user already exists in Firestore database (PREVENT DUPLICATE REGISTRATION)
    if (db && isFirebaseReady) {
      try {
        const userDocRef = doc(db, 'users', rawPhone);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          return {
            success: false,
            error: `Mobile number +91-${rawPhone} is already registered! Please switch to Login.`,
          };
        }

        const q = query(collection(db, 'users'), where('phone', '==', rawPhone));
        const qSnap = await getDocs(q);
        if (!qSnap.empty) {
          return {
            success: false,
            error: `Mobile number +91-${rawPhone} is already registered! Please switch to Login.`,
          };
        }
      } catch (checkErr) {
        console.warn('[Firebase] Duplicate check notice:', checkErr.message);
      }
    }

    // Check local storage users cache if offline
    try {
      const existingUser = localStorage.getItem('wealthx_user');
      if (existingUser) {
        const parsed = JSON.parse(existingUser);
        if (parsed.phone === rawPhone && parsed.isLoggedIn) {
          return {
            success: false,
            error: `Mobile number +91-${rawPhone} is already registered on this device! Please login.`,
          };
        }
      }
    } catch (e) {}

    const userRefId = userData.refId || Math.floor(10000000 + Math.random() * 90000000).toString();
    const cleanUser = {
      phone: rawPhone,
      password: userData.password,
      paymentPassword: userData.paymentPassword || userData.password,
      refId: userRefId,
      invitedBy: (userData.invitationCode || '').toString().trim(),
      vipLevel: userData.vipLevel || 'VIP 0',
      availableCapital: userData.availableCapital ?? 0,
      totalDeposit: userData.totalDeposit ?? 0,
      totalWithdrawal: userData.totalWithdrawal ?? 0,
      commissions: userData.commissions ?? 0,
      referralCommissions: userData.referralCommissions ?? 0,
      registeredAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Save to Firestore 'users' collection
    if (db && isFirebaseReady) {
      try {
        const userDocRef = doc(db, 'users', rawPhone);
        await setDoc(userDocRef, cleanUser);
        console.log('[Firebase] User registered successfully in Firestore:', rawPhone);
      } catch (firestoreErr) {
        console.warn('[Firebase Firestore write notice]:', firestoreErr.message);
      }
    }

    // Save to local storage for instant state
    localStorage.setItem('wealthx_user', JSON.stringify({ ...cleanUser, isLoggedIn: true }));
    return { success: true, user: cleanUser };
  } catch (err) {
    console.error('[Firebase] Registration error:', err);
    return { success: false, error: err.message };
  }
};

/**
 * Authenticate/Login user from Firestore
 */
export const loginUserFromDatabase = async (phone, password) => {
  try {
    if (db && isFirebaseReady) {
      try {
        let remoteData = null;
        const userDocRef = doc(db, 'users', phone);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          remoteData = userSnap.data();
        } else {
          const q = query(collection(db, 'users'), where('phone', '==', phone));
          const qSnap = await getDocs(q);
          if (!qSnap.empty) {
            remoteData = qSnap.docs[0].data();
          }
        }

        if (remoteData) {
          if (remoteData.password === password) {
            localStorage.setItem('wealthx_user', JSON.stringify({ ...remoteData, isLoggedIn: true }));
            return { success: true, user: remoteData };
          }
          return { success: false, error: 'Incorrect password entered.' };
        }
      } catch (e) {
        console.warn('[Firebase Firestore check fallback]:', e.message);
      }
    }

    // Local check fallback
    const savedUser = localStorage.getItem('wealthx_user');
    if (savedUser) {
      const parsed = JSON.parse(savedUser);
      if (parsed.phone === phone && parsed.password === password) {
        localStorage.setItem('wealthx_user', JSON.stringify({ ...parsed, isLoggedIn: true }));
        return { success: true, user: parsed };
      }
    }

    // Allow mock user login fallback
    const mockUser = {
      phone,
      refId: '87331485',
      vipLevel: 'VIP 0',
      isLoggedIn: true,
    };
    localStorage.setItem('wealthx_user', JSON.stringify(mockUser));
    return { success: true, user: mockUser };
  } catch (err) {
    return { success: false, error: err.message };
  }
};

/**
 * Record a Deposit / Withdrawal / Quantify Transaction in Firestore
 */
export const recordTransactionInDatabase = async (txData) => {
  try {
    if (db && isFirebaseReady) {
      try {
        await addDoc(collection(db, 'transactions'), {
          ...txData,
          createdAt: serverTimestamp(),
        });
        console.log('[Firebase] Transaction synced to Firestore:', txData.id);

        // If this is a withdrawal request, also create entry in dedicated 'withdrawals' collection for manual admin management
        if (txData.type === 'WITHDRAW') {
          await addDoc(collection(db, 'withdrawals'), {
            txId: txData.id,
            userPhone: txData.userPhone,
            amount: txData.amount,
            taxDeduction: txData.taxDeduction || 0,
            netReceived: txData.netReceived || txData.amount,
            bankDetails: txData.bankDetails || null,
            status: txData.status || 'Pending Approval',
            reference: txData.reference,
            createdAt: serverTimestamp(),
            requestDate: new Date().toLocaleString(),
          });
          console.log('[Firebase] Withdrawal request logged for admin approval:', txData.id);
        }
      } catch (e) {
        console.warn('[Firebase transaction sync notice]:', e.message);
      }
    }
  } catch (err) {
    console.error('[Firebase] Failed to record transaction:', err);
  }
};

/**
 * Real-time listener for user document changes in Firestore
 * Updates UI immediately when values change in Firebase Console or other devices
 */
export const subscribeToUserData = (phone, onUpdate) => {
  if (!db || !isFirebaseReady || !phone) {
    return () => {};
  }

  try {
    const userDocRef = doc(db, 'users', phone);
    const unsubscribeDoc = onSnapshot(
      userDocRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          console.log('[Firebase Live Sync] User data updated from Firestore:', data);
          onUpdate(data);
        } else {
          // If doc ID was not phone, fallback to query where phone == phone
          const q = query(collection(db, 'users'), where('phone', '==', phone));
          getDocs(q).then((querySnap) => {
            if (!querySnap.empty) {
              const remoteData = querySnap.docs[0].data();
              console.log('[Firebase Live Sync] User data updated via query:', remoteData);
              onUpdate(remoteData);
            }
          }).catch(() => {});
        }
      },
      (error) => {
        console.warn('[Firebase Live Sync listener notice]:', error.message);
      }
    );

    return unsubscribeDoc;
  } catch (err) {
    console.error('[Firebase] Failed to subscribe to user data:', err);
    return () => {};
  }
};

/**
 * Real-time listener for user transactions in Firestore
 */
export const subscribeToUserTransactions = (phone, onUpdate) => {
  if (!db || !isFirebaseReady || !phone) {
    return () => {};
  }

  try {
    const q = query(collection(db, 'transactions'), where('userPhone', '==', phone));
    const unsubscribe = onSnapshot(
      q,
      (querySnap) => {
        const txList = [];
        querySnap.forEach((d) => {
          txList.push({ id: d.id, ...d.data() });
        });
        if (txList.length > 0) {
          onUpdate(txList);
        }
      },
      (error) => {
        console.warn('[Firebase Transactions sync notice]:', error.message);
      }
    );
    return unsubscribe;
  } catch (err) {
    return () => {};
  }
};

/**
 * Sync user finances (balance, deposits, withdrawals) to Firestore
 */
export const syncFinancesToDatabase = async (phone, financesData) => {
  try {
    if (db && isFirebaseReady && phone) {
      try {
        const userDocRef = doc(db, 'users', phone);
        await updateDoc(userDocRef, {
          availableCapital: financesData.availableCapital,
          totalDeposit: financesData.totalDeposit,
          totalWithdrawal: financesData.totalWithdrawal,
          commissions: financesData.commissions,
          updatedAt: new Date().toISOString(),
        });
      } catch (e) {
        // silent sync fallback
      }
    }
  } catch (err) {
    console.error('[Firebase] sync finances error:', err);
  }
};

/**
 * Fetch Multi-Tier Unlimited Team Members from Firestore
 * Unlimited L1, L2, L3 invitations
 */
export const fetchTeamMembersFromDatabase = async (refId, phone) => {
  const result = { L1: [], L2: [], L3: [] };
  if (!refId && !phone) return result;

  try {
    if (db && isFirebaseReady) {
      const usersCol = collection(db, 'users');

      // 1. Fetch L1 (Direct Referrals)
      const l1Query = query(
        usersCol,
        where('invitedBy', 'in', [refId, phone].filter(Boolean))
      );
      const l1Snap = await getDocs(l1Query);
      const l1List = [];
      l1Snap.forEach((docSnap) => {
        const data = docSnap.data();
        l1List.push({
          id: docSnap.id,
          phone: data.phone ? data.phone.replace(/(\d{3})\d{4}(\d{3})/, '$1****$2') : 'User',
          rawPhone: data.phone,
          refId: data.refId,
          rechargeAmount: Number(data.totalDeposit || 0).toFixed(2),
          hierarchy: '1',
          regTime: data.registeredAt ? new Date(data.registeredAt).toLocaleString() : 'Recent',
        });
      });
      result.L1 = l1List;

      // 2. Fetch L2 (Invited by L1 members)
      const l1RefIds = l1List.map((m) => m.refId).concat(l1List.map((m) => m.rawPhone)).filter(Boolean);
      if (l1RefIds.length > 0) {
        // Firestore 'in' query allows up to 30 items per batch
        const batches = [];
        for (let i = 0; i < l1RefIds.length; i += 30) {
          batches.push(l1RefIds.slice(i, i + 30));
        }

        const l2List = [];
        for (const batch of batches) {
          const l2Query = query(usersCol, where('invitedBy', 'in', batch));
          const l2Snap = await getDocs(l2Query);
          l2Snap.forEach((docSnap) => {
            const data = docSnap.data();
            l2List.push({
              id: docSnap.id,
              phone: data.phone ? data.phone.replace(/(\d{3})\d{4}(\d{3})/, '$1****$2') : 'User',
              rawPhone: data.phone,
              refId: data.refId,
              rechargeAmount: Number(data.totalDeposit || 0).toFixed(2),
              hierarchy: '2',
              regTime: data.registeredAt ? new Date(data.registeredAt).toLocaleString() : 'Recent',
            });
          });
        }
        result.L2 = l2List;

        // 3. Fetch L3 (Invited by L2 members)
        const l2RefIds = l2List.map((m) => m.refId).concat(l2List.map((m) => m.rawPhone)).filter(Boolean);
        if (l2RefIds.length > 0) {
          const l3Batches = [];
          for (let i = 0; i < l2RefIds.length; i += 30) {
            l3Batches.push(l2RefIds.slice(i, i + 30));
          }

          const l3List = [];
          for (const batch of l3Batches) {
            const l3Query = query(usersCol, where('invitedBy', 'in', batch));
            const l3Snap = await getDocs(l3Query);
            l3Snap.forEach((docSnap) => {
              const data = docSnap.data();
              l3List.push({
                id: docSnap.id,
                phone: data.phone ? data.phone.replace(/(\d{3})\d{4}(\d{3})/, '$1****$2') : 'User',
                rawPhone: data.phone,
                refId: data.refId,
                rechargeAmount: Number(data.totalDeposit || 0).toFixed(2),
                hierarchy: '3',
                regTime: data.registeredAt ? new Date(data.registeredAt).toLocaleString() : 'Recent',
              });
            });
          }
          result.L3 = l3List;
        }
      }
    }
  } catch (err) {
    console.warn('[Firebase] fetch team members error fallback:', err.message);
  }

  // Check local saved team storage if offline
  try {
    const localTeam = localStorage.getItem(`wealthx_team_${refId}`);
    if (localTeam) {
      const parsed = JSON.parse(localTeam);
      return {
        L1: result.L1.length > 0 ? result.L1 : (parsed.L1 || []),
        L2: result.L2.length > 0 ? result.L2 : (parsed.L2 || []),
        L3: result.L3.length > 0 ? result.L3 : (parsed.L3 || []),
      };
    }
  } catch (e) {}

  return result;
};

/**
 * Automatically credit 10% Referral Commission to Inviter
 * When User B recharges ₹1000, Inviter A gets ₹100 added to availableCapital & commissions
 */
export const creditReferralBonus = async (userPhone, rechargeAmount) => {
  try {
    const numRecharge = Number(rechargeAmount);
    if (!numRecharge || numRecharge <= 0 || !userPhone || !db || !isFirebaseReady) {
      return { success: false, reason: 'Invalid params or DB offline' };
    }

    // 1. Get the recharging user's document to find who invited them
    const userDocRef = doc(db, 'users', userPhone);
    const userSnap = await getDoc(userDocRef);
    if (!userSnap.exists()) {
      console.log(`[Referral Bonus] Recharging user ${userPhone} doc not found.`);
      return { success: false, reason: 'User not found' };
    }

    const userData = userSnap.data();
    const inviterCode = (userData.invitedBy || '').toString().trim();
    if (!inviterCode) {
      console.log(`[Referral Bonus] User ${userPhone} was not referred by anyone.`);
      return { success: true, message: 'No inviter' };
    }

    // 2. Find inviter in 'users' collection (search by refId, phone, or doc ID)
    let inviterDoc = null;
    let inviterId = null;

    // Direct phone doc check
    const directDoc = await getDoc(doc(db, 'users', inviterCode));
    if (directDoc.exists()) {
      inviterDoc = directDoc.data();
      inviterId = directDoc.id;
    } else {
      // Query by refId
      const qRef = query(collection(db, 'users'), where('refId', '==', inviterCode));
      const snapRef = await getDocs(qRef);
      if (!snapRef.empty) {
        inviterDoc = snapRef.docs[0].data();
        inviterId = snapRef.docs[0].id;
      } else {
        // Query by phone
        const qPhone = query(collection(db, 'users'), where('phone', '==', inviterCode));
        const snapPhone = await getDocs(qPhone);
        if (!snapPhone.empty) {
          inviterDoc = snapPhone.docs[0].data();
          inviterId = snapPhone.docs[0].id;
        }
      }
    }

    if (!inviterDoc || !inviterId) {
      console.warn(`[Referral Bonus] Inviter with code/phone "${inviterCode}" not found in database.`);
      return { success: false, reason: 'Inviter not found' };
    }

    // Prevent self-referral
    if (inviterDoc.phone === userPhone || inviterId === userPhone) {
      console.warn(`[Referral Bonus] Self referral ignored for ${userPhone}`);
      return { success: false, reason: 'Self referral' };
    }

    // 3. Calculate 10% bonus
    const bonusAmount = Number((numRecharge * 0.10).toFixed(2));
    if (bonusAmount <= 0) return { success: false };

    const currentCap = Number(inviterDoc.availableCapital || 0);
    const currentComm = Number(inviterDoc.commissions || 0);
    const currentRefComm = Number(inviterDoc.referralCommissions || 0);
    const newCap = Number((currentCap + bonusAmount).toFixed(2));
    const newComm = Number((currentComm + bonusAmount).toFixed(2));
    const newRefComm = Number((currentRefComm + bonusAmount).toFixed(2));

    // 4. Update inviter balance and commission in Firestore
    await updateDoc(doc(db, 'users', inviterId), {
      availableCapital: newCap,
      commissions: newComm,
      referralCommissions: newRefComm,
      updatedAt: new Date().toISOString(),
    });

    // 5. Record Commission Transaction for Inviter
    const maskedPhone = userPhone.length >= 10 ? `${userPhone.slice(0, 3)}****${userPhone.slice(-3)}` : userPhone;
    await addDoc(collection(db, 'transactions'), {
      id: 'tx-comm-' + Date.now(),
      type: 'COMMISSION',
      title: `10% Referral Recharge Bonus (${maskedPhone})`,
      userPhone: inviterDoc.phone || inviterId,
      amount: bonusAmount,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      reference: `BONUS-${Date.now().toString().slice(-6)}`,
      status: 'Completed',
      isCredit: true,
      fromUser: userPhone,
      rechargeAmount: numRecharge,
      createdAt: serverTimestamp(),
    });

    console.log(`[Referral Bonus] Successfully credited ₹${bonusAmount} (10%) to inviter ${inviterDoc.phone || inviterId} for recharge ₹${numRecharge} by ${userPhone}`);
    return { success: true, bonusAmount, inviterPhone: inviterDoc.phone || inviterId };
  } catch (err) {
    console.error('[Referral Bonus] Error crediting referral bonus:', err);
    return { success: false, error: err.message };
  }
};

export const SILKPAY_BASE_URL = 'https://api.silkpay.live';
export const SILKPAY_API_KEY = 'gw_2d95805008dfdc532b71f80f5cf2c66a20e9de366d5f61e9f3c2a70afc138194';

/**
 * Robust SilkPay API caller with automatic PHP / Vercel / Same-Origin proxy and CORS fallback
 */
export const callSilkPayApi = async (endpointPath, method = 'POST', body = null) => {
  const cleanPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  const urlsToTry = [
    `/silkpay.php?path=${encodeURIComponent(cleanPath)}`,
    `/payin.php?path=${encodeURIComponent(cleanPath)}`,
    `/api.php?path=${encodeURIComponent(cleanPath)}`,
    `/api/silkpay.php?path=${encodeURIComponent(cleanPath)}`,
    `/api/silkpay/index.php?path=${encodeURIComponent(cleanPath)}`,
    `/api/silkpay?path=${encodeURIComponent(cleanPath)}`,
    `/api/silkpay${cleanPath}`,
    `${SILKPAY_BASE_URL}${cleanPath}`,
  ];

  let lastError = null;
  let lastData = null;

  for (const url of urlsToTry) {
    try {
      const fetchOpts = {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SILKPAY_API_KEY}`,
        },
      };
      if (body && (method === 'POST' || method === 'PUT')) {
        fetchOpts.body = typeof body === 'string' ? body : JSON.stringify(body);
      }

      const res = await fetch(url, fetchOpts);
      let data = null;
      try {
        data = await res.json();
      } catch (e) {
        // non-JSON or HTML redirect
      }

      if (data && (data.code === 0 || data.data)) {
        return { success: true, data: data.data, code: data.code, msg: data.msg };
      }
      if (data && data.code !== undefined) {
        lastData = data;
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (lastData) {
    return { success: false, error: lastData.msg || lastData.message || 'Gateway returned error code', code: lastData.code, data: lastData };
  }
  return { success: false, error: lastError?.message || 'Could not connect to SilkPay server' };
};

export const DEFAULT_PAYMENT_CONFIG = {
  upiId: 'arvtrade@fam',
  upiName: 'ARV Exchange',
  qrNote: 'Scan & Pay via PhonePe, Paytm, GPay, or any UPI App',
  silkPayEnabled: true,
};

/**
 * Fetch Platform Recharge UPI / Payment Configuration
 */
export const fetchPlatformPaymentConfig = async () => {
  try {
    if (db && isFirebaseReady) {
      const configDoc = await getDoc(doc(db, 'platform_config', 'payment'));
      if (configDoc.exists()) {
        const data = configDoc.data();
        return { ...DEFAULT_PAYMENT_CONFIG, ...data };
      }
    }
  } catch (e) {
    console.warn('[Firebase config fetch]:', e.message);
  }
  try {
    const local = localStorage.getItem('arv_platform_payment_config');
    if (local) return { ...DEFAULT_PAYMENT_CONFIG, ...JSON.parse(local) };
  } catch {}
  return DEFAULT_PAYMENT_CONFIG;
};

/**
 * Update Platform Recharge UPI / Payment Configuration
 */
export const updatePlatformPaymentConfig = async (newConfig) => {
  const merged = { ...DEFAULT_PAYMENT_CONFIG, ...newConfig, updatedAt: new Date().toISOString() };
  try {
    if (db && isFirebaseReady) {
      await setDoc(doc(db, 'platform_config', 'payment'), merged, { merge: true });
    }
  } catch (e) {
    console.warn('[Firebase config save]:', e.message);
  }
  try {
    localStorage.setItem('arv_platform_payment_config', JSON.stringify(merged));
  } catch {}
  return { success: true, config: merged };
};

/**
 * Real-time listener for Platform Recharge UPI / Payment Configuration
 */
export const subscribeToPlatformPaymentConfig = (onUpdate) => {
  if (!db || !isFirebaseReady) {
    onUpdate(DEFAULT_PAYMENT_CONFIG);
    return () => {};
  }
  try {
    return onSnapshot(doc(db, 'platform_config', 'payment'), (docSnap) => {
      if (docSnap.exists()) {
        onUpdate({ ...DEFAULT_PAYMENT_CONFIG, ...docSnap.data() });
      } else {
        onUpdate(DEFAULT_PAYMENT_CONFIG);
      }
    }, () => {
      onUpdate(DEFAULT_PAYMENT_CONFIG);
    });
  } catch {
    onUpdate(DEFAULT_PAYMENT_CONFIG);
    return () => {};
  }
};

/**
 * SilkPay Payin (Collections API) Gateway Integration
 * Generates branded cashier payment link & QR
 * Gateway Token: gw_2d95805008dfdc532b71f80f5cf2c66a20e9de366d5f61e9f3c2a70afc138194
 */
export const createSilkPayPayin = async ({
  amount,
  payinName = 'ARV Trader',
  payinPhone = '9876543210',
  payinEmail = 'trader@arvglobal.com',
  orderId,
}) => {
  const merchantOrderNo = orderId || `ORD-${Date.now()}`;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://walthx-1b87d.firebaseapp.com';
  
  const payload = {
    merchantOrderNo,
    amount: Number(amount).toFixed(2),
    currency: 'INR',
    payinName: payinName || 'ARV Trader',
    payinPhone: (payinPhone || '9876543210').replace(/\D/g, '').slice(-10),
    payinEmail: payinEmail || 'trader@arvglobal.com',
    notifyUrl: 'https://walthx-1b87d.firebaseapp.com/api/payin-webhook',
    returnUrl: `${origin}/?payin=success&orderNo=${merchantOrderNo}`,
  };

  try {
    const res = await callSilkPayApi('/merchant/api/payin/create', 'POST', payload);

    if (res.success && res.data?.cashierUrl) {
      return {
        success: true,
        merchantOrderNo: res.data.merchantOrderNo || merchantOrderNo,
        gatewayOrderNo: res.data.gatewayOrderNo,
        cashierUrl: res.data.cashierUrl,
        amount: res.data.amount || amount,
        data: res.data,
      };
    } else {
      return {
        success: false,
        error: res.error || 'Unable to generate cashier link from payment gateway',
        code: res.code,
      };
    }
  } catch (err) {
    console.warn('[SilkPay Payin network notice]:', err.message);
    return {
      success: false,
      error: 'Could not connect to SilkPay server. Please check your network or try again.',
    };
  }
};
export const createBladePayPayin = createSilkPayPayin;

/**
 * Check SilkPay Payin Transaction Status (Query API)
 */
export const checkSilkPayPayinStatus = async (orderNo) => {
  try {
    const res = await callSilkPayApi('/merchant/api/payin/query', 'POST', { orderNo, merchantOrderNo: orderNo });

    if (res.success && res.data) {
      const data = res.data;
      const isPaid = Boolean(
        data.isPaid === true ||
        data.status === 'PAID' ||
        data.payinState === 2 ||
        data.payInState === 2 ||
        (data.payinStateName || '').toLowerCase() === 'success'
      );
      return {
        success: true,
        isPaid,
        status: data.status || (isPaid ? 'PAID' : 'PENDING'),
        utr: data.utr || '',
        actualAmount: Number(data.actualAmount || data.amount || 0),
        data,
      };
    }
    return { success: false, error: res.error || 'Order query returned non-zero code', code: res.code };
  } catch (err) {
    console.warn('[SilkPay Payin Query notice]:', err.message);
    return { success: false, error: err.message };
  }
};
export const checkBladePayPayinStatus = checkSilkPayPayinStatus;

/**
 * SilkPay Bank Payout (V2) & UPI Payout (V3) Gateway Integration
 * Automatically dispatches IMPS/NEFT bank transfers directly to beneficiary
 * Gateway Token: gw_2d95805008dfdc532b71f80f5cf2c66a20e9de366d5f61e9f3c2a70afc138194
 */
export const executeSilkPayPayout = async ({
  amount,
  bankDetails = {},
  upiId,
  accountNumber,
  ifscCode,
  bankName,
  recipientName = 'ARV User',
  recipientPhone = '9876543210',
  orderId,
}) => {
  const merchantOrderNo = orderId || `WD-${Date.now()}`;
  const accNo = (accountNumber || bankDetails.accountNumber || upiId || bankDetails.upiId || '').toString().trim();
  const ifsc = (ifscCode || bankDetails.ifscCode || '').toString().toUpperCase().trim();
  const bName = (bankName || bankDetails.bankName || 'Bank').toString().trim();
  const name = (recipientName || bankDetails.accountHolder || 'ARV User').toString().trim();
  const phone = (recipientPhone || '9876543210').toString().replace(/\D/g, '').slice(-10);

  // If IFSC is present (>=4 chars) and account number is not a UPI VPA, use V2 (Bank IMPS/NEFT Payout)
  const isBankPayout = Boolean(ifsc && ifsc.length >= 4 && !accNo.includes('@'));
  const version = isBankPayout ? 'V2' : 'V3';

  const payload = {
    merchantOrderNo,
    version,
    amount: Number(amount).toFixed(2),
    cashNumber: accNo,
    cashName: name || 'ARV User',
    cashPhone: phone || '9876543210',
    notifyUrl: 'https://walthx-1b87d.firebaseapp.com/api/payout-webhook',
  };

  if (isBankPayout) {
    payload.ifsc = ifsc;
    payload.bankName = bName || 'Bank';
  }

  try {
    const res = await callSilkPayApi('/merchant/api/payout/create', 'POST', payload);

    if (res.success && res.data) {
      return {
        success: true,
        gatewayOrderNo: res.data.gatewayOrderNo || merchantOrderNo,
        settleAmount: res.data.settleAmount || amount,
        feeCharged: res.data.feeCharged || 0,
        cashState: res.data.cashState || 1,
        data: res.data,
      };
    } else {
      const errorMap = {
        1001: 'Missing or invalid Bearer API Token.',
        1004: 'Merchant payout wallet has insufficient balance. Please recharge your SilkPay merchant wallet.',
        1005: 'Duplicate withdrawal order reference.',
        1006: 'Amount is outside allowed payout limits (Min ₹300).',
        1007: 'Amount exceeds maximum single payout limit.',
        2001: 'Upstream Banking / UPI gateway error. Check account number and IFSC.',
      };
      const errorMessage = errorMap[res.code] || res.error || `Payout gateway returned code ${res.code}`;
      return { success: false, error: errorMessage, code: res.code };
    }
  } catch (err) {
    console.warn('[SilkPay Payout network notice]:', err.message);
    return {
      success: false,
      error: `Could not connect to SilkPay Payout Gateway: ${err.message}`,
    };
  }
};
export const executeBladePayPayout = executeSilkPayPayout;

/**
 * Fetch Real-time SilkPay Gateway Wallet Balance & Volumes
 */
export const fetchSilkPayBalance = async () => {
  try {
    const res = await callSilkPayApi('/merchant/api/balance', 'GET');
    if (res.success && res.data) {
      return {
        success: true,
        availableBalance: Number(res.data.availableBalance || 0),
        pendingBalance: Number(res.data.pendingBalance || 0),
        totalPayinVolume: Number(res.data.totalPayinVolume || 0),
        totalPayoutVolume: Number(res.data.totalPayoutVolume || 0),
        data: res.data,
      };
    }
    return { success: false, error: res.error || 'Could not fetch gateway balance' };
  } catch (err) {
    return { success: false, error: err.message };
  }
};

/**
 * ============================================================================
 * SIR ADMIN DASHBOARD FIREBASE CONTROL LAYER
 * ============================================================================
 */

/**
 * Fetch all registered users from Firestore
 */
export const fetchAdminAllUsers = async () => {
  try {
    if (!db || !isFirebaseReady) return { success: false, users: [] };
    const querySnap = await getDocs(collection(db, 'users'));
    const users = [];
    querySnap.forEach((docSnap) => {
      users.push({ id: docSnap.id, ...docSnap.data() });
    });
    return { success: true, users };
  } catch (err) {
    console.error('[Admin] Fetch users error:', err);
    return { success: false, users: [], error: err.message };
  }
};

/**
 * Fetch all withdrawal requests from Firestore
 */
export const fetchAdminWithdrawals = async () => {
  try {
    if (!db || !isFirebaseReady) return { success: false, withdrawals: [] };
    const querySnap = await getDocs(collection(db, 'withdrawals'));
    const withdrawals = [];
    querySnap.forEach((docSnap) => {
      withdrawals.push({ id: docSnap.id, ...docSnap.data() });
    });
    // Sort descending by creation date
    withdrawals.sort((a, b) => {
      const timeA = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : new Date(a.requestDate || 0).getTime();
      const timeB = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : new Date(b.requestDate || 0).getTime();
      return timeB - timeA;
    });
    return { success: true, withdrawals };
  } catch (err) {
    console.error('[Admin] Fetch withdrawals error:', err);
    return { success: false, withdrawals: [], error: err.message };
  }
};

/**
 * Fetch all platform transactions
 */
export const fetchAdminTransactions = async () => {
  try {
    if (!db || !isFirebaseReady) return { success: false, transactions: [] };
    const querySnap = await getDocs(collection(db, 'transactions'));
    const transactions = [];
    querySnap.forEach((docSnap) => {
      transactions.push({ id: docSnap.id, ...docSnap.data() });
    });
    transactions.sort((a, b) => {
      const timeA = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : new Date(a.date || 0).getTime();
      const timeB = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : new Date(b.date || 0).getTime();
      return timeB - timeA;
    });
    return { success: true, transactions };
  } catch (err) {
    console.error('[Admin] Fetch transactions error:', err);
    return { success: false, transactions: [], error: err.message };
  }
};

/**
 * Admin: Approve a withdrawal request
 * Automatically dispatches IMPS/NEFT transfer via BladePay Payout API
 */
export const adminApproveWithdrawal = async (
  withdrawalDocId,
  txReference,
  userPhone,
  withdrawalData = null,
  options = { autoGatewayPayout: true }
) => {
  try {
    if (!db || !isFirebaseReady) return { success: false, error: 'Firebase offline' };

    let gatewayResult = null;
    let payoutNote = 'Approved manually by Sir Admin';
    let gatewayOrderNo = '';
    let feeCharged = 0;

    // If auto gateway payout requested and withdrawalData available
    if (options.autoGatewayPayout && withdrawalData) {
      const netAmt = Number(withdrawalData.netReceived || withdrawalData.amount || 0);
      if (netAmt > 0) {
        gatewayResult = await executeBladePayPayout({
          amount: netAmt,
          bankDetails: withdrawalData.bankDetails || {},
          recipientName: withdrawalData.bankDetails?.accountHolder || 'ARV User',
          recipientPhone: userPhone || withdrawalData.userPhone,
          orderId: txReference || `WD-${Date.now()}`,
        });

        if (!gatewayResult.success) {
          return {
            success: false,
            gatewayFailed: true,
            error: gatewayResult.error || 'Gateway payout failed',
            code: gatewayResult.code,
          };
        }

        gatewayOrderNo = gatewayResult.gatewayOrderNo || '';
        feeCharged = gatewayResult.feeCharged || 0;
        payoutNote = `Auto Payout Dispatched via SilkPay Gateway (${gatewayOrderNo})`;
      }
    }

    // 1. Update withdrawal status in Firestore
    const withRef = doc(db, 'withdrawals', withdrawalDocId);
    const updatePayload = {
      status: 'Completed',
      approvedAt: serverTimestamp(),
      approvalNote: payoutNote,
      payoutMode: gatewayOrderNo ? 'SILKPAY_AUTO_GATEWAY' : 'MANUAL_SIR',
    };
    if (gatewayOrderNo) {
      updatePayload.gatewayOrderNo = gatewayOrderNo;
      updatePayload.feeCharged = feeCharged;
      updatePayload.payoutDispatched = true;
    }
    await updateDoc(withRef, updatePayload);

    // 2. Update transaction status in transactions collection
    if (txReference) {
      const txQuery = query(collection(db, 'transactions'), where('reference', '==', txReference));
      const txSnap = await getDocs(txQuery);
      txSnap.forEach(async (d) => {
        await updateDoc(doc(db, 'transactions', d.id), {
          status: 'Completed',
          gatewayOrderNo: gatewayOrderNo || null,
          note: payoutNote,
        });
      });
    }

    return {
      success: true,
      gatewayDispatched: Boolean(gatewayOrderNo),
      gatewayOrderNo,
      payoutNote,
    };
  } catch (err) {
    console.error('[Admin] Approve withdrawal error:', err);
    return { success: false, error: err.message };
  }
};

/**
 * Admin: Reject a withdrawal request and refund money back to user wallet
 */
export const adminRejectWithdrawal = async (withdrawalDocId, txReference, userPhone, refundAmount, reason = 'Bank details invalid') => {
  try {
    if (!db || !isFirebaseReady) return { success: false, error: 'Firebase offline' };

    // 1. Mark withdrawal document as Rejected
    const withRef = doc(db, 'withdrawals', withdrawalDocId);
    await updateDoc(withRef, {
      status: 'Rejected',
      rejectedAt: serverTimestamp(),
      rejectReason: reason,
    });

    // 2. Refund user's balance in users collection
    if (userPhone && refundAmount > 0) {
      const userRef = doc(db, 'users', userPhone);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const currentData = userSnap.data();
        const newCap = (Number(currentData.availableCapital) || 0) + Number(refundAmount);
        await updateDoc(userRef, {
          availableCapital: newCap,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    // 3. Update transaction record or log Refund
    if (txReference) {
      const txQuery = query(collection(db, 'transactions'), where('reference', '==', txReference));
      const txSnap = await getDocs(txQuery);
      txSnap.forEach(async (d) => {
        await updateDoc(doc(db, 'transactions', d.id), {
          status: 'Rejected & Refunded',
          rejectReason: reason,
        });
      });
    }

    // Also record a REFUND credit transaction
    await addDoc(collection(db, 'transactions'), {
      id: 'tx-ref-' + Date.now(),
      type: 'REFUND',
      title: 'Withdrawal Refund',
      userPhone,
      amount: Number(refundAmount),
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      reference: 'REF-' + Math.floor(100000 + Math.random() * 900000),
      status: 'Completed',
      isCredit: true,
      reason,
      createdAt: serverTimestamp(),
    });

    return { success: true };
  } catch (err) {
    console.error('[Admin] Reject withdrawal error:', err);
    return { success: false, error: err.message };
  }
};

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

/**
 * Admin: Update user details (balance, vip tier, password, blocked state)
 * Automatically credits One-Time VIP Upgrade Reward if upgraded to a higher VIP tier
 */
export const adminUpdateUser = async (userPhone, updatePayload) => {
  try {
    if (!db || !isFirebaseReady) return { success: false, error: 'Firebase offline' };
    const userRef = doc(db, 'users', userPhone);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      return { success: false, error: 'User does not exist in database' };
    }

    const userData = userSnap.data();
    const finalPayload = { ...updatePayload };
    let rewardGranted = 0;

    // Check VIP Upgrade One-time Reward
    if (updatePayload.vipLevel && updatePayload.vipLevel !== userData.vipLevel) {
      const newVip = updatePayload.vipLevel;
      const rewardAmt = VIP_REWARD_MAP[newVip] || 0;
      const claimedRewards = Array.isArray(userData.claimedVipRewards) ? [...userData.claimedVipRewards] : [];

      if (rewardAmt > 0 && !claimedRewards.includes(newVip)) {
        claimedRewards.push(newVip);
        finalPayload.claimedVipRewards = claimedRewards;

        // Add reward to available balance if balance isn't explicitly overwritten
        const baseCap = updatePayload.availableCapital !== undefined ? Number(updatePayload.availableCapital) : Number(userData.availableCapital || 0);
        finalPayload.availableCapital = Number((baseCap + rewardAmt).toFixed(2));
        rewardGranted = rewardAmt;

        // Record Reward Transaction
        await addDoc(collection(db, 'transactions'), {
          id: 'tx-rew-' + Date.now(),
          type: 'REWARD',
          title: `🎉 ${newVip} One-Time VIP Upgrade Reward`,
          userPhone,
          amount: rewardAmt,
          date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          reference: `REWARD-${newVip.replace(/\s+/g, '')}-${Date.now().toString().slice(-4)}`,
          status: 'Completed',
          isCredit: true,
          createdAt: serverTimestamp(),
        });
      }
    }

    // Record Deposit / Recharge modification if changed
    if (finalPayload.totalDeposit !== undefined && Number(finalPayload.totalDeposit) !== Number(userData.totalDeposit || 0)) {
      const depDiff = Number(finalPayload.totalDeposit) - Number(userData.totalDeposit || 0);
      try {
        await addDoc(collection(db, 'transactions'), {
          id: 'tx-dep-adj-' + Date.now(),
          type: depDiff > 0 ? 'RECHARGE' : 'DEPOSIT_DEDUCTION',
          title: depDiff > 0 ? 'Admin Recharge Credit (+)' : 'Admin Recharge Deduction (-)',
          userPhone,
          amount: Math.abs(depDiff),
          date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          reference: `RECH-MOD-${Date.now().toString().slice(-4)}`,
          status: 'Completed',
          isCredit: depDiff > 0,
          createdAt: serverTimestamp(),
        });
      } catch (tErr) {
        console.warn('[Admin] Failed to record deposit adjustment tx:', tErr);
      }
    }

    // Record Vault Balance modification if changed
    if (finalPayload.availableCapital !== undefined && Number(finalPayload.availableCapital) !== Number(userData.availableCapital || 0) && rewardGranted === 0) {
      const balDiff = Number(finalPayload.availableCapital) - Number(userData.availableCapital || 0);
      try {
        await addDoc(collection(db, 'transactions'), {
          id: 'tx-bal-adj-' + Date.now(),
          type: balDiff > 0 ? 'BONUS' : 'DEDUCTION',
          title: balDiff > 0 ? 'Admin Balance Credit (+)' : 'Admin Balance Deduction (-)',
          userPhone,
          amount: Math.abs(balDiff),
          date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          reference: `BAL-MOD-${Date.now().toString().slice(-4)}`,
          status: 'Completed',
          isCredit: balDiff > 0,
          createdAt: serverTimestamp(),
        });
      } catch (tErr) {
        console.warn('[Admin] Failed to record balance adjustment tx:', tErr);
      }
    }

    await updateDoc(userRef, {
      ...finalPayload,
      updatedAt: new Date().toISOString(),
    });

    return { success: true, rewardGranted };
  } catch (err) {
    console.error('[Admin] Update user error:', err);
    return { success: false, error: err.message };
  }
};

/**
 * Admin: Manual Credit / Recharge funds directly to user
 * Also triggers 10% referral bonus to inviter automatically
 */
export const adminCreditRecharge = async (userPhone, amount, utr = 'DIRECT-CREDIT', remark = 'Manual Recharge by Sir') => {
  try {
    if (!db || !isFirebaseReady) return { success: false, error: 'Firebase offline' };
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) return { success: false, error: 'Invalid amount' };

    const userRef = doc(db, 'users', userPhone);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      return { success: false, error: 'User does not exist in database' };
    }

    const userData = userSnap.data();
    const newCapital = (Number(userData.availableCapital) || 0) + numAmount;
    const newTotalDeposit = (Number(userData.totalDeposit) || 0) + numAmount;

    await updateDoc(userRef, {
      availableCapital: newCapital,
      totalDeposit: newTotalDeposit,
      updatedAt: new Date().toISOString(),
    });

    // Record Transaction
    await addDoc(collection(db, 'transactions'), {
      id: 'tx-adm-' + Date.now(),
      type: 'RECHARGE',
      title: 'Admin Recharge Credit',
      userPhone,
      amount: numAmount,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      reference: utr || ('ADM-' + Math.floor(100000 + Math.random() * 900000)),
      status: 'Completed',
      isCredit: true,
      remark,
      createdAt: serverTimestamp(),
    });

    // Automatically credit 10% referral bonus to inviter
    try {
      await creditReferralBonus(userPhone, numAmount);
    } catch (refErr) {
      console.warn('[Referral Bonus sync notice]:', refErr.message);
    }

    return { success: true, newCapital, newTotalDeposit };
  } catch (err) {
    console.error('[Admin] Manual credit error:', err);
    return { success: false, error: err.message };
  }
};

/**
 * User: Submit Recharge Request / 12-digit UTR for automatic or manual credit
 * Includes anti-duplicate UTR validation to prevent duplicate / multiplied recharges
 */
export const submitUserRechargeRequest = async ({
  userPhone,
  amount,
  utr,
  method = 'SilkPay UPI',
  autoCredit = false,
  markCompleted = false,
}) => {
  try {
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) return { success: false, error: 'Invalid recharge amount' };
    if (!userPhone) return { success: false, error: 'User phone required' };

    const cleanUtr = (utr || '').toString().trim();
    const rechargeId = 'RCH-' + Date.now();

    // 1. Anti-Duplicate Check: Prevent same UTR from being submitted multiple times
    if (cleanUtr && db && isFirebaseReady) {
      try {
        const qCheck = query(collection(db, 'recharges'), where('utr', '==', cleanUtr));
        const checkSnap = await getDocs(qCheck);
        if (!checkSnap.empty) {
          const existing = checkSnap.docs[0].data();
          if (existing.status === 'Completed') {
            return { success: false, error: 'This UTR / Reference has already been credited.' };
          }
          return { success: false, error: 'This UTR / Reference is already submitted and pending verification.' };
        }
      } catch (checkErr) {
        console.warn('[Recharge check notice]:', checkErr.message);
      }
    }

    const isFinalCompleted = autoCredit || markCompleted;
    const rechargeDoc = {
      rechargeId,
      userPhone,
      amount: numAmount,
      utr: cleanUtr || ('BP-' + Date.now().toString().slice(-8)),
      method,
      status: isFinalCompleted ? 'Completed' : 'Pending Verification',
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      time: new Date().toLocaleTimeString(),
      createdAt: serverTimestamp(),
    };

    if (db && isFirebaseReady) {
      // 2. Save to recharges collection
      await addDoc(collection(db, 'recharges'), rechargeDoc);

      // 3. If autoCredit is explicitly true, update user balance in Firestore & trigger 10% referral bonus
      if (autoCredit) {
        const userRef = doc(db, 'users', userPhone);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data();
          const newCapital = (Number(userData.availableCapital) || 0) + numAmount;
          const newTotalDeposit = (Number(userData.totalDeposit) || 0) + numAmount;

          await updateDoc(userRef, {
            availableCapital: newCapital,
            totalDeposit: newTotalDeposit,
            updatedAt: new Date().toISOString(),
          });
        }

        // 4. Record in transactions collection
        await addDoc(collection(db, 'transactions'), {
          id: 'tx-dep-' + Date.now(),
          type: 'DEPOSIT',
          title: `${method} Ingress`,
          userPhone,
          amount: numAmount,
          date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          reference: cleanUtr || rechargeDoc.utr,
          status: 'Completed',
          isCredit: true,
          createdAt: serverTimestamp(),
        });

        // 5. Trigger 10% referral bonus
        try {
          await creditReferralBonus(userPhone, numAmount);
        } catch (refErr) {
          console.warn('[Referral bonus auto credit notice]:', refErr.message);
        }
      }
    }

    return { success: true, recharge: rechargeDoc };
  } catch (err) {
    console.error('[Firebase] Submit recharge error:', err);
    return { success: false, error: err.message };
  }
};

/**
 * Admin: Fetch all recharge requests & UTR submissions from Firestore
 */
export const fetchAdminRecharges = async () => {
  try {
    if (!db || !isFirebaseReady) return { success: false, recharges: [] };
    const querySnap = await getDocs(collection(db, 'recharges'));
    const recharges = [];
    querySnap.forEach((docSnap) => {
      recharges.push({ id: docSnap.id, ...docSnap.data() });
    });
    // Sort newest first
    recharges.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    return { success: true, recharges };
  } catch (err) {
    console.error('[Admin] Fetch recharges error:', err);
    return { success: false, recharges: [], error: err.message };
  }
};

/**
 * Admin: Approve a pending recharge request
 * Automatically credits user balance AND gives 10% referral bonus to inviter
 */
export const adminApproveRecharge = async (rechargeDocId, userPhone, amount, utr) => {
  try {
    if (!db || !isFirebaseReady) return { success: false, error: 'Firebase offline' };
    const numAmount = Number(amount);

    // 1. Mark recharge doc as Completed
    const rchRef = doc(db, 'recharges', rechargeDocId);
    await updateDoc(rchRef, {
      status: 'Completed',
      approvedAt: serverTimestamp(),
    });

    // 2. Update user's capital & deposit
    if (userPhone && numAmount > 0) {
      const userRef = doc(db, 'users', userPhone);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const userData = userSnap.data();
        const newCap = (Number(userData.availableCapital) || 0) + numAmount;
        const newDep = (Number(userData.totalDeposit) || 0) + numAmount;
        await updateDoc(userRef, {
          availableCapital: newCap,
          totalDeposit: newDep,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    // 3. Record Completed transaction
    await addDoc(collection(db, 'transactions'), {
      id: 'tx-dep-appr-' + Date.now(),
      type: 'DEPOSIT',
      title: 'SilkPay Recharge Ingress',
      userPhone,
      amount: numAmount,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      reference: utr || ('DEP-' + Math.floor(100000 + Math.random() * 900000)),
      status: 'Completed',
      isCredit: true,
      createdAt: serverTimestamp(),
    });

    // 4. Automatically credit 10% referral bonus to the inviter
    try {
      await creditReferralBonus(userPhone, numAmount);
    } catch (refErr) {
      console.warn('[Referral Bonus on approval notice]:', refErr.message);
    }

    return { success: true };
  } catch (err) {
    console.error('[Admin] Approve recharge error:', err);
    return { success: false, error: err.message };
  }
};

/**
 * Admin: Reject a recharge request
 */
export const adminRejectRecharge = async (rechargeDocId, reason = 'UTR Invalid / Unpaid') => {
  try {
    if (!db || !isFirebaseReady) return { success: false, error: 'Firebase offline' };
    const rchRef = doc(db, 'recharges', rechargeDocId);
    await updateDoc(rchRef, {
      status: 'Rejected',
      rejectReason: reason,
      rejectedAt: serverTimestamp(),
    });
    return { success: true };
  } catch (err) {
    console.error('[Admin] Reject recharge error:', err);
    return { success: false, error: err.message };
  }
};
