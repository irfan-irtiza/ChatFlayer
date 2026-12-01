import React, { useEffect, useState, useRef } from 'react';
import { MessageSquare, Phone, Mic, Image as ImageIcon, X } from 'lucide-react';

export interface AppNotification {
  id: string;
  type: 'message' | 'story' | 'call';
  title: string;
  preview: string;
  avatarUrl?: string;
  chatId?: string;
  storyId?: string;
  timestamp: number;
}

interface InAppNotificationBannerProps {
  notification: AppNotification | null;
  onDismiss: () => void;
  onOpenNotification: (notification: AppNotification) => void;
}

export const InAppNotificationBanner: React.FC<InAppNotificationBannerProps> = ({
  notification,
  onDismiss,
  onOpenNotification
}) => {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(100);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartYRef = useRef(0);

  const DURATION_MS = 4800;

  useEffect(() => {
    if (!notification) {
      setVisible(false);
      setProgress(100);
      return;
    }

    setVisible(true);
    setProgress(100);

    const stepMs = 40;
    const decrement = (stepMs / DURATION_MS) * 100;

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (isPaused) return prev;
        const next = prev - decrement;
        if (next <= 0) {
          clearInterval(interval);
          setVisible(false);
          setTimeout(onDismiss, 250);
          return 0;
        }
        return next;
      });
    }, stepMs);

    return () => clearInterval(interval);
  }, [notification?.id, onDismiss, isPaused]);

  if (!notification) return null;

  const handleClick = () => {
    setVisible(false);
    onOpenNotification(notification);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0].clientY;
    setIsPaused(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const deltaY = e.touches[0].clientY - touchStartYRef.current;
    if (deltaY < -24) {
      setVisible(false);
      setTimeout(onDismiss, 200);
    }
  };

  const handleTouchEnd = () => {
    setIsPaused(false);
  };

  return (
    <div
      className={`fixed top-2 sm:top-4 inset-x-2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[420px] z-[9999] transition-all duration-300 ease-out select-none cursor-pointer ${
        visible
          ? 'translate-y-0 opacity-100 scale-100'
          : '-translate-y-12 opacity-0 scale-95 pointer-events-none'
      }`}
      onClick={handleClick}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative overflow-hidden bg-[#101014]/95 dark:bg-[#101014]/95 text-white p-3 rounded-2xl border border-white/20 shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-2xl ring-1 ring-white/10 hover:border-white/30 transition">
        <div className="flex items-center space-x-3">
          {/* Avatar with Type Icon Badge */}
          <div className="relative shrink-0">
            <img
              src={
                notification.avatarUrl ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${notification.title}`
              }
              alt={notification.title}
              className="w-11 h-11 rounded-full object-cover ring-2 ring-white/25 shadow-md"
            />
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-black/90 border border-white/30 flex items-center justify-center text-white text-[10px] shadow-lg">
              {notification.type === 'story' ? (
                <span className="text-amber-400 font-bold text-xs">⚡</span>
              ) : notification.type === 'call' ? (
                <Phone className="w-2.5 h-2.5 text-emerald-400" />
              ) : notification.preview.includes('voice message') ? (
                <Mic className="w-2.5 h-2.5 text-blue-400" />
              ) : notification.preview.includes('photo') ? (
                <ImageIcon className="w-2.5 h-2.5 text-purple-400" />
              ) : (
                <MessageSquare className="w-2.5 h-2.5 text-emerald-400" />
              )}
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0 pr-1">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white truncate max-w-[200px]">
                {notification.title}
              </h4>
              <span className="text-[10px] text-zinc-400 font-mono font-medium shrink-0 ml-1">
                now
              </span>
            </div>
            <p className="text-xs text-zinc-200 font-normal truncate mt-0.5 leading-snug">
              {notification.preview}
            </p>
          </div>

          {/* Dismiss Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setVisible(false);
              setTimeout(onDismiss, 250);
            }}
            className="p-1 rounded-full hover:bg-white/15 text-zinc-400 hover:text-white transition shrink-0"
            title="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Limited Time Countdown Indicator Bar */}
        <div className="absolute bottom-0 inset-x-0 h-[2.5px] bg-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 via-pink-500 to-amber-400 transition-all duration-75 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
