import React, { useState } from 'react';
import {
  Bell,
  X,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  MoreVertical,
  Smartphone
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NotificationHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGranted?: () => void;
}

export const NotificationHelpModal: React.FC<NotificationHelpModalProps> = ({
  isOpen,
  onClose,
  onGranted
}) => {
  const { requestNotificationPermission } = useAuth();
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDismiss = () => {
    try {
      sessionStorage.setItem('chatflayer_notif_prompt_dismissed', 'true');
    } catch {}
    onClose();
  };

  const handleCheckAgain = async () => {
    setChecking(true);
    setStatusMessage(null);

    // Give browser a moment in case settings just changed
    await new Promise((r) => setTimeout(r, 400));
    const perm = await requestNotificationPermission();
    setChecking(false);

    if (perm === 'granted') {
      setStatusMessage('success');
      setTimeout(() => {
        onGranted?.();
        onClose();
      }, 1200);
    } else {
      setStatusMessage('still_blocked');
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5 sm:p-6 text-zinc-950 dark:text-white relative animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Icon */}
        <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center mx-auto mb-3">
          <Bell className="w-6 h-6 animate-pulse" />
        </div>

        {/* Title */}
        <h3 className="text-center font-display text-lg font-bold tracking-tight">
          Unblock in Chrome Browser
        </h3>
        <p className="text-center text-xs text-zinc-500 dark:text-zinc-400 mt-1 mb-4 leading-relaxed">
          Your phone allows notifications, but <strong className="text-zinc-900 dark:text-zinc-100">Chrome has a site block</strong> for this webpage. Follow these steps:
        </p>

        {/* Step-by-step instructions tailored to Chrome Android */}
        <div className="space-y-2.5 mb-4">
          {/* Step 1 */}
          <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800">
            <div className="w-6 h-6 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              1
            </div>
            <div className="text-xs">
              <span className="font-semibold block text-zinc-900 dark:text-zinc-100">
                Tap 3 dots menu <MoreVertical className="w-3.5 h-3.5 inline text-amber-500" /> at top right
              </span>
              <span className="text-zinc-500 dark:text-zinc-400 text-[11px] leading-tight block mt-0.5">
                Look at the very top right of Chrome (next to tab count 28) and tap the <strong>3 vertical dots (⋮)</strong>.
              </span>
            </div>
          </div>

          {/* Step 2 */}
          <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800">
            <div className="w-6 h-6 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              2
            </div>
            <div className="text-xs">
              <span className="font-semibold block text-zinc-900 dark:text-zinc-100">
                Tap Settings ⚙️ → Site settings
              </span>
              <span className="text-zinc-500 dark:text-zinc-400 text-[11px] leading-tight block mt-0.5">
                Scroll down in the menu, tap <strong>Settings</strong> → scroll to <strong>Site settings</strong> → tap <strong>Notifications</strong>.
              </span>
            </div>
          </div>

          {/* Step 3 */}
          <div className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800">
            <div className="w-6 h-6 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              3
            </div>
            <div className="text-xs">
              <span className="font-semibold block text-zinc-900 dark:text-zinc-100">
                Clear & reset "chatflayer.web.app"
              </span>
              <span className="text-zinc-500 dark:text-zinc-400 text-[11px] leading-tight block mt-0.5">
                Under <strong>Blocked</strong>, tap <strong>chatflayer.web.app</strong> → tap <strong>Clear & reset</strong> (or toggle to <strong>Allow</strong>).
              </span>
            </div>
          </div>
        </div>

        {/* Tip: Installed App */}
        <div className="mb-4 p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[11px] flex items-center gap-2">
          <Smartphone className="w-4 h-4 shrink-0 text-blue-400" />
          <span>
            <strong>Or open the installed ChatFlayer app</strong> directly from your phone's Home Screen where you already turned notifications ON!
          </span>
        </div>

        {/* Status feedback */}
        {statusMessage === 'success' && (
          <div className="mb-4 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center justify-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Notifications successfully enabled!</span>
          </div>
        )}

        {statusMessage === 'still_blocked' && (
          <div className="mb-4 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-medium flex items-center justify-center gap-2 animate-in fade-in text-center">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Chrome still has chatflayer.web.app blocked. Follow steps 1-3 above to Clear & Reset.</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={handleCheckAgain}
            disabled={checking}
            className="w-full py-2.5 px-4 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-bold flex items-center justify-center gap-2 hover:opacity-90 active:scale-95 transition shadow-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Checking Permission...' : "I've Cleared It · Check Again"}</span>
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full py-2 text-xs font-semibold text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition cursor-pointer"
          >
            Dismiss for Now
          </button>
        </div>
      </div>
    </div>
  );
};
