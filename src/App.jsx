import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import BottomNav from './components/BottomNav';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import AdminScreen from './screens/AdminScreen';
import AuthScreen from './screens/AuthScreen';
import HomeScreen from './screens/HomeScreen';
import MessagesScreen from './screens/MessagesScreen';
import PriestScreen from './screens/PriestScreen';
import ProfileScreen from './screens/ProfileScreen';
import RequestsScreen from './screens/RequestsScreen';
import ServicesScreen from './screens/ServicesScreen';

function AppShell() {
  const { session, loading, isAdmin, isPriest, isServer } = useAuth();
  const [activeTab, setActiveTab] = useState('home');
  const [overlayView, setOverlayView] = useState(null); // null | 'admin' | 'priest'
  const [installPrompt, setInstallPrompt] = useState(null);
  const [dismissInstall, setDismissInstall] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  if (loading) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center"
        style={{ backgroundColor: 'var(--bg-canvas)' }}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#5C3409] border-t-transparent" />
          <p className="text-xs font-bold" style={{ color: 'var(--text-heading)' }}>
            Loading Parish App...
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  const handleTabChange = (tab) => {
    setOverlayView(null);
    setActiveTab(tab);
  };

  return (
    <div
      className="min-h-dvh transition-colors"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      {overlayView === 'admin' && isAdmin ? (
        <AdminScreen onBack={() => setOverlayView(null)} />
      ) : overlayView === 'priest' && (isPriest || isServer) ? (
        <PriestScreen onBack={() => setOverlayView(null)} />
      ) : (
        <>
          {activeTab === 'home' && (
            <HomeScreen
              onNavigate={handleTabChange}
              onOpenAdmin={() => setOverlayView('admin')}
              onOpenPriest={() => setOverlayView('priest')}
            />
          )}
          {activeTab === 'services' && (
            <ServicesScreen onRequestCreated={() => handleTabChange('requests')} />
          )}
          {activeTab === 'requests' && (
            <RequestsScreen onRequestService={() => handleTabChange('services')} />
          )}
          {activeTab === 'messages' && <MessagesScreen />}
          {activeTab === 'profile' && (
            <ProfileScreen
              onOpenAdmin={() => setOverlayView('admin')}
              onOpenPriest={() => setOverlayView('priest')}
            />
          )}
        </>
      )}

      <BottomNav activeTab={activeTab} onChangeTab={handleTabChange} />

      {installPrompt && !dismissInstall && (
        <div className="fixed left-0 right-0 top-3 z-50 flex justify-center px-4">
          <div className="flex w-full max-w-[400px] items-center justify-between gap-2 rounded-full bg-[#5C3409] px-4 py-2 text-white shadow-xl">
            <span className="text-xs font-bold">Install Parish Connect App</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleInstallClick}
                className="flex items-center gap-1 rounded-full bg-[#FFD400] px-3 py-1 text-[11px] font-extrabold text-[#5C3409]"
              >
                <Download size={12} /> Install
              </button>
              <button
                type="button"
                onClick={() => setDismissInstall(true)}
                aria-label="Dismiss install banner"
                className="rounded-full p-1 opacity-75 hover:opacity-100"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <div className="mx-auto min-h-dvh max-w-[430px] shadow-2xl">
          <AppShell />
        </div>
      </AuthProvider>
    </ThemeProvider>
  );
}
