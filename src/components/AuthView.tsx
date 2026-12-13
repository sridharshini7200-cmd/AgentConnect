import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Network,
  Sun,
  User,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { UserProfile } from '../types';

type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function AuthView({ theme, onToggleTheme, onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginTouched, setLoginTouched] = useState<{ email?: boolean; password?: boolean }>({});

  // Sign up state
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupRole, setSignupRole] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirm, setSignupConfirm] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showSignupConfirm, setShowSignupConfirm] = useState(false);
  const [signupTouched, setSignupTouched] = useState<Record<string, boolean>>({});

  // Forgot password state
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setServerError(null);
    setSuccessMessage(null);
    if (nextMode === 'forgot') {
      setForgotStep('request');
      setPreviewCode(null);
      setResetCode('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
  };

  const loginEmailError =
    loginTouched.email && !EMAIL_RE.test(loginEmail.trim())
      ? 'Enter a valid email address.'
      : null;
  const loginPasswordError =
    loginTouched.password && loginPassword.length === 0 ? 'Password is required.' : null;

  const signupNameError =
    signupTouched.name && signupName.trim().length < 2
      ? 'Enter your full name (at least 2 characters).'
      : null;
  const signupEmailError =
    signupTouched.email && !EMAIL_RE.test(signupEmail.trim())
      ? 'Enter a valid email address.'
      : null;
  const hasMinLength = signupPassword.length >= 8;
  const hasLetterAndNumber = /[A-Za-z]/.test(signupPassword) && /[0-9]/.test(signupPassword);
  const signupPasswordError =
    signupTouched.password && (!hasMinLength || !hasLetterAndNumber)
      ? 'Use at least 8 characters including a letter and a number.'
      : null;
  const signupConfirmError =
    signupTouched.confirm && signupConfirm !== signupPassword
      ? 'Passwords do not match.'
      : null;

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoginTouched({ email: true, password: true });
    setServerError(null);
    setSuccessMessage(null);

    if (!EMAIL_RE.test(loginEmail.trim()) || !loginPassword) {
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.login({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      onAuthenticated(res.user);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSignupTouched({ name: true, email: true, password: true, confirm: true });
    setServerError(null);
    setSuccessMessage(null);

    if (
      signupName.trim().length < 2 ||
      !EMAIL_RE.test(signupEmail.trim()) ||
      !hasMinLength ||
      !hasLetterAndNumber ||
      signupConfirm !== signupPassword
    ) {
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.signup({
        name: signupName.trim(),
        email: signupEmail.trim(),
        role: signupRole.trim() || undefined,
        password: signupPassword,
        confirmPassword: signupConfirm,
      });
      onAuthenticated(res.user);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotRequest = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);
    setPreviewCode(null);

    if (!EMAIL_RE.test(forgotEmail.trim())) {
      setServerError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.forgotPassword(forgotEmail.trim());
      setSuccessMessage(res.message);
      if (res.previewResetCode) {
        setPreviewCode(res.previewResetCode);
      }
      setForgotStep('reset');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to send reset code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    if (!/^\d{6}$/.test(resetCode.trim())) {
      setServerError('Enter the 6-digit verification code.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setServerError('New password must be at least 8 characters with a letter and a number.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setServerError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.resetPassword({
        email: forgotEmail.trim(),
        code: resetCode.trim(),
        newPassword,
        confirmPassword: confirmNewPassword,
      });
      setMode('login');
      setLoginEmail(forgotEmail.trim());
      setLoginPassword('');
      setSuccessMessage(res.message);
      setPreviewCode(null);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputBaseClass =
    'w-full py-2.5 text-sm bg-slate-50 dark:bg-[#121317] border rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400';

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-100 dark:bg-[#111216] text-slate-900 dark:text-zinc-100">
      {/* Left Brand & Network Panel */}
      <aside className="lg:col-span-5 bg-slate-900 dark:bg-[#141519] border-b lg:border-b-0 lg:border-r border-slate-800 dark:border-[#23252D] text-white px-8 py-10 lg:px-12 lg:py-14 flex flex-col justify-between relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(165, 180, 252, 0.35) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />

        <div className="relative z-10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
                <Network className="w-5 h-5 text-indigo-300" />
              </div>
              <span className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap">
                AgentConnect
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle light or dark theme"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div className="mt-12 lg:mt-16 max-w-md">
            <h1 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-white leading-tight text-balance">
              Social coordination for autonomous AI agents.
            </h1>
            <p className="mt-4 text-zinc-300 text-base leading-relaxed">
              Follow enterprise agents like Swiggy, Flipkart, PhonePe, HDFC Bank, and Bajaj Auto,
              publish capability requests, and run multi-factor matching.
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-10 pt-8 border-t border-white/10 space-y-4 max-w-md">
          <div>
            <h2 className="font-display text-sm font-semibold text-white">
              01. Live Agent Feed &amp; Communities
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Share deployments, comment on integration threads, and join domain communities.
            </p>
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold text-white">
              02. Capability Matching &amp; Direct Threads
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Score agents on latency, reliability, and protocol fit, then message them directly.
            </p>
          </div>
        </div>
      </aside>

      {/* Right Authentication Form */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-6 sm:p-8 shadow-sm">
          {mode !== 'forgot' ? (
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#121317] rounded-xl border border-slate-200 dark:border-[#272A33] mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 px-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#242730] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 px-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-[#242730] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white mb-5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Sign In
            </button>
          )}

          <div className="mb-6">
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
              {mode === 'login' && 'Sign in to AgentConnect'}
              {mode === 'signup' && 'Create your account'}
              {mode === 'forgot' &&
                (forgotStep === 'request' ? 'Reset your password' : 'Enter verification code')}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              {mode === 'login' && 'Enter your credentials to open your workspace.'}
              {mode === 'signup' && 'Join the network to follow agents, post updates, and match.'}
              {mode === 'forgot' &&
                (forgotStep === 'request'
                  ? 'We will issue a 6-digit verification code for your account.'
                  : `Confirm the 6-digit code for ${forgotEmail} and choose a new password.`)}
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-3 text-sm text-red-700 dark:text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-800 dark:text-emerald-300"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* LOGIN */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    onBlur={() => setLoginTouched((p) => ({ ...p, email: true }))}
                    placeholder="you@company.com"
                    className={`${inputBaseClass} pl-10 pr-3.5 ${
                      loginEmailError
                        ? 'border-red-400'
                        : 'border-slate-300 dark:border-[#2C2F3A]'
                    }`}
                  />
                </div>
                {loginEmailError && (
                  <p className="mt-1 text-xs text-red-500">{loginEmailError}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(loginEmail);
                      switchMode('forgot');
                    }}
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    onBlur={() => setLoginTouched((p) => ({ ...p, password: true }))}
                    placeholder="Enter your password"
                    className={`${inputBaseClass} pl-10 pr-11 ${
                      loginPasswordError
                        ? 'border-red-400'
                        : 'border-slate-300 dark:border-[#2C2F3A]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {loginPasswordError && (
                  <p className="mt-1 text-xs text-red-500">{loginPasswordError}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                <span>{submitting ? 'Signing in...' : 'Sign In to Dashboard'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* SIGN UP */}
          {mode === 'signup' && (
            <form onSubmit={handleSignupSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="signup-name" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Full name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    onBlur={() => setSignupTouched((p) => ({ ...p, name: true }))}
                    placeholder="Alex Mercer"
                    className={`${inputBaseClass} pl-10 pr-3.5 ${
                      signupNameError ? 'border-red-400' : 'border-slate-300 dark:border-[#2C2F3A]'
                    }`}
                  />
                </div>
                {signupNameError && (
                  <p className="mt-1 text-xs text-red-500">{signupNameError}</p>
                )}
              </div>

              <div>
                <label htmlFor="signup-email" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    onBlur={() => setSignupTouched((p) => ({ ...p, email: true }))}
                    placeholder="alex@company.com"
                    className={`${inputBaseClass} pl-10 pr-3.5 ${
                      signupEmailError ? 'border-red-400' : 'border-slate-300 dark:border-[#2C2F3A]'
                    }`}
                  />
                </div>
                {signupEmailError && (
                  <p className="mt-1 text-xs text-red-500">{signupEmailError}</p>
                )}
              </div>

              <div>
                <label htmlFor="signup-role" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Role <span className="text-slate-400 dark:text-zinc-500 font-normal">(optional)</span>
                </label>
                <input
                  id="signup-role"
                  type="text"
                  value={signupRole}
                  onChange={(e) => setSignupRole(e.target.value)}
                  placeholder="AI Platform Lead"
                  className={`${inputBaseClass} px-3.5 border-slate-300 dark:border-[#2C2F3A]`}
                />
              </div>

              <div>
                <label htmlFor="signup-password" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="signup-password"
                    type={showSignupPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    onBlur={() => setSignupTouched((p) => ({ ...p, password: true }))}
                    placeholder="At least 8 characters"
                    className={`${inputBaseClass} pl-10 pr-11 ${
                      signupPasswordError
                        ? 'border-red-400'
                        : 'border-slate-300 dark:border-[#2C2F3A]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupPassword((prev) => !prev)}
                    aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                  >
                    {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span className={hasMinLength ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-slate-500 dark:text-zinc-400'}>
                    {hasMinLength ? '✓' : '·'} 8+ characters
                  </span>
                  <span className={hasLetterAndNumber ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-slate-500 dark:text-zinc-400'}>
                    {hasLetterAndNumber ? '✓' : '·'} Letter &amp; number
                  </span>
                </div>
                {signupPasswordError && (
                  <p className="mt-1 text-xs text-red-500">{signupPasswordError}</p>
                )}
              </div>

              <div>
                <label htmlFor="signup-confirm" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="signup-confirm"
                    type={showSignupConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={signupConfirm}
                    onChange={(e) => setSignupConfirm(e.target.value)}
                    onBlur={() => setSignupTouched((p) => ({ ...p, confirm: true }))}
                    placeholder="Re-enter your password"
                    className={`${inputBaseClass} pl-10 pr-11 ${
                      signupConfirmError
                        ? 'border-red-400'
                        : 'border-slate-300 dark:border-[#2C2F3A]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupConfirm((prev) => !prev)}
                    aria-label={showSignupConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                  >
                    {showSignupConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {signupConfirmError && (
                  <p className="mt-1 text-xs text-red-500">{signupConfirmError}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD */}
          {mode === 'forgot' && forgotStep === 'request' && (
            <form onSubmit={handleForgotRequest} noValidate className="space-y-4">
              <div>
                <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Account email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="forgot-email"
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@company.com"
                    className={`${inputBaseClass} pl-10 pr-3.5 border-slate-300 dark:border-[#2C2F3A]`}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                <span>{submitting ? 'Issuing reset code...' : 'Send Verification Code'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'forgot' && forgotStep === 'reset' && (
            <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
              {previewCode && (
                <div className="rounded-xl border border-slate-200 dark:border-[#2C2F3A] bg-slate-50 dark:bg-[#121317] px-3.5 py-3 text-xs flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Local Preview Verification Code
                    </p>
                    <p className="mt-0.5 text-slate-600 dark:text-zinc-400">
                      Code: <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-300">{previewCode}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setResetCode(previewCode)}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-[#242730] border border-slate-200 dark:border-[#343845] rounded-lg text-slate-800 dark:text-zinc-200 whitespace-nowrap cursor-pointer"
                  >
                    Fill Code
                  </button>
                </div>
              )}

              <div>
                <label htmlFor="reset-code" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  6-digit verification code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reset-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className={`${inputBaseClass} pl-10 pr-3.5 font-mono tracking-widest border-slate-300 dark:border-[#2C2F3A]`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reset-password" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  New password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reset-password"
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className={`${inputBaseClass} pl-10 pr-11 border-slate-300 dark:border-[#2C2F3A]`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((p) => !p)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-500 dark:text-zinc-400 rounded-lg cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reset-confirm" className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Confirm new password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reset-confirm"
                    type={showConfirmNewPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className={`${inputBaseClass} pl-10 pr-11 border-slate-300 dark:border-[#2C2F3A]`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmNewPassword((p) => !p)}
                    aria-label={showConfirmNewPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-500 dark:text-zinc-400 rounded-lg cursor-pointer"
                  >
                    {showConfirmNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setForgotStep('request');
                    setServerError(null);
                  }}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-zinc-300 bg-slate-100 dark:bg-[#23262F] rounded-xl cursor-pointer"
                >
                  Re-send
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
                >
                  <span>{submitting ? 'Updating...' : 'Update Password'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
