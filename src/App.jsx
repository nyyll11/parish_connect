import { useState } from 'react';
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
