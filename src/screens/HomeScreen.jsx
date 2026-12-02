import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  Church,
  MessageCircle,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import ParishBanner from '../components/ParishBanner';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatDateTime, formatTimeSlot } from '../lib/serviceAssets';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning,';
  if (hour < 18) return 'Good afternoon,';
  return 'Good evening,';
}

export default function HomeScreen({ onNavigate, onOpenAdmin, onOpenPriest }) {
  const { displayName, initials, isAdmin, isPriest, isServer, user } = useAuth();
  const [stats, setStats] = useState({ active: 0, completed: 0 });
  const [latestRequest, setLatestRequest] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;

    async function loadSummary() {
      try {
        const { requests: data } = await api.get('/api/requests?scope=own');
        if (!active || !data) return;
        const activeCount = data.filter((r) => r.status === 'active').length;
        const completedCount = data.filter((r) => r.status === 'completed').length;
        setStats({ active: activeCount, completed: completedCount });
        setLatestRequest(data[0] || null);
      } catch {
        // ignore summary fetch error on home
      }
    }

    loadSummary();
    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <div className="pb-28">
      {/* Top White / Surface Header matching Figma Home */}
      <div
        className="rounded-b-[28px] px-5 pb-5 pt-5 shadow-sm transition-colors"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold shadow-sm"
              style={{ backgroundColor: '#FFD400', color: '#5C3409' }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                {getGreeting()}
              </p>
              <h1
                className="truncate text-lg font-extrabold leading-tight"
                style={{ color: 'var(--text-heading)' }}
              >
                {displayName}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {(isPriest || isServer) && (
              <button
                type="button"
                onClick={onOpenPriest}
                className="flex items-center gap-1 rounded-full bg-[#FFD400] px-2.5 py-1.5 text-[11px] font-extrabold text-[#5C3409] shadow-sm transition active:scale-95"
              >
                <Navigation size={13} />
                {isServer ? 'Server Visits' : 'My Visits'}
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="flex items-center gap-1 rounded-full bg-[#5C3409] px-2.5 py-1.5 text-[11px] font-bold text-[#FFD400] shadow-sm transition active:scale-95"
              >
                <ShieldCheck size={13} />
                Admin
              </button>
            )}
          </div>
        </div>

        {/* Hero Schedule Poster Card inside white header */}
        <div className="mt-4">
          <ParishBanner />
        </div>
      </div>

      {/* Main Canvas Content */}
      <div className="space-y-3.5 px-4 pt-4">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('requests')}
            className="rounded-2xl p-4 text-left shadow-sm transition active:scale-[0.98]"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Active Requests
            </span>
            <p
              className="mt-1 text-2xl font-extrabold"
              style={{ color: 'var(--text-heading)' }}
            >
              {stats.active}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('requests')}
            className="rounded-2xl p-4 text-left shadow-sm transition active:scale-[0.98]"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Completed
            </span>
            <p
              className="mt-1 text-2xl font-extrabold"
              style={{ color: 'var(--text-heading)' }}
            >
              {stats.completed}
            </p>
          </button>
        </div>

        {/* Latest Request Status */}
        {latestRequest && (
          <button
            type="button"
            onClick={() => onNavigate('requests')}
            className="flex w-full items-center justify-between rounded-2xl p-4 text-left shadow-sm transition active:scale-[0.99]"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-heading)' }}
              >
                <CalendarCheck2 size={20} />
              </div>
              <div>
                <p className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Latest Request
                </p>
                <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  {latestRequest.services?.name || 'Service Request'} •{' '}
                  {formatDateTime(latestRequest.preferred_date)}
                  {latestRequest.preferred_time
                    ? ` (${formatTimeSlot(latestRequest.preferred_time)})`
                    : ''}
                </p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                latestRequest.status === 'completed'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {latestRequest.status}
            </span>
          </button>
        )}

        {/* Quick Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onNavigate('services')}
            className="flex w-full items-center justify-between rounded-2xl p-4 text-left shadow-sm transition active:scale-[0.99]"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: '#FFD400', color: '#5C3409' }}
              >
                <Church size={20} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Request a Parish Service
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Baptism, Mass Intention, Candles, Wedding & more
                </p>
              </div>
            </div>
            <ArrowRight size={18} style={{ color: 'var(--text-muted)' }} />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('messages')}
            className="flex w-full items-center justify-between rounded-2xl p-4 text-left shadow-sm transition active:scale-[0.99]"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-heading)' }}
              >
                <MessageCircle size={20} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Message Parish Office
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Ask questions about requirements or schedules
                </p>
              </div>
            </div>
            <ArrowRight size={18} style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>
      </div>
    </div>
  );
}
