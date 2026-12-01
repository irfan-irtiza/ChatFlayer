import React, { useState } from 'react';
import {
  X,
  ShoppingBag,
  Radio,
  ShieldCheck,
  Mic,
  MicOff,
  Hand,
  Send,
  CalendarCheck,
  Lock,
  Eye,
  Check,
  Users,
  Sparkles,
  Fingerprint
} from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { ProductItem, PrivacySettings } from '../types';

interface SuperAppHubModalProps {
  initialTab?: 'business' | 'spaces' | 'privacy';
  onClose: () => void;
}

const CATALOG_PRODUCTS: ProductItem[] = [
  {
    id: 'prod-1',
    name: 'GlobalChat Enterprise Node (Unlimited AI)',
    price: 49,
    currency: '$',
    category: 'Cloud & AI',
    imageUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=400&auto=format&fit=crop&q=80',
    description: 'Dedicated self-hosted neural cluster with 0 rate limits and Signal E2EE backup.'
  },
  {
    id: 'prod-2',
    name: '3D AR Creator Mask & Sticker Studio Pro',
    price: 19,
    currency: '$',
    category: 'Digital Assets',
    imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&auto=format&fit=crop&q=80',
    description: '50+ motion-tracked 3D video call masks, custom gradient themes & holographic stickers.'
  },
  {
    id: 'prod-3',
    name: '1-on-1 Security & Architecture Consultation',
    price: 120,
    currency: '$',
    category: 'Booking Service',
    imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=400&auto=format&fit=crop&q=80',
    description: '60-minute live screen-share & E2EE WebRTC audit with our lead engineering team.'
  },
  {
    id: 'prod-4',
    name: 'Studio 48kHz Podcast & Call Microphone',
    price: 149,
    currency: '$',
    category: 'Hardware',
    imageUrl: 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?w=400&auto=format&fit=crop&q=80',
    description: 'Crystal-clear USB-C condenser microphone optimized for 32-peer Audio Spaces.'
  }
];

const QUICK_BUSINESS_TEMPLATES = [
  {
    label: '👋 Automated Greeting',
    text: 'Welcome to our official GlobalChat Business Storefront! Browse our catalog below or tap Book Now for instant priority scheduling.'
  },
  {
    label: '📦 Order Shipped Update',
    text: 'Great news! Your order has been verified and dispatched with end-to-end tracking. Expect delivery within 24 hours.'
  },
  {
    label: '📅 1-Tap Booking Confirmed',
    text: 'Your consultation slot is confirmed for tomorrow at 2:00 PM! We will send an encrypted HD Video & Screen-Share link 5 minutes before.'
  }
];

export const SuperAppHubModal: React.FC<SuperAppHubModalProps> = ({
  initialTab = 'business',
  onClose
}) => {
  const { audioRooms, sendMessage } = useChat();
  const { currentUser, updateUserProfile, setAppLocked } = useAuth();

  const [activeTab, setActiveTab] = useState<'business' | 'spaces' | 'privacy'>(initialTab);
  const [joinedRoomId, setJoinedRoomId] = useState<string | null>(audioRooms[0]?.id || null);
  const [isRoomMuted, setIsRoomMuted] = useState(true);
  const [handRaised, setHandRaised] = useState(false);
  const [bookingName, setBookingName] = useState(currentUser?.displayName || '');
  const [bookingSlot, setBookingSlot] = useState('Tomorrow · 2:00 PM');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);

  const privacy: PrivacySettings = currentUser?.privacySettings || {
    activeStatus: 'everyone',
    readReceipts: true,
    lastSeen: 'contacts',
    biometricAppLock: false
  };

  const handleUpdatePrivacy = (updates: Partial<PrivacySettings>) => {
    updateUserProfile({
      privacySettings: {
        ...privacy,
        ...updates
      }
    });
  };

  const handleShareProductToChat = async (product: ProductItem) => {
    await sendMessage({
      text: `🛍️ **${product.name}** (${product.currency}${product.price}) — ${product.description}`,
      mediaType: 'product',
      product,
      isEncrypted: true
    });
    onClose();
  };

  const handleSendQuickTemplate = async (text: string) => {
    await sendMessage({ text, isEncrypted: true });
    onClose();
  };

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingConfirmed(true);
    await sendMessage({
      text: `📅 **Booking Confirmed**: ${bookingName} scheduled a session for **${bookingSlot}**.`,
      isEncrypted: true
    });
    setTimeout(() => {
      setBookingConfirmed(false);
      onClose();
    }, 900);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 rounded-3xl max-w-2xl w-full max-h-[88vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header + Segmented Navigation */}
        <div className="px-4 sm:px-5 py-3.5 bg-zinc-50 dark:bg-[#141418] border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="segmented-track overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('business')}
              className={`segmented-tab ${
                activeTab === 'business' ? 'segmented-tab-active' : ''
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Business & Catalog</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('spaces')}
              className={`segmented-tab ${
                activeTab === 'spaces' ? 'segmented-tab-active' : ''
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Live Audio Spaces</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('privacy')}
              className={`segmented-tab ${
                activeTab === 'privacy' ? 'segmented-tab-active' : ''
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Privacy & App Lock</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-icon-sm"
            aria-label="Close Super-App Hub"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* TAB 1: BUSINESS HUB, CATALOG & 1-TAP BOOKING */}
          {activeTab === 'business' && (
            <>
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white mb-1">
                  Interactive Storefront Catalog
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
                  Share interactive product cards directly into any chat thread or book a live session.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {CATALOG_PRODUCTS.map((prod) => (
                    <div
                      key={prod.id}
                      className="p-3 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between"
                    >
                      <div className="flex items-start space-x-3">
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          className="w-16 h-16 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            {prod.category}
                          </span>
                          <h4 className="text-xs font-bold text-zinc-950 dark:text-white line-clamp-1">
                            {prod.name}
                          </h4>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-0.5">
                            {prod.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                        <span className="font-mono text-sm font-bold text-zinc-950 dark:text-white tabular-nums">
                          {prod.currency}{prod.price}.00
                        </span>
                        <button
                          type="button"
                          onClick={() => handleShareProductToChat(prod)}
                          className="btn-primary !px-3 !py-1.5 !text-xs"
                        >
                          <Send className="w-3 h-3" />
                          <span>Send to Chat</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 1-Tap Appointment Booking Form */}
              <form
                onSubmit={handleBookAppointment}
                className="p-4 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-950 dark:text-white flex items-center space-x-1.5">
                    <CalendarCheck className="w-4 h-4 text-zinc-950 dark:text-white" />
                    <span>One-Tap Service & Creator Booking</span>
                  </span>
                  {bookingConfirmed && (
                    <span className="text-xs font-semibold text-zinc-950 dark:text-white flex items-center space-x-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Sent to Chat!</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={bookingName}
                    onChange={(e) => setBookingName(e.target.value)}
                    placeholder="Your Name"
                    className="px-3 py-2 rounded-xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                  />
                  <select
                    value={bookingSlot}
                    onChange={(e) => setBookingSlot(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                  >
                    <option value="Tomorrow · 2:00 PM">Tomorrow · 2:00 PM</option>
                    <option value="Friday · 11:00 AM">Friday · 11:00 AM</option>
                    <option value="Monday · 4:30 PM">Monday · 4:30 PM</option>
                  </select>
                  <button
                    type="submit"
                    className="btn-primary !py-2 !text-xs"
                  >
                    Book & Notify Chat
                  </button>
                </div>
              </form>

              {/* Quick-Reply Templates for Creators & Shops */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-zinc-950 dark:text-white flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-zinc-950 dark:text-white" />
                  <span>Quick-Reply Creator & Shop Templates</span>
                </span>
                <div className="space-y-2">
                  {QUICK_BUSINESS_TEMPLATES.map((tpl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSendQuickTemplate(tpl.text)}
                      className="w-full text-left p-3 rounded-xl bg-zinc-100 dark:bg-[#141418] hover:border-zinc-400 dark:hover:border-zinc-600 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between transition"
                    >
                      <div className="pr-3">
                        <p className="text-xs font-bold text-zinc-950 dark:text-white">{tpl.label}</p>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-1 mt-0.5">
                          {tpl.text}
                        </p>
                      </div>
                      <Send className="w-3.5 h-3.5 text-zinc-950 dark:text-white shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: DROP-IN LIVE AUDIO SPACES & ROOMS */}
          {activeTab === 'spaces' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Live Drop-In Audio Spaces & Rooms
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Drop in anytime, listen to live engineering & creator panels, or raise your hand to speak.
                </p>
              </div>

              {audioRooms.map((room) => {
                const isJoined = joinedRoomId === room.id;
                return (
                  <div
                    key={room.id}
                    className={`p-4 rounded-2xl border transition ${
                      isJoined
                        ? 'bg-zinc-900/5 dark:bg-white/10 border-zinc-950 dark:border-white'
                        : 'bg-zinc-100 dark:bg-[#141418] border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          LIVE AUDIO SPACE · {room.topic}
                        </span>
                        <h4 className="text-sm font-bold text-zinc-950 dark:text-white mt-0.5">
                          {room.title}
                        </h4>
                      </div>
                      <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 flex items-center space-x-1 shrink-0 tabular-nums">
                        <Users className="w-3.5 h-3.5 text-zinc-950 dark:text-white" />
                        <span>{room.listenersCount + (isJoined ? 1 : 0)} listening</span>
                      </span>
                    </div>

                    {/* Speakers Row */}
                    <div className="flex flex-wrap items-center gap-4 my-4">
                      {room.speakers.map((spk) => (
                        <div key={spk.uid} className="flex items-center space-x-2.5">
                          <div
                            className={`w-11 h-11 rounded-full p-0.5 ${
                              spk.isSpeaking ? 'ring-2 ring-zinc-950 dark:ring-white' : ''
                            }`}
                          >
                            <img
                              src={spk.avatar}
                              alt={spk.name}
                              className="w-full h-full rounded-full object-cover"
                            />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-zinc-950 dark:text-white">
                              {spk.name}
                            </p>
                            <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                              {spk.isSpeaking ? 'Speaking now' : 'Co-Host'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Room Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                      {isJoined ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsRoomMuted(!isRoomMuted)}
                            className={isRoomMuted ? 'btn-secondary !py-1.5 !px-3 !text-xs' : 'btn-primary !py-1.5 !px-3 !text-xs'}
                          >
                            {isRoomMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                            <span>{isRoomMuted ? 'Mic Muted' : 'Speaking Live'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setHandRaised(!handRaised)}
                            className={`btn-secondary !py-1.5 !px-3 !text-xs ${
                              handRaised ? '!bg-black !text-white dark:!bg-white dark:!text-black' : ''
                            }`}
                          >
                            <Hand className="w-3.5 h-3.5" />
                            <span>{handRaised ? 'Hand Raised' : 'Request Speaker'}</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-500">Hosted by {room.hostName}</span>
                      )}

                      <button
                        type="button"
                        onClick={() => setJoinedRoomId(isJoined ? null : room.id)}
                        className={isJoined ? 'btn-danger !py-1.5 !px-3.5 !text-xs' : 'btn-primary !py-1.5 !px-4 !text-xs'}
                      >
                        {isJoined ? 'Leave quietly' : 'Drop In'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: GRANULAR PRESENCE PRIVACY & BIOMETRIC APP LOCK */}
          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Granular Presence Controls & Biometric App Lock
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Control who can see your Active Status, Last Seen, and Read Receipts, or lock GlobalChat with Biometric Protection.
                </p>
              </div>

              {/* Active Status Visibility */}
              <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-950 dark:text-white flex items-center space-x-2">
                    <Eye className="w-4 h-4 text-zinc-950 dark:text-white" />
                    <span>Who Can See My Active Status & Online Presence</span>
                  </span>
                </div>
                <div className="segmented-track overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'everyone', label: 'Everyone' },
                      { id: 'contacts', label: 'My Contacts' },
                      { id: 'except', label: 'Except...' },
                      { id: 'nobody', label: 'Nobody' }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleUpdatePrivacy({ activeStatus: opt.id })}
                      className={`segmented-tab flex-1 ${
                        privacy.activeStatus === opt.id ? 'segmented-tab-active' : ''
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Last Seen Timestamp Visibility */}
              <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                <span className="text-xs font-bold text-zinc-950 dark:text-white block">
                  Last Seen & Phone Number Discovery Privacy
                </span>
                <div className="segmented-track overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'everyone', label: 'Everyone' },
                      { id: 'contacts', label: 'My Contacts' },
                      { id: 'nobody', label: 'Nobody (Handle Only)' }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleUpdatePrivacy({ lastSeen: opt.id })}
                      className={`segmented-tab flex-1 ${
                        privacy.lastSeen === opt.id ? 'segmented-tab-active' : ''
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Read Receipts Toggle */}
              <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-zinc-950 dark:text-white">
                    Read Receipts (Double Checkmarks)
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    If turned off, you won't send or receive read receipts in 1-on-1 chats.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={privacy.readReceipts}
                  onChange={(e) => handleUpdatePrivacy({ readReceipts: e.target.checked })}
                  className="w-4 h-4 accent-black dark:accent-white cursor-pointer"
                />
              </div>

              {/* Biometric App Lock Card */}
              <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div className="flex items-start space-x-3 pr-2">
                  <Fingerprint className="w-6 h-6 text-zinc-950 dark:text-white shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-zinc-950 dark:text-white">
                      Biometric App Lock (Face ID / Fingerprint)
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Immediately lock the workspace screen behind encrypted biometric verification.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setAppLocked(true);
                  }}
                  className="btn-primary !px-3.5 !py-2 !text-xs"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock Now</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
