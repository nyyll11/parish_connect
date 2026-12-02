import { useMemo, useState } from 'react';
import { Ban, Calendar, ChevronLeft, ChevronRight, Clock, MapPin, Trash2 } from 'lucide-react';
import {
  formatDateTime,
  formatTimeSlot,
  getServiceVisual,
  QUICK_TIME_SLOTS,
} from '../lib/serviceAssets';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toYmd(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export default function AdminCalendarTab({
  services,
  requests,
  profileMap,
  blocks,
  onAddBlock,
  onRemoveBlock,
}) {
  const now = new Date();
  const todayStr = toYmd(now.getFullYear(), now.getMonth(), now.getDate());

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Stop-accepting form state
  const [blockServiceId, setBlockServiceId] = useState('all'); // 'all' | service.id
  const [blockMode, setBlockMode] = useState('all_day'); // 'all_day' | 'specific_time'
  const [blockTime, setBlockTime] = useState('09:00');
  const [blockReason, setBlockReason] = useState('');
  const [savingBlock, setSavingBlock] = useState(false);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const requestsByDate = useMemo(() => {
    const map = new Map();
    requests.forEach((r) => {
      if (!r.preferred_date) return;
      if (!map.has(r.preferred_date)) map.set(r.preferred_date, []);
      map.get(r.preferred_date).push(r);
    });
    return map;
  }, [requests]);

  const blocksByDate = useMemo(() => {
    const map = new Map();
    blocks.forEach((b) => {
      if (!b.block_date) return;
      if (!map.has(b.block_date)) map.set(b.block_date, []);
      map.get(b.block_date).push(b);
    });
    return map;
  }, [blocks]);

  const serviceNameMap = useMemo(
    () => new Map(services.map((s) => [s.id, s.name])),
    [services]
  );

  const dayRequests = useMemo(() => {
    const list = requestsByDate.get(selectedDate) || [];
    return [...list].sort((a, b) =>
      (a.preferred_time || '99:99').localeCompare(b.preferred_time || '99:99')
    );
  }, [requestsByDate, selectedDate]);

  const dayBlocks = blocksByDate.get(selectedDate) || [];

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleCreateBlock = async (e) => {
    e.preventDefault();
    if (!selectedDate) return;
    setSavingBlock(true);
    const ok = await onAddBlock({
      service_id: blockServiceId === 'all' ? null : Number(blockServiceId),
      block_date: selectedDate,
      block_time: blockMode === 'all_day' ? null : blockTime,
      reason: blockReason.trim() || null,
    });
    setSavingBlock(false);
    if (ok) {
      setBlockReason('');
    }
  };

  return (
    <div className="space-y-3">
      {/* Monthly Calendar Card */}
      <div
        className="rounded-2xl p-4 shadow-sm"
        style={{ backgroundColor: 'var(--bg-card)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
          >
            <ChevronLeft size={16} />
          </button>

          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold" style={{ color: 'var(--text-heading)' }}>
              {monthLabel}
            </h2>
            <button
              type="button"
              onClick={() => {
                setViewYear(now.getFullYear());
                setViewMonth(now.getMonth());
                setSelectedDate(todayStr);
              }}
              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-heading)' }}
            >
              Today
            </button>
          </div>

          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="mt-3 grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((day) => (
            <span
              key={day}
              className="text-[10px] font-bold uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              {day}
            </span>
          ))}
        </div>

        {/* Day Grid */}
        <div className="mt-1.5 grid grid-cols-7 gap-1">
          {[...Array(firstWeekday)].map((_, i) => (
            <div key={`empty-${i}`} className="h-11" />
          ))}

          {[...Array(daysInMonth)].map((_, idx) => {
            const dayNum = idx + 1;
            const ymd = toYmd(viewYear, viewMonth, dayNum);
            const isSelected = ymd === selectedDate;
            const isToday = ymd === todayStr;
            const dayReqs = requestsByDate.get(ymd) || [];
            const activeReqCount = dayReqs.filter((r) => r.status === 'active').length;
            const totalReqCount = dayReqs.length;
            const hasBlocks = (blocksByDate.get(ymd) || []).length > 0;

            return (
              <button
                key={ymd}
                type="button"
                onClick={() => setSelectedDate(ymd)}
                className={`relative flex h-11 flex-col items-center justify-center rounded-xl text-xs font-bold transition ${
                  isSelected
                    ? 'bg-[#5C3409] text-white shadow-sm'
                    : isToday
                      ? 'ring-2 ring-[#5C3409]'
                      : 'hover:opacity-80'
                }`}
                style={
                  !isSelected
                    ? { backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }
                    : undefined
                }
              >
                <span>{dayNum}</span>
                <div className="mt-0.5 flex items-center gap-0.5">
                  {totalReqCount > 0 && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        activeReqCount > 0 ? 'bg-[#FFD400]' : 'bg-emerald-500'
                      }`}
                    />
                  )}
                  {hasBlocks && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
                </div>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px]" style={{ color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#FFD400]" /> Active Schedule
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Completed
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-red-500" /> Stopped / Closed
          </span>
        </div>
      </div>

      {/* Selected Day Agenda */}
      <div
        className="rounded-2xl p-4 shadow-sm"
        style={{ backgroundColor: 'var(--bg-card)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold" style={{ color: 'var(--text-heading)' }}>
            <Calendar size={15} /> {formatDateTime(selectedDate)}
          </h3>
          <span
            className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
            style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-muted)' }}
          >
            {dayRequests.length} {dayRequests.length === 1 ? 'request' : 'requests'}
          </span>
        </div>

        {dayRequests.length === 0 ? (
          <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
            No requests scheduled on this date.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {dayRequests.map((req) => {
              const requester = profileMap.get(req.user_id);
              const requesterName =
                [requester?.first_name, requester?.last_name].filter(Boolean).join(' ') ||
                requester?.email ||
                'Parishioner';
              const priest = req.assigned_priest_id
                ? profileMap.get(req.assigned_priest_id)
                : null;
              const priestName = priest
                ? [priest.first_name, priest.last_name].filter(Boolean).join(' ') || priest.email
                : null;

              return (
                <div
                  key={req.id}
                  className="rounded-xl p-3 text-xs"
                  style={{ backgroundColor: 'var(--bg-input)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-extrabold" style={{ color: 'var(--text-primary)' }}>
                        {getServiceVisual(req.services).emoji} {req.services?.name}
                        {req.preferred_time ? ` • ${formatTimeSlot(req.preferred_time)}` : ''}
                      </p>
                      <p className="mt-0.5 font-medium" style={{ color: 'var(--text-muted)' }}>
                        {requesterName}
                        {priestName ? ` • Fr. ${priestName}` : ''}
                      </p>
                      {req.location_address && (
                        <p className="mt-1 flex items-center gap-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          <MapPin size={11} className="shrink-0 text-red-600" />
                          <span className="line-clamp-1">{req.location_address}</span>
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        req.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Stop Accepting Specific Service on Selected Date/Time */}
      <div
        className="rounded-2xl p-4 shadow-sm"
        style={{ backgroundColor: 'var(--bg-card)' }}
      >
        <div className="flex items-center gap-1.5">
          <Ban size={15} className="text-red-600" />
          <h3 className="text-sm font-extrabold" style={{ color: 'var(--text-heading)' }}>
            Stop Accepting Requests on {formatDateTime(selectedDate)}
          </h3>
        </div>
        <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Block a specific service (or all services) for the whole day or a specific time slot.
        </p>

        {/* Active Blocks on Selected Date */}
        {dayBlocks.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {dayBlocks.map((b) => {
              const svcLabel = b.service_id
                ? serviceNameMap.get(b.service_id) || 'Service'
                : 'All Services';
              const timeLabel = b.block_time ? formatTimeSlot(b.block_time) : 'All Day';
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-900"
                >
                  <div className="min-w-0">
                    <p className="font-bold">
                      {svcLabel} • {timeLabel}
                    </p>
                    {b.reason && <p className="truncate text-[11px] opacity-80">{b.reason}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveBlock(b.id)}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-red-700 shadow-xs"
                  >
                    <Trash2 size={11} /> Reopen
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Create Block Form */}
        <form onSubmit={handleCreateBlock} className="mt-3 space-y-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
              Service to Close
            </label>
            <select
              value={blockServiceId}
              onChange={(e) => setBlockServiceId(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs font-semibold outline-none"
              style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
            >
              <option value="all">All Services</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {['all_day', 'specific_time'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBlockMode(mode)}
                className="rounded-full py-2 text-[11px] font-bold transition"
                style={{
                  backgroundColor: blockMode === mode ? '#5C3409' : 'var(--bg-input)',
                  color: blockMode === mode ? '#FFFFFF' : 'var(--text-primary)',
                }}
              >
                {mode === 'all_day' ? 'All Day' : 'Specific Time'}
              </button>
            ))}
          </div>

          {blockMode === 'specific_time' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Clock size={14} style={{ color: 'var(--text-muted)' }} />
                <input
                  type="time"
                  required
                  value={blockTime}
                  onChange={(e) => setBlockTime(e.target.value)}
                  className="flex-1 rounded-xl px-3 py-2 text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {QUICK_TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setBlockTime(slot)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      blockTime === slot ? 'bg-[#5C3409] text-white' : ''
                    }`}
                    style={
                      blockTime !== slot
                        ? { backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }
                        : undefined
                    }
                  >
                    {formatTimeSlot(slot)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <input
            type="text"
            placeholder="Reason (optional, e.g. Priest Retreat, Fiesta Mass)"
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
            className="w-full rounded-xl px-3 py-2 text-xs outline-none"
            style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
          />

          <button
            type="submit"
            disabled={savingBlock}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-red-600 py-2.5 text-xs font-bold text-white shadow-sm active:scale-[0.99] disabled:opacity-60"
          >
            <Ban size={14} />
            {savingBlock ? 'Saving...' : 'Stop Accepting on This Schedule'}
          </button>
        </form>
      </div>
    </div>
  );
}
