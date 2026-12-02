import { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  Info,
  Lock,
  LogOut,
  Navigation,
  Palette,
  Shield,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import HeaderCard from '../components/HeaderCard';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const PREFS_KEY = 'parish_preferences';

function loadPrefs() {
  try {
    return JSON.parse(window.localStorage.getItem(PREFS_KEY) || '{}');
  } catch {
    return {};
  }
}

export default function ProfileScreen({ onOpenAdmin, onOpenPriest }) {
  const {
    profile,
    user,
    isAdmin,
    isPriest,
    isServer,
    displayName,
    initials,
    signOut,
    updateProfileNames,
    changePassword,
  } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();

  // Sub-views matching Figma Profile flow:
  // 'menu' | 'edit_profile' | 'appearance' | 'security' | 'change_password' | 'privacy_policy' | 'notifications' | 'preferences' | 'help' | 'about'
  const [subView, setSubView] = useState('menu');

  // Edit profile state
  const [firstName, setFirstName] = useState(profile?.first_name || '');
  const [lastName, setLastName] = useState(profile?.last_name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  // Local toggles for Notifications & Preferences
  const [prefs, setPrefs] = useState(() => ({
    requestUpdates: true,
    massReminders: true,
    parishAnnouncements: true,
    compactCards: false,
    ...loadPrefs(),
  }));

  const updatePref = (key, val) => {
    const next = { ...prefs, [key]: val };
    setPrefs(next);
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const openEditProfile = () => {
    setFirstName(profile?.first_name || '');
    setLastName(profile?.last_name || '');
    setProfileMsg('');
    setProfileErr('');
    setSubView('edit_profile');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg('');
    setProfileErr('');
    try {
      await updateProfileNames({ first_name: firstName, last_name: lastName });
      setProfileMsg('Profile updated!');
    } catch (err) {
      setProfileErr(err?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    if (newPassword.length < 6) {
      setPwErr('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwErr('New password and confirmation do not match.');
      return;
    }
    setSavingPw(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setPwMsg('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwErr(err?.message || 'Unable to change password.');
    } finally {
      setSavingPw(false);
    }
  };

  // --- SUB-VIEWS ---

  if (subView === 'edit_profile') {
    return (
      <div className="pb-28">
        <HeaderCard title="Edit profile" onBack={() => setSubView('menu')} />
        <div className="px-4 pt-5">
          <form
            onSubmit={handleSaveProfile}
            className="rounded-3xl p-5 shadow-sm"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <div className="flex flex-col items-center">
              <div
                className="flex h-20 w-20 items-center justify-center rounded-full text-2xl font-extrabold shadow-md"
                style={{ backgroundColor: '#FFD400', color: '#5C3409' }}
              >
                {initials}
              </div>
              <p className="mt-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                {profile?.role === 'admin'
                  ? 'Parish Administrator'
                  : profile?.role === 'priest'
                    ? 'Parish Priest'
                    : profile?.role === 'server'
                      ? 'Parish Server'
                      : 'Parishioner Account'}
              </p>
            </div>

            {profileErr && (
              <div className="mt-4 rounded-xl bg-red-100 px-3 py-2 text-xs font-medium text-red-800">
                {profileErr}
              </div>
            )}
            {profileMsg && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-900">
                <CheckCircle2 size={15} /> {profileMsg}
              </div>
            )}

            <div className="mt-5 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Email
                </label>
                <input
                  type="email"
                  disabled
                  value={profile?.email || user?.email || ''}
                  className="w-full cursor-not-allowed rounded-full px-4 py-2.5 text-sm opacity-70"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  First name
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded-full px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Last name
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full rounded-full px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="mt-5 w-full rounded-full bg-[#5C3409] py-3 text-sm font-bold text-white shadow-md transition active:scale-[0.99] disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save changes'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (subView === 'appearance') {
    return (
      <div className="pb-28">
        <HeaderCard title="Appearance" onBack={() => setSubView('menu')} />
        <div className="px-4 pt-4">
          <div
            className="flex items-center justify-between rounded-2xl p-4 shadow-sm"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Dark mode
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Switch between bright gold and dark theme
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              onClick={toggleDarkMode}
              className={`relative h-7 w-12 rounded-full transition-colors ${
                darkMode ? 'bg-[#FFD400]' : 'bg-stone-300'
              }`}
            >
              <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                  darkMode ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (subView === 'security') {
    return (
      <div className="pb-28">
        <HeaderCard title="Privacy & Security" onBack={() => setSubView('menu')} />
        <div className="space-y-2.5 px-4 pt-4">
          <button
            type="button"
            onClick={() => {
              setPwMsg('');
              setPwErr('');
              setSubView('change_password');
            }}
            className="flex w-full items-center justify-between rounded-2xl p-4 text-left shadow-sm transition active:scale-[0.99]"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Change password
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Update your account password
              </p>
            </div>
            <ChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
          </button>

          <button
            type="button"
            onClick={() => setSubView('privacy_policy')}
            className="flex w-full items-center justify-between rounded-2xl p-4 text-left shadow-sm transition active:scale-[0.99]"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Privacy policy
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                How parishioner data is stored and protected
              </p>
            </div>
            <ChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>
      </div>
    );
  }

  if (subView === 'change_password') {
    return (
      <div className="pb-28">
        <HeaderCard title="Change Password" onBack={() => setSubView('security')} />
        <div className="px-4 pt-4">
          <form
            onSubmit={handleChangePassword}
            className="rounded-3xl p-5 shadow-sm"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            {pwErr && (
              <div className="mb-3 rounded-xl bg-red-100 px-3 py-2 text-xs font-medium text-red-800">
                {pwErr}
              </div>
            )}
            {pwMsg && (
              <div className="mb-3 flex items-center gap-2 rounded-xl bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-900">
                <CheckCircle2 size={15} /> {pwMsg}
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Current password
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-full py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  New password
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-full py-2.5 pl-10 pr-10 text-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 opacity-60"
                  >
                    {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Confirm new password
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-full py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPw}
              className="mt-5 w-full rounded-full bg-[#5C3409] py-3 text-sm font-bold text-white shadow-md transition active:scale-[0.99] disabled:opacity-60"
            >
              {savingPw ? 'Updating...' : 'Change password'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (subView === 'privacy_policy') {
    return (
      <div className="pb-28">
        <HeaderCard title="Privacy Policy" onBack={() => setSubView('security')} />
        <div className="px-4 pt-4">
          <div
            className="space-y-3 rounded-3xl p-5 text-xs leading-relaxed shadow-sm"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}
          >
            <p className="text-sm font-bold" style={{ color: 'var(--text-heading)' }}>
              Parish Data Protection
            </p>
            <p>
              Your name, email address, sacrament requests, and direct messages are stored securely
              in our parish database with Row Level Security enabled.
            </p>
            <p>
              Only you and authorized Parish Administrators can view your service requests and
              conversation messages. We never share parishioner records with third parties.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (subView === 'notifications' || subView === 'preferences') {
    const isNotif = subView === 'notifications';
    const items = isNotif
      ? [
          {
            key: 'requestUpdates',
            title: 'Request Status Updates',
            desc: 'Highlight when requests move to Completed',
          },
          {
            key: 'massReminders',
            title: 'Mass Schedule Reminders',
            desc: 'Show daily and Sunday schedule reminders',
          },
          {
            key: 'parishAnnouncements',
            title: 'Parish Office Replies',
            desc: 'Alert indicators for new Parish Office messages',
          },
        ]
      : [
          {
            key: 'compactCards',
            title: 'Compact Request Cards',
            desc: 'Use denser spacing on request lists',
          },
        ];

    return (
      <div className="pb-28">
        <HeaderCard
          title={isNotif ? 'Notifications' : 'Preferences'}
          onBack={() => setSubView('menu')}
        />
        <div className="space-y-2.5 px-4 pt-4">
          {items.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between rounded-2xl p-4 shadow-sm"
              style={{ backgroundColor: 'var(--bg-card)' }}
            >
              <div className="pr-3">
                <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  {item.title}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {item.desc}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(prefs[item.key])}
                onClick={() => updatePref(item.key, !prefs[item.key])}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  prefs[item.key] ? 'bg-[#5C3409]' : 'bg-stone-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                    prefs[item.key] ? 'left-[22px]' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (subView === 'help' || subView === 'about') {
    const isHelp = subView === 'help';
    return (
      <div className="pb-28">
        <HeaderCard
          title={isHelp ? 'Help & Support' : 'About'}
          onBack={() => setSubView('menu')}
        />
        <div className="px-4 pt-4">
          <div
            className="space-y-3 rounded-3xl p-5 text-xs leading-relaxed shadow-sm"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}
          >
            {isHelp ? (
              <>
                <p className="text-sm font-bold" style={{ color: 'var(--text-heading)' }}>
                  Need assistance?
                </p>
                <p>
                  For urgent sacrament scheduling (Baptism, Wedding, or Funeral Mass), use the{' '}
                  <strong>Messages</strong> tab to contact the Parish Office directly or visit
                  during office hours (Tuesday–Sunday, 8:00 AM – 5:00 PM).
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold" style={{ color: 'var(--text-heading)' }}>
                  Parish Connect v1.0
                </p>
                <p>
                  A mobile-first Parish Services & Communication Portal built with React, Tailwind
                  CSS, Express, and MariaDB.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- MAIN PROFILE MENU (matching Figma Profile screen) ---
  const menuItems = [
    {
      id: 'notifications',
      label: 'Notifications',
      subtitle: 'Manage notification alerts',
      Icon: Bell,
    },
    {
      id: 'appearance',
      label: 'Appearance',
      subtitle: darkMode ? 'Dark mode enabled' : 'Light mode enabled',
      Icon: Palette,
    },
    {
      id: 'security',
      label: 'Privacy & Security',
      subtitle: 'Password and privacy policy',
      Icon: Shield,
    },
    {
      id: 'preferences',
      label: 'Preferences',
      subtitle: 'Display & app behavior',
      Icon: Sliders,
    },
    {
      id: 'help',
      label: 'Help & Support',
      subtitle: 'Office hours & contact guide',
      Icon: HelpCircle,
    },
    {
      id: 'about',
      label: 'About',
      subtitle: 'App information',
      Icon: Info,
    },
  ];

  return (
    <div className="pb-28">
      <HeaderCard title="Profile">
        {/* User Summary Card matching Figma */}
        <button
          type="button"
          onClick={openEditProfile}
          className="flex w-full items-center justify-between gap-3 rounded-2xl p-3 text-left transition hover:opacity-90 active:scale-[0.99]"
          style={{ backgroundColor: 'var(--bg-input)' }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-base font-extrabold shadow-sm"
              style={{ backgroundColor: '#FFD400', color: '#5C3409' }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <p
                className="truncate text-sm font-extrabold uppercase tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {displayName}
              </p>
              <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                {profile?.email || user?.email}
              </p>
            </div>
          </div>
          <ChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
        </button>
      </HeaderCard>

      <div className="space-y-2.5 px-4 pt-4">
        {(isPriest || isServer) && (
          <button
            type="button"
            onClick={onOpenPriest}
            className="flex w-full items-center justify-between rounded-2xl border border-[#5C3409]/20 bg-[#FFF7CC] p-4 text-left text-[#5C3409] shadow-md transition active:scale-[0.99]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5C3409] text-[#FFD400]">
                <Navigation size={19} />
              </div>
              <div>
                <p className="text-sm font-extrabold">
                  {isServer ? 'Server Navigation & Map' : 'Priest Navigation & Map'}
                </p>
                <p className="text-xs text-[#7C5C38]">
                  View visits sent to you & turn-by-turn routes
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="text-[#5C3409]" />
          </button>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="flex w-full items-center justify-between rounded-2xl bg-[#5C3409] p-4 text-left text-white shadow-md transition active:scale-[0.99]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFD400] text-[#5C3409]">
                <ShieldCheck size={20} />
              </div>
              <div>
                <p className="text-sm font-extrabold">Admin Dashboard</p>
                <p className="text-xs text-white/80">
                  Manage parishioner requests & services
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="text-[#FFD400]" />
          </button>
        )}

        {menuItems.map(({ id, label, subtitle, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubView(id)}
            className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left shadow-sm transition active:scale-[0.99]"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-heading)' }}
              >
                <Icon size={18} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  {label}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {subtitle}
                </p>
              </div>
            </div>
            <ChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
          </button>
        ))}

        {/* Log out button matching Figma */}
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left text-red-600 shadow-sm transition active:scale-[0.99]"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <LogOut size={18} />
          </div>
          <span className="text-sm font-bold">Log out</span>
        </button>
      </div>
    </div>
  );
}
