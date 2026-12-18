import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, Zap } from 'lucide-react';
import { useAuth } from '../context/authStore';
import { isOAuthProviderEnabled, isSupabaseConfigured } from '../lib/supabase';

type AuthMode = 'signin' | 'signup' | 'forgot';

function readUrlAuthError(search: string, hash: string): string | null {
  const searchParams = new URLSearchParams(search);
  const hashParams = new URLSearchParams(
    hash.startsWith('#') ? hash.slice(1) : hash
  );
  return (
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error')
  );
}

export function LoginPage() {
  const {
    user,
    loading,
    passwordRecovery,
    signInWithPassword,
    signUp,
    signInWithOAuth,
    resetPasswordForEmail,
    updatePassword,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromState = (
    location.state as { from?: { pathname?: string; search?: string } } | null
  )?.from;
  const fromPath = fromState?.pathname
    ? `${fromState.pathname}${fromState.search ?? ''}`
    : '/queue';

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(() =>
    readUrlAuthError(location.search, location.hash)
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState<boolean>(
    !isSupabaseConfigured
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void isOAuthProviderEnabled('google').then((enabled) => {
      if (active && enabled === true) {
        setGoogleEnabled(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (!loading && user && !passwordRecovery) {
    return <Navigate to={fromPath} replace />;
  }

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      if (passwordRecovery) {
        const result = await updatePassword(newPassword);
        if (result.error) {
          setError(result.error);
          return;
        }
        navigate(fromPath, { replace: true });
        return;
      }

      if (mode === 'forgot') {
        const result = await resetPasswordForEmail(email);
        if (result.error) {
          setError(result.error);
          return;
        }
        setNotice(
          'Password reset link sent. Check your inbox and open the link to set a new password.'
        );
        return;
      }

      if (mode === 'signin') {
        const result = await signInWithPassword(email, password);
        if (result.error) {
          setError(result.error);
          return;
        }
        navigate(fromPath, { replace: true });
      } else {
        const result = await signUp(email, password, fullName);
        if (result.error) {
          setError(result.error);
          return;
        }
        if (result.needsEmailConfirmation) {
          setNotice(
            'Account created. Check your email inbox to confirm your address before signing in.'
          );
          return;
        }
        navigate(fromPath, { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const result = await signInWithOAuth('google');
      if (result.error) {
        setError(result.error);
        return;
      }
      if (!isSupabaseConfigured) {
        navigate(fromPath, { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fafafa] flex items-center justify-center p-4">
      <div className="w-full max-w-[380px] bg-white border border-zinc-200 rounded-lg shadow-[0_1px_3px_rgba(0,0,0,0.04)] p-6 space-y-5">
        {/* Brand header */}
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-zinc-900 text-white flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-zinc-900 leading-tight">
              SprintPulse
            </h1>
            <p className="text-[11px] text-zinc-500">
              Daily outbound cohorts across isolated client workspaces
            </p>
          </div>
        </div>

        {/* Mode toggle */}
        {!passwordRecovery && mode !== 'forgot' && (
          <div
            className="grid grid-cols-2 p-0.5 bg-zinc-100 rounded-md border border-zinc-200/70"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => switchMode('signin')}
              className={`py-1.5 text-[12px] font-medium rounded transition-colors ${
                mode === 'signin'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`py-1.5 text-[12px] font-medium rounded transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {/* Inline error / confirmation banners */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-[12px] text-rose-700"
          >
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-start gap-2 px-3 py-2 rounded-md bg-emerald-50 border border-emerald-200 text-[12px] text-emerald-700"
          >
            <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {passwordRecovery ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="text-[12px] text-zinc-600">
              Set a new password for your SprintPulse account.
            </div>
            <div>
              <label
                htmlFor="auth-new-password"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                New Password
              </label>
              <input
                id="auth-new-password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-1.5 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[13px] font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Update Password</span>
            </button>
          </form>
        ) : (
          <>
            {mode !== 'forgot' && googleEnabled && (
              <>
                {/* Google OAuth */}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleSignIn}
                  className="w-full py-1.5 px-3 rounded-md bg-white hover:bg-zinc-50 border border-zinc-200 text-[12px] font-medium text-zinc-800 flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>

                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-zinc-200" />
                  <span className="px-2.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                    or with email
                  </span>
                  <div className="flex-1 border-t border-zinc-200" />
                </div>
              </>
            )}

            {/* Email / password form */}
            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-full-name"
                    className="block text-[11px] font-medium text-zinc-600 mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    id="auth-full-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-[11px] font-medium text-zinc-600 mb-1"
                >
                  Work Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@agency.com"
                  className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
                />
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="auth-password"
                      className="block text-[11px] font-medium text-zinc-600"
                    >
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-[11px] text-zinc-500 hover:text-zinc-900 hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete={
                      mode === 'signin' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-1.5 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[13px] font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {mode === 'signin'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
                </span>
              </button>

              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="w-full py-1 text-[12px] text-zinc-500 hover:text-zinc-900"
                >
                  Back to Sign In
                </button>
              )}
            </form>
          </>
        )}

        {!isSupabaseConfigured && (
          <div className="px-2.5 py-2 rounded bg-zinc-50 border border-zinc-200/80 text-[11px] text-zinc-500 text-center">
            Supabase env vars not configured — running local demo auth mode.
          </div>
        )}
      </div>
    </div>
  );
}
