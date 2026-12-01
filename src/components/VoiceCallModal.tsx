import React, { useState, useEffect, useRef } from 'react';
import {
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  Volume1,
  VolumeX,
  Shield,
  Video as VideoIcon,
  VideoOff,
  RefreshCw,
  Sparkles,
  FlipHorizontal,
  Maximize2
} from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { formatDuration } from '../utils/crypto';
import { callAudio } from '../utils/callAudio';

export const VoiceCallModal: React.FC = () => {
  const {
    activeCall,
    endVoiceCall,
    localStream,
    remoteStream,
    toggleCallAudio,
    toggleCallVideo,
    enableCallCamera,
    disableCallCamera,
    switchCallCamera,
    startVideoCall
  } = useChat();
  const { currentUser } = useAuth();

  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isLoudspeaker, setIsLoudspeaker] = useState(true);
  const [isMirrored, setIsMirrored] = useState(true);
  const [isPipSwapped, setIsPipSwapped] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [isFlippingCamera, setIsFlippingCamera] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const connectedAtRef = useRef<number | null>(null);

  // Synchronized call duration counter (authoritative shared connectedAt timestamp prevents timer drift)
  useEffect(() => {
    if (!activeCall || activeCall.status !== 'connected') {
      connectedAtRef.current = null;
      setCallDuration(0);
      return;
    }

    const rawConnectedAt = activeCall.connectedAt ? Number(activeCall.connectedAt) : null;
    const startTimestamp =
      typeof rawConnectedAt === 'number' && rawConnectedAt > 0
        ? rawConnectedAt
        : connectedAtRef.current || (connectedAtRef.current = Date.now());

    connectedAtRef.current = startTimestamp;

    const updateTimer = () => {
      const now = Date.now();
      setCallDuration(Math.max(0, Math.floor((now - startTimestamp) / 1000)));
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        updateTimer();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [activeCall?.id, activeCall?.status, activeCall?.connectedAt]);

  const hasLocalVideo = Boolean(
    localStream &&
    localStream.getVideoTracks().some((t) => t.enabled && t.readyState === 'live')
  );
  const hasRemoteVideo = Boolean(
    remoteStream &&
    remoteStream.getVideoTracks().some((t) => t.enabled && t.readyState === 'live')
  );

  // Which stream goes to main stage vs floating PIP window
  const isSelfInMain = (!hasRemoteVideo && hasLocalVideo) || (hasRemoteVideo && hasLocalVideo && isPipSwapped);
  const mainStream = isSelfInMain ? localStream : (hasRemoteVideo ? remoteStream : null);
  const pipStream = (hasRemoteVideo && hasLocalVideo) ? (isPipSwapped ? remoteStream : localStream) : null;
  const mainIsMirrored = isSelfInMain && isMirrored;
  const pipIsMirrored = !isSelfInMain && isMirrored;

  // Bind video streams according to PIP swap state and waiting state
  useEffect(() => {
    if (remoteVideoRef.current) {
      if (mainStream) {
        if (remoteVideoRef.current.srcObject !== mainStream) {
          remoteVideoRef.current.srcObject = mainStream;
        }
        remoteVideoRef.current.play().catch(() => {});
      } else {
        remoteVideoRef.current.srcObject = null;
      }
    }
    if (localVideoRef.current) {
      if (pipStream) {
        if (localVideoRef.current.srcObject !== pipStream) {
          localVideoRef.current.srcObject = pipStream;
        }
        localVideoRef.current.play().catch(() => {});
      } else {
        localVideoRef.current.srcObject = null;
      }
    }
  }, [mainStream, pipStream, localStream, remoteStream]);

  // Hardware audio routing: Dedicated HTML5 Audio element with OS AEC (Acoustic Echo Cancellation) & Web Audio destination
  useEffect(() => {
    callAudio.unlock();
    if (remoteStream) {
      callAudio.attachRemoteStream(remoteStream, remoteAudioRef.current);
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
        callAudio.setOutputMode(isLoudspeaker, remoteAudioRef.current);
        remoteAudioRef.current.play().catch((err) => {
          console.warn('Audio autoPlay fallback blocked:', err);
        });
      }
      remoteStream.onaddtrack = () => {
        callAudio.attachRemoteStream(remoteStream, remoteAudioRef.current);
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
          remoteAudioRef.current.play().catch(() => {});
        }
      };
    }
  }, [remoteStream, activeCall?.type, isLoudspeaker]);

  // User gesture interaction unlocks audio playback if suspended by mobile browser autoplay policy
  const ensureMediaPlaying = () => {
    callAudio.unlock();
    if (remoteAudioRef.current && remoteStream) {
      if (!remoteAudioRef.current.srcObject) {
        remoteAudioRef.current.srcObject = remoteStream;
      }
      callAudio.setOutputMode(isLoudspeaker, remoteAudioRef.current);
      if (remoteAudioRef.current.paused) {
        remoteAudioRef.current.play().catch(() => {});
      }
    }
  };

  const handleToggleSpeaker = async () => {
    const next = !isLoudspeaker;
    setIsLoudspeaker(next);
    await callAudio.setOutputMode(next, remoteAudioRef.current);
  };

  if (!activeCall) return null;

  const isCaller = activeCall.callerId === currentUser?.uid;
  const peerName = isCaller ? activeCall.receiverName : activeCall.callerName;
  const peerAvatar = isCaller ? activeCall.receiverAvatar : activeCall.callerAvatar;
  const isVideoCall = activeCall.type === 'video';
  const isConnected = activeCall.status === 'connected';

  const handleToggleMute = () => {
    ensureMediaPlaying();
    const next = toggleCallAudio();
    setIsMuted(!next);
  };

  const handleToggleCamera = async () => {
    ensureMediaPlaying();
    if (!isVideoCall) {
      // In-call upgrade from Audio to Video without dropping call
      const ok = await enableCallCamera();
      if (ok) {
        setIsVideoOff(false);
      }
    } else {
      if (!hasLocalVideo || isVideoOff) {
        const ok = await enableCallCamera();
        if (ok) setIsVideoOff(false);
      } else {
        disableCallCamera();
        setIsVideoOff(true);
      }
    }
  };

  const handleFlipCamera = async () => {
    ensureMediaPlaying();
    setIsFlippingCamera(true);
    await switchCallCamera();
    setTimeout(() => setIsFlippingCamera(false), 500);
  };

  return (
    <div
      onClick={ensureMediaPlaying}
      onTouchStart={ensureMediaPlaying}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 sm:p-4 backdrop-blur-2xl animate-in fade-in select-none"
    >
      {/* Remote Audio element: dedicated hardware sink with native OS echo cancellation & speakerphone routing */}
      <audio
        ref={remoteAudioRef}
        autoPlay
        playsInline
        style={{ position: 'fixed', top: -9999, left: -9999, width: 2, height: 2, pointerEvents: 'none' }}
      />

      {/* Main Calling Stage */}
      <div className="relative w-full h-[100dvh] sm:max-w-md sm:h-[720px] sm:max-h-[92vh] sm:rounded-3xl bg-[#09090C] overflow-hidden flex flex-col justify-between shadow-2xl border border-white/10">
        {/* ========================================================= */}
        {/* VIDEO MODE */}
        {/* ========================================================= */}
        {isVideoCall ? (
          <div className="relative w-full h-full flex flex-col justify-between overflow-hidden">
            {/* Fullscreen Video Stream */}
            <div className="absolute inset-0 bg-black flex items-center justify-center">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                muted={true}
                className={`w-full h-full object-cover transition-transform duration-300 ${
                  mainIsMirrored ? '-scale-x-100' : ''
                }`}
                style={{ filter: 'contrast(1.03) brightness(1.02)' }}
              />

              {/* Status overlay when only local user's camera is active */}
              {!hasRemoteVideo && hasLocalVideo && (
                <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-white shadow-xl pointer-events-none">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                  <span className="text-xs font-semibold text-zinc-200">Waiting for {peerName}'s camera...</span>
                </div>
              )}

              {/* Dialing / Connecting Overlay when neither peer has video yet */}
              {!hasRemoteVideo && !hasLocalVideo && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center z-10">
                  <div className="relative mb-4 flex items-center justify-center">
                    <div className="absolute w-36 h-36 rounded-full bg-emerald-500/20 animate-ping duration-1000" />
                    <div className="absolute w-44 h-44 rounded-full border border-emerald-500/30 animate-pulse duration-700" />
                    <img
                      src={
                        peerAvatar ||
                        `https://api.dicebear.com/7.x/avataaars/svg?seed=${peerName}`
                      }
                      alt={peerName}
                      className="w-24 h-24 rounded-full object-cover ring-4 ring-white/30 shadow-2xl relative z-10"
                    />
                  </div>
                  <h3 className="text-xl font-bold text-white drop-shadow-md">{peerName}</h3>
                  <div className="mt-2 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-semibold text-emerald-300 tracking-wide">
                      {isConnected
                        ? 'Connecting Video Stream...'
                        : activeCall.status === 'connecting'
                        ? 'Connecting...'
                        : 'Ringing...'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Video PIP Card (Top-Right): Visible when both or remote video is active */}
            {pipStream && (
              <div
                onClick={() => setIsPipSwapped(!isPipSwapped)}
                className="absolute top-4 right-4 z-30 w-28 h-40 sm:w-32 sm:h-44 rounded-2xl overflow-hidden shadow-2xl border-2 border-white/20 bg-zinc-900 group cursor-pointer active:scale-95 transition-all"
                title="Tap to swap main and preview cameras"
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted={true}
                  className={`w-full h-full object-cover transition-transform duration-300 ${
                    pipIsMirrored ? '-scale-x-100' : ''
                  }`}
                  style={{ filter: 'contrast(1.03) brightness(1.02)' }}
                />
                {/* Tap to swap indicator pill */}
                <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-sm text-[9px] text-zinc-300 opacity-80 group-hover:opacity-100 flex items-center space-x-1">
                  <Maximize2 className="w-2.5 h-2.5" />
                  <span>Swap</span>
                </div>
              </div>
            )}

            {/* Top Bar Header */}
            <div className="relative z-20 p-4 pt-6 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/40 to-transparent">
              <div className="flex items-center space-x-2">
                <div className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 flex items-center space-x-2 text-white">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-bold truncate max-w-[140px]">{peerName}</span>
                  <span className="text-[11px] text-zinc-300 font-mono">
                    {isConnected
                      ? formatDuration(callDuration)
                      : activeCall.status === 'connecting'
                      ? 'Connecting...'
                      : 'Ringing...'}
                  </span>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className="px-2 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-mono border border-emerald-500/30 flex items-center space-x-1">
                  <Shield className="w-2.5 h-2.5" />
                  <span>E2EE HD</span>
                </span>
              </div>
            </div>

            {/* Bottom Controls Bar */}
            <div className="relative z-20 p-6 flex items-center justify-around bg-gradient-to-t from-black/90 via-black/50 to-transparent">
              {/* Flip Camera Hardware (Front / Back) */}
              <button
                type="button"
                onClick={handleFlipCamera}
                className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center backdrop-blur-md border border-white/15 transition"
                title="Flip Camera (Front / Back)"
                aria-label="Flip Camera"
              >
                <RefreshCw className={`w-5 h-5 ${isFlippingCamera ? 'animate-spin' : ''}`} />
              </button>

              {/* Mirror Camera Footage Toggle */}
              <button
                type="button"
                onClick={() => setIsMirrored(!isMirrored)}
                className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border active:scale-95 transition ${
                  isMirrored
                    ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                    : 'bg-white/15 hover:bg-white/25 text-white border-white/15'
                }`}
                title={isMirrored ? 'Video Mirroring: ON (Mirrored view for both peers)' : 'Video Mirroring: OFF (Natural view)'}
                aria-label="Toggle Mirror View"
              >
                <FlipHorizontal className="w-5 h-5" />
              </button>

              {/* Toggle Loudspeaker vs Earpiece in Video Call */}
              <button
                type="button"
                onClick={handleToggleSpeaker}
                className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border active:scale-95 transition ${
                  isLoudspeaker
                    ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                    : 'bg-sky-500/25 text-sky-300 border-sky-500/40'
                }`}
                title={isLoudspeaker ? 'Loudspeaker (Tap for Earpiece)' : 'Earpiece (Tap for Loudspeaker)'}
                aria-label="Toggle Speakerphone"
              >
                {isLoudspeaker ? <Volume2 className="w-5 h-5" /> : <Volume1 className="w-5 h-5" />}
              </button>

              {/* Toggle Video On/Off */}
              <button
                type="button"
                onClick={handleToggleCamera}
                className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border active:scale-95 transition ${
                  !hasLocalVideo || isVideoOff
                    ? 'bg-red-500/20 text-red-400 border-red-500/30'
                    : 'bg-white/15 hover:bg-white/25 text-white border-white/15'
                }`}
                title={!hasLocalVideo || isVideoOff ? 'Turn Camera On' : 'Turn Camera Off'}
                aria-label="Toggle Camera"
              >
                {!hasLocalVideo || isVideoOff ? <VideoOff className="w-5 h-5" /> : <VideoIcon className="w-5 h-5" />}
              </button>

              {/* Toggle Mic */}
              <button
                type="button"
                onClick={handleToggleMute}
                className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border active:scale-95 transition ${
                  isMuted
                    ? 'bg-red-500/20 text-red-400 border-red-500/30'
                    : 'bg-white/15 hover:bg-white/25 text-white border-white/15'
                }`}
                title={isMuted ? 'Unmute' : 'Mute'}
                aria-label="Toggle Mute"
              >
                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {/* End Call Button (Big Red Circle) */}
              <button
                type="button"
                onClick={endVoiceCall}
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 active:scale-95 text-white flex items-center justify-center shadow-xl shadow-red-600/40 transition hover:scale-105"
                title="End Video Call"
                aria-label="End Call"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
            </div>
          </div>
        ) : (
          /* ========================================================= */
          /* VOICE MODE (Audio Call Stage) */
          /* ========================================================= */
          <div className="relative w-full h-full flex flex-col justify-between p-6 sm:p-8 overflow-hidden">
            {/* Ambient Animated Glowing Backdrop */}
            <div className="absolute inset-0 bg-radial from-emerald-950/20 via-[#0B0B0E] to-[#050507]" />
            <div className="absolute -top-32 -left-32 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-32 -right-32 w-80 h-80 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

            {/* Top Bar Header */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center space-x-2 text-zinc-400 text-xs">
                <Shield className="w-4 h-4 text-emerald-400" />
                <span className="font-mono text-[11px] tracking-wider uppercase">End-to-End Encrypted</span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] text-zinc-300 font-mono">
                ChatFlayer Voice
              </span>
            </div>

            {/* Center Calling Avatar & Concentric Pulse Rings */}
            <div className="relative z-10 flex flex-col items-center justify-center my-auto py-6">
              <div className="relative flex items-center justify-center">
                {/* Concentric Pulse Wave 1 */}
                <div className="absolute w-44 h-44 rounded-full bg-white/5 animate-ping duration-1000" />
                {/* Concentric Pulse Wave 2 */}
                <div className="absolute w-52 h-52 rounded-full border border-white/15 animate-pulse duration-700" />

                {/* Main Avatar */}
                <img
                  src={
                    peerAvatar ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${peerName}`
                  }
                  alt={peerName}
                  className="w-32 h-32 sm:w-36 sm:h-36 rounded-full object-cover ring-4 ring-white/30 shadow-2xl relative z-10"
                />
              </div>

              {/* Peer Name & Timer */}
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-4 truncate max-w-full text-center">
                {peerName}
              </h2>
              <div className="flex items-center space-x-2 mt-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isConnected
                      ? 'bg-emerald-400 animate-pulse'
                      : activeCall.status === 'connecting'
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-emerald-400'
                  }`}
                />
                <p
                  className={`text-sm font-semibold font-mono tracking-wide ${
                    activeCall.status === 'connecting' ? 'text-amber-400 animate-pulse' : 'text-emerald-400'
                  }`}
                >
                  {isConnected
                    ? formatDuration(callDuration)
                    : activeCall.status === 'connecting'
                    ? 'Connecting...'
                    : 'Ringing...'}
                </p>
              </div>

              {/* Dynamic Soundwave Activity when connected */}
              {isConnected && (
                <div className="flex items-center space-x-1 mt-3.5 h-6">
                  {[28, 55, 85, 60, 35, 100, 70, 40, 80, 45].map((h, i) => (
                    <span
                      key={i}
                      className="w-1 bg-gradient-to-t from-emerald-500 to-emerald-300 rounded-full animate-pulse"
                      style={{
                        height: `${h}%`,
                        animationDelay: `${(i * 110) % 750}ms`,
                        animationDuration: '800ms'
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Controls Bar */}
            <div className="relative z-10 flex items-center justify-center space-x-5 pt-4 pb-2">
              {/* Toggle Loudspeaker vs Earpiece */}
              <button
                type="button"
                onClick={handleToggleSpeaker}
                className={`flex flex-col items-center justify-center w-14 h-14 rounded-full backdrop-blur-md border active:scale-95 transition ${
                  isLoudspeaker
                    ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/40 shadow-lg shadow-emerald-500/20'
                    : 'bg-sky-500/25 text-sky-300 border-sky-500/40 shadow-lg shadow-sky-500/20'
                }`}
                title={isLoudspeaker ? 'Loudspeaker (Tap for Earpiece)' : 'Earpiece (Tap for Loudspeaker)'}
                aria-label="Toggle Speakerphone"
              >
                {isLoudspeaker ? <Volume2 className="w-5 h-5" /> : <Volume1 className="w-5 h-5" />}
                <span className="text-[9px] font-bold tracking-tight mt-0.5">
                  {isLoudspeaker ? 'Loud' : 'Ear'}
                </span>
              </button>

              {/* Toggle Mic */}
              <button
                type="button"
                onClick={handleToggleMute}
                className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md border active:scale-95 transition ${
                  isMuted
                    ? 'bg-red-500/20 text-red-400 border-red-500/30'
                    : 'bg-white/15 hover:bg-white/25 text-white border-white/15'
                }`}
                title={isMuted ? 'Unmute' : 'Mute'}
                aria-label="Toggle Mute"
              >
                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {/* Switch to Video */}
              <button
                type="button"
                onClick={handleToggleCamera}
                className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center backdrop-blur-md border border-white/15 transition hover:scale-105"
                title="Turn on Camera"
                aria-label="Turn on Camera"
              >
                <VideoIcon className="w-5 h-5" />
              </button>

              {/* End Call Button (Big Red Circle) */}
              <button
                type="button"
                onClick={endVoiceCall}
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 active:scale-95 text-white flex items-center justify-center shadow-xl shadow-red-600/40 transition hover:scale-105"
                title="End Audio Call"
                aria-label="End Call"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
