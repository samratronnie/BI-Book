import { useState, type FormEvent, type RefObject } from 'react';
import { CheckCircle2, AlertCircle, MailCheck, RefreshCw } from 'lucide-react';
import type { ActiveSession, OrderReceipt } from '../types';
import { validateSignIn, validateSignUp, isValidEmail } from '../utils/validation';

interface AuthSectionProps {
  session: ActiveSession | null;
  isAdmin?: boolean;
  ordersCount: number;
  wishlistCount: number;
  recentOrders: OrderReceipt[];
  signUpNameRef: RefObject<HTMLInputElement | null>;
  signInEmailRef: RefObject<HTMLInputElement | null>;
  onRegister: (payload: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; verificationEmailSent?: boolean }>;
  onLogin: (payload: {
    email: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onGoogleLogin: () => Promise<{ ok: boolean; error?: string }>;
  onPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  onResendVerification?: () => Promise<{ ok: boolean; error?: string }>;
  onRefreshVerification?: () => Promise<{ ok: boolean; verified?: boolean; error?: string }>;
  onSignOut: () => Promise<void> | void;
  onOpenAdmin?: () => void;
}

export function AuthSection({
  session,
  isAdmin = false,
  ordersCount,
  wishlistCount,
  signUpNameRef,
  signInEmailRef,
  onRegister,
  onLogin,
  onGoogleLogin,
  onPasswordReset,
  onResendVerification,
  onRefreshVerification,
  onSignOut,
  onOpenAdmin,
}: AuthSectionProps) {
  // Sign Up state
  const [fullName, setFullName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signUpLoading, setSignUpLoading] = useState(false);
  const [signUpErrors, setSignUpErrors] = useState<
    Partial<Record<'fullName' | 'email' | 'password' | 'confirmPassword' | 'form', string>>
  >({});
  const [signUpSuccess, setSignUpSuccess] = useState<string | null>(null);

  // Sign In state
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [signInLoading, setSignInLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [signInErrors, setSignInErrors] = useState<
    Partial<Record<'email' | 'password' | 'form', string>>
  >({});
  const [signInSuccess, setSignInSuccess] = useState<string | null>(null);

  // Forgot Password inline state
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotStatus, setForgotStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // Email Verification action state
  const [verifyBusy, setVerifyBusy] = useState<'resend' | 'refresh' | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const handleSignUpSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSignUpSuccess(null);

    const validation = validateSignUp({
      fullName,
      email: signUpEmail,
      password: signUpPassword,
      confirmPassword,
    });

    if (!validation.valid) {
      setSignUpErrors(validation.errors);
      return;
    }

    setSignUpErrors({});
    setSignUpLoading(true);
    const result = await onRegister({
      fullName: fullName.trim(),
      email: signUpEmail.trim(),
      password: signUpPassword,
    });
    setSignUpLoading(false);

    if (!result.ok) {
      setSignUpErrors({ form: result.error ?? 'Unable to create account.' });
      return;
    }

    setSignUpSuccess(
      result.verificationEmailSent
        ? `Account created for ${fullName.trim()}. We sent a verification link to ${signUpEmail.trim()} — please check your inbox to verify your email.`
        : `Account created for ${fullName.trim()}. You are now signed in.`,
    );
    setFullName('');
    setSignUpEmail('');
    setSignUpPassword('');
    setConfirmPassword('');
  };

  const handleSignInSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSignInSuccess(null);

    const validation = validateSignIn({
      email: signInEmail,
      password: signInPassword,
    });

    if (!validation.valid) {
      setSignInErrors(validation.errors);
      return;
    }

    setSignInErrors({});
    setSignInLoading(true);
    const result = await onLogin({
      email: signInEmail.trim(),
      password: signInPassword,
      rememberMe,
    });
    setSignInLoading(false);

    if (!result.ok) {
      setSignInErrors({ form: result.error ?? 'Invalid email or password.' });
      return;
    }

    setSignInSuccess('Welcome back to BI Book. You are now signed in.');
    setSignInPassword('');
  };

  const handleGoogleSignIn = async (source: 'signup' | 'signin') => {
    setSignInErrors({});
    setSignUpErrors({});
    setSignInSuccess(null);
    setSignUpSuccess(null);
    setGoogleLoading(true);
    const result = await onGoogleLogin();
    setGoogleLoading(false);
    if (!result.ok) {
      const msg = result.error ?? 'Google sign-in could not be completed.';
      if (source === 'signup') {
        setSignUpErrors({ form: msg });
      } else {
        setSignInErrors({ form: msg });
      }
      return;
    }
    if (source === 'signup') {
      setSignUpSuccess('Signed up with Google. You are now signed in.');
    } else {
      setSignInSuccess('Signed in with Google.');
    }
  };

  const handleResendVerificationClick = async () => {
    if (!onResendVerification) return;
    setVerifyNotice(null);
    setVerifyBusy('resend');
    const res = await onResendVerification();
    setVerifyBusy(null);
    if (res.ok) {
      setVerifyNotice({
        type: 'ok',
        text: `Verification email requested for ${session?.email} from noreply@bi-book-b45c1.firebaseapp.com. Check your Inbox, Spam, and Promotions folders.`,
      });
    } else {
      setVerifyNotice({
        type: 'err',
        text: res.error ?? 'Could not send verification email right now.',
      });
    }
  };

  const handleRefreshVerificationClick = async () => {
    if (!onRefreshVerification) return;
    setVerifyNotice(null);
    setVerifyBusy('refresh');
    const res = await onRefreshVerification();
    setVerifyBusy(null);
    if (res.ok && res.verified) {
      setVerifyNotice({
        type: 'ok',
        text: 'Email verified! Your Firebase account and Firestore sync permissions are now active.',
      });
    } else if (res.ok && !res.verified) {
      setVerifyNotice({
        type: 'err',
        text: 'Email is not verified yet. Open the link in your inbox, then click Refresh Status again.',
      });
    } else {
      setVerifyNotice({
        type: 'err',
        text: res.error ?? 'Could not refresh verification status.',
      });
    }
  };

  const handleForgotSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValidEmail(forgotEmail)) {
      setForgotStatus({
        type: 'err',
        text: 'Enter a valid email address to receive a reset link.',
      });
      return;
    }
    setForgotLoading(true);
    const result = await onPasswordReset(forgotEmail.trim());
    setForgotLoading(false);
    if (!result.ok) {
      setForgotStatus({
        type: 'err',
        text: result.error ?? 'Could not send password reset email.',
      });
      return;
    }
    const targetEmail = forgotEmail.trim();
    setForgotStatus({
      type: 'ok',
      text: `If an Email/Password account exists for ${targetEmail}, Firebase sent a reset link from noreply@bi-book-b45c1.firebaseapp.com. Check Inbox, Spam, and Promotions. If you sign in with Google or haven't registered yet, use Sign Up or Continue with Google.`,
    });
    setForgotEmail('');
  };

  return (
    <section
      id="auth"
      className="scroll-mt-20 border-b border-slate-200 bg-slate-50 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Reader Account Access
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Create a new BI Book membership or sign in to manage your wishlist, reviews, and
            publisher orders.
          </p>
        </div>

        {/* Signed-in Session Strip */}
        {session && (
          <div
            role="status"
            data-testid="active-session-banner"
            className="mt-6 rounded-lg border border-slate-300 bg-white p-5"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Signed in as {session.fullName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {session.email}
                    <span aria-hidden="true" className="mx-2 text-slate-300">
                      ·
                    </span>
                    <span
                      className={
                        session.emailVerified
                          ? 'font-medium text-emerald-700'
                          : 'font-medium text-amber-800'
                      }
                    >
                      {session.emailVerified ? 'Email verified' : 'Email verification pending'}
                    </span>
                    <span aria-hidden="true" className="mx-2 text-slate-300">
                      ·
                    </span>
                    <span className="tabular-nums">{wishlistCount} saved in wishlist</span>
                    <span aria-hidden="true" className="mx-2 text-slate-300">
                      ·
                    </span>
                    <span className="tabular-nums">{ordersCount} orders placed</span>
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                {isAdmin && onOpenAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="rounded-md bg-[#D4A017] px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#e5b530] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] whitespace-nowrap"
                  >
                    Open Admin Panel
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSignOut}
                  className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] whitespace-nowrap"
                >
                  Sign Out
                </button>
              </div>
            </div>

            {!session.emailVerified && (
              <div className="mt-4 flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5 text-xs text-amber-950">
                  <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
                  <p className="leading-relaxed">
                    Please verify <span className="font-semibold">{session.email}</span> using the
                    link sent to your inbox so your account stays synced with Firebase.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={verifyBusy !== null}
                    onClick={handleResendVerificationClick}
                    className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-60 whitespace-nowrap"
                  >
                    {verifyBusy === 'resend' ? 'Sending...' : 'Resend Verification Email'}
                  </button>
                  <button
                    type="button"
                    disabled={verifyBusy !== null}
                    onClick={handleRefreshVerificationClick}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    {verifyBusy === 'refresh' ? 'Checking...' : 'Refresh Status'}
                  </button>
                </div>
              </div>
            )}

            {verifyNotice && (
              <p
                className={`mt-3 text-xs ${
                  verifyNotice.type === 'ok' ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {verifyNotice.text}
              </p>
            )}
          </div>
        )}

        {/* Side-by-Side Forms Grid */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
          {/* Left Form: Sign Up */}
          <div
            id="signup"
            className="scroll-mt-24 rounded-lg border border-slate-200 bg-white p-6 sm:p-8"
          >
            <p className="text-xs font-semibold tracking-wide text-amber-700">Sign Up</p>
            <h3 className="mt-1 font-serif text-2xl font-semibold text-slate-900">
              Create Your Account
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Join BI Book to bookmark titles, publish reader reviews, and order directly from BI
              Books Publisher.
            </p>

            {signUpErrors.form && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{signUpErrors.form}</span>
              </div>
            )}

            {signUpSuccess && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{signUpSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSignUpSubmit} noValidate className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="signup-fullname"
                  className="block text-sm font-medium text-slate-800"
                >
                  Full Name
                </label>
                <input
                  ref={signUpNameRef}
                  id="signup-fullname"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                />
                {signUpErrors.fullName && (
                  <p className="mt-1 text-xs text-red-700">{signUpErrors.fullName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-sm font-medium text-slate-800"
                >
                  Email Address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  value={signUpEmail}
                  onChange={(e) => setSignUpEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                />
                {signUpErrors.email && (
                  <p className="mt-1 text-xs text-red-700">{signUpErrors.email}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="signup-password"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Password
                  </label>
                  <input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    value={signUpPassword}
                    onChange={(e) => setSignUpPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                  />
                  {signUpErrors.password && (
                    <p className="mt-1 text-xs text-red-700">{signUpErrors.password}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="signup-confirm-password"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="signup-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                  />
                  {signUpErrors.confirmPassword && (
                    <p className="mt-1 text-xs text-red-700">{signUpErrors.confirmPassword}</p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={signUpLoading}
                className="mt-2 h-11 w-full rounded-md bg-[#D4A017] px-5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#e5b530] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2"
              >
                {signUpLoading ? 'Creating Account...' : 'Register'}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => handleGoogleSignIn('signup')}
                disabled={googleLoading}
                className="flex h-11 w-full items-center justify-center gap-2.5 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                {googleLoading ? 'Connecting to Google...' : 'Sign up with Google'}
              </button>
            </div>
          </div>

          {/* Right Form: Sign In */}
          <div
            id="signin"
            className="scroll-mt-24 flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-6 sm:p-8"
          >
            <div>
              <p className="text-xs font-semibold tracking-wide text-slate-500">Sign In</p>
              <h3 className="mt-1 font-serif text-2xl font-semibold text-slate-900">
                Welcome Back
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Sign in with your registered email address to continue reading and reviewing.
              </p>

              {signInErrors.form && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{signInErrors.form}</span>
                </div>
              )}

              {signInSuccess && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{signInSuccess}</span>
                </div>
              )}

              <form onSubmit={handleSignInSubmit} noValidate className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="signin-email"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Email Address
                  </label>
                  <input
                    ref={signInEmailRef}
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    placeholder="reader@bibook.com"
                    className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                  />
                  {signInErrors.email && (
                    <p className="mt-1 text-xs text-red-700">{signInErrors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="signin-password"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Password
                  </label>
                  <input
                    id="signin-password"
                    type="password"
                    autoComplete="current-password"
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="mt-1.5 h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
                  />
                  {signInErrors.password && (
                    <p className="mt-1 text-xs text-red-700">{signInErrors.password}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#0F172A] focus:ring-[#0F172A]"
                    />
                    Remember Me
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setShowForgot((prev) => {
                        const next = !prev;
                        if (next && !forgotEmail.trim() && signInEmail.trim()) {
                          setForgotEmail(signInEmail.trim());
                        }
                        return next;
                      });
                      setForgotStatus(null);
                    }}
                    aria-expanded={showForgot}
                    className="text-sm font-medium text-amber-800 hover:text-amber-950 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] rounded-sm"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={signInLoading}
                  className="mt-2 h-11 w-full rounded-md bg-[#0F172A] px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-2"
                >
                  {signInLoading ? 'Signing In...' : 'Login'}
                </button>
              </form>

              {/* Inline Forgot Password Disclosure */}
              {showForgot && (
                <form
                  onSubmit={handleForgotSubmit}
                  noValidate
                  className="mt-5 rounded-md border border-slate-200 bg-slate-50 p-4"
                >
                  <label
                    htmlFor="forgot-email"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Reset Password
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="forgot-email"
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="Enter your account email"
                      className="h-10 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F172A] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="h-10 rounded-md bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                    >
                      {forgotLoading ? 'Sending...' : 'Send Link'}
                    </button>
                  </div>
                  {forgotStatus && (
                    <p
                      role="status"
                      className={`mt-2 text-xs ${
                        forgotStatus.type === 'ok' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {forgotStatus.text}
                    </p>
                  )}
                </form>
              )}
            </div>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => handleGoogleSignIn('signin')}
                disabled={googleLoading}
                className="flex h-11 w-full items-center justify-center gap-2.5 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A]"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                {googleLoading ? 'Connecting to Google...' : 'Continue with Google'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
