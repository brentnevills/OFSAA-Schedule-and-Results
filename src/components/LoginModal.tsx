import React, { useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { TournamentLogo } from './TournamentLogo';
import { ShieldCheck, AlertCircle, X, LogIn, Home } from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const {
    tournament,
    isAuthenticated,
    isAdmin,
    userEmail,
    loginWithGoogle,
    loginWithGoogleRedirect,
    logout,
    goHome,
    loginError,
    authPopupBlocked,
    canUseRedirectAuth,
  } = useTournament();
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setIsSubmitting(true);
    const success = await loginWithGoogle();
    setIsSubmitting(false);

    if (success) {
      onSuccess();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full shadow-2xl overflow-hidden flex flex-col text-slate-800">
        {/* Header */}
        <div className="bg-t-primary text-t-primary-fg px-6 py-4 flex items-center justify-between border-b border-t-accent/40">
          <div className="flex items-center gap-3 min-w-0">
            <TournamentLogo size="sm" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">Tournament Convenor Access</h3>
              <p className="text-[11px] opacity-80 truncate">{tournament.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="opacity-75 hover:opacity-100 p-1 rounded-lg hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close sign-in dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Google Sign-In Body */}
        <div className="p-6 space-y-4">
          {isAuthenticated && !isAdmin ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 space-y-1.5">
                <div className="font-bold">Viewing in Spectator Mode</div>
                <p className="leading-relaxed">
                  You are signed in as <span className="font-semibold">{userEmail}</span>, which is not listed as an owner or co-convenor for this tournament.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    goHome();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-t-primary hover-bg-t-primary-dark text-t-primary-fg text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <Home className="w-3.5 h-3.5 text-t-accent" />
                  <span>Go to My Tournaments</span>
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                >
                  Switch Google Account
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-t-primary">
                  <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Protected with Firebase Google Sign-In</span>
                </div>
                <p className="leading-relaxed">
                  Sign in with Google to edit this tournament (if you are its owner or co-convenor) or to access your own saved tournaments.
                </p>
              </div>

              {loginError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                    <span>{loginError}</span>
                  </div>
                  {authPopupBlocked && canUseRedirectAuth && (
                    <button
                      type="button"
                      onClick={() => void loginWithGoogleRedirect()}
                      className="w-full py-1.5 px-3 rounded-md bg-rose-700 hover:bg-rose-800 text-white font-bold text-[11px] transition-colors"
                    >
                      Use Redirect Sign-In Instead
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-t-primary hover-bg-t-primary-dark text-t-primary-fg text-xs font-bold shadow-sm flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                <span>{isSubmitting ? 'Signing in with Google...' : 'Sign in with Google'}</span>
                <LogIn className="w-3.5 h-3.5 text-t-accent" />
              </button>
            </>
          )}

          <div className="pt-1 flex items-center justify-end">
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
