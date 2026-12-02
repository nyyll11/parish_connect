import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  LocateFixed,
  MapPin,
  Navigation,
  RotateCcw,
  Route,
  Share2,
  Square,
} from 'lucide-react';
import HeaderCard from '../components/HeaderCard';
import LeafletMap from '../components/LeafletMap';
import { useAuth } from '../context/AuthContext';
import {
  buildVisitSlipText,
  DEFAULT_PARISH_ORIGIN,
  fetchDrivingRoute,
  getBrowserLocation,
  haversineKm,
  orderNearestStops,
  shareOrCopyText,
  watchBrowserLocation,
} from '../lib/routing';
import { formatDateTime, formatTimeSlot, getServiceVisual } from '../lib/serviceAssets';
import { api } from '../lib/api';

function StepIcon({ icon, size = 18 }) {
  if (icon === 'left') return <CornerUpLeft size={size} />;
  if (icon === 'right') return <CornerUpRight size={size} />;
  if (icon === 'uturn') return <RotateCcw size={size} />;
  if (icon === 'arrive') return <Flag size={size} />;
  return <ArrowUp size={size} />;
}

export default function PriestScreen({ onBack }) {
  const { user, isServer } = useAuth();
  const [statusFilter, setStatusFilter] = useState('active'); // 'active' | 'completed'
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchErr, setFetchErr] = useState('');
  const [shareNotice, setShareNotice] = useState('');

  const [origin, setOrigin] = useState(DEFAULT_PARISH_ORIGIN);
  const [locating, setLocating] = useState(false);

  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [orderedIds, setOrderedIds] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null); // { label, distanceKm, durationMin, polyline, steps, waypoints, isFallback }
  const [routingBusy, setRoutingBusy] = useState(false);

  // In-App Live Navigation state
  const [isNavigating, setIsNavigating] = useState(false);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [showStepsList, setShowStepsList] = useState(false);
  const [focusPoint, setFocusPoint] = useState(null);
  const stopWatchRef = useRef(null);

  const loadVisits = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setFetchErr('');

    try {
      const [{ requests: rows }, { profiles: profData }] = await Promise.all([
        api.get('/api/requests?scope=assigned'),
        api.get('/api/profiles'),
      ]);

      const profileMap = new Map((profData || []).map((p) => [p.id, p]));
      setRequests(
        (rows || []).map((r) => ({
          ...r,
          requester: profileMap.get(r.user_id) || null,
          assignedPriest: r.assigned_priest_id
            ? profileMap.get(r.assigned_priest_id) || null
            : null,
          assignedServer: r.assigned_server_id
            ? profileMap.get(r.assigned_server_id) || null
            : null,
        }))
      );
    } catch (error) {
      setFetchErr(error?.message || 'Unable to load assigned visits.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  // Clean up GPS watcher on unmount
  useEffect(() => {
    return () => {
      stopWatchRef.current?.();
    };
  }, []);

  const stopNavigation = useCallback(() => {
    stopWatchRef.current?.();
    stopWatchRef.current = null;
    setIsNavigating(false);
    setFocusPoint(null);
  }, []);

  const filteredRequests = useMemo(() => {
    const base = requests.filter((r) => r.status === statusFilter);
    if (!orderedIds || statusFilter !== 'active') return base;

    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    return [...base].sort((a, b) => {
      const aIdx = orderMap.has(a.id) ? orderMap.get(a.id) : 9999;
      const bIdx = orderMap.has(b.id) ? orderMap.get(b.id) : 9999;
      return aIdx - bIdx;
    });
  }, [requests, statusFilter, orderedIds]);

  const pinnedMarkers = useMemo(
    () =>
      filteredRequests
        .filter((r) => r.location_lat != null && r.location_lng != null)
        .map((r) => {
          const person =
            [r.requester?.first_name, r.requester?.last_name].filter(Boolean).join(' ') ||
            r.requester?.email ||
            'Parishioner';
          return {
            id: r.id,
            lat: Number(r.location_lat),
            lng: Number(r.location_lng),
            title: `${r.services?.name || 'Visit'} — ${person}`,
            subtitle: r.location_address || `${r.location_lat}, ${r.location_lng}`,
          };
        }),
    [filteredRequests]
  );

  const handleUseMyGps = async () => {
    setLocating(true);
    setFetchErr('');
    try {
      const coords = await getBrowserLocation();
      setOrigin({ ...coords, label: 'My Current Location' });
    } catch (err) {
      setFetchErr(err?.message || 'Could not access GPS.');
    } finally {
      setLocating(false);
    }
  };

  const handleRouteToRequest = async (req) => {
    if (req.location_lat == null || req.location_lng == null) return;
    stopNavigation();
    setSelectedRequestId(req.id);
    setRoutingBusy(true);
    setActiveStepIdx(0);
    setFocusPoint(null);

    const dest = { lat: Number(req.location_lat), lng: Number(req.location_lng) };
    const result = await fetchDrivingRoute([origin, dest]);
    const person =
      [req.requester?.first_name, req.requester?.last_name].filter(Boolean).join(' ') ||
      'Parishioner';

    if (result) {
      setRouteInfo({
        ...result,
        label: `${req.services?.name || 'Visit'} • ${person}`,
        waypoints: [dest],
      });
    }
    setRoutingBusy(false);
  };

  const handleOptimizeMultiStop = async () => {
    const pinnedActive = requests.filter(
      (r) => r.status === 'active' && r.location_lat != null && r.location_lng != null
    );
    if (pinnedActive.length === 0) return;

    stopNavigation();
    setRoutingBusy(true);
    setActiveStepIdx(0);
    setFocusPoint(null);

    const stops = pinnedActive.map((r) => ({
      id: r.id,
      lat: Number(r.location_lat),
      lng: Number(r.location_lng),
    }));

    const ordered = orderNearestStops(origin, stops);
    setOrderedIds(ordered.map((s) => s.id));
    setSelectedRequestId(ordered[0].id);

    const result = await fetchDrivingRoute([origin, ...ordered]);
    if (result) {
      setRouteInfo({
        ...result,
        label: `Optimized ${ordered.length}-Stop Visit Route`,
        waypoints: ordered,
      });
    }
    setRoutingBusy(false);
  };

  const startInAppNavigation = () => {
    if (!routeInfo) return;
    stopWatchRef.current?.();
    setIsNavigating(true);
    setActiveStepIdx(0);
    setFocusPoint(null);

    stopWatchRef.current = watchBrowserLocation(
      (coords) => {
        setOrigin({ ...coords, label: 'Live GPS' });
        // Auto-advance turn step if within ~35 meters of the next maneuver
        const steps = routeInfo.steps || [];
        setActiveStepIdx((prev) => {
          const nextIdx = prev + 1;
          if (nextIdx < steps.length && steps[nextIdx].lat && steps[nextIdx].lng) {
            const distKm = haversineKm(coords, {
              lat: steps[nextIdx].lat,
              lng: steps[nextIdx].lng,
            });
            if (distKm < 0.035) return nextIdx;
          }
          return prev;
        });
      },
      (err) => {
        setFetchErr(err.message);
      }
    );
  };

  const updateVisitStatus = async (reqId, nextStatus) => {
    try {
      await api.patch(`/api/requests/${reqId}`, { status: nextStatus });
      setRequests((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, status: nextStatus } : r))
      );
      if (selectedRequestId === reqId) {
        stopNavigation();
        setRouteInfo(null);
        setSelectedRequestId(null);
      }
    } catch (err) {
      setFetchErr(err?.message || 'Unable to update visit status.');
    }
  };

  const activePinnedCount = requests.filter(
    (r) => r.status === 'active' && r.location_lat != null && r.location_lng != null
  ).length;

  const steps = routeInfo?.steps || [];
  const currentStep = steps[activeStepIdx] || null;

  return (
    <div className="pb-28">
      <HeaderCard title={isServer ? 'Server Navigation' : 'Priest Navigation'} onBack={onBack}>
        <div
          className="grid grid-cols-2 rounded-full p-1"
          style={{ backgroundColor: 'var(--bg-input)' }}
        >
          {[
            { id: 'active', label: `Active Visits (${requests.filter((r) => r.status === 'active').length})` },
            { id: 'completed', label: `Completed (${requests.filter((r) => r.status === 'completed').length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                stopNavigation();
                setStatusFilter(tab.id);
                setRouteInfo(null);
              }}
              className="rounded-full py-2 text-xs font-bold transition"
              style={{
                backgroundColor: statusFilter === tab.id ? '#5C3409' : 'transparent',
                color: statusFilter === tab.id ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </HeaderCard>

      <div className="space-y-3 px-4 pt-4">
        {fetchErr && (
          <div className="rounded-2xl bg-red-100 px-4 py-3 text-xs font-medium text-red-800">
            {fetchErr}
          </div>
        )}
        {shareNotice && (
          <div className="rounded-2xl bg-emerald-100 px-4 py-3 text-xs font-bold text-emerald-900">
            {shareNotice}
          </div>
        )}

        {/* Active Turn-by-Turn Banner inside the app when navigating */}
        {isNavigating && currentStep && (
          <div className="rounded-2xl bg-[#5C3409] p-3.5 text-white shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFD400] text-[#5C3409]">
                  <StepIcon icon={currentStep.icon} size={22} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#FFD400]">
                    Step {activeStepIdx + 1} of {steps.length} • {currentStep.distanceLabel}
                  </p>
                  <p className="text-sm font-extrabold leading-snug">
                    {currentStep.instruction}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/15 pt-2.5">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={activeStepIdx === 0}
                  onClick={() => {
                    const prev = Math.max(0, activeStepIdx - 1);
                    setActiveStepIdx(prev);
                    setFocusPoint(
                      steps[prev]?.lat ? { lat: steps[prev].lat, lng: steps[prev].lng } : null
                    );
                  }}
                  className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold disabled:opacity-40"
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                <button
                  type="button"
                  disabled={activeStepIdx >= steps.length - 1}
                  onClick={() => {
                    const next = Math.min(steps.length - 1, activeStepIdx + 1);
                    setActiveStepIdx(next);
                    setFocusPoint(
                      steps[next]?.lat ? { lat: steps[next].lat, lng: steps[next].lng } : null
                    );
                  }}
                  className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold disabled:opacity-40"
                >
                  Next <ChevronRight size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setFocusPoint(null)}
                  className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold"
                >
                  Recenter
                </button>
              </div>
              <button
                type="button"
                onClick={stopNavigation}
                className="flex items-center gap-1 rounded-full bg-red-500 px-3 py-1 text-[11px] font-bold text-white"
              >
                <Square size={11} fill="currentColor" /> Stop
              </button>
            </div>
          </div>
        )}

        {/* Origin + Route Planner Controls */}
        <div
          className="rounded-2xl p-3 shadow-sm"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Starting Point
              </p>
              <p className="truncate text-xs font-extrabold" style={{ color: 'var(--text-primary)' }}>
                {isNavigating ? '🧭' : '⛪'} {origin.label} ({origin.lat}, {origin.lng})
              </p>
            </div>
            <button
              type="button"
              onClick={handleUseMyGps}
              disabled={locating}
              className="flex shrink-0 items-center gap-1 rounded-full bg-[#5C3409] px-3 py-1.5 text-[11px] font-bold text-white shadow-sm active:scale-95 disabled:opacity-60"
            >
              <LocateFixed size={13} />
              {locating ? 'Locating...' : 'Use My GPS'}
            </button>
          </div>

          {statusFilter === 'active' && activePinnedCount >= 2 && (
            <button
              type="button"
              onClick={handleOptimizeMultiStop}
              disabled={routingBusy}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#FFD400] py-2 text-xs font-extrabold text-[#5C3409] shadow-sm transition active:scale-[0.99] disabled:opacity-60"
            >
              <Route size={15} />
              {routingBusy
                ? 'Calculating Route...'
                : `Plan Nearest-First Route (${activePinnedCount} Stops)`}
            </button>
          )}
        </div>

        {/* Interactive Leaflet Map */}
        <div className="overflow-hidden rounded-3xl p-2 shadow-sm" style={{ backgroundColor: 'var(--bg-card)' }}>
          <LeafletMap
            heightClass={isNavigating ? 'h-72' : 'h-60'}
            origin={origin}
            markers={pinnedMarkers}
            selectedMarkerId={selectedRequestId}
            onSelectMarker={(id) => {
              const found = filteredRequests.find((r) => r.id === id);
              if (found) handleRouteToRequest(found);
            }}
            routePolyline={routeInfo?.polyline || null}
            isLiveNavigating={isNavigating}
            focusPoint={focusPoint}
          />

          {/* In-App Route Summary + Turn-by-Turn List */}
          {routeInfo && (
            <div
              className="mt-2 rounded-2xl p-3"
              style={{ backgroundColor: 'var(--bg-input)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold" style={{ color: 'var(--text-heading)' }}>
                    {routeInfo.label}
                  </p>
                  <p className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {routeInfo.distanceKm} km • ~{routeInfo.durationMin} min drive
                    {routeInfo.isFallback ? ' (direct estimate)' : ''}
                  </p>
                </div>

                {!isNavigating ? (
                  <button
                    type="button"
                    onClick={startInAppNavigation}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-[#5C3409] px-3.5 py-2 text-[11px] font-bold text-[#FFD400] shadow-sm active:scale-95"
                  >
                    <Navigation size={13} /> Start Nav
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopNavigation}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-red-600 px-3 py-1.5 text-[11px] font-bold text-white"
                  >
                    Stop Nav
                  </button>
                )}
              </div>

              {steps.length > 0 && (
                <div className="mt-2.5 border-t border-black/10 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowStepsList((prev) => !prev)}
                    className="flex w-full items-center justify-between text-[11px] font-bold"
                    style={{ color: 'var(--text-heading)' }}
                  >
                    <span>Turn-by-Turn Directions ({steps.length} steps)</span>
                    {showStepsList ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>

                  {showStepsList && (
                    <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                      {steps.map((step, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setActiveStepIdx(idx);
                            if (step.lat && step.lng) {
                              setFocusPoint({ lat: step.lat, lng: step.lng });
                            }
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                            idx === activeStepIdx && isNavigating ? 'ring-2 ring-[#5C3409]' : ''
                          }`}
                          style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                              style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-heading)' }}
                            >
                              <StepIcon icon={step.icon} size={14} />
                            </span>
                            <span className="font-medium leading-tight">{step.instruction}</span>
                          </div>
                          <span className="shrink-0 text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>
                            {step.distanceLabel}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Visit List */}
        {loading ? (
          [...Array(3)].map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl"
              style={{ backgroundColor: 'var(--bg-card)' }}
            />
          ))
        ) : filteredRequests.length === 0 ? (
          <div
            className="rounded-3xl p-6 text-center text-xs shadow-sm"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
          >
            {statusFilter === 'active'
              ? 'No active visits assigned to you yet. Requests assigned by the Office Staff will appear here.'
              : 'No completed visits yet.'}
          </div>
        ) : (
          filteredRequests.map((req) => {
            const hasPin = req.location_lat != null && req.location_lng != null;
            const pinIndex = pinnedMarkers.findIndex((m) => m.id === req.id);
            const person =
              [req.requester?.first_name, req.requester?.last_name].filter(Boolean).join(' ') ||
              req.requester?.email ||
              'Parishioner';
            const distKm = hasPin
              ? haversineKm(origin, {
                  lat: Number(req.location_lat),
                  lng: Number(req.location_lng),
                }).toFixed(1)
              : null;
            const isSelected = selectedRequestId === req.id;

            return (
              <div
                key={req.id}
                className={`rounded-2xl p-4 shadow-sm transition ${
                  isSelected ? 'ring-2 ring-[#5C3409]' : ''
                }`}
                style={{ backgroundColor: 'var(--bg-card)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {hasPin && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#5C3409] text-[10px] font-extrabold text-[#FFD400]">
                          {pinIndex + 1}
                        </span>
                      )}
                      <span className="truncate text-xs font-bold text-amber-700">
                        {person}
                      </span>
                      {distKm && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-muted)' }}
                        >
                          {distKm} km away
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1 text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                      {getServiceVisual(req.services).emoji} {req.services?.name || 'Parish Visit'}
                    </h3>

                    <p
                      className="mt-0.5 flex items-center gap-1 text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Calendar size={12} /> Preferred: {formatDateTime(req.preferred_date)}
                      {req.preferred_time ? ` • ${formatTimeSlot(req.preferred_time)}` : ''}
                    </p>
                    {isServer && req.assignedPriest && (
                      <p className="mt-0.5 text-[11px] font-bold" style={{ color: 'var(--text-heading)' }}>
                        Accompanying: Fr.{' '}
                        {[req.assignedPriest.first_name, req.assignedPriest.last_name]
                          .filter(Boolean)
                          .join(' ') || req.assignedPriest.email}
                      </p>
                    )}
                    {!isServer && req.assignedServer && (
                      <p className="mt-0.5 text-[11px] font-bold" style={{ color: 'var(--text-heading)' }}>
                        Server:{' '}
                        {[req.assignedServer.first_name, req.assignedServer.last_name]
                          .filter(Boolean)
                          .join(' ') || req.assignedServer.email}
                      </p>
                    )}
                  </div>

                  {req.status === 'active' ? (
                    <button
                      type="button"
                      onClick={() => updateVisitStatus(req.id, 'completed')}
                      className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm active:scale-95"
                    >
                      <Check size={13} /> Visited
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateVisitStatus(req.id, 'active')}
                      className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold active:scale-95"
                      style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                    >
                      <RotateCcw size={12} /> Reopen
                    </button>
                  )}
                </div>

                {hasPin ? (
                  <div
                    className="mt-2.5 flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs"
                    style={{ backgroundColor: 'var(--bg-input)' }}
                  >
                    <MapPin size={14} className="shrink-0 text-red-600" />
                    <span className="line-clamp-2 font-medium" style={{ color: 'var(--text-primary)' }}>
                      {req.location_address || `${req.location_lat}, ${req.location_lng}`}
                    </span>
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] italic" style={{ color: 'var(--text-muted)' }}>
                    No map pin attached to this request.
                  </p>
                )}

                {req.notes && (
                  <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Note: {req.notes}
                  </p>
                )}

                {hasPin && (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleRouteToRequest(req)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FFD400] py-2 text-xs font-extrabold text-[#5C3409] shadow-sm active:scale-95"
                    >
                      <Route size={14} /> Show Route
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await handleRouteToRequest(req);
                        setShowStepsList(true);
                      }}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#5C3409] py-2 text-xs font-bold text-white shadow-sm active:scale-95"
                    >
                      <Navigation size={13} /> Directions
                    </button>
                    <button
                      type="button"
                      aria-label="Share visit location"
                      onClick={async () => {
                        const slip = buildVisitSlipText({
                          serviceName: req.services?.name,
                          parishionerName: person,
                          preferredDate: `${formatDateTime(req.preferred_date)}${
                            req.preferred_time ? ` at ${formatTimeSlot(req.preferred_time)}` : ''
                          }`,
                          address: req.location_address,
                          lat: req.location_lat,
                          lng: req.location_lng,
                          notes: req.notes,
                        });
                        const res = await shareOrCopyText({
                          title: `${req.services?.name || 'Parish Visit'} — ${person}`,
                          text: slip,
                        });
                        if (res === 'copied') {
                          setShareNotice('Visit slip & map link copied! Ready to send to server.');
                          setTimeout(() => setShareNotice(''), 3000);
                        }
                      }}
                      className="flex items-center justify-center rounded-full px-3 py-2 text-xs font-bold shadow-sm active:scale-95"
                      style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                    >
                      <Share2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
