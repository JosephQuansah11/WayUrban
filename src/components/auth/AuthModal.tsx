import React, {useEffect, useRef} from 'react';
import {CheckCircle2, Loader2, MapPin, ShieldCheck, X} from 'lucide-react';
import type {AuthUser} from '../../hooks/useGoogleAuth';

interface AuthModalProps {
  isOpen: boolean;
  user: AuthUser | null;
  isNewUser: boolean;
  isDark: boolean;
  signingIn: boolean;
  error: string | null;
  googleClientId: string;
  gisReady: boolean;
  hasMapsApiKey: boolean;
  onClose: () => void;
  onRenderGoogleButton: (container: HTMLElement | null, isDark?: boolean) => void;
  onSignOut: () => Promise<void>;
  onClearError: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  user,
  isNewUser,
  isDark,
  signingIn,
  error,
  googleClientId,
  gisReady,
  hasMapsApiKey,
  onClose,
  onRenderGoogleButton,
  onSignOut,
  onClearError,
}) => {
  const buttonContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen || user || !googleClientId || !gisReady) return;
    onRenderGoogleButton(buttonContainerRef.current, isDark);
  }, [isOpen, user, googleClientId, gisReady, isDark, onRenderGoogleButton]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => {
            onClearError();
            onClose();
          }}
          aria-label="Close sign-in dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-5 w-5" />
        </button>

        {user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              {user.picture ? (
                <img
                  src={user.picture}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-base font-bold text-white">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h2
                  id="auth-modal-title"
                  className="truncate text-base font-bold text-slate-900 dark:text-white"
                >
                  {isNewUser ? `Welcome, ${user.name}!` : user.name}
                </h2>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {user.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {isNewUser
                  ? 'Account registered with Google. Your hazard reports will be attributed to your profile.'
                  : 'Signed in with Google. Your hazard reports will be attributed to your profile.'}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={async () => {
                  await onSignOut();
                }}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Sign out
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="auth-modal-title"
                  className="text-base font-bold text-slate-900 dark:text-white"
                >
                  Sign in or Register with Google
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  New Google accounts are registered automatically on first sign-in.
                </p>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                {error}
              </div>
            )}

            {googleClientId ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-5 dark:border-slate-800 dark:bg-slate-950">
                {signingIn ? (
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                    <span>Verifying Google account...</span>
                  </div>
                ) : !gisReady ? (
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading Google Sign-In...</span>
                  </div>
                ) : null}
                <div
                  ref={buttonContainerRef}
                  className="flex min-h-[44px] items-center justify-center"
                />
              </div>
            ) : (
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="font-semibold">
                  Google OAuth Client ID not configured yet
                </p>
                <ol className="list-inside list-decimal space-y-1 text-[11px] leading-relaxed">
                  <li>
                    Create an OAuth 2.0 Web Client ID in Google Cloud Console
                    and add <code className="font-mono">http://localhost:3000</code>{' '}
                    to Authorized JavaScript origins.
                  </li>
                  <li>
                    Add{' '}
                    <code className="font-mono">
                      VITE_GOOGLE_CLIENT_ID=&quot;...&quot;
                    </code>{' '}
                    to <code className="font-mono">.env</code> and restart the
                    server.
                  </li>
                </ol>
              </div>
            )}

            <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
              <span>
                Google Maps API key:{' '}
                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                  {hasMapsApiKey ? 'Configured' : 'Missing'}
                </strong>
                . Maps &amp; Street View use{' '}
                <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
                <code className="font-mono">.env</code> (independent of user
                Google Sign-In).
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
