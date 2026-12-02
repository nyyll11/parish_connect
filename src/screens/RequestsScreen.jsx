import { useEffect, useState } from 'react';
import { Calendar, ClipboardList, ExternalLink, MapPin, Plus, UserCheck } from 'lucide-react';
import HeaderCard from '../components/HeaderCard';
import { useAuth } from '../context/AuthContext';
import { buildGoogleMapsUrl } from '../lib/routing';
import { formatDateTime, formatTimeSlot, getServiceVisual } from '../lib/serviceAssets';
import { api } from '../lib/api';

export default function RequestsScreen({ onRequestService }) {
  const { user } = useAuth();
  const [filter, setFilter] = useState('active'); // 'active' | 'completed'
  const [requests, setRequests] = useState([]);
  const [priestMap, setPriestMap] = useState(new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;

    async function loadRequests() {
      setLoading(true);
      try {
        const [reqRes, profRes] = await Promise.all([
          api.get('/api/requests?scope=own'),
          api.get('/api/profiles'),
        ]);
        if (!active) return;
        setRequests(reqRes.requests || []);
        const staff = (profRes.profiles || []).filter((p) =>
          ['priest', 'server'].includes(p.role)
        );
        setPriestMap(new Map(staff.map((p) => [p.id, p])));
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    }

    loadRequests();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const filtered = requests.filter((r) => r.status === filter);

  return (
    <div className="pb-28">
      <HeaderCard
        title="Requests"
        rightAction={
          onRequestService && (
            <button
              type="button"
              onClick={onRequestService}
              className="flex items-center gap-1 rounded-full bg-[#5C3409] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition active:scale-95"
            >
              <Plus size={14} /> New
            </button>
          )
        }
      >
        {/* Active / Completed segmented toggle matching Figma */}
        <div
          className="grid grid-cols-2 rounded-full p-1"
          style={{ backgroundColor: 'var(--bg-input)' }}
        >
          {['active', 'completed'].map((tab) => {
            const isSelected = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className="rounded-full py-2 text-xs font-bold capitalize transition"
                style={{
                  backgroundColor: isSelected ? '#5C3409' : 'transparent',
                  color: isSelected ? '#FFFFFF' : 'var(--text-muted)',
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </HeaderCard>

      <div className="space-y-3 px-4 pt-4">
        {loading ? (
          [...Array(3)].map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl"
              style={{ backgroundColor: 'var(--bg-card)' }}
            />
          ))
        ) : filtered.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center shadow-sm"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <ClipboardList size={36} className="opacity-40" style={{ color: 'var(--text-heading)' }} />
            <p className="mt-3 text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              No {filter} requests yet
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              {filter === 'active'
                ? 'Choose a service from the Services tab to submit a request.'
                : 'Completed parish requests will appear here.'}
            </p>
            {filter === 'active' && onRequestService && (
              <button
                type="button"
                onClick={onRequestService}
                className="mt-4 rounded-full bg-[#5C3409] px-5 py-2 text-xs font-bold text-white shadow-sm"
              >
                Browse Services
              </button>
            )}
          </div>
        ) : (
          filtered.map((req) => {
            const visual = getServiceVisual(req.services);
            return (
              <div
                key={req.id}
                className="rounded-2xl p-4 shadow-sm"
                style={{ backgroundColor: 'var(--bg-card)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
                      style={{ backgroundColor: 'var(--bg-input)' }}
                    >
                      {visual.emoji}
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                        {req.services?.name || 'Parish Service'}
                      </h3>
                      <p
                        className="mt-0.5 flex items-center gap-1 text-xs font-medium"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Calendar size={12} />
                        Preferred: {formatDateTime(req.preferred_date)}
                        {req.preferred_time ? ` • ${formatTimeSlot(req.preferred_time)}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                      req.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>

                {req.notes && (
                  <p
                    className="mt-3 rounded-xl px-3 py-2 text-xs leading-relaxed"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {req.notes}
                  </p>
                )}

                {(req.assigned_priest_id || req.assigned_server_id) && (
                  <div
                    className="mt-2.5 space-y-1 rounded-xl px-3 py-2 text-xs font-bold"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      color: 'var(--text-heading)',
                    }}
                  >
                    {req.assigned_priest_id && priestMap.get(req.assigned_priest_id) && (
                      <p className="flex items-center gap-1.5">
                        <UserCheck size={14} />
                        Assigned Priest: Fr.{' '}
                        {[
                          priestMap.get(req.assigned_priest_id).first_name,
                          priestMap.get(req.assigned_priest_id).last_name,
                        ]
                          .filter(Boolean)
                          .join(' ') || priestMap.get(req.assigned_priest_id).email}
                      </p>
                    )}
                    {req.assigned_server_id && priestMap.get(req.assigned_server_id) && (
                      <p className="flex items-center gap-1.5">
                        <UserCheck size={14} />
                        Server:{' '}
                        {[
                          priestMap.get(req.assigned_server_id).first_name,
                          priestMap.get(req.assigned_server_id).last_name,
                        ]
                          .filter(Boolean)
                          .join(' ') || priestMap.get(req.assigned_server_id).email}
                      </p>
                    )}
                  </div>
                )}

                {req.location_lat != null && req.location_lng != null && (
                  <div
                    className="mt-2.5 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                    style={{ backgroundColor: 'var(--bg-input)' }}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <MapPin size={14} className="shrink-0 text-amber-700" />
                      <span className="truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                        {req.location_address || `${req.location_lat}, ${req.location_lng}`}
                      </span>
                    </div>
                    <a
                      href={buildGoogleMapsUrl({ lat: req.location_lat, lng: req.location_lng })}
                      target="_blank"
                      rel="noreferrer"
                      className="flex shrink-0 items-center gap-1 font-bold text-[#5C3409] hover:underline"
                    >
                      Map <ExternalLink size={11} />
                    </a>
                  </div>
                )}

                <p className="mt-2.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  Submitted {formatDateTime(req.created_at)}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
