import { useState } from 'react';
import { Church, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'signin') {
        await signIn({ email: email.trim(), password });
      } else {
        if (!firstName.trim() || !lastName.trim()) {
          throw new Error('Please enter your first and last name.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        await signUp({
          email: email.trim(),
          password,
          firstName,
          lastName,
        });
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="flex min-h-dvh flex-col justify-between"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      {/* Top branding card */}
      <div
        className="rounded-b-[32px] px-6 pb-8 pt-10 text-center shadow-md"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl shadow-sm"
          style={{ backgroundColor: '#FFD400', color: '#5C3409' }}
        >
          <Church size={34} strokeWidth={2.2} />
        </div>
        <h1
          className="mt-4 text-2xl font-extrabold tracking-tight"
          style={{ color: 'var(--text-heading)' }}
        >
          Parish Connect
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
          Request sacraments, view schedules, and message the parish office.
        </p>
      </div>

      {/* Main form area */}
      <div className="flex-1 px-5 py-6">
        <div
          className="rounded-3xl p-5 shadow-md"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          {/* Mode Switcher */}
          <div
            className="grid grid-cols-2 rounded-full p-1"
            style={{ backgroundColor: 'var(--bg-input)' }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
              }}
              className="rounded-full py-2 text-xs font-bold transition"
              style={{
                backgroundColor: mode === 'signin' ? '#5C3409' : 'transparent',
                color: mode === 'signin' ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className="rounded-full py-2 text-xs font-bold transition"
              style={{
                backgroundColor: mode === 'signup' ? '#5C3409' : 'transparent',
                color: mode === 'signup' ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl bg-red-100 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {mode === 'signup' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    className="mb-1 block text-xs font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    First name
                  </label>
                  <div className="relative">
                    <User
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Juan"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full rounded-xl py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                      style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                    />
                  </div>
                </div>
                <div>
                  <label
                    className="mb-1 block text-xs font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Last name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Dela Cruz"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                    style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>
            )}

            <div>
              <label
                className="mb-1 block text-xs font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50"
                />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl py-2.5 pl-10 pr-3.5 text-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <div>
              <label
                className="mb-1 block text-xs font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl py-2.5 pl-10 pr-10 text-sm outline-none focus:ring-2 focus:ring-[#5C3409]"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-full py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
              style={{ backgroundColor: '#5C3409' }}
            >
              {submitting
                ? 'Please wait...'
                : mode === 'signin'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>
        </div>
      </div>

      <p
        className="pb-5 text-center text-[11px] font-medium opacity-70"
        style={{ color: 'var(--text-primary)' }}
      >
        Capstone Project • Parish Management App
      </p>
    </div>
  );
}
