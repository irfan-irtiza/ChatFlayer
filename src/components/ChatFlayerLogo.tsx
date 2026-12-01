import React, { useState, useEffect, useRef } from 'react';

interface ChatFlayerIconProps {
  className?: string;
  size?: number;
  variant?: 'white' | 'dark' | 'auto';
  glow?: boolean;
}

// Exact mathematical vector path of the ChatFlayer emblem
// Outer speech bubble + top wing feathers + bottom tail + 3 internal negative-space feather slits
const CHATFLAYER_EMBLEM_PATH =
  "M 183.00 24.95 L 177.50 34.53 L 172.56 42.00 L 165.75 51.00 L 158.75 59.55 L 158.57 59.50 L 158.68 58.75 L 166.25 42.38 L 165.75 42.35 L 165.00 42.77 L 153.25 50.34 L 150.78 55.25 L 146.50 62.67 L 141.75 69.74 L 138.06 74.50 L 129.50 84.00 L 116.75 95.39 L 116.38 95.25 L 116.74 94.50 L 129.75 74.80 L 129.88 74.25 L 129.50 74.00 L 96.25 87.42 L 82.25 93.85 L 76.47 97.00 L 69.73 101.25 L 64.50 105.06 L 57.01 111.50 L 52.25 116.32 L 47.35 122.00 L 43.19 127.50 L 38.50 134.69 L 38.31 134.50 L 38.40 133.50 L 38.99 131.25 L 42.13 122.25 L 48.00 109.33 L 51.23 103.50 L 55.00 97.82 L 58.65 93.00 L 63.00 88.06 L 67.25 83.88 L 71.00 80.67 L 76.75 76.41 L 84.25 71.75 L 108.00 58.68 L 116.50 53.31 L 117.20 52.50 L 116.25 52.24 L 52.00 52.31 L 49.25 52.87 L 45.46 54.50 L 42.50 56.60 L 40.00 59.28 L 38.30 62.00 L 37.25 64.53 L 36.69 66.50 L 36.20 70.50 L 36.18 130.75 L 36.69 135.25 L 37.75 138.51 L 39.37 141.50 L 42.22 144.75 L 45.25 146.98 L 47.50 148.08 L 51.00 149.12 L 54.50 149.44 L 61.75 149.47 L 62.50 149.81 L 62.52 175.50 L 62.75 176.13 L 63.00 176.24 L 63.75 175.65 L 88.00 155.69 L 96.00 149.41 L 150.75 149.35 L 154.75 148.58 L 157.34 147.50 L 160.50 145.42 L 163.75 142.14 L 165.38 139.50 L 166.44 137.00 L 166.95 135.25 L 167.44 131.75 L 167.28 99.25 L 166.50 99.52 L 159.47 104.25 L 151.86 108.00 L 147.75 109.57 L 140.75 111.74 L 133.75 113.33 L 132.61 113.25 L 138.75 109.12 L 146.00 102.79 L 151.59 101.75 L 157.25 100.15 L 163.50 97.49 L 167.25 95.37 L 170.84 92.75 L 173.89 90.00 L 176.50 86.99 L 178.67 83.75 L 181.34 78.00 L 181.59 77.00 L 181.00 76.72 L 173.75 81.28 L 167.25 84.55 L 160.03 87.25 L 156.50 88.28 L 151.75 89.42 L 150.75 89.56 L 150.53 89.25 L 154.00 87.41 L 159.00 84.18 L 163.03 81.00 L 166.50 77.76 L 171.71 71.75 L 176.51 64.00 L 179.72 56.50 L 181.28 51.50 L 182.41 46.50 L 183.52 36.75 L 183.52 26.50 L 183.39 25.00 L 183.25 24.77 L 183.00 24.95 Z M 142.75 27.52 L 142.04 29.00 L 140.75 33.42 L 138.55 38.25 L 134.32 44.75 L 129.62 50.50 L 122.18 58.00 L 116.25 63.31 L 106.04 71.75 L 93.00 81.63 L 92.75 82.25 L 94.50 81.56 L 131.25 62.37 L 140.11 57.50 L 141.94 53.75 L 143.03 50.75 L 144.07 46.75 L 144.64 43.00 L 144.59 36.00 L 144.01 32.00 L 142.75 27.52 Z M 145.12 91.50 L 146.00 91.26 L 146.10 91.50 L 142.25 96.71 L 138.69 100.50 L 135.25 103.68 L 132.70 105.75 L 128.49 108.50 L 121.58 111.75 L 116.50 113.30 L 110.50 114.35 L 82.75 116.67 L 76.66 117.75 L 70.25 119.34 L 63.85 121.50 L 56.75 124.64 L 49.75 128.42 L 41.16 133.75 L 49.75 125.38 L 59.25 117.92 L 65.00 114.18 L 69.76 111.50 L 80.16 106.75 L 88.00 104.08 L 96.00 101.94 L 109.25 99.26 L 126.25 96.44 L 135.75 94.30 L 145.12 91.50 Z M 93.33 121.25 L 96.00 121.06 L 96.90 121.25 L 92.07 125.25 L 86.75 130.61 L 82.00 136.51 L 78.25 142.17 L 78.29 141.25 L 83.47 126.50 L 83.40 126.00 L 82.75 125.67 L 71.27 123.75 L 82.25 122.18 L 93.33 121.25 Z";

/**
 * High-precision vector ChatFlayer emblem:
 * - Mathematical SVG vector path (0 pixelation at any zoom/resolution)
 * - Exact circular speech bubble body centered mathematically at (100, 100)
 * - Dynamic aerodynamic flight wings expanding to upper-right with feather slits
 */
export const ChatFlayerIcon: React.FC<ChatFlayerIconProps> = ({
  className = '',
  size = 40,
  variant = 'auto',
  glow = false
}) => {
  const fillColor = variant === 'dark' ? '#0c0c10' : '#ffffff';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${glow ? 'drop-shadow-[0_0_14px_rgba(255,255,255,0.4)]' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 200 200"
        width={size}
        height={size}
        className="w-full h-full object-contain select-none pointer-events-none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d={CHATFLAYER_EMBLEM_PATH}
          fill={fillColor}
          fillRule="evenodd"
        />
      </svg>
    </div>
  );
};

export const ChatFlayerWordmark: React.FC<{
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}> = ({ className = '', size = 'md' }) => {
  const sizeClasses = {
    sm: 'text-base tracking-tight',
    md: 'text-xl tracking-tight',
    lg: 'text-2xl tracking-tighter',
    xl: 'text-3xl tracking-tighter'
  }[size];

  return (
    <div className={`flex items-baseline font-display font-extrabold ${sizeClasses} ${className}`}>
      <span className="text-white">Chat</span>
      <span className="text-white font-black">Flayer</span>
    </div>
  );
};

export const ChatFlayerBrand: React.FC<{
  iconSize?: number;
  textSize?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showSubtitle?: boolean;
}> = ({ iconSize = 36, textSize = 'md', className = '', showSubtitle = false }) => (
  <div className={`inline-flex items-center space-x-2.5 ${className}`}>
    <ChatFlayerIcon size={iconSize} />
    <div className="flex flex-col">
      <ChatFlayerWordmark size={textSize} />
      {showSubtitle && (
        <span className="text-[9px] font-mono tracking-[0.2em] text-zinc-400 uppercase -mt-0.5">
          Encrypted Real-Time
        </span>
      )}
    </div>
  </div>
);

export const ChatFlayerBannerImage: React.FC<{
  className?: string;
  height?: number;
}> = ({ className = '', height = 36 }) => (
  <img
    src="/chatflayer-brand-banner.svg"
    alt="ChatFlayer Encrypted Real-Time"
    className={`object-contain select-none pointer-events-none ${className}`}
    style={{ height }}
    draggable={false}
  />
);

interface ChatFlayerSplashScreenProps {
  onComplete?: () => void;
  minDurationMs?: number;
}

/**
 * Original Signature ChatFlayer App Opening Animation:
 * 1. Logo appears in the center first (scaled up, glowing)
 * 2. Logo smoothly glides to the left (-95px)
 * 3. Emerging from behind the logo, the app name "ChatFlayer" slides out to the right
 * 4. Gracefully fades out to reveal the app
 */
export const ChatFlayerSplashScreen: React.FC<ChatFlayerSplashScreenProps> = ({
  onComplete,
  minDurationMs = 2200
}) => {
  // animation phases: 'enter' -> 'split' -> 'fadeout' -> 'done'
  const [phase, setPhase] = useState<'enter' | 'split' | 'fadeout' | 'done'>('enter');
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    // Step 1: Logo enters center (0 - 800ms)
    const t1 = setTimeout(() => {
      setPhase('split');
    }, 800);

    // Step 2: Split completes and holds (800 - 1800ms)
    const t2 = setTimeout(() => {
      setPhase('fadeout');
    }, Math.max(minDurationMs - 400, 1800));

    // Step 3: Fadeout completes (2200ms)
    const t3 = setTimeout(() => {
      setPhase('done');
      if (onCompleteRef.current) onCompleteRef.current();
    }, minDurationMs);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [minDurationMs]);

  if (phase === 'done') return null;

  const isSplit = phase === 'split' || phase === 'fadeout';

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-[#070709] text-white select-none overflow-hidden transition-opacity duration-500 ${
        phase === 'fadeout' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Ambient background glow */}
      <div className="absolute w-[450px] h-[450px] rounded-full bg-white/[0.03] blur-3xl pointer-events-none animate-pulse" />

      {/* Center stage holding the animating logo and wordmark */}
      <div className="relative flex items-center justify-center">
        {/* Left Logo Icon */}
        <div
          className="relative z-20 flex items-center justify-center transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{
            transform: isSplit
              ? 'translateX(-78px) scale(1)'
              : 'translateX(0px) scale(1.15)',
            opacity: 1
          }}
        >
          <div className="relative">
            <ChatFlayerIcon size={76} variant="white" glow={true} />
            <div className="absolute inset-0 bg-white/20 blur-xl rounded-full -z-10 animate-pulse" />
          </div>
        </div>

        {/* Wordmark that slides out from behind the logo to the right */}
        <div
          className="absolute left-1/2 z-10 flex items-center overflow-hidden transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{
            transform: isSplit
              ? 'translateX(-34px)'
              : 'translateX(-78px)',
            opacity: isSplit ? 1 : 0,
            maxWidth: isSplit ? '280px' : '0px',
            visibility: isSplit ? 'visible' : 'hidden',
            pointerEvents: 'none'
          }}
        >
          <div className="pl-0 pr-2 whitespace-nowrap">
            <span className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
              Chat<span className="font-black text-white">Flayer</span>
            </span>
            <div className="text-[10px] tracking-[0.25em] uppercase font-semibold text-zinc-400 mt-0.5">
              Encrypted Real-Time
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Reusable Luxury Loading Spinner
 * Clean emblem with orbiting glowing ring and glassmorphic label
 */
export const ChatFlayerLoadingSpinner: React.FC<{
  label?: string;
  size?: number;
  fullScreen?: boolean;
}> = ({ label = 'Loading...', size = 48, fullScreen = false }) => {
  const content = (
    <div className="flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="relative mb-4 flex items-center justify-center" style={{ width: size + 24, height: size + 24 }}>
        {/* Outer Orbiting Gradient Ring */}
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-white/80 border-r-white/30 animate-spin duration-1000" />
        {/* Soft Background Pulse */}
        <div className="absolute inset-2 rounded-full bg-white/[0.05] blur-md animate-pulse" />
        {/* Centered Logo */}
        <div className="relative z-10 flex items-center justify-center">
          <ChatFlayerIcon size={size} variant="white" />
        </div>
      </div>
      {label && (
        <span className="text-xs font-semibold text-zinc-300 tracking-wide mt-1">
          {label}
        </span>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#050505]/95 backdrop-blur-md animate-in fade-in duration-200">
        {content}
      </div>
    );
  }

  return content;
};
