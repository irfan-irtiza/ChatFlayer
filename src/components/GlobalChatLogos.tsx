import React from 'react';

/**
 * High-fidelity vector logos:
 * 1. logo.png - Circular Global Chat App with globe & conversation ring
 * 2. logo2.png - Modern G with planetary orbit ring
 * 3. medal - Circular metallic ChatFlare Medal
 */

export const GlobalChatAppLogo: React.FC<{ className?: string; size?: number }> = ({
  className = "w-10 h-10",
  size = 40
}) => (
  <svg
    viewBox="0 0 200 200"
    width={size}
    height={size}
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <circle cx="100" cy="100" r="96" fill="#F8FAFC" stroke="#1E3A5F" strokeWidth="8" />
    <circle cx="100" cy="100" r="88" stroke="#3B82F6" strokeWidth="2" strokeDasharray="4 2" opacity="0.6" />
    
    {/* Globe Grid */}
    <g opacity="0.85">
      <circle cx="100" cy="85" r="54" fill="#0F172A" stroke="#38BDF8" strokeWidth="3" />
      {/* Longitude lines */}
      <ellipse cx="100" cy="85" rx="26" ry="54" stroke="#38BDF8" strokeWidth="1.5" fill="none" opacity="0.6" />
      <line x1="100" y1="31" x2="100" y2="139" stroke="#38BDF8" strokeWidth="1.5" opacity="0.7" />
      {/* Latitude lines */}
      <line x1="46" y1="85" x2="154" y2="85" stroke="#38BDF8" strokeWidth="1.5" opacity="0.7" />
      <ellipse cx="100" cy="65" rx="46" ry="16" stroke="#38BDF8" strokeWidth="1.2" fill="none" opacity="0.5" />
      <ellipse cx="100" cy="105" rx="46" ry="16" stroke="#38BDF8" strokeWidth="1.2" fill="none" opacity="0.5" />
      {/* Continents hints */}
      <path d="M78 68 C84 62, 92 60, 96 66 C100 72, 88 84, 82 82 Z" fill="#38BDF8" opacity="0.4" />
      <path d="M112 65 C118 68, 126 78, 122 88 C116 94, 110 86, 112 76 Z" fill="#38BDF8" opacity="0.4" />
      <path d="M92 98 C96 92, 108 96, 106 108 C102 116, 90 114, 92 98 Z" fill="#38BDF8" opacity="0.4" />
    </g>

    {/* Speech Bubble Arrow Tail Indicator */}
    <path d="M72 135 L62 148 L80 141 Z" fill="#1E3A5F" />
    <path d="M128 40 L138 27 L120 34 Z" fill="#1E3A5F" />

    {/* Typography */}
    <text
      x="100"
      y="160"
      textAnchor="middle"
      fill="#0F172A"
      fontSize="13"
      fontWeight="900"
      letterSpacing="1.5"
      fontFamily="'Plus Jakarta Sans', sans-serif"
    >
      GLOBAL CHAT
    </text>
    <text
      x="100"
      y="176"
      textAnchor="middle"
      fill="#0284C7"
      fontSize="11"
      fontWeight="800"
      letterSpacing="2"
      fontFamily="'Plus Jakarta Sans', sans-serif"
    >
      APP
    </text>
  </svg>
);

export const GlobalChatGOrbitLogo: React.FC<{ className?: string; size?: number }> = ({
  className = "w-10 h-10",
  size = 40
}) => (
  <svg
    viewBox="0 0 200 200"
    width={size}
    height={size}
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="gGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0E2F56" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
      <linearGradient id="orbitGrad" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#0369A1" />
        <stop offset="100%" stopColor="#06B6D4" />
      </linearGradient>
    </defs>

    {/* Stylized 'G' shape */}
    <path
      d="M102 44 C68 44 46 70 46 104 C46 138 70 162 106 162 C132 162 150 148 156 126 L108 126 L108 102 L180 102 C181 108 182 115 182 122 C182 164 148 190 102 190 C46 190 18 150 18 104 C18 56 50 16 104 16 C134 16 158 28 174 46 L150 64 C138 50 122 44 102 44 Z"
      fill="url(#gGradient)"
    />

    {/* Orbital planetary ring cutting across */}
    <ellipse
      cx="100"
      cy="106"
      rx="88"
      ry="36"
      stroke="url(#orbitGrad)"
      strokeWidth="9"
      strokeLinecap="round"
      transform="rotate(-24 100 106)"
    />
  </svg>
);

export const ChatFlareMedalLogo: React.FC<{ className?: string; size?: number }> = ({
  className = "w-10 h-10",
  size = 40
}) => (
  <svg
    viewBox="0 0 200 200"
    width={size}
    height={size}
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <radialGradient id="metalBevel" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#475569" />
        <stop offset="50%" stopColor="#1E293B" />
        <stop offset="100%" stopColor="#0F172A" />
      </radialGradient>
      <radialGradient id="globeSphere" cx="40%" cy="40%" r="60%">
        <stop offset="0%" stopColor="#1E3A8A" />
        <stop offset="100%" stopColor="#020617" />
      </radialGradient>
    </defs>

    {/* Outer Metal Coin Ring */}
    <circle cx="100" cy="100" r="96" fill="url(#metalBevel)" stroke="#94A3B8" strokeWidth="5" />
    <circle cx="100" cy="100" r="88" stroke="#64748B" strokeWidth="2" strokeDasharray="3 3" />
    <circle cx="100" cy="100" r="70" fill="url(#globeSphere)" stroke="#475569" strokeWidth="3" />

    {/* Circular text path guide: IRFAN GLOBALCHAT on top */}
    <path id="topCurve" d="M 32 100 A 68 68 0 0 1 168 100" fill="none" />
    <text fill="#E2E8F0" fontSize="12" fontWeight="900" letterSpacing="3.5" fontFamily="'Orbitron', sans-serif">
      <textPath href="#topCurve" startOffset="50%" textAnchor="middle">
        IRFAN GLOBALCHAT
      </textPath>
    </text>

    {/* Bottom text path: CONNECTING THE WORLD */}
    <path id="bottomCurve" d="M 166 105 A 68 68 0 0 1 34 105" fill="none" />
    <text fill="#94A3B8" fontSize="8" fontWeight="800" letterSpacing="2" fontFamily="'Plus Jakarta Sans', sans-serif">
      <textPath href="#bottomCurve" startOffset="50%" textAnchor="middle">
        ★ CONNECTING THE WORLD ★
      </textPath>
    </text>

    {/* Inner Globe network orbits */}
    <ellipse cx="100" cy="100" rx="55" ry="24" stroke="#38BDF8" strokeWidth="1.5" opacity="0.6" transform="rotate(-28 100 100)" />
    <ellipse cx="100" cy="100" rx="55" ry="24" stroke="#38BDF8" strokeWidth="1.5" opacity="0.4" transform="rotate(32 100 100)" />
    
    {/* Network node dots on orbits */}
    <circle cx="68" cy="80" r="3" fill="#67E8F9" />
    <circle cx="135" cy="74" r="3" fill="#67E8F9" />
    <circle cx="148" cy="122" r="3" fill="#67E8F9" />
    <circle cx="62" cy="120" r="3" fill="#67E8F9" />

    {/* Overlapping Dual Speech Bubbles in the center */}
    <path
      d="M72 82 C72 68, 92 68, 98 80 C104 92, 94 106, 82 106 L74 116 L76 104 C70 100, 72 90, 72 82 Z"
      fill="#F1F5F9"
      stroke="#0F172A"
      strokeWidth="3.5"
    />
    <path
      d="M100 92 C100 78, 120 78, 126 90 C132 102, 122 116, 110 116 L102 126 L104 114 C98 110, 100 100, 100 92 Z"
      fill="#FFFFFF"
      stroke="#0F172A"
      strokeWidth="3.5"
    />
  </svg>
);

/**
 * Professional Flagship App Brand Mark
 * Combines stylized aerodynamic 'G' + 3D orbital planetary communications sphere + speech bubble node + neural spark
 */
export const GlobalChatAppBrandMark: React.FC<{
  className?: string;
  size?: number;
  glow?: boolean;
}> = ({ className = 'w-10 h-10', size = 40, glow = true }) => (
  <svg
    viewBox="0 0 100 100"
    width={size}
    height={size}
    className={`${className} transition-transform duration-300 hover:scale-105`}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      {/* Outer Vessel Radial Gradient */}
      <radialGradient id="vesselGrad" cx="30%" cy="25%" r="75%">
        <stop offset="0%" stopColor="#1E293B" />
        <stop offset="60%" stopColor="#0B0F17" />
        <stop offset="100%" stopColor="#020408" />
      </radialGradient>

      {/* Aerodynamic 'G' & Globe Gradient */}
      <linearGradient id="primaryGlyphGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#38BDF8" />
        <stop offset="50%" stopColor="#0284C7" />
        <stop offset="100%" stopColor="#0369A1" />
      </linearGradient>

      {/* Dynamic Celestial Orbit Gradient */}
      <linearGradient id="celestialOrbitGrad" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.2" />
        <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#A5F3FC" />
      </linearGradient>

      {/* Inner Globe Ambient Radial */}
      <radialGradient id="globeCore" cx="45%" cy="40%" r="55%">
        <stop offset="0%" stopColor="#0284C7" stopOpacity="0.8" />
        <stop offset="65%" stopColor="#0369A1" stopOpacity="0.4" />
        <stop offset="100%" stopColor="#020617" stopOpacity="0.9" />
      </radialGradient>

      {/* Glow Filter */}
      {glow && (
        <filter id="coreGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      )}
    </defs>

    {/* Base Premium Squircle Vessel */}
    <rect
      x="3"
      y="3"
      width="94"
      height="94"
      rx="24"
      fill="url(#vesselGrad)"
      stroke="url(#celestialOrbitGrad)"
      strokeWidth="1.75"
      strokeOpacity="0.75"
    />

    {/* Subtle Inner Highlight Ring */}
    <rect
      x="6.5"
      y="6.5"
      width="87"
      height="87"
      rx="20.5"
      stroke="#FFFFFF"
      strokeWidth="0.75"
      strokeOpacity="0.08"
    />

    {/* Central Holographic Globe Core */}
    <g transform="translate(50, 50)">
      {/* Globe Sphere */}
      <circle cx="0" cy="0" r="23" fill="url(#globeCore)" stroke="#0284C7" strokeWidth="1.2" strokeOpacity="0.7" />

      {/* Meridians & Latitudes */}
      <ellipse cx="0" cy="0" rx="11" ry="23" stroke="#38BDF8" strokeWidth="0.9" strokeOpacity="0.65" />
      <line x1="-23" y1="0" x2="23" y2="0" stroke="#38BDF8" strokeWidth="0.9" strokeOpacity="0.6" />
      <ellipse cx="0" cy="-8" rx="19.5" ry="7" stroke="#38BDF8" strokeWidth="0.75" strokeOpacity="0.45" />
      <ellipse cx="0" cy="8" rx="19.5" ry="7" stroke="#38BDF8" strokeWidth="0.75" strokeOpacity="0.45" />
    </g>

    {/* Iconic 'G' Monogram + Interconnected Speech Bubble Shell */}
    <path
      d="M50 20 C66.5 20 78 31 78 47.5 C78 52 76.5 56.5 73.5 60 L78 69 L67.5 65.5 C62.5 69 56.5 71 50 71 C33.5 71 21 58.5 21 42 C21 25.5 33.5 20 50 20 Z"
      fill="none"
      stroke="url(#primaryGlyphGrad)"
      strokeWidth="4.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      filter={glow ? "url(#coreGlow)" : undefined}
    />

    {/* Modern Horizontal 'G' Inner Crossbar & Real-time Indicator */}
    <path
      d="M50 47.5 L73 47.5"
      stroke="#F8FAFC"
      strokeWidth="3.5"
      strokeLinecap="round"
    />

    {/* Dynamic 3D Celestial Orbit Ring */}
    <ellipse
      cx="50"
      cy="51"
      rx="38"
      ry="14"
      stroke="url(#celestialOrbitGrad)"
      strokeWidth="2.5"
      strokeLinecap="round"
      transform="rotate(-28 50 51)"
    />

    {/* Active Satellite / Beacon Node on Orbit */}
    <circle cx="78" cy="36" r="3.2" fill="#38BDF8" />
    <circle cx="78" cy="36" r="1.5" fill="#FFFFFF" />
    <circle cx="78" cy="36" r="5" stroke="#38BDF8" strokeWidth="1" strokeOpacity="0.6" />

    {/* Glowing Central AI / Encryption Spark */}
    <path
      d="M50 42 L51.2 46.2 L55.5 47.5 L51.2 48.8 L50 53 L48.8 48.8 L44.5 47.5 L48.8 46.2 Z"
      fill="#FFFFFF"
    />
  </svg>
);

export const IrfanGlobalChatMedalLogo = ChatFlareMedalLogo;


