import React, { useEffect, useState } from 'react';
import { Phone, PhoneOff, Video, Shield, ChevronDown, Maximize2 } from 'lucide-react';
import { useChat } from '../context/ChatContext';

export const IncomingCallBanner: React.FC = () => {
  const { incomingCall, answerVoiceCall, rejectVoiceCall } = useChat();
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    if (incomingCall) {
      // Default to full-screen when call rings
      setIsMinimized(false);

      // Trigger device vibration if supported (rhythmic incoming call vibration cadence)
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([1000, 500, 1000, 500, 1000]);
      }
    } else {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(0);
      }
    }
    return () => {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(0);
      }
    };
  }, [incomingCall]);

  if (!incomingCall) return null;

  const isVideo = incomingCall.type === 'video';

  const handleAccept = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    // Immediate user gesture audio unlock for mobile browsers
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const dummyCtx = new AudioCtx();
        if (dummyCtx.state === 'suspended') {
          await dummyCtx.resume();
        }
      }
    } catch {}
    await answerVoiceCall();
  };

  const handleReject = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    await rejectVoiceCall();
  };

  // 1. Minimized / Multitasking Heads-Up Dropdown Banner
  if (isMinimized) {
    return (
      <div
        className="fixed top-2 sm:top-4 inset-x-2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[420px] z-[100] animate-in slide-in-from-top-4 duration-300 select-none cursor-pointer"
        onClick={() => setIsMinimized(false)}
      >
        <div className="bg-[#121216]/95 text-white p-3 rounded-2xl border border-emerald-500/40 shadow-[0_12px_36px_rgba(0,0,0,0.85)] backdrop-blur-2xl flex items-center justify-between space-x-3 ring-2 ring-emerald-500/20">
          <div className="flex items-center space-x-3 min-w-0 flex-1">
            <div className="relative shrink-0">
              <img
                src={
                  incomingCall.callerAvatar ||
                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${incomingCall.callerName}`
                }
                alt={incomingCall.callerName}
                className="w-11 h-11 rounded-full object-cover ring-2 ring-emerald-500 animate-pulse"
              />
              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-zinc-900 border border-emerald-500 flex items-center justify-center text-white text-[10px] shadow-md">
                {isVideo ? <Video className="w-2.5 h-2.5 text-emerald-400" /> : <Phone className="w-2.5 h-2.5 text-emerald-400" />}
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-white truncate">
                {incomingCall.callerName}
              </h4>
              <p className="text-[11px] text-emerald-400 font-semibold animate-pulse truncate">
                Incoming {isVideo ? 'Video' : 'Audio'} Call...
              </p>
            </div>
          </div>

          {/* Action Buttons: Receive and Reject */}
          <div className="flex items-center space-x-2 shrink-0">
            {/* Reject */}
            <button
              type="button"
              onClick={handleReject}
              className="p-2.5 rounded-full bg-red-600 hover:bg-red-500 text-white shadow-lg transition active:scale-95"
              title="Reject call"
              aria-label="Reject call"
            >
              <PhoneOff className="w-4 h-4" />
            </button>

            {/* Receive */}
            <button
              type="button"
              onClick={handleAccept}
              className="p-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white shadow-lg shadow-emerald-500/40 transition active:scale-95 animate-pulse"
              title="Receive call"
              aria-label="Receive call"
            >
              {isVideo ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
            </button>

            {/* Maximize to full screen */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMinimized(false);
              }}
              className="p-1 text-zinc-400 hover:text-white transition"
              title="Expand to full screen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Direct Full-Screen Incoming Calling Screen (Phone Device Native Experience)
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-2xl animate-in fade-in duration-300 select-none h-[100dvh] pb-[env(safe-area-inset-bottom,1.5rem)]">
      {/* Ambient background blurred glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25 blur-3xl scale-125"
          style={{
            backgroundImage: `url(${
              incomingCall.callerAvatar ||
              `https://api.dicebear.com/7.x/avataaars/svg?seed=${incomingCall.callerName}`
            })`
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/85 to-black/95" />
      </div>

      {/* Top Controls: Minimize button */}
      <div className="absolute top-4 right-4 z-20">
        <button
          type="button"
          onClick={() => setIsMinimized(true)}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition backdrop-blur-md flex items-center gap-1.5 text-xs font-semibold px-3"
          title="Minimize to top bar"
        >
          <ChevronDown className="w-4 h-4" />
          <span>Minimize</span>
        </button>
      </div>

      {/* Incoming Calling Card */}
      <div className="relative w-full max-w-sm flex flex-col items-center text-center p-6 sm:p-8 z-10">
        {/* Signal E2EE Security Tag */}
        <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-zinc-300 mb-6 backdrop-blur-md">
          <Shield className="w-3.5 h-3.5 text-emerald-400" />
          <span>ChatFlayer Signal E2EE</span>
        </div>

        {/* Pulsing Avatar with Concentric Radar Wave Rings */}
        <div className="relative flex items-center justify-center my-4 w-44 h-44">
          {/* Animated Expanding Ripple 1 */}
          <div className="absolute w-40 h-40 rounded-full bg-emerald-500/20 animate-ping duration-1000" />
          {/* Animated Expanding Ripple 2 */}
          <div className="absolute w-48 h-48 rounded-full border border-emerald-500/30 animate-pulse duration-700" />

          {/* Main Avatar */}
          <img
            src={
              incomingCall.callerAvatar ||
              `https://api.dicebear.com/7.x/avataaars/svg?seed=${incomingCall.callerName}`
            }
            alt={incomingCall.callerName}
            className="w-32 h-32 rounded-full object-cover ring-4 ring-emerald-500 shadow-2xl relative z-10"
          />

          {/* Call Type Indicator Badge */}
          <div className="absolute bottom-1 right-4 z-20 w-9 h-9 rounded-full bg-zinc-900 border-2 border-emerald-500 flex items-center justify-center text-white shadow-xl">
            {isVideo ? <Video className="w-4 h-4 text-emerald-400" /> : <Phone className="w-4 h-4 text-emerald-400" />}
          </div>
        </div>

        {/* Caller Info */}
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-3 truncate max-w-full drop-shadow">
          {incomingCall.callerName}
        </h2>
        <p className="text-xs text-zinc-400 font-mono mt-1">
          ChatFlayer {isVideo ? 'Video' : 'Audio'} Call...
        </p>
        <p className="text-xs text-emerald-400 font-bold mt-2 animate-pulse tracking-wide">
          Incoming Call Ringing...
        </p>

        {/* Action Buttons: Reject (Red) and Receive (Green) */}
        <div className="flex items-center justify-center space-x-14 mt-12 w-full">
          {/* Reject */}
          <div className="flex flex-col items-center space-y-2">
            <button
              type="button"
              onClick={handleReject}
              className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shadow-xl shadow-red-600/40 transition hover:scale-110 active:scale-95"
              title="Reject Call"
              aria-label="Reject Call"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
            <span className="text-xs font-semibold text-zinc-300">Reject</span>
          </div>

          {/* Receive */}
          <div className="flex flex-col items-center space-y-2">
            <button
              type="button"
              onClick={handleAccept}
              className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white flex items-center justify-center shadow-xl shadow-emerald-500/50 transition hover:scale-110 active:scale-95 animate-pulse"
              title="Receive Call"
              aria-label="Receive Call"
            >
              {isVideo ? <Video className="w-7 h-7" /> : <Phone className="w-7 h-7" />}
            </button>
            <span className="text-xs font-bold text-emerald-400">Receive</span>
          </div>
        </div>
      </div>
    </div>
  );
};
