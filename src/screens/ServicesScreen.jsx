import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, Clock, LocateFixed, MapPin, X } from 'lucide-react';
import HeaderCard from '../components/HeaderCard';
import LeafletMap from '../components/LeafletMap';
import { useAuth } from '../context/AuthContext';
import {
  DEFAULT_PARISH_ORIGIN,
  getBrowserLocation,
  reverseGeocode,
} from '../lib/routing';
import { formatTimeSlot, getServiceVisual, QUICK_TIME_SLOTS } from '../lib/serviceAssets';
import { api } from '../lib/api';

const LOCATION_DEFAULT_SERVICES = new Set(['house blessing', 'funeral mass']);

export default function ServicesScreen({ onRequestCreated }) {
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchErr, setFetchErr] = useState('');
  const [selectedService, setSelectedService] = useState(null);
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('09:00');
  const [notes, setNotes] = useState('');
  const [includePin, setIncludePin] = useState(false);
  const [pinPosition, setPinPosition] = useState(null);
  const [locationAddress, setLocationAddress] = useState('');
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchServices() {
      setLoading(true);
      setFetchErr('');
      try {
        const [svcRes, blocksRes] = await Promise.all([
          api.get('/api/services?activeOnly=true'),
          api.get('/api/service-blocks').catch(() => ({ blocks: [] })),
        ]);
        if (!active) return;
        setServices(svcRes.services || []);
        setBlocks(blocksRes.blocks || []);
      } catch (err) {
        if (!active) return;
        setFetchErr(err?.message || 'Unable to load services.');
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchServices();
    return () => {
      active = false;
    };
  }, []);

  const openRequestModal = (service) => {
    const needsLocation = LOCATION_DEFAULT_SERVICES.has(
      (service.name || '').trim().toLowerCase()
    );
    setSelectedService(service);
    setPreferredDate('');
    setPreferredTime('09:00');
    setNotes('');
    setIncludePin(needsLocation);
    setPinPosition(
      needsLocation
        ? { lat: DEFAULT_PARISH_ORIGIN.lat, lng: DEFAULT_PARISH_ORIGIN.lng }
        : null
    );
    setLocationAddress('');
    setError('');
  };

  const dateBlocks = useMemo(() => {
    if (!selectedService || !preferredDate) return [];
    return blocks.filter(
      (b) =>
        b.block_date === preferredDate &&
        (b.service_id === null || b.service_id === selectedService.id)
    );
  }, [blocks, selectedService, preferredDate]);

  const fullDayBlock = useMemo(
    () => dateBlocks.find((b) => !b.block_time) || null,
    [dateBlocks]
  );

  const timeSlotBlock = useMemo(
    () => (preferredTime ? dateBlocks.find((b) => b.block_time === preferredTime) || null : null),
    [dateBlocks, preferredTime]
  );

  const activeBlock = fullDayBlock || timeSlotBlock;

  const handleMapPinChange = async (coords) => {
    setPinPosition(coords);
    const addr = await reverseGeocode(coords.lat, coords.lng);
    if (addr) setLocationAddress(addr);
  };

  const handleUseMyGps = async () => {
    setLocating(true);
    setError('');
    try {
      const coords = await getBrowserLocation();
      setIncludePin(true);
      setPinPosition(coords);
      const addr = await reverseGeocode(coords.lat, coords.lng);
      if (addr) setLocationAddress(addr);
    } catch (err) {
      setError(err?.message || 'Unable to get GPS location.');
    } finally {
      setLocating(false);
    }
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (!selectedService || !user?.id) return;
    if (!preferredDate) {
      setError('Please select a preferred date.');
      return;
    }
    if (!preferredTime) {
      setError('Please select a preferred time.');
      return;
    }
    if (activeBlock) {
      setError(
        activeBlock.reason
          ? `Closed for this schedule: ${activeBlock.reason}`
          : 'This service is not accepting requests on the selected date/time.'
      );
      return;
    }

    setSubmitting(true);
    setError('');

    const payload = {
      service_id: selectedService.id,
      preferred_date: preferredDate,
      preferred_time: preferredTime,
      notes: notes.trim() || null,
    };

    if (includePin && pinPosition) {
      payload.location_lat = pinPosition.lat;
      payload.location_lng = pinPosition.lng;
      payload.location_address = locationAddress.trim() || null;
    }

    try {
      await api.post('/api/requests', payload);
    } catch (insertError) {
      setSubmitting(false);
      setError(insertError?.message || 'Could not submit your request.');
      return;
    }

    setSubmitting(false);

    const serviceName = selectedService.name;
    setSelectedService(null);
    setSuccessMsg(`${serviceName} request submitted!`);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div className="pb-28">
      <HeaderCard title="Services">
        {/* 2-Column Service Grid inside/below header matching Figma */}
        {loading ? (
          <div className="grid grid-cols-2 gap-3 pt-1">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl"
                style={{ backgroundColor: 'var(--bg-input)' }}
              />
            ))}
          </div>
        ) : fetchErr ? (
          <div className="rounded-2xl bg-red-100 p-4 text-center text-xs font-medium text-red-800">
            <p className="font-bold">Could not load services</p>
            <p className="mt-1">{fetchErr}</p>
          </div>
        ) : services.length === 0 ? (
          <p className="py-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            No active parish services available yet.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 pt-1">
            {services.map((service) => {
              const visual = getServiceVisual(service);
              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => openRequestModal(service)}
                  className="group relative flex h-36 flex-col justify-between overflow-hidden rounded-2xl p-3.5 text-left shadow-sm transition hover:shadow-md active:scale-[0.97]"
                  style={{
                    background: service.image_url ? undefined : visual.gradient,
                    color: visual.lightText ? '#FFFFFF' : '#4A2804',
                  }}
                >
                  {service.image_url && (
                    <>
                      <img
                        src={service.image_url}
                        alt={service.name}
                        className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/10" />
                    </>
                  )}

                  <div className="relative z-10 flex items-start justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/85 text-lg shadow-sm backdrop-blur-xs">
                      {visual.emoji}
                    </span>
                  </div>

                  <div className="relative z-10">
                    <p
                      className={`text-sm font-extrabold leading-tight ${
                        service.image_url ? 'text-white' : ''
                      }`}
                    >
                      {service.name}
                    </p>
                    <p
                      className={`mt-0.5 line-clamp-1 text-[10px] font-medium ${
                        service.image_url
                          ? 'text-white/85'
                          : visual.lightText
                            ? 'text-white/80'
                            : 'text-[#5C3409]/80'
                      }`}
                    >
                      {service.description || visual.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </HeaderCard>

      {successMsg && (
        <div className="mx-4 mt-4 flex items-center justify-between rounded-2xl bg-emerald-600 px-4 py-3 text-white shadow-md">
          <div className="flex items-center gap-2 text-xs font-bold">
            <CheckCircle2 size={18} />
            <span>{successMsg}</span>
          </div>
          {onRequestCreated && (
            <button
              type="button"
              onClick={onRequestCreated}
              className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold hover:bg-white/30"
            >
              View
            </button>
          )}
        </div>
      )}

      {/* Request Submission Modal */}
      {selectedService && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center">
          <div
            className="max-h-[90dvh] w-full max-w-[406px] overflow-y-auto rounded-3xl p-5 shadow-2xl no-scrollbar"
            style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFD400] text-xl">
                  {getServiceVisual(selectedService).emoji}
                </span>
                <div>
                  <h2 className="text-lg font-extrabold" style={{ color: 'var(--text-heading)' }}>
                    {selectedService.name}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {selectedService.description || getServiceVisual(selectedService).tagline}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                aria-label="Close modal"
                className="rounded-full p-1.5 opacity-70 hover:opacity-100"
                style={{ backgroundColor: 'var(--bg-input)' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="mt-4 space-y-3.5">
              {error && (
                <div className="rounded-xl bg-red-100 px-3 py-2 text-xs font-medium text-red-800">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    className="mb-1 flex items-center gap-1.5 text-xs font-bold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Calendar size={14} /> Preferred Date
                  </label>
                  <input
                    type="date"
                    min={todayStr}
                    required
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-xs outline-none focus:ring-2 focus:ring-[#5C3409]"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div>
                  <label
                    className="mb-1 flex items-center gap-1.5 text-xs font-bold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Clock size={14} /> Preferred Time
                  </label>
                  <input
                    type="time"
                    required
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-xs outline-none focus:ring-2 focus:ring-[#5C3409]"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              {/* Quick Time Slot Chips */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TIME_SLOTS.map((slot) => {
                  const isBlockedSlot = Boolean(
                    fullDayBlock || dateBlocks.some((b) => b.block_time === slot)
                  );
                  const isSelected = preferredTime === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={isBlockedSlot}
                      onClick={() => setPreferredTime(slot)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                        isBlockedSlot
                          ? 'cursor-not-allowed bg-red-100 text-red-400 line-through'
                          : isSelected
                            ? 'bg-[#5C3409] text-white'
                            : 'hover:opacity-85'
                      }`}
                      style={
                        !isBlockedSlot && !isSelected
                          ? { backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }
                          : undefined
                      }
                    >
                      {formatTimeSlot(slot)}
                    </button>
                  );
                })}
              </div>

              {activeBlock && (
                <div className="flex items-start gap-2 rounded-xl bg-red-100 px-3 py-2.5 text-xs font-medium text-red-900">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-700" />
                  <div>
                    <p className="font-bold">
                      {fullDayBlock
                        ? `${selectedService.name} is closed on this date.`
                        : `${formatTimeSlot(preferredTime)} is closed on this date.`}
                    </p>
                    {activeBlock.reason && (
                      <p className="mt-0.5 text-[11px]">Reason: {activeBlock.reason}</p>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label
                  className="mb-1 block text-xs font-bold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Notes / Details
                </label>
                <textarea
                  rows={2}
                  placeholder={getServiceVisual(selectedService).hint}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full resize-none rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
              </div>

              {/* Pin Location Section for Priest Visits */}
              <div
                className="rounded-2xl p-3"
                style={{ backgroundColor: 'var(--bg-input)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <MapPin size={15} style={{ color: 'var(--text-heading)' }} />
                    <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      Pin Location for Priest Visit
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={includePin}
                    onClick={() => {
                      const next = !includePin;
                      setIncludePin(next);
                      if (next && !pinPosition) {
                        setPinPosition({
                          lat: DEFAULT_PARISH_ORIGIN.lat,
                          lng: DEFAULT_PARISH_ORIGIN.lng,
                        });
                      }
                    }}
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      includePin ? 'bg-[#5C3409]' : 'bg-stone-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                        includePin ? 'left-[22px]' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>

                {includePin && (
                  <div className="mt-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Tap the map or drag the pin to your exact house/venue.
                      </p>
                      <button
                        type="button"
                        onClick={handleUseMyGps}
                        disabled={locating}
                        className="flex shrink-0 items-center gap-1 rounded-full bg-[#5C3409] px-2.5 py-1 text-[10px] font-bold text-white"
                      >
                        <LocateFixed size={12} />
                        {locating ? 'Locating...' : 'Use GPS'}
                      </button>
                    </div>

                    <LeafletMap
                      heightClass="h-44"
                      interactivePin
                      pinPosition={pinPosition}
                      onPinChange={handleMapPinChange}
                    />

                    <input
                      type="text"
                      placeholder="Address / Barangay / Landmark"
                      value={locationAddress}
                      onChange={(e) => setLocationAddress(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#5C3409]"
                      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                    />

                    {pinPosition && (
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        Pinned: {pinPosition.lat}, {pinPosition.lng}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedService(null)}
                  className="flex-1 rounded-full py-2.5 text-xs font-bold"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || Boolean(activeBlock)}
                  className="flex-[2] rounded-full bg-[#5C3409] py-2.5 text-xs font-bold text-white shadow-md transition active:scale-[0.98] disabled:opacity-60"
                >
                  {submitting
                    ? 'Submitting...'
                    : activeBlock
                      ? 'Unavailable'
                      : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
