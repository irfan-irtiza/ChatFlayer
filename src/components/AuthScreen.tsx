import React, { useState } from 'react';
import {
  Lock,
  User,
  Sparkles,
  ArrowRight,
  Eye,
  EyeOff,
  X,
  AlertCircle,
  Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ChatFlayerIcon } from './ChatFlayerLogo';

interface AuthScreenProps {
  isModal?: boolean;
  onClose?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ isModal = false, onClose }) => {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, loginAsGuest, sendPasswordReset } = useAuth();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [canQuickRegister, setCanQuickRegister] = useState(false);

  const cleanErrorMessage = (err: unknown): string => {
    if (!(err instanceof Error)) return 'Authentication failed. Please verify your credentials.';
    const raw = err.message || '';
    if (raw.includes('invalid-credential') || raw.includes('wrong-password')) {
      return 'Incorrect credentials. Please verify your username/email and password, or tap Forgot Password.';
    }
    if (raw.includes('user-not-found')) {
      return 'No account found with this username/email. Switch to Create Account or use Instant Access.';
    }
    if (raw.includes('email-already-in-use')) {
      return 'This username/email is already registered. Please enter your existing password to sign in.';
    }
    if (raw.includes('weak-password')) {
      return 'Password should be at least 6 characters.';
    }
    if (raw.includes('account-exists-with-different-credential')) {
      return 'An account already exists with this email address. Please sign in with your email/username and password below, or tap Forgot Password.';
    }
    if (raw.includes('operation-not-allowed') || raw.includes('identity provider configuration is not found')) {
      return 'Google sign-in is not yet enabled in Firebase Console for this project. Please sign in or register below using Username/Email & Password.';
    }
    if (raw.includes('unauthorized-domain')) {
      return 'Domain authorization in progress. Please refresh the page and try again.';
    }
    if (raw.includes('popup-blocked')) {
      return 'Popup was blocked by your browser. We are redirecting you to Google sign-in...';
    }
    if (raw.includes('network-request-failed')) {
      return 'Network connection issue. Please verify your internet connection and try again.';
    }
    if (raw.includes('popup-closed-by-user')) {
      return 'Google sign-in window was closed.';
    }
    return raw.replace(/^Firebase:\s*/i, '').replace(/\(auth\/[a-z0-9-]+\)\.?/i, '').trim() || 'Authentication failed.';
  };

  const handleForgotPassword = async () => {
    if (!identifier.trim()) {
      setErrorMsg('Please enter your email or username in the field first to receive a password reset link.');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      await sendPasswordReset(identifier.trim());
      setSuccessMsg(`Password reset link sent to the email associated with "${identifier.trim()}". Check your inbox!`);
    } catch (e) {
      console.error(e);
      setErrorMsg(cleanErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return;

    setErrorMsg(null);
    setCanQuickRegister(false);
    setLoading(true);

    try {
      if (tab === 'login') {
        try {
          await loginWithEmail(identifier.trim(), password);
        } catch (err: unknown) {
          const raw = (err instanceof Error ? err.message : '') || '';
          // If no account exists yet, automatically create one with these credentials so the user enters seamlessly
          if (
            (raw.includes('invalid-credential') || raw.includes('user-not-found')) &&
            password.length >= 6
          ) {
            try {
              await registerWithEmail(
                identifier.trim(),
                password,
                displayName.trim() || identifier.trim()
              );
              if (onClose) onClose();
              return;
            } catch {
              throw err;
            }
          }
          throw err;
        }
      } else {
        try {
          await registerWithEmail(
            identifier.trim(),
            password,
            displayName.trim() || identifier.trim()
          );
        } catch (err: unknown) {
          const raw = (err instanceof Error ? err.message : '') || '';
          // If user is already registered, seamlessly sign in
          if (raw.includes('email-already-in-use')) {
            await loginWithEmail(identifier.trim(), password);
            if (onClose) onClose();
            return;
          }
          throw err;
        }
      }
      if (onClose) onClose();
    } catch (err: unknown) {
      console.error(err);
      setErrorMsg(cleanErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleQuickRegisterFromFailedLogin = async () => {
    if (!identifier.trim() || !password) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      await registerWithEmail(
        identifier.trim(),
        password,
        displayName.trim() || identifier.trim()
      );
      if (onClose) onClose();
    } catch (err: unknown) {
      console.error(err);
      setErrorMsg(cleanErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGuestQuickEntry = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await loginAsGuest();
      if (onClose) onClose();
    } catch (err: unknown) {
      console.error('Guest quick entry failed:', err);
      setErrorMsg(cleanErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await loginWithGoogle();
      if (onClose) onClose();
    } catch (err: unknown) {
      console.error(err);
      setErrorMsg(cleanErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={
        isModal
          ? 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md text-white animate-in fade-in'
          : 'min-h-screen w-full flex items-center justify-center p-4 bg-[#070709] text-white relative overflow-hidden'
      }
    >
      <div className="w-full max-w-md bg-[#0E0E11] border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative z-10 max-h-[92vh] overflow-y-auto">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Brand header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg mb-2">
            <ChatFlayerIcon size={64} variant="white" glow={true} />
          </div>
          <h1 className="font-display text-2xl font-black tracking-tight text-white">
            ChatFlayer
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Log in to ChatFlayer for encrypted conversations, calls & AI
          </p>
        </div>

        {/* Google Sign In Button */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full py-2.5 px-4 bg-white hover:bg-zinc-200 text-black rounded-2xl text-xs font-bold flex items-center justify-center space-x-2.5 transition shadow-sm"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.04h3.87c2.26-2.09 3.57-5.17 3.57-9.14z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3.04c-1.08.72-2.45 1.16-4.06 1.16-3.13 0-5.78-2.11-6.73-4.96H1.28v3.13C3.26 21.31 7.34 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.25c-.25-.72-.38-1.49-.38-2.25s.13-1.53.38-2.25V6.62H1.28C.46 8.24 0 10.06 0 12s.46 3.76 1.28 5.38l3.99-3.13z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.69 1.28 6.62l3.99 3.13c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          <span>Log in to ChatFlayer with Google</span>
        </button>

        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-zinc-800" />
          </div>
          <div className="relative flex justify-center text-[10px] uppercase">
            <span className="bg-[#0E0E11] px-3 text-zinc-500 font-semibold tracking-wider">
              Or with username / email
            </span>
          </div>
        </div>

        {/* Tab switch */}
        <div className="flex bg-zinc-900 p-1 rounded-xl mb-4 border border-zinc-800">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setErrorMsg(null);
              setCanQuickRegister(false);
            }}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
              tab === 'login' ? 'bg-white text-black shadow' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setErrorMsg(null);
              setCanQuickRegister(false);
            }}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
              tab === 'register' ? 'bg-white text-black shadow' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-950/60 border border-emerald-600/50 text-emerald-300 text-xs flex items-center space-x-2">
            <Sparkles className="w-4 h-4 shrink-0 text-emerald-400" />
            <span className="leading-relaxed">{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-zinc-900/90 border border-zinc-700/80 text-zinc-200 text-xs flex flex-col space-y-2">
            <div className="flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{errorMsg}</span>
            </div>
            {canQuickRegister && (
              <button
                type="button"
                onClick={handleQuickRegisterFromFailedLogin}
                className="mt-1 py-1.5 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 font-semibold text-[11px] transition flex items-center justify-center space-x-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Create account as &quot;{identifier.trim()}&quot; now</span>
              </button>
            )}
          </div>
        )}

        {/* Form with aggressive autocomplete suppression so browser won't reveal old credentials */}
        <form
          onSubmit={handleEmailSubmit}
          autoComplete="off"
          noValidate
          className="space-y-3"
        >
          {tab === 'register' && (
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Display Name (Optional)
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-2.5 text-zinc-500" />
                <input
                  type="text"
                  name="cf_display_name_no_autofill"
                  autoComplete="off"
                  placeholder="e.g. Alex"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-zinc-900 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-white"
                  style={{
                    WebkitBoxShadow: '0 0 0 1000px #18181b inset',
                    WebkitTextFillColor: '#ffffff'
                  }}
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
              Username or Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-3 top-2.5 text-zinc-500" />
              <input
                type="text"
                required
                name="cf_login_identifier_field"
                id="cf_login_identifier_field"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                placeholder="e.g. your_username or name@domain.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-zinc-900 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-white"
                style={{
                  WebkitBoxShadow: '0 0 0 1000px #18181b inset',
                  WebkitTextFillColor: '#ffffff'
                }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[11px] font-semibold text-zinc-400">
                Password
              </label>
              {tab === 'login' && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-[10px] text-zinc-400 hover:text-white transition"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3 top-2.5 text-zinc-500" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                name="cf_pwd_entry_no_autofill"
                id="cf_pwd_entry_no_autofill"
                autoComplete="new-password"
                data-lpignore="true"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-9 py-2 text-xs bg-zinc-900 border border-zinc-800 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-white"
                style={{
                  WebkitBoxShadow: '0 0 0 1000px #18181b inset',
                  WebkitTextFillColor: '#ffffff'
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-zinc-500 hover:text-zinc-300"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-black font-bold text-xs transition flex items-center justify-center space-x-1 shadow-md disabled:opacity-50"
          >
            <span>{loading ? 'Processing...' : tab === 'login' ? 'Sign In' : 'Create Account'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Instant Access Pass for Testing */}
        <div className="mt-4 pt-3 border-t border-zinc-900 flex flex-col items-center space-y-1.5">
          <button
            type="button"
            onClick={handleGuestQuickEntry}
            disabled={loading}
            className="w-full py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-semibold flex items-center justify-center space-x-2 transition shadow-sm"
          >
            <Zap className="w-4 h-4 text-amber-400" />
            <span>Instant 1-Click Access Pass</span>
          </button>
          <p className="text-[10px] text-zinc-500 text-center">
            Instantly enters the workspace as a guest with full 256-bit encryption
          </p>
        </div>
      </div>
    </div>
  );
};
