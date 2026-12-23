'use client';
import { notifySessionChange } from '@/lib/client/live-updates';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { CampusScene } from '../campus/campus-scene';
import { CampusBrand } from '../campus/campus-brand';
import { StudentFields } from '../campus/student-fields';

import {
  isAllowedEmail,
  bvmMailbox,
  initialCampusDetails,
  validateCourses,
  type CampusDetails,
} from '@/lib/student-email';
async function api<T>(data: object): Promise<T> {
  const r = await fetch('/api/auth', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw Error(j?.error || 'Service unavailable. Please try again.');
  return j as T;
}
type Mode = 'login' | 'register' | 'reset';
export function CampusAuth({ mode: initialMode }: { mode: Mode }) {
  const [mode, setMode] = useState(initialMode);
  const changeMode = (next: Mode) => {
    setMode(next);
    setPassword('');
    setConfirmation('');
    setShow(false);
    setMessage('');
    setError(false);
  };
  const [stage, setStage] = useState<'email' | 'otp' | 'profile' | 'privacy' | 'password' | 'complete'>(
      'email',
    ),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [confirmation, setConfirmation] = useState(''),
    [code, setCode] = useState(''),
    [name, setName] = useState(''),
    [handle, setHandle] = useState(''),
    [acceptTerms, setTerms] = useState(false),
    [acknowledgePrivacy, setPrivacy] = useState(false),
    [needsProfile, setNeedsProfile] = useState(false),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState(false),
    [resendAt, setResendAt] = useState(0),
    [clock, setClock] = useState(0);
  useEffect(() => {
    if (stage !== 'otp') return;
    const tick = () => setClock(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [stage]);
  const [campus, setCampus] = useState<CampusDetails | null>(null);
  const normalized = () => email.trim().toLowerCase(),
    remaining = Math.max(0, Math.ceil((resendAt - clock) / 1000));
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    setError(false);
    try {
      await task();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Please try again');
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  async function sendCode() {
    if (!isAllowedEmail(email)) throw Error('Enter a valid email address');
    const result = await api<{ message: string }>({
      action: 'requestOtp',
      purpose: mode,
      email: normalized(),
    });
    setCode('');
    setStage('otp');
    setClock(Date.now());
    setResendAt(Date.now() + 60000);
    setMessage(result.message);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void run(async () => {
      if (stage === 'email') {
        if (mode === 'login') {
          await api({ action: 'loginPassword', email: normalized(), password });
          notifySessionChange();
          location.assign('/home');
        } else await sendCode();
        return;
      }
      if (stage === 'otp') {
        if (!/^\d{6}$/.test(code)) throw Error('Enter your six-digit code');
        const result = await api<{ needsProfile: boolean }>({
          action: 'verifyOtp',
          email: normalized(),
          code,
        });
        if (mode === 'reset' && result.needsProfile) {
          setStage('email');
          throw Error('No completed account found. Create an account instead.');
        }
        setNeedsProfile(result.needsProfile);
        setCampus(result.needsProfile ? initialCampusDetails(email) : null);
        setStage(result.needsProfile ? 'profile' : 'password');
        setMessage(bvmMailbox(email) ? 'BVM student email verified.' : 'Email verified.');
        return;
      }
      if (stage === 'profile') {
        setStage('privacy');
        return;
      }
      if (stage === 'privacy') {
        if (campus && !validateCourses(campus, email)) throw Error('Choose a branch for your degree.');
        if (!acceptTerms || !acknowledgePrivacy)
          throw Error('Accept the terms and acknowledge the privacy policy.');
        setStage('password');
        return;
      }
      if (password.length < 12) throw Error('Use at least 12 characters.');
      if (password !== confirmation) throw Error('Passwords do not match.');
      await api({
        action: 'finishOtp',
        email: normalized(),
        password,
        ...(needsProfile
          ? {
              profile: { campus, name, handle: handle.trim().toLowerCase(), acceptTerms, acknowledgePrivacy },
            }
          : {}),
      });
      notifySessionChange();
      setStage('complete');
    });
  }
  useEffect(() => {
    if (stage !== 'complete') return;
    const redirect = window.setTimeout(() => location.replace('/home'), 1600);
    return () => window.clearTimeout(redirect);
  }, [stage]);
  const parsed = bvmMailbox(email);
  const title =
    stage === 'email'
      ? mode === 'login'
        ? 'Welcome back'
        : mode === 'register'
          ? 'Join CampusConnect'
          : 'Reset your password'
      : stage === 'otp'
        ? 'Verify your email'
        : stage === 'password'
          ? 'Create your password'
          : 'Make it yours';
  const description =
    stage === 'email'
      ? mode === 'login'
        ? 'Sign in with your BVM or personal email and password.'
        : mode === 'register'
          ? 'Verify your BVM student email or a personal address such as Gmail, Outlook or Yahoo.'
          : 'We’ll send a verification code to your account email.'
      : stage === 'otp'
        ? 'Enter the six-digit code sent to your inbox.'
        : stage === 'password'
          ? 'Use at least 12 characters.'
          : 'A few details to finish your verified campus profile.';
  return (
    <main className="auth-page cc-campus-auth">
      <CampusScene view="account" />
      <Link className="brand" href="/enter">
        <CampusBrand />
      </Link>
      <section className="auth-card wide cc-otp-card">
        <div className="cc-otp-icon" aria-hidden="true">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 8.1a4.5 4.5 0 1 0 0 7.8M17.7 8.1a4.5 4.5 0 1 0 0 7.8" />
          </svg>
        </div>
        <Link className="cc-campus-auth-back" href="/enter">
          ← Back to campus entry
        </Link>
        {stage === 'complete' ? (
          <div role="status">
            <ShieldCheck size={34} />
            <h1>{needsProfile ? 'Account created' : 'Password updated'}</h1>
            <p>{parsed ? 'BVM student email verified.' : 'Email verified.'} Opening your feed…</p>
            <a className="cc-campus-primary" href="/home">
              Continue to CampusConnect
            </a>
          </div>
        ) : (
          <>
            <h1>{title}</h1>
            <p>{description}</p>
            <div className="cc-otp-steps" aria-label="Registration progress">
              <span className="active" />
              <span className={stage !== 'email' ? 'active' : ''} />
              <span
                className={stage === 'profile' || stage === 'privacy' || stage === 'password' ? 'active' : ''}
              />
            </div>
            <form className="auth-form" onSubmit={submit} key={stage}>
              {stage === 'email' && (
                <label>
                  Email address
                  <input
                    autoFocus
                    required
                    type="email"
                    name="username"
                    autoComplete="username"
                    placeholder="26el309@bvmengineering.ac.in"
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value.trim())}
                  />
                </label>
              )}
              {((stage === 'email' && mode === 'login') || stage === 'password') && (
                <>
                  <label>
                    {stage === 'password' ? 'Create password (12+ characters)' : 'Password'}
                    <span style={{ position: 'relative', display: 'block' }}>
                      <input
                        autoFocus={stage === 'password'}
                        required
                        type={show ? 'text' : 'password'}
                        name="password"
                        aria-label={stage === 'password' ? 'Create password (12+ characters)' : 'Password'}
                        autoComplete={stage === 'password' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        minLength={stage === 'password' ? 12 : 1}
                        maxLength={128}
                        placeholder={stage === 'password' ? 'Create a secure password' : 'Your password'}
                        style={{ width: '100%', paddingRight: 42 }}
                      />
                      <button
                        className="cc-text-action"
                        type="button"
                        style={{ position: 'absolute', right: 0, top: 0, height: '100%', width: 40 }}
                        onClick={() => setShow((v) => !v)}
                        aria-label={show ? 'Hide password' : 'Show password'}
                      >
                        {show ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </span>
                  </label>
                  {stage === 'password' && (
                    <label>
                      Confirm password
                      <input
                        required
                        type={show ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmation}
                        onChange={(e) => setConfirmation(e.target.value)}
                        minLength={12}
                        maxLength={128}
                      />
                    </label>
                  )}
                </>
              )}
              {stage === 'email' && parsed && (
                <div className="cc-email-preview">
                  <strong>Student details detected</strong>
                  <span>Enrollment: {normalized().split('@')[0]}</span>
                  <span>Branch: {initialCampusDetails(email).branch}</span>
                  <small>Confirm your programme in your profile.</small>
                </div>
              )}
              {stage === 'otp' && (
                <>
                  <div className="cc-email-preview">
                    Code sent to <strong>{normalized()}</strong>
                  </div>
                  <label>
                    Verification code
                    <input
                      autoFocus
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      placeholder="000000"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    />
                  </label>
                  <button
                    type="button"
                    className="cc-text-action"
                    disabled={busy || remaining > 0}
                    onClick={() => void run(sendCode)}
                  >
                    {remaining ? 'Resend code in ' + remaining + 's' : 'Resend verification code'}
                  </button>
                  <button
                    type="button"
                    className="cc-text-action"
                    disabled={busy}
                    onClick={() => {
                      setStage('email');
                      setCode('');
                      setMessage('');
                    }}
                  >
                    Change email address
                  </button>
                </>
              )}
              {stage === 'profile' && (
                <>
                  <label>
                    Full name
                    <input
                      autoFocus
                      required
                      minLength={2}
                      maxLength={70}
                      autoComplete="name"
                      placeholder="Your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <label>
                    Username
                    <input
                      required
                      pattern="[a-z][a-z0-9._]{2,29}"
                      maxLength={30}
                      placeholder="your.username"
                      value={handle}
                      onChange={(e) => setHandle(e.target.value.toLowerCase())}
                    />
                  </label>
                </>
              )}
              {stage === 'privacy' && (
                <>
                  {campus && (
                    <StudentFields value={campus} code={parsed?.code ?? null} onChange={setCampus} />
                  )}
                  <label className="cc-check">
                    <input
                      type="checkbox"
                      required
                      checked={acceptTerms}
                      onChange={(e) => setTerms(e.target.checked)}
                    />
                    <span>
                      I accept the{' '}
                      <Link href="/terms" target="_blank">
                        Terms of Service
                      </Link>
                    </span>
                  </label>
                  <label className="cc-check">
                    <input
                      type="checkbox"
                      required
                      checked={acknowledgePrivacy}
                      onChange={(e) => setPrivacy(e.target.checked)}
                    />
                    <span>
                      I acknowledge the{' '}
                      <Link href="/privacy" target="_blank">
                        Privacy Policy
                      </Link>
                    </span>
                  </label>
                </>
              )}
              {message && (
                <p role={error ? 'alert' : 'status'} className={error ? 'form-error' : 'auth-legal'}>
                  {message}
                </p>
              )}
              {stage === 'privacy' && (
                <button type="button" className="cc-text-action" onClick={() => setStage('profile')}>
                  Back
                </button>
              )}
              {stage === 'email' && mode !== 'register' && (
                <button
                  type="button"
                  disabled={busy}
                  className="cc-text-action"
                  onClick={() => changeMode(mode === 'reset' ? 'login' : 'reset')}
                >
                  {mode === 'reset'
                    ? 'Back to password login'
                    : 'Set or reset password using email verification'}
                </button>
              )}
              <button disabled={busy} type="submit" className="primary-button full">
                {busy
                  ? 'Please wait…'
                  : stage === 'email'
                    ? mode === 'login'
                      ? 'Sign in'
                      : 'Send verification code'
                    : stage === 'otp'
                      ? 'Verify code'
                      : stage === 'password'
                        ? 'Save password & enter CampusConnect'
                        : 'Continue'}
              </button>
              {stage === 'password' && needsProfile && (
                <button
                  className="cc-text-action"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setStage('profile');
                    setMessage('');
                  }}
                >
                  Back to profile
                </button>
              )}
              {stage === 'password' && error && (
                <button
                  type="button"
                  className="cc-text-action"
                  disabled={busy}
                  onClick={() => {
                    setStage('email');
                    changeMode(mode);
                    setCode('');
                    setTerms(false);
                    setPrivacy(false);
                  }}
                >
                  Restart email verification
                </button>
              )}
            </form>
            <p className="auth-foot">
              {mode === 'register' ? (
                <>
                  {stage === 'otp' && (
                    <>
                      <Link href="/forgot-password">Reset password</Link> ·{' '}
                    </>
                  )}
                  Already registered? <Link href="/login">Log in</Link>
                </>
              ) : (
                <>
                  New to CampusConnect? <Link href="/register">Sign up with BVM email</Link>
                </>
              )}
            </p>
            <p className="auth-legal">
              BVM and personal email addresses are welcome. Verify your email to register or reset a password.
              After that, sign in with your email and password.
            </p>
          </>
        )}
      </section>
    </main>
  );
}
