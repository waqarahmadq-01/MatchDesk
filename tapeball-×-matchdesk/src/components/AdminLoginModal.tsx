import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, X, LogOut } from 'lucide-react';
import { User } from 'firebase/auth';
import { AccessRole } from '../types';
import { MASTER_ADMIN_EMAIL } from '../lib/firebase';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  accessRole: AccessRole;
  isSafetyUnlocked: boolean;
  hasAnySafetyCode: boolean;
  onSignInGoogle: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
  onVerifySafetyCode: (code: string, activeUser?: User | null) => Promise<{ ok: boolean; message: string }>;
  onSetupInitialMasterCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  onUnlockAsMaster: () => void;
  initialPrefillCode?: string;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  user,
  accessRole,
  isSafetyUnlocked,
  hasAnySafetyCode,
  onSignInGoogle,
  onSignOut,
  onVerifySafetyCode,
  onSetupInitialMasterCode,
  onUnlockAsMaster,
  initialPrefillCode = '',
}) => {
  const [safetyCode, setSafetyCode] = useState(initialPrefillCode);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialPrefillCode) {
      setSafetyCode(initialPrefillCode);
    }
  }, [initialPrefillCode]);

  if (!isOpen) return null;

  const isMasterEmail =
    !!user && user.emailVerified && user.email === MASTER_ADMIN_EMAIL;

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const trimmed = safetyCode.trim();
    if (trimmed.length < 4) {
      setErrorMsg('Enter a safety code with at least 4 characters.');
      return;
    }

    setBusy(true);
    try {
      let currentUser = user;
      if (!currentUser) {
        currentUser = await onSignInGoogle();
        if (!currentUser) {
          setErrorMsg('Google sign-in is required to verify your session.');
          setBusy(false);
          return;
        }
      }

      if (
        currentUser.email === MASTER_ADMIN_EMAIL &&
        currentUser.emailVerified &&
        !hasAnySafetyCode
      ) {
        const setupRes = await onSetupInitialMasterCode(trimmed);
        if (setupRes.ok) {
          setStatusMsg(setupRes.message);
          onClose();
        } else {
          setErrorMsg(setupRes.message);
        }
        setBusy(false);
        return;
      }

      const result = await onVerifySafetyCode(trimmed, currentUser);
      if (result.ok) {
        setStatusMsg(result.message);
        onClose();
      } else {
        setErrorMsg(result.message);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleOwnerGoogle = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      const signedUser = user || (await onSignInGoogle());
      if (signedUser?.email === MASTER_ADMIN_EMAIL && signedUser.emailVerified) {
        onUnlockAsMaster();
        onClose();
      } else if (signedUser) {
        setStatusMsg(
          'Signed in. Now enter the safety code shared by the organizer to unlock Admin or Scorer tools.'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in interrupted.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#05040F]/70 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
    >
      <div className="w-full max-w-md ios-widget bg-white/90 dark:bg-[#0E0B22]/85 border border-slate-900/10 dark:border-white/15 shadow-2xl p-6 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="admin-login-title"
              className="text-xl font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Admin & Scorer Safety Login
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-300/75 mt-1">
              Enter your safety code to unlock fixture scheduling and live Tape-Ball scoring.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-900/[0.06] dark:bg-white/[0.08] border border-slate-900/10 dark:border-white/15 text-slate-600 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {user && (
          <div className="rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/[0.08] dark:border-white/10 px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Signed-in account</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-500 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        )}

        <form onSubmit={handleCodeSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="safety-code-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isMasterEmail && !hasAnySafetyCode
                ? 'Set Your First Master Safety Code'
                : 'Safety Code'}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="safety-code-input"
                type="password"
                autoComplete="off"
                value={safetyCode}
                onChange={(e) => setSafetyCode(e.target.value)}
                placeholder={
                  isMasterEmail && !hasAnySafetyCode
                    ? 'Create a code (e.g. TB-2026)'
                    : 'Enter shared safety code'
                }
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/10 dark:border-white/15 text-sm font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5B3DF5]"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errorMsg}</p>
          )}
          {statusMsg && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {statusMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="ios-bubble-btn w-full py-3 px-5 rounded-full bg-[#5B3DF5] hover:bg-[#4F32E6] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-[#5B3DF5]/30 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {busy
                ? 'Verifying...'
                : user
                ? isMasterEmail && !hasAnySafetyCode
                  ? 'Save Master Code & Unlock'
                  : 'Verify Code & Unlock'
                : 'Continue with Google & Verify Code'}
            </span>
          </button>
        </form>

        <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleOwnerGoogle}
            className="ios-bubble-btn w-full py-2.5 px-4 rounded-full bg-white/60 dark:bg-white/[0.06] border border-slate-900/15 dark:border-white/25 hover:bg-white/90 dark:hover:bg-white/[0.12] text-slate-900 dark:text-white text-xs font-semibold cursor-pointer"
          >
            {isMasterEmail
              ? 'Unlock Directly as Owner'
              : 'Sign in with Google (Owner or Invited Scorer)'}
          </button>
          <p className="text-xs text-slate-500 dark:text-slate-300/75 leading-relaxed">
            Organizers can generate shareable scorer or co-admin safety codes inside the Admin panel so anyone with a code can log in safely.
          </p>
          {isSafetyUnlocked && accessRole !== 'viewer' && (
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Current session role: {accessRole}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
