import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { BottomNav } from './components/BottomNav';
import { HomeScreen } from './pages/HomeScreen';
import { TeamScreen } from './pages/TeamScreen';
import { QuantifyScreen } from './pages/QuantifyScreen';
import { OptionsScreen } from './pages/OptionsScreen';
import { WalletScreen } from './pages/WalletScreen';
import { MineScreen } from './pages/MineScreen';
import { InviteScreen } from './pages/InviteScreen';
import { AuthScreen } from './pages/AuthScreen';
import { CallPutTradeView } from './components/CallPutTradeView';
import { Modals } from './components/Modals';
import { SirAdminScreen } from './pages/SirAdminScreen';

const MainApp = () => {
  const { activeTab, activeView, user } = useApp();
  const [isSirMode, setIsSirMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    const search = window.location.search.toLowerCase();
    return path.includes('/sir') || hash.includes('sir') || search.includes('sir');
  });

  // Listen to route / hash changes for stealth /sir access
  useEffect(() => {
    const checkRoute = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const search = window.location.search.toLowerCase();
      if (path.includes('/sir') || hash.includes('sir') || search.includes('sir')) {
        setIsSirMode(true);
      } else {
        setIsSirMode(false);
      }
    };

    window.addEventListener('popstate', checkRoute);
    window.addEventListener('hashchange', checkRoute);
    return () => {
      window.removeEventListener('popstate', checkRoute);
      window.removeEventListener('hashchange', checkRoute);
    };
  }, []);

  // Stealth Sir Admin Panel View
  if (isSirMode) {
    return (
      <div className="w-100 min-vh-100" style={{ background: '#060a14' }}>
        <SirAdminScreen
          onExit={() => {
            setIsSirMode(false);
            if (window.location.hash.toLowerCase().includes('sir')) {
              window.location.hash = '';
            }
            if (window.location.pathname.toLowerCase().includes('/sir')) {
              window.history.pushState(null, '', '/');
            }
          }}
        />
      </div>
    );
  }

  // If user is not logged in or arrived via a referral link query parameter (?r=...)
  const isReferralLink = typeof window !== 'undefined' && 
    (window.location.search.includes('?r=') || window.location.search.includes('&r=') || window.location.pathname.includes('/register'));

  if (!user?.isLoggedIn) {
    return (
      <div className="mobile-container min-vh-100 position-relative">
        <AuthScreen />
      </div>
    );
  }

  if (activeView === 'auth') {
    return (
      <div className="mobile-container min-vh-100 position-relative">
        <AuthScreen />
      </div>
    );
  }

  if (activeView === 'call-put') {
    return (
      <div className="mobile-container min-vh-100 position-relative">
        <CallPutTradeView />
        <Modals />
      </div>
    );
  }

  if (activeView === 'invite') {
    return (
      <div className="mobile-container min-vh-100 position-relative">
        <InviteScreen />
        <Modals />
      </div>
    );
  }

  return (
    <div className="mobile-container min-vh-100 position-relative">
      <main>
        {activeTab === 'home' && <HomeScreen />}
        {activeTab === 'team' && <TeamScreen />}
        {activeTab === 'quantify' && <QuantifyScreen />}
        {activeTab === 'options' && <OptionsScreen />}
        {activeTab === 'wallet' && <WalletScreen />}
        {activeTab === 'mine' && <MineScreen />}
      </main>

      {/* Popups & Dialogs */}
      <Modals />

      {/* Bottom 5 Tabs Fixed Footer */}
      <BottomNav />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <div className="min-vh-100 d-flex justify-content-center align-items-start" style={{ backgroundColor: '#04060b' }}>
        <MainApp />
      </div>
    </AppProvider>
  );
}
