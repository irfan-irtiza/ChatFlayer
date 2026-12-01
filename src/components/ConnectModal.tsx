import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Link,
  Copy,
  Check,
  UserPlus,
  MessageSquare,
  X,
  Sparkles,
  ArrowRight,
  Phone,
  QrCode,
  Camera,
  Download,
  AlertCircle,
  RefreshCw,
  Image as ImageIcon
} from 'lucide-react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { UserProfile } from '../types';

interface ConnectModalProps {
  onClose: () => void;
  onConnectedChat?: () => void;
}

export const ConnectModal: React.FC<ConnectModalProps> = ({ onClose, onConnectedChat }) => {
  const { availableUsers, createDirectChat, openChatByUsernameOrUid } = useChat();
  const { currentUser } = useAuth();

  const [activeTab, setActiveTab] = useState<'discover' | 'mycode' | 'scan' | 'entercode'>('discover');
  const [searchQuery, setSearchQuery] = useState('');
  const [enterInput, setEnterInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [connectMessage, setConnectMessage] = useState<string | null>(null);

  // QR Code Generation
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const userHandle =
    currentUser?.username || currentUser?.email?.split('@')[0] || currentUser?.uid || 'user';
  const shareableLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?connect=${encodeURIComponent(userHandle)}`
      : `https://chatflayer.web.app/?connect=${encodeURIComponent(userHandle)}`;

  useEffect(() => {
    if (!shareableLink) return;
    QRCode.toDataURL(shareableLink, {
      width: 480,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#ffffff'
      },
      errorCorrectionLevel: 'M'
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('Failed to generate QR Code:', err));
  }, [shareableLink]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareableLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `chatflayer-qr-${userHandle}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleConnectWithUser = async (user: UserProfile) => {
    await createDirectChat(user);
    onClose();
    onConnectedChat?.();
  };

  const handleManualConnect = async (e?: React.FormEvent, customTarget?: string) => {
    if (e) e.preventDefault();
    const target = customTarget || enterInput;
    if (!target.trim()) return;
    setConnectMessage(null);

    // Extract username or phone from URL if user entered a full link
    let cleanTarget = target.trim();
    if (cleanTarget.includes('?connect=')) {
      cleanTarget = cleanTarget.split('?connect=')[1].split('&')[0];
    } else if (cleanTarget.includes('?chatWith=')) {
      cleanTarget = cleanTarget.split('?chatWith=')[1].split('&')[0];
    }

    const chat = await openChatByUsernameOrUid(cleanTarget);
    if (chat) {
      onClose();
      onConnectedChat?.();
    } else {
      setConnectMessage(
        `Could not find a user matching "${target}". Try searching by @handle, phone number, or name in the Directory.`
      );
    }
  };

  // QR Code Camera Scanner
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scannerActive, setScannerActive] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  const stopScanner = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setScannerActive(false);
    setIsScanning(false);
  };

  const startScanner = async () => {
    setScannerError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setScannerError('Camera access is not supported on this browser or device.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
        setScannerActive(true);
        setIsScanning(true);
        requestAnimationFrame(tickScan);
      }
    } catch (err: unknown) {
      console.warn('Camera stream error:', err);
      setScannerError('Camera permission denied or camera not available. You can upload a QR image instead.');
    }
  };

  const tickScan = () => {
    if (!videoRef.current || videoRef.current.readyState !== videoRef.current.HAVE_ENOUGH_DATA) {
      if (streamRef.current) {
        requestAnimationFrame(tickScan);
      }
      return;
    }

    const video = videoRef.current;
    let canvas = canvasRef.current;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvasRef.current = canvas;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert'
      });

      if (code && code.data) {
        stopScanner();
        handleManualConnect(undefined, code.data);
        return;
      }
    }

    if (streamRef.current) {
      requestAnimationFrame(tickScan);
    }
  };

  // Image Upload Scanner Fallback
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          handleManualConnect(undefined, code.data);
        } else {
          setConnectMessage('No valid ChatFlayer QR Code found in this image. Try another photo.');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (activeTab === 'scan') {
      startScanner();
    } else {
      stopScanner();
    }
    return () => {
      stopScanner();
    };
  }, [activeTab]);

  const searchResults = availableUsers.filter((u) => {
    if (!u || u.uid === currentUser?.uid) return false;
    if (
      u.isGuest ||
      u.uid.startsWith('guest_') ||
      u.username?.startsWith('guest_') ||
      u.displayName?.startsWith('Guest ')
    ) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const matchName = (u?.displayName || '').toLowerCase().includes(q);
    const matchHandle = u.username?.toLowerCase().includes(q.replace('@', ''));
    const matchPhone = u.phoneNumber?.toLowerCase().includes(q);
    const matchEmail = (u.email || '').toLowerCase().includes(q);
    const matchBio = u.statusMessage?.toLowerCase().includes(q);
    return matchName || matchHandle || matchPhone || matchEmail || matchBio;
  });

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-[#0B0B0D] rounded-3xl max-w-lg w-full border border-zinc-200 dark:border-zinc-800 shadow-2xl p-4 sm:p-6 relative flex flex-col max-h-[90vh]">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 btn-icon-sm z-10"
          aria-label="Close connect modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center space-x-3 mb-4 shrink-0 pr-8">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-black text-white dark:bg-white dark:text-black flex items-center justify-center shadow-lg shrink-0">
            <UserPlus className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-sm sm:text-base font-bold text-zinc-950 dark:text-white truncate">
              Dual-Layer Universal Discovery
            </h3>
            <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 truncate">
              Connect via Phone Number OR public @handle across ChatFlayer
            </p>
          </div>
        </div>

        {/* Responsive Tabs Bar — Never Clips or Overflows on Any Phone */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-zinc-100 dark:bg-[#141418] rounded-2xl shrink-0 mb-4 border border-zinc-200/50 dark:border-zinc-800/50">
          <button
            type="button"
            onClick={() => setActiveTab('discover')}
            className={`flex items-center justify-center space-x-1 px-1.5 py-2 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition min-w-0 ${
              activeTab === 'discover'
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-bold'
                : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Directory</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mycode')}
            className={`flex items-center justify-center space-x-1 px-1.5 py-2 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition min-w-0 ${
              activeTab === 'mycode'
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-bold'
                : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <QrCode className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">My QR</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('scan')}
            className={`flex items-center justify-center space-x-1 px-1.5 py-2 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition min-w-0 ${
              activeTab === 'scan'
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-bold'
                : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Scan QR</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('entercode')}
            className={`flex items-center justify-center space-x-1 px-1.5 py-2 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition min-w-0 ${
              activeTab === 'entercode'
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-bold'
                : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Phone className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Dial Phone</span>
          </button>
        </div>

        {/* Tab 1: Discover / Search Directory */}
        {activeTab === 'discover' && (
          <div className="flex-1 overflow-hidden flex flex-col min-h-0">
            <div className="relative mb-3 shrink-0">
              <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-zinc-400" />
              <input
                type="text"
                autoFocus
                placeholder="Search by @username, +1 phone number, or name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-950 dark:focus:border-white transition"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-0">
              <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-1 flex items-center space-x-1">
                <Sparkles className="w-3 h-3 text-zinc-900 dark:text-white" />
                <span>Global Directory ({searchResults.length})</span>
              </p>

              {searchResults.length === 0 ? (
                <div className="p-8 text-center text-zinc-400">
                  <p className="text-xs">No users found matching "{searchQuery}"</p>
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Try searching by @handle or phone number
                  </p>
                </div>
              ) : (
                searchResults.map((user) => (
                  <div
                    key={user.uid}
                    className="p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 bg-zinc-50 dark:bg-[#141418] flex items-center justify-between transition gap-2"
                  >
                    <div className="flex items-center space-x-3 min-w-0 flex-1">
                      <div className="relative shrink-0">
                        <img
                          src={
                            user.photoURL ||
                            `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`
                          }
                          alt={user?.displayName || user?.username || 'User'}
                          className="w-10 h-10 rounded-full object-cover ring-1 ring-zinc-300 dark:ring-white/15"
                        />
                        {user.isOnline && (
                          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#141418]" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center space-x-1.5 min-w-0">
                          <span className="text-xs font-bold text-zinc-950 dark:text-white truncate block">
                            {user?.displayName || user?.username || 'User'}
                          </span>
                          {user.username && (
                            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono truncate shrink">
                              @{user.username}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate flex items-center space-x-1.5 mt-0.5">
                          {user.phoneNumber && (
                            <span className="font-mono text-[10px] shrink-0 flex items-center">
                              <Phone className="w-2.5 h-2.5 inline mr-0.5" />
                              {user.phoneNumber}
                            </span>
                          )}
                          <span className="truncate">{user.statusMessage || 'Hey there! I am using ChatFlayer.'}</span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleConnectWithUser(user)}
                      className="btn-primary !px-3 !py-1.5 !text-xs shrink-0 whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Chat</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 2: My Real Scannable QR Code */}
        {activeTab === 'mycode' && (
          <div className="flex-1 overflow-y-auto flex flex-col items-center text-center p-2 min-h-0">
            <div className="bg-zinc-100 dark:bg-[#141418] p-5 sm:p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-lg max-w-xs w-full flex flex-col items-center">
              <div className="w-14 h-14 rounded-full ring-2 ring-zinc-900 dark:ring-white p-0.5 mb-2.5">
                <img
                  src={
                    currentUser?.photoURL ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid || 'user'}`
                  }
                  alt={currentUser?.displayName}
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              <h4 className="font-display text-sm font-bold text-zinc-950 dark:text-white truncate max-w-full">
                {currentUser?.displayName}
              </h4>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 font-mono truncate max-w-full">
                @{userHandle}
              </p>
              {currentUser?.phoneNumber && (
                <p className="text-[11px] text-zinc-400 font-mono mb-2 truncate max-w-full">
                  {currentUser.phoneNumber}
                </p>
              )}

              {/* Real Scannable QR Code */}
              <div className="w-48 h-48 sm:w-52 sm:h-52 bg-white p-3 rounded-2xl shadow-md border border-zinc-200 flex flex-col items-center justify-center my-3 relative overflow-hidden">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`Scannable QR Code for @${userHandle}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="flex items-center space-x-2 text-zinc-400 text-xs">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Generating QR...</span>
                  </div>
                )}
              </div>

              <p className="text-[10px] text-zinc-500 mt-1 max-w-[240px]">
                Scan with any phone camera or Google Lens to immediately start an encrypted chat.
              </p>

              {/* Download QR button */}
              {qrDataUrl && (
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="mt-3 inline-flex items-center space-x-1.5 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save QR to Gallery</span>
                </button>
              )}
            </div>

            {/* Link Copy Box — Responsive, Never overflows */}
            <div className="w-full mt-4 bg-zinc-100 dark:bg-[#141418] p-2.5 sm:p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 max-w-sm">
              <div className="flex items-center space-x-2 min-w-0 text-left flex-1">
                <Link className="w-4 h-4 text-zinc-950 dark:text-white shrink-0" />
                <span className="text-xs text-zinc-700 dark:text-zinc-300 truncate font-mono">
                  {shareableLink}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="btn-primary !px-3 !py-1.5 !text-xs shrink-0 whitespace-nowrap"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: Scan QR Code with Camera or Upload */}
        {activeTab === 'scan' && (
          <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center p-2 min-h-0 text-center">
            <div className="w-full max-w-xs bg-zinc-100 dark:bg-[#141418] p-4 rounded-3xl border border-zinc-200 dark:border-zinc-800 flex flex-col items-center">
              <div className="relative w-56 h-56 sm:w-64 sm:h-64 bg-black rounded-2xl overflow-hidden flex items-center justify-center border-2 border-zinc-300 dark:border-zinc-700 shadow-inner">
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  playsInline
                  muted
                />
                <canvas ref={canvasRef} className="hidden" />

                {/* Laser scan animation overlay */}
                {scannerActive && isScanning && (
                  <div className="absolute inset-x-4 top-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-bounce shadow-md shadow-emerald-400/50" />
                )}

                {/* Targeting Crosshair */}
                <div className="absolute inset-8 border border-white/40 rounded-xl pointer-events-none flex flex-col justify-between p-2">
                  <div className="flex justify-between">
                    <span className="w-4 h-4 border-t-2 border-l-2 border-emerald-400" />
                    <span className="w-4 h-4 border-t-2 border-r-2 border-emerald-400" />
                  </div>
                  <div className="flex justify-between">
                    <span className="w-4 h-4 border-b-2 border-l-2 border-emerald-400" />
                    <span className="w-4 h-4 border-b-2 border-r-2 border-emerald-400" />
                  </div>
                </div>

                {!scannerActive && (
                  <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center p-4">
                    <Camera className="w-8 h-8 text-zinc-400 mb-2" />
                    <p className="text-xs text-zinc-300">
                      {scannerError || 'Camera is offline'}
                    </p>
                    <button
                      type="button"
                      onClick={startScanner}
                      className="mt-3 px-3 py-1.5 rounded-full bg-white text-black text-xs font-bold"
                    >
                      Enable Camera
                    </button>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-3">
                Point your camera at a friend's ChatFlayer QR Code to connect instantly.
              </p>

              {/* Upload QR Image button */}
              <div className="mt-3 w-full">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 px-3 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition text-xs font-medium text-zinc-800 dark:text-zinc-200 flex items-center justify-center space-x-2"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>Upload QR Image from Gallery</span>
                </button>
              </div>

              {connectMessage && (
                <div className="mt-3 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 text-xs flex items-center space-x-1.5 text-left">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{connectMessage}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Enter Phone Number or @Handle */}
        {activeTab === 'entercode' && (
          <div className="flex-1 flex flex-col justify-center p-2 min-h-0">
            <form onSubmit={handleManualConnect} className="space-y-4 max-w-sm mx-auto w-full">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Enter Phone Number, @Username, or Invite Link
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. +1 (555) 019-2834, @handle, or invite URL"
                  value={enterInput}
                  onChange={(e) => {
                    setConnectMessage(null);
                    setEnterInput(e.target.value);
                  }}
                  className="w-full px-4 py-2.5 text-xs bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-950 dark:focus:border-white transition"
                />
              </div>

              {connectMessage && (
                <div className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
                  <span>{connectMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={!enterInput.trim()}
                className="w-full btn-primary !py-2.5 disabled:opacity-50"
              >
                <span>Connect & Open Encrypted Channel</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
