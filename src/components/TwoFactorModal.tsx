import React, { useState } from 'react';
import { KeyRound, ShieldAlert, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const TwoFactorModal: React.FC = () => {
  const { isTwoFactorPending, verifyTwoFactorPin, currentUser } = useAuth();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState(false);

  if (!isTwoFactorPending) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = verifyTwoFactorPin(pin);
    if (!success) {
      setError(true);
      setPin('');
    } else {
      setError(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white dark:bg-[#0B0B0D] rounded-3xl max-w-sm w-full border border-zinc-200 dark:border-zinc-800 shadow-2xl p-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-black text-white dark:bg-white dark:text-black flex items-center justify-center mx-auto mb-4">
          <KeyRound className="w-7 h-7" />
        </div>

        <h3 className="text-base font-bold text-zinc-950 dark:text-white">
          Two-Factor Security Verification
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 mb-5">
          Enter your security PIN to unlock your encrypted session for{' '}
          <strong className="text-zinc-800 dark:text-zinc-200">{currentUser?.displayName}</strong>.
        </p>

        {error && (
          <div className="bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs py-2 px-3 rounded-xl mb-4 flex items-center justify-center space-x-1.5">
            <ShieldAlert className="w-4 h-4" />
            <span>Invalid PIN. Please try again.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <input
              type={showPin ? 'text' : 'password'}
              maxLength={6}
              autoFocus
              required
              placeholder={showPin ? '123456' : '••••••'}
              value={pin}
              onChange={(e) => {
                setError(false);
                setPin(e.target.value.replace(/\D/g, ''));
              }}
              className="w-full py-3.5 pl-12 pr-12 text-center text-2xl font-mono tracking-[0.4em] bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 rounded-2xl text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-950 dark:focus:border-white transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPin(!showPin)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-xl text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 transition-all active:scale-90 cursor-pointer"
              title={showPin ? 'Hide PIN' : 'Show PIN'}
              aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
            >
              {showPin ? (
                <EyeOff className="w-5 h-5 text-zinc-600 dark:text-zinc-300" />
              ) : (
                <Eye className="w-5 h-5 text-zinc-400 dark:text-zinc-500" />
              )}
            </button>
          </div>

          <button
            type="submit"
            disabled={!pin}
            className="w-full btn-primary !py-2.5"
          >
            <span>Unlock ChatFlayer</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
