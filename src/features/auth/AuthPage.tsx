import { useState, type FormEvent } from 'react';
import { ArrowRight, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from './AuthContext.tsx';
import { ApiError } from '../../shared/api.ts';
import { ImageWithFallback } from '../../shared/components/ImageWithFallback.tsx';

export function AuthPage() {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signup(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Could not complete authentication. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0E0E10] text-[#F4F4F5] grid lg:grid-cols-12 items-stretch">
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#151518] border-r border-[#26262B]">
        <ImageWithFallback
          src="/src/assets/images/auth_workspace_hero_1797837465145.jpg"
          alt="Developer workstation at dusk"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E0E10]/95 via-[#0E0E10]/50 to-[#0E0E10]/30" />
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F4F4F5] text-xs font-bold text-[#0E0E10]">
              PS
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              ProjectSync
            </span>
          </div>

          <div className="max-w-md">
            <h1 className="font-display text-4xl font-semibold tracking-tight text-white leading-[1.15]">
              One project library. Every job portal.
            </h1>
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-[380px]">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F4F4F5] text-xs font-bold text-[#0E0E10]">
              PS
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              ProjectSync
            </span>
          </div>

          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F5]">
            {mode === 'signup' ? 'Create account' : 'Sign in'}
          </h2>

          <div
            className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-[#151518] p-1 border border-[#26262B]"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`rounded-md py-2 text-sm font-medium transition-colors ${
                mode === 'signup'
                  ? 'bg-[#242429] text-[#F4F4F5]'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Sign up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-md py-2 text-sm font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-[#242429] text-[#F4F4F5]'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Sign in
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium text-[#D4D4D8] mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Riya Sharma"
                  autoComplete="name"
                  className="w-full rounded-lg border border-[#26262B] bg-[#151518] px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none transition-colors"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-[#D4D4D8] mb-1.5"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full rounded-lg border border-[#26262B] bg-[#151518] px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-[#D4D4D8] mb-1.5"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === 'signup' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'Min 8 characters' : 'Password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                className="w-full rounded-lg border border-[#26262B] bg-[#151518] px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F4F4F5] focus:outline-none transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] px-4 py-2.5 text-sm font-semibold text-[#0E0E10] transition-colors disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{mode === 'signup' ? 'Creating...' : 'Signing in...'}</span>
                </>
              ) : (
                <>
                  <span>{mode === 'signup' ? 'Create account' : 'Sign in'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
