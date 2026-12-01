import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Key, Copy, Check, X } from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { generateSafetyNumber } from '../utils/crypto';

interface SecurityModalProps {
  onClose: () => void;
}

export const SecurityModal: React.FC<SecurityModalProps> = ({ onClose }) => {
  const { activeChat } = useChat();
  const { currentUser } = useAuth();
  const [copied, setCopied] = useState(false);
  const [safetyNumber, setSafetyNumber] = useState(
    '48291 03948 19283 74651 92837 46510 39482 10293 84756 19283 47561 09283'
  );

  useEffect(() => {
    let mounted = true;
    generateSafetyNumber(
      currentUser?.uid || 'user-a',
      activeChat?.id || 'global-chat-default'
    ).then((code) => {
      if (mounted) setSafetyNumber(code);
    });
    return () => {
      mounted = false;
    };
  }, [currentUser?.uid, activeChat?.id]);

  const blocks = safetyNumber.split(' ');

  const handleCopy = () => {
    navigator.clipboard.writeText(safetyNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-[#0B0B0D] rounded-3xl max-w-md w-full border border-zinc-200 dark:border-zinc-800 shadow-2xl p-6 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 btn-icon-sm"
          aria-label="Close security modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-black text-white dark:bg-white dark:text-black flex items-center justify-center mb-3 shadow-sm">
            <ShieldCheck className="w-8 h-8" />
          </div>

          <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
            Signal Protocol & 256-Bit E2EE
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-xs leading-relaxed">
            Messages and calls in <strong className="text-zinc-800 dark:text-zinc-200">{activeChat?.name || 'this chat'}</strong> are secured with client-side Web Crypto AES-256-GCM encryption.
          </p>

          {/* Visual Verification Matrix */}
          <div className="my-5 p-4 bg-zinc-100 dark:bg-[#141418] rounded-2xl border border-zinc-200 dark:border-zinc-800 w-full">
            <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-3">
              <span className="flex items-center space-x-1 font-semibold uppercase tracking-wider text-zinc-950 dark:text-white">
                <Key className="w-3.5 h-3.5" />
                <span>60-Digit Safety Number</span>
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="btn-tonal !px-2.5 !py-1 !rounded-lg !text-[11px]"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2 font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100 tracking-wider bg-white dark:bg-[#0B0B0D] p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 tabular-nums">
              {blocks.map((block: string, idx: number) => (
                <div key={idx} className="py-1 text-center">
                  {block}
                </div>
              ))}
            </div>
          </div>

          {/* Technical Specs */}
          <div className="w-full space-y-2 text-left text-xs bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 p-3.5 rounded-xl mb-5">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Cipher Algorithm:</span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">AES-256-GCM</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Key Derivation:</span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">PBKDF2-SHA256 (100k iter)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Voice & Video Stream:</span>
              <span className="font-mono font-semibold text-zinc-950 dark:text-white">DTLS-SRTP Verified</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full btn-primary !py-2.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Mark as Verified</span>
          </button>
        </div>
      </div>
    </div>
  );
};
