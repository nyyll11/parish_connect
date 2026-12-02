import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  MapPin,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  X,
} from 'lucide-react';
import AdminCalendarTab from '../components/AdminCalendarTab';
import HeaderCard from '../components/HeaderCard';
import LeafletMap from '../components/LeafletMap';
import { useAuth } from '../context/AuthContext';
import { downloadRequestsCsv } from '../lib/csvExport';
import {
  buildOpenStreetMapUrl,
  buildVisitSlipText,
  shareOrCopyText,
} from '../lib/routing';
import { formatDateTime, formatTimeSlot, getServiceVisual } from '../lib/serviceAssets';
import { api } from '../lib/api';

function getDisplayName(profile, fallback = 'Unnamed') {
  if (!profile) return fallback;
  return [profile.first_name, profile.last_name].filter(Boolean).join(' ') || profile.email || fallback;
}

function getInitials(profile) {
  if (!profile) return 'U';
  return (
    ((profile.first_name?.[0] || '') + (profile.last_name?.[0] || '')).toUpperCase() ||
    (profile.email?.[0] || 'U').toUpperCase()
  );
}

export default function AdminScreen({ onBack }) {
  const { user } = useAuth();
  const [tab, setTab] = useState('requests'); // 'requests' | 'calendar' | 'services' | 'parishioners'
  const [requests, setRequests] = useState([]);
  const [services, setServices] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchErr, setFetchErr] = useState('');
  const [notice, setNotice] = useState('');

  // Requests filters
  const [reqFilter, setReqFilter] = useState('unassigned'); // 'unassigned' | 'assigned' | 'completed'
  const [reqSearch, setReqSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('all');

  // Users filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [updatingRoleId, setUpdatingRoleId] = useState(null);

  // Share modal
  const [shareModalReq, setShareModalReq] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');

  // Service form (add or edit)
  const [serviceFormOpen, setServiceFormOpen] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [svcName, setSvcName] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcImageUrl, setSvcImageUrl] = useState('');
  const [svcOrder, setSvcOrder] = useState(7);
  const [savingService, setSavingService] = useState(false);

  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setFetchErr('');

    try {
      const [reqRes, svcRes, profRes, blocksRes] = await Promise.all([
        api.get('/api/requests?scope=all'),
        api.get('/api/services'),
        api.get('/api/profiles'),
        api.get('/api/service-blocks'),
      ]);
      setRequests(reqRes.requests || []);
      setServices(svcRes.services || []);
      setProfiles(profRes.profiles || []);
      setBlocks(blocksRes.blocks || []);
    } catch (err) {
      setFetchErr(err?.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const profileMap = useMemo(
    () => new Map(profiles.map((p) => [p.id, p])),
    [profiles]
  );

  const priests = useMemo(() => profiles.filter((p) => p.role === 'priest'), [profiles]);
  const servers = useMemo(() => profiles.filter((p) => p.role === 'server'), [profiles]);

  const assignPriest = async (reqId, priestId) => {
    const nextPriestId = priestId || null;
    try {
      await api.patch(`/api/requests/${reqId}`, { assigned_priest_id: nextPriestId });
      setRequests((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, assigned_priest_id: nextPriestId } : r))
      );
      showToast(nextPriestId ? 'Priest assigned to request.' : 'Priest assignment cleared.');
    } catch (error) {
      setFetchErr(error?.message || 'Could not assign priest.');
    }
  };

  const assignServer = async (reqId, serverId) => {
    const nextServerId = serverId || null;
    try {
      await api.patch(`/api/requests/${reqId}`, { assigned_server_id: nextServerId });
      setRequests((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, assigned_server_id: nextServerId } : r))
      );
      showToast(nextServerId ? 'Visit sent to server.' : 'Server assignment cleared.');
    } catch (error) {
      setFetchErr(error?.message || 'Could not send to server.');
    }
  };

  const updateRequestStatus = async (reqId, nextStatus) => {
    try {
      await api.patch(`/api/requests/${reqId}`, { status: nextStatus });
      setRequests((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, status: nextStatus } : r))
      );
      showToast(nextStatus === 'completed' ? 'Request marked completed.' : 'Request reopened.');
    } catch (error) {
      setFetchErr(error?.message || 'Could not update status.');
    }
  };

  const handleChangeRole = async (targetProfile, nextRole) => {
    if (!targetProfile?.id || nextRole === targetProfile.role) return;
    setFetchErr('');
    setNotice('');
    setUpdatingRoleId(targetProfile.id);

    try {
      await api.patch(`/api/admin/users/${targetProfile.id}/role`, { role: nextRole });
      setProfiles((prev) =>
        prev.map((p) => (p.id === targetProfile.id ? { ...p, role: nextRole } : p))
      );
      showToast(`Updated ${targetProfile.email || 'user'} to ${nextRole}.`);
    } catch (error) {
      setFetchErr(error?.message || 'Could not update role.');
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleAddBlock = async (blockPayload) => {
    setFetchErr('');
    try {
      const { block } = await api.post('/api/service-blocks', blockPayload);
      if (block) {
        setBlocks((prev) => [...prev, block]);
        showToast('Schedule updated — service closed for selected slot.');
      }
      return true;
    } catch (error) {
      setFetchErr(error?.message || 'Could not block schedule.');
      return false;
    }
  };

  const handleRemoveBlock = async (blockId) => {
    try {
      await api.del(`/api/service-blocks/${blockId}`);
      setBlocks((prev) => prev.filter((b) => b.id !== blockId));
      showToast('Schedule reopened.');
    } catch (error) {
      setFetchErr(error?.message || 'Could not reopen schedule.');
    }
  };

  const toggleServiceActive = async (svc) => {
    try {
      const { service: updated } = await api.patch(`/api/services/${svc.id}`, {
        active: !svc.active,
      });
      if (updated) {
        setServices((prev) => prev.map((s) => (s.id === svc.id ? updated : s)));
      }
    } catch (error) {
      setFetchErr(error?.message || 'Could not update service.');
    }
  };

  const openAddService = () => {
    setEditingServiceId(null);
    setSvcName('');
    setSvcDesc('');
    setSvcImageUrl('');
    setSvcOrder(services.length + 1);
    setServiceFormOpen(true);
  };

  const openEditService = (svc) => {
    setEditingServiceId(svc.id);
    setSvcName(svc.name || '');
    setSvcDesc(svc.description || '');
    setSvcImageUrl(svc.image_url || '');
    setSvcOrder(svc.sort_order ?? 0);
    setServiceFormOpen(true);
  };

  const handleSaveService = async (e) => {
    e.preventDefault();
    if (!svcName.trim()) return;
    setSavingService(true);

    const payload = {
      name: svcName.trim(),
      description: svcDesc.trim() || null,
      image_url: svcImageUrl.trim() || null,
      sort_order: Number(svcOrder) || 0,
    };

    try {
      if (editingServiceId) {
        const { service: updated } = await api.patch(
          `/api/services/${editingServiceId}`,
          payload
        );
        if (updated) {
          setServices((prev) =>
            prev
              .map((s) => (s.id === editingServiceId ? updated : s))
              .sort((a, b) => a.sort_order - b.sort_order)
          );
          setServiceFormOpen(false);
          showToast(`Updated "${updated.name}".`);
        }
      } else {
        const { service: created } = await api.post('/api/services', payload);
        if (created) {
          setServices((prev) => [...prev, created].sort((a, b) => a.sort_order - b.sort_order));
          setServiceFormOpen(false);
          showToast(`Added "${created.name}".`);
        }
      }
    } catch (error) {
      setFetchErr(error?.message || 'Could not save service.');
    } finally {
      setSavingService(false);
    }
  };

  const unassignedCount = requests.filter(
    (r) => r.status === 'active' && !r.assigned_priest_id && !r.assigned_server_id
  ).length;
  const assignedCount = requests.filter(
    (r) => r.status === 'active' && Boolean(r.assigned_priest_id || r.assigned_server_id)
  ).length;
  const completedCount = requests.filter((r) => r.status === 'completed').length;

  const filteredRequests = useMemo(() => {
    const q = reqSearch.trim().toLowerCase();
    return requests.filter((r) => {
      if (reqFilter === 'completed' && r.status !== 'completed') return false;
      if (
        reqFilter === 'unassigned' &&
        !(r.status === 'active' && !r.assigned_priest_id && !r.assigned_server_id)
      ) {
        return false;
      }
      if (
        reqFilter === 'assigned' &&
        !(r.status === 'active' && (r.assigned_priest_id || r.assigned_server_id))
      ) {
        return false;
      }
      if (serviceFilter !== 'all' && String(r.service_id) !== serviceFilter) return false;
      if (!q) return true;

      const requester = profileMap.get(r.user_id);
      const haystack = [
        r.services?.name,
        requester?.first_name,
        requester?.last_name,
        requester?.email,
        r.location_address,
        r.notes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [requests, reqFilter, serviceFilter, reqSearch, profileMap]);

  const handleExportCsv = () => {
    const exportRows = filteredRequests.map((r) => {
      const requester = profileMap.get(r.user_id);
      const priest = r.assigned_priest_id ? profileMap.get(r.assigned_priest_id) : null;
      const server = r.assigned_server_id ? profileMap.get(r.assigned_server_id) : null;
      return {
        id: r.id,
        serviceName: r.services?.name || '',
        parishionerName: getDisplayName(requester, 'Parishioner'),
        parishionerEmail: requester?.email || '',
        preferredDate: r.preferred_date,
        preferredTime: r.preferred_time ? formatTimeSlot(r.preferred_time) : '',
        status: r.status,
        priestName: priest ? `Fr. ${getDisplayName(priest)}` : '',
        serverName: server ? getDisplayName(server) : '',
        address: r.location_address || '',
        coordinates:
          r.location_lat != null && r.location_lng != null
            ? `${r.location_lat}, ${r.location_lng}`
            : '',
        notes: r.notes || '',
        createdAt: r.created_at,
      };
    });
    downloadRequestsCsv(exportRows);
    showToast(`Exported ${exportRows.length} request(s) to CSV.`);
  };

  const roleCounts = useMemo(
    () => ({
      all: profiles.length,
      parishioner: profiles.filter((p) => p.role === 'parishioner').length,
      priest: profiles.filter((p) => p.role === 'priest').length,
      server: profiles.filter((p) => p.role === 'server').length,
      admin: profiles.filter((p) => p.role === 'admin').length,
    }),
    [profiles]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return profiles.filter((p) => {
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;
      if (!q) return true;
      const full = `${p.first_name || ''} ${p.last_name || ''} ${p.email || ''}`.toLowerCase();
      return full.includes(q);
    });
  }, [profiles, roleFilter, userSearch]);

  return (
    <div className="pb-28">
      <HeaderCard
        title="Parish Office"
        onBack={onBack}
        rightAction={
          <button
            type="button"
            onClick={() => loadData(true)}
            aria-label="Refresh dashboard"
            className="flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95"
            style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-heading)' }}
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          </button>
        }
      >
        {/* KPI Overview Strip */}
        <div className="grid grid-cols-4 gap-1.5">
          {[
            {
              label: 'Pending',
              value: unassignedCount,
              accent: unassignedCount > 0 ? 'text-amber-700' : undefined,
              onClick: () => {
                setTab('requests');
                setReqFilter('unassigned');
              },
            },
            {
              label: 'Assigned',
              value: assignedCount,
              onClick: () => {
                setTab('requests');
                setReqFilter('assigned');
              },
            },
            {
              label: 'Done',
              value: completedCount,
              onClick: () => {
                setTab('requests');
                setReqFilter('completed');
              },
            },
            {
              label: 'Closed',
              value: blocks.length,
              accent: blocks.length > 0 ? 'text-red-600' : undefined,
              onClick: () => setTab('calendar'),
            },
          ].map((kpi) => (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="rounded-2xl px-2 py-2 text-center transition active:scale-95"
              style={{ backgroundColor: 'var(--bg-input)' }}
            >
              <p
                className={`text-base font-extrabold leading-tight ${kpi.accent || ''}`}
                style={!kpi.accent ? { color: 'var(--text-heading)' } : undefined}
              >
                {kpi.value}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                {kpi.label}
              </p>
            </button>
          ))}
        </div>

        {/* 4-Tab Bar */}
        <div
          className="mt-3 grid grid-cols-4 rounded-full p-1"
          style={{ backgroundColor: 'var(--bg-input)' }}
        >
          {[
            { id: 'requests', label: 'Requests' },
            { id: 'calendar', label: 'Calendar' },
            { id: 'services', label: 'Services' },
            { id: 'parishioners', label: 'Users' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="rounded-full py-2 text-[11px] font-bold transition"
              style={{
                backgroundColor: tab === item.id ? '#5C3409' : 'transparent',
                color: tab === item.id ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              {item.label}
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
        {notice && (
          <div className="flex items-center gap-2 rounded-2xl bg-emerald-100 px-4 py-3 text-xs font-bold text-emerald-900 shadow-xs">
            <CheckCircle2 size={15} className="shrink-0" /> {notice}
          </div>
        )}

        {loading ? (
          [...Array(3)].map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl"
              style={{ backgroundColor: 'var(--bg-card)' }}
            />
          ))
        ) : tab === 'requests' ? (
          <>
            {priests.length === 0 && servers.length === 0 && (
              <div className="rounded-2xl bg-amber-100 px-4 py-3 text-xs text-amber-950">
                <strong>No Priest or Server accounts yet.</strong> Open the <strong>Users</strong> tab
                to assign staff roles.
              </div>
            )}

            {/* Status Filter Pills */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'unassigned', label: `Pending (${unassignedCount})` },
                { id: 'assigned', label: `Assigned (${assignedCount})` },
                { id: 'completed', label: `Done (${completedCount})` },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setReqFilter(st.id)}
                  className="rounded-full px-2 py-2 text-[11px] font-bold shadow-sm transition"
                  style={{
                    backgroundColor: reqFilter === st.id ? '#5C3409' : 'var(--bg-card)',
                    color: reqFilter === st.id ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Search + Service Filter + CSV Export Bar */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50"
                />
                <input
                  type="text"
                  placeholder="Search name, address, notes..."
                  value={reqSearch}
                  onChange={(e) => setReqSearch(e.target.value)}
                  className="w-full rounded-full py-2 pl-8 pr-3 text-xs shadow-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}
                />
              </div>

              <select
                aria-label="Filter by service"
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                className="max-w-[115px] rounded-full px-3 py-2 text-xs font-semibold shadow-sm outline-none"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}
              >
                <option value="all">All Services</option>
                {services.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleExportCsv}
                title="Export CSV report"
                aria-label="Export CSV report"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5C3409] text-[#FFD400] shadow-sm active:scale-95"
              >
                <Download size={15} />
              </button>
            </div>

            {filteredRequests.length === 0 ? (
              <div
                className="rounded-2xl p-8 text-center text-xs shadow-sm"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
              >
                No matching {reqFilter} requests found.
              </div>
            ) : (
              filteredRequests.map((req) => {
                const requester = profileMap.get(req.user_id);
                const fullName = getDisplayName(requester, 'Parishioner');
                const assignedPriest = req.assigned_priest_id
                  ? profileMap.get(req.assigned_priest_id)
                  : null;
                const assignedName = assignedPriest ? getDisplayName(assignedPriest) : null;
                const hasPin = req.location_lat != null && req.location_lng != null;

                return (
                  <div
                    key={req.id}
                    className="rounded-2xl border p-4 shadow-sm"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
                          style={{ backgroundColor: 'var(--bg-input)' }}
                        >
                          {getServiceVisual(req.services).emoji}
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
                            {req.services?.name}
                          </h3>
                          <p className="truncate text-xs font-semibold text-amber-700">
                            {fullName}
                          </p>
                          <p
                            className="mt-0.5 flex items-center gap-1 text-[11px]"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Calendar size={11} /> {formatDateTime(req.preferred_date)}
                            {req.preferred_time ? ` • ${formatTimeSlot(req.preferred_time)}` : ''}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          req.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    {hasPin && (
                      <div
                        className="mt-2.5 flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs"
                        style={{ backgroundColor: 'var(--bg-input)' }}
                      >
                        <MapPin size={14} className="shrink-0 text-red-600" />
                        <span className="line-clamp-1 font-medium" style={{ color: 'var(--text-primary)' }}>
                          {req.location_address || `${req.location_lat}, ${req.location_lng}`}
                        </span>
                      </div>
                    )}

                    {req.notes && (
                      <p
                        className="mt-2 rounded-xl px-3 py-2 text-xs leading-relaxed"
                        style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                      >
                        {req.notes}
                      </p>
                    )}

                    {/* 2-Column Priest & Server Assignment */}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div
                        className="rounded-xl px-2.5 py-2"
                        style={{ backgroundColor: 'var(--bg-input)' }}
                      >
                        <label
                          className="mb-1 block text-[10px] font-bold uppercase"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Assigned Priest
                        </label>
                        <select
                          value={req.assigned_priest_id || ''}
                          onChange={(e) => assignPriest(req.id, e.target.value)}
                          className="w-full rounded-lg px-2 py-1 text-xs font-semibold outline-none"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <option value="">— Unassigned —</option>
                          {priests.map((priest) => (
                            <option key={priest.id} value={priest.id}>
                              Fr. {getDisplayName(priest)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div
                        className="rounded-xl px-2.5 py-2"
                        style={{ backgroundColor: 'var(--bg-input)' }}
                      >
                        <label
                          className="mb-1 block text-[10px] font-bold uppercase"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Send to Server
                        </label>
                        <select
                          value={req.assigned_server_id || ''}
                          onChange={(e) => assignServer(req.id, e.target.value)}
                          className="w-full rounded-lg px-2 py-1 text-xs font-semibold outline-none"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <option value="">— None —</option>
                          {servers.map((srv) => (
                            <option key={srv.id} value={srv.id}>
                              {getDisplayName(srv)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCopyStatus('');
                          setShareModalReq({ req, fullName, assignedName });
                        }}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FFD400] py-2 text-xs font-extrabold text-[#5C3409] shadow-xs active:scale-95"
                      >
                        <Share2 size={13} /> {hasPin ? 'Share to Server' : 'Visit Slip'}
                      </button>

                      {req.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => updateRequestStatus(req.id, 'completed')}
                          className="flex flex-1 items-center justify-center gap-1 rounded-full bg-emerald-600 py-2 text-xs font-bold text-white shadow-xs active:scale-95"
                        >
                          <Check size={14} /> Complete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateRequestStatus(req.id, 'active')}
                          className="flex flex-1 items-center justify-center gap-1 rounded-full py-2 text-xs font-bold active:scale-95"
                          style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                        >
                          <RotateCcw size={13} /> Reopen
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </>
        ) : tab === 'calendar' ? (
          <AdminCalendarTab
            services={services}
            requests={requests}
            profileMap={profileMap}
            blocks={blocks}
            onAddBlock={handleAddBlock}
            onRemoveBlock={handleRemoveBlock}
          />
        ) : tab === 'services' ? (
          <>
            <button
              type="button"
              onClick={openAddService}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#5C3409] py-3 text-xs font-bold text-white shadow-sm active:scale-[0.99]"
            >
              <Plus size={15} /> Add New Service
            </button>

            {serviceFormOpen && (
              <form
                onSubmit={handleSaveService}
                className="space-y-3 rounded-2xl border p-4 shadow-sm"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold" style={{ color: 'var(--text-heading)' }}>
                    {editingServiceId ? 'Edit Service' : 'New Parish Service'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setServiceFormOpen(false)}
                    className="rounded-full p-1 opacity-70 hover:opacity-100"
                  >
                    <X size={16} />
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Service Name (e.g., Confirmation)"
                  value={svcName}
                  onChange={(e) => setSvcName(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2 text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
                <input
                  type="text"
                  placeholder="Short description"
                  value={svcDesc}
                  onChange={(e) => setSvcDesc(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2 text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
                <input
                  type="url"
                  placeholder="Optional Image URL (https://...)"
                  value={svcImageUrl}
                  onChange={(e) => setSvcImageUrl(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2 text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                    Order
                  </label>
                  <input
                    type="number"
                    value={svcOrder}
                    onChange={(e) => setSvcOrder(e.target.value)}
                    className="w-24 rounded-xl px-3 py-2 text-sm outline-none"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                  />
                  <button
                    type="submit"
                    disabled={savingService}
                    className="flex-1 rounded-full bg-[#5C3409] py-2.5 text-xs font-bold text-white disabled:opacity-60"
                  >
                    {savingService ? 'Saving...' : editingServiceId ? 'Save Changes' : 'Create Service'}
                  </button>
                </div>
              </form>
            )}

            {services.map((svc) => (
              <div
                key={svc.id}
                className="flex items-center justify-between gap-2 rounded-2xl border p-3.5 shadow-sm"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
                    style={{ backgroundColor: 'var(--bg-input)' }}
                  >
                    {getServiceVisual(svc).emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                      #{svc.sort_order} {svc.name}
                    </p>
                    <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                      {svc.description || 'No description'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditService(svc)}
                    aria-label={`Edit ${svc.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-heading)' }}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleServiceActive(svc)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                      svc.active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {svc.active ? 'Active' : 'Hidden'}
                  </button>
                </div>
              </div>
            ))}
          </>
        ) : (
          <>
            {/* Role Filter Chips */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {[
                { id: 'all', label: `All (${roleCounts.all})` },
                { id: 'parishioner', label: `Parishioner (${roleCounts.parishioner})` },
                { id: 'priest', label: `Priest (${roleCounts.priest})` },
                { id: 'server', label: `Server (${roleCounts.server})` },
                { id: 'admin', label: `Admin (${roleCounts.admin})` },
              ].map((rf) => (
                <button
                  key={rf.id}
                  type="button"
                  onClick={() => setRoleFilter(rf.id)}
                  className="shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold shadow-xs transition"
                  style={{
                    backgroundColor: roleFilter === rf.id ? '#5C3409' : 'var(--bg-card)',
                    color: roleFilter === rf.id ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {rf.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50"
              />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full rounded-full py-2.5 pl-10 pr-4 text-xs shadow-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}
              />
            </div>

            {filteredUsers.map((p) => {
              const name = getDisplayName(p);
              const isSelf = p.id === user?.id;

              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border p-3.5 shadow-sm"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                      style={{ backgroundColor: '#FFD400', color: '#5C3409' }}
                    >
                      {getInitials(p)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {name} {isSelf ? '(You)' : ''}
                      </p>
                      <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                        {p.email}
                      </p>
                    </div>
                  </div>

                  <select
                    aria-label={`Role for ${p.email || name}`}
                    disabled={isSelf || updatingRoleId === p.id}
                    value={p.role}
                    onChange={(e) => handleChangeRole(p, e.target.value)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase outline-none disabled:opacity-70 ${
                      p.role === 'admin'
                        ? 'bg-[#5C3409] text-[#FFD400]'
                        : p.role === 'priest'
                          ? 'bg-sky-100 text-sky-800'
                          : p.role === 'server'
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-stone-200 text-stone-800'
                    }`}
                  >
                    <option value="parishioner">Parishioner</option>
                    <option value="priest">Priest</option>
                    <option value="server">Server</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* Share Location & Visit Slip Modal */}
      {shareModalReq && (() => {
        const { req, fullName, assignedName } = shareModalReq;
        const hasPin = req.location_lat != null && req.location_lng != null;
        const slipText = buildVisitSlipText({
          serviceName: req.services?.name,
          parishionerName: fullName,
          preferredDate: `${formatDateTime(req.preferred_date)}${
            req.preferred_time ? ` at ${formatTimeSlot(req.preferred_time)}` : ''
          }`,
          address: req.location_address,
          lat: req.location_lat,
          lng: req.location_lng,
          notes: req.notes,
          priestName: assignedName,
        });
        const mapUrl = hasPin
          ? buildOpenStreetMapUrl({
              lat: req.location_lat,
              lng: req.location_lng,
            })
          : null;

        const handleCopyText = async (textToCopy, label) => {
          try {
            await navigator.clipboard.writeText(textToCopy);
            setCopyStatus(label);
            setTimeout(() => setCopyStatus(''), 2500);
          } catch {
            setCopyStatus('Copy failed — please select and copy manually.');
          }
        };

        const handleNativeShare = async () => {
          const result = await shareOrCopyText({
            title: `${req.services?.name || 'Parish Visit'} — ${fullName}`,
            text: slipText,
          });
          if (result === 'copied') {
            setCopyStatus('Visit slip copied!');
            setTimeout(() => setCopyStatus(''), 2500);
          }
        };

        return (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 sm:items-center">
            <div
              className="max-h-[90dvh] w-full max-w-[406px] overflow-y-auto rounded-3xl p-5 shadow-2xl no-scrollbar"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold" style={{ color: 'var(--text-heading)' }}>
                    {hasPin ? 'Share Location to Server' : 'Parish Visit Slip'}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {hasPin
                      ? 'Send this pinned location & visit slip to the accompanying server.'
                      : 'Copy, share, or print this request summary.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShareModalReq(null)}
                  aria-label="Close share modal"
                  className="rounded-full p-1.5 opacity-70 hover:opacity-100"
                  style={{ backgroundColor: 'var(--bg-input)' }}
                >
                  <X size={16} />
                </button>
              </div>

              {hasPin && (
                <div className="mt-3">
                  <LeafletMap
                    heightClass="h-44"
                    markers={[
                      {
                        id: req.id,
                        lat: Number(req.location_lat),
                        lng: Number(req.location_lng),
                        title: `${req.services?.name || 'Visit'} — ${fullName}`,
                        subtitle: req.location_address || `${req.location_lat}, ${req.location_lng}`,
                      },
                    ]}
                    selectedMarkerId={req.id}
                  />
                </div>
              )}

              <pre
                className="mt-3 whitespace-pre-wrap rounded-2xl p-3 font-sans text-xs leading-relaxed"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
              >
                {slipText}
              </pre>

              {copyStatus && (
                <p className="mt-2 text-center text-xs font-bold text-emerald-700">
                  {copyStatus}
                </p>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="flex items-center justify-center gap-1.5 rounded-full bg-[#5C3409] py-2.5 text-xs font-bold text-[#FFD400] shadow-sm active:scale-95"
                >
                  <Share2 size={14} /> Share via App
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyText(slipText, 'Visit slip copied!')}
                  className="flex items-center justify-center gap-1.5 rounded-full bg-[#FFD400] py-2.5 text-xs font-extrabold text-[#5C3409] shadow-sm active:scale-95"
                >
                  <Copy size={14} /> Copy Slip
                </button>
                {mapUrl && (
                  <button
                    type="button"
                    onClick={() => handleCopyText(mapUrl, 'Map pin link copied!')}
                    className="flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                  >
                    <MapPin size={13} /> Copy Map Link
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold ${
                    !mapUrl ? 'col-span-2' : ''
                  }`}
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                >
                  <Printer size={13} /> Print Slip
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
