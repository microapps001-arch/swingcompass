import React from 'react';

interface GolfBallSpinnerProps {
  size?: number;
}

export const GolfBallSpinner: React.FC<GolfBallSpinnerProps> = ({ size = 84 }) => {
  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ width: size, height: size }}
      role="status"
      aria-label="Analyzing golf swing"
    >
      {/* Ambient Neon-Lime Pulse Glow */}
      <div
        className="absolute inset-1 rounded-full animate-pulse pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(163,230,53,0.26) 0%, rgba(16,185,129,0.06) 65%, transparent 100%)',
        }}
      />

      {/* Outer Rotating Telemetry Orbit Ring */}
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full animate-spin"
        style={{ animationDuration: '2.2s' }}
        fill="none"
      >
        <circle
          cx="50"
          cy="50"
          r="46"
          stroke="#2A3A32"
          strokeWidth="2"
        />
        <path
          d="M 50 4 A 46 46 0 0 1 96 50"
          stroke="#A3E635"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M 50 96 A 46 46 0 0 1 12 76"
          stroke="#10B981"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Orbiting Ball Flight Tracer Dot */}
        <circle cx="96" cy="50" r="3.2" fill="#A3E635" />
      </svg>

      {/* Inner Counter-Rotating Dashed Radar Ring */}
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 w-full h-full animate-spin"
        style={{ animationDuration: '4.5s', animationDirection: 'reverse' }}
        fill="none"
      >
        <circle
          cx="50"
          cy="50"
          r="38"
          stroke="#10B981"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />
      </svg>

      {/* 3D Spinning Dimpled Golf Ball */}
      <svg
        viewBox="0 0 64 64"
        style={{ width: size * 0.56, height: size * 0.56 }}
        className="relative z-10 drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
      >
        <defs>
          <radialGradient id="golfBallShade" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#EEF2F0" />
            <stop offset="85%" stopColor="#C4D0C9" />
            <stop offset="100%" stopColor="#8A9B91" />
          </radialGradient>
          <clipPath id="golfBallClip">
            <circle cx="32" cy="32" r="26" />
          </clipPath>
        </defs>

        {/* Base Sphere */}
        <circle cx="32" cy="32" r="26" fill="url(#golfBallShade)" />

        {/* Spinning Dimple Pattern inside Sphere Clip */}
        <g clipPath="url(#golfBallClip)">
          <g className="origin-center animate-spin" style={{ animationDuration: '1.35s' }}>
            {/* Ring 1 Dimples */}
            <circle cx="32" cy="14" r="2.3" fill="#9AA9A0" fillOpacity="0.55" />
            <circle cx="45" cy="19" r="2.2" fill="#9AA9A0" fillOpacity="0.55" />
            <circle cx="50" cy="32" r="2.3" fill="#9AA9A0" fillOpacity="0.55" />
            <circle cx="45" cy="45" r="2.2" fill="#9AA9A0" fillOpacity="0.55" />
            <circle cx="32" cy="50" r="2.3" fill="#9AA9A0" fillOpacity="0.55" />
            <circle cx="19" cy="45" r="2.2" fill="#9AA9A0" fillOpacity="0.55" />
            <circle cx="14" cy="32" r="2.3" fill="#9AA9A0" fillOpacity="0.55" />
            <circle cx="19" cy="19" r="2.2" fill="#9AA9A0" fillOpacity="0.55" />

            {/* Ring 2 Inner Dimples */}
            <circle cx="32" cy="23" r="2.1" fill="#9AA9A0" fillOpacity="0.5" />
            <circle cx="40" cy="27" r="2.1" fill="#9AA9A0" fillOpacity="0.5" />
            <circle cx="40" cy="37" r="2.1" fill="#9AA9A0" fillOpacity="0.5" />
            <circle cx="32" cy="41" r="2.1" fill="#9AA9A0" fillOpacity="0.5" />
            <circle cx="24" cy="37" r="2.1" fill="#9AA9A0" fillOpacity="0.5" />
            <circle cx="24" cy="27" r="2.1" fill="#9AA9A0" fillOpacity="0.5" />
            <circle cx="32" cy="32" r="2.0" fill="#9AA9A0" fillOpacity="0.48" />

            {/* Outer Rim Dimples */}
            <circle cx="39" cy="11" r="1.9" fill="#8C9C93" fillOpacity="0.5" />
            <circle cx="53" cy="24" r="1.9" fill="#8C9C93" fillOpacity="0.5" />
            <circle cx="53" cy="40" r="1.9" fill="#8C9C93" fillOpacity="0.5" />
            <circle cx="39" cy="53" r="1.9" fill="#8C9C93" fillOpacity="0.5" />
            <circle cx="25" cy="53" r="1.9" fill="#8C9C93" fillOpacity="0.5" />
            <circle cx="11" cy="40" r="1.9" fill="#8C9C93" fillOpacity="0.5" />
            <circle cx="11" cy="24" r="1.9" fill="#8C9C93" fillOpacity="0.5" />
            <circle cx="25" cy="11" r="1.9" fill="#8C9C93" fillOpacity="0.5" />

            {/* Pro Alignment Stripe */}
            <line
              x1="22"
              y1="32"
              x2="42"
              y2="32"
              stroke="#10B981"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeOpacity="0.8"
            />
          </g>
        </g>

        {/* Top-Left Specular Shine + Subtle Rim */}
        <ellipse
          cx="24"
          cy="21"
          rx="7"
          ry="4"
          transform="rotate(-28 24 21)"
          fill="#FFFFFF"
          fillOpacity="0.65"
        />
        <circle cx="32" cy="32" r="26" fill="none" stroke="#F5F7F6" strokeOpacity="0.4" strokeWidth="1" />
      </svg>
    </div>
  );
};
