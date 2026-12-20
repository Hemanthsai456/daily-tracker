import { useEffect } from 'react';
import { Crown, Flame, Shield, Sparkles, Swords, Zap } from 'lucide-react';

const RANK_THEMES = {
  'F-Rank': {
    letter: 'F',
    primary: '#cbd5e1',
    secondary: '#64748b',
    glow: 'rgba(148, 163, 184, 0.45)',
    bg: 'radial-gradient(circle at center, rgba(148,163,184,0.22) 0%, rgba(15,23,42,0.94) 50%, rgba(5,8,14,0.98) 100%)',
    textGrad: 'from-white via-slate-200 to-slate-400',
    ringColor: 'border-slate-300/75',
    pill: 'border-slate-400/50 bg-slate-500/20 text-slate-200',
    tagline: 'Back from the shadows. The climb resumes.',
    duration: 4800,
    shake: false,
    rayCount: 8,
    sparkleCount: 16,
    rings: 2,
    Icon: Shield,
  },
  'E-Rank': {
    letter: 'E',
    primary: '#38bdf8',
    secondary: '#0284c7',
    glow: 'rgba(56, 189, 248, 0.55)',
    bg: 'radial-gradient(circle at center, rgba(56,189,248,0.25) 0%, rgba(12,26,48,0.94) 48%, rgba(4,9,18,0.98) 100%)',
    textGrad: 'from-white via-sky-200 to-sky-400',
    ringColor: 'border-sky-300/80',
    pill: 'border-sky-400/50 bg-sky-500/20 text-sky-200',
    tagline: 'Awakening complete. Your first gate just shattered.',
    duration: 5200,
    shake: false,
    rayCount: 10,
    sparkleCount: 20,
    rings: 2,
    Icon: Sparkles,
  },
  'D-Rank': {
    letter: 'D',
    primary: '#34d399',
    secondary: '#059669',
    glow: 'rgba(52, 211, 153, 0.55)',
    bg: 'radial-gradient(circle at center, rgba(52,211,153,0.24) 0%, rgba(6,32,28,0.94) 48%, rgba(4,12,12,0.98) 100%)',
    textGrad: 'from-white via-emerald-200 to-teal-400',
    ringColor: 'border-emerald-300/80',
    pill: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
    tagline: 'Steady discipline forged into real power.',
    duration: 5400,
    shake: false,
    rayCount: 12,
    sparkleCount: 22,
    rings: 2,
    Icon: Zap,
  },
  'C-Rank': {
    letter: 'C',
    primary: '#fbbf24',
    secondary: '#d97706',
    glow: 'rgba(251, 191, 36, 0.65)',
    bg: 'radial-gradient(circle at center, rgba(251,191,36,0.28) 0%, rgba(36,24,8,0.94) 48%, rgba(12,8,4,0.98) 100%)',
    textGrad: 'from-white via-amber-200 to-yellow-400',
    ringColor: 'border-amber-300/85',
    pill: 'border-amber-400/55 bg-amber-500/20 text-amber-200',
    tagline: 'Limit broken! Golden ki surge unlocked.',
    duration: 5600,
    shake: true,
    rayCount: 14,
    sparkleCount: 26,
    rings: 3,
    Icon: Swords,
  },
  'B-Rank': {
    letter: 'B',
    primary: '#fb923c',
    secondary: '#ea580c',
    glow: 'rgba(251, 146, 60, 0.68)',
    bg: 'radial-gradient(circle at center, rgba(251,146,60,0.3) 0%, rgba(42,16,8,0.94) 48%, rgba(14,6,4,0.98) 100%)',
    textGrad: 'from-white via-orange-200 to-amber-500',
    ringColor: 'border-orange-300/85',
    pill: 'border-orange-400/55 bg-orange-500/20 text-orange-200',
    tagline: 'Blazing ascent! Your momentum is unstoppable.',
    duration: 5800,
    shake: true,
    rayCount: 16,
    sparkleCount: 28,
    rings: 3,
    Icon: Flame,
  },
  'A-Rank': {
    letter: 'A',
    primary: '#fb7185',
    secondary: '#e11d48',
    glow: 'rgba(251, 113, 133, 0.7)',
    bg: 'radial-gradient(circle at center, rgba(251,113,133,0.3) 0%, rgba(44,10,24,0.94) 48%, rgba(14,4,10,0.98) 100%)',
    textGrad: 'from-white via-rose-200 to-pink-400',
    ringColor: 'border-rose-300/90',
    pill: 'border-rose-400/60 bg-rose-500/20 text-rose-200',
    tagline: 'Elite threshold crossed. The system recognizes you.',
    duration: 6000,
    shake: true,
    rayCount: 18,
    sparkleCount: 30,
    rings: 3,
    Icon: Zap,
  },
  'S-Rank': {
    letter: 'S',
    primary: '#22d3ee',
    secondary: '#a855f7',
    glow: 'rgba(34, 211, 238, 0.78)',
    bg: 'radial-gradient(circle at center, rgba(34,211,238,0.28) 0%, rgba(46,16,101,0.9) 46%, rgba(4,4,12,0.99) 100%)',
    textGrad: 'from-white via-cyan-200 to-fuchsia-400',
    ringColor: 'border-cyan-300/95',
    pill: 'border-cyan-300/65 bg-cyan-500/20 text-cyan-100',
    tagline: 'ARISE. Supreme Monarch rank achieved.',
    duration: 6600,
    shake: true,
    rayCount: 22,
    sparkleCount: 34,
    rings: 3,
    Icon: Crown,
  },
};

export default function RankUpOverlay({ event, onClose }) {
  const theme = (event && RANK_THEMES[event.newRank]) || RANK_THEMES['E-Rank'];
  const Icon = theme.Icon;

  useEffect(() => {
    if (!event) return;
    const timer = setTimeout(() => {
      onClose?.();
    }, theme.duration);
    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [event, onClose, theme.duration]);

  if (!event) return null;

  const rays = Array.from({ length: theme.rayCount }, (_, i) => ({
    left: `${Math.round((i / theme.rayCount) * 96 + 2)}%`,
    width: i % 3 === 0 ? '4px' : '2px',
    dur: `${0.85 + (i % 4) * 0.2}s`,
    delay: `${(i % 5) * 0.08}s`,
    color: i % 2 === 0 ? theme.primary : theme.secondary,
  }));

  const sparkles = Array.from({ length: theme.sparkleCount }, (_, i) => {
    const angle = (i / theme.sparkleCount) * Math.PI * 2;
    const dist = 160 + (i % 4) * 75;
    return {
      id: i,
      tx: `${Math.round(Math.cos(angle) * dist)}px`,
      ty: `${Math.round(Math.sin(angle) * dist)}px`,
      delay: `${0.4 + (i % 6) * 0.055}s`,
      size: i % 3 === 0 ? 22 : i % 2 === 0 ? 15 : 10,
      color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? theme.primary : theme.secondary,
    };
  });

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-live="assertive"
      aria-label={`Rank up from ${event.oldRank} to ${event.newRank}`}
      style={{
        background: theme.bg,
        '--rnkup-dur': `${theme.duration}ms`,
      }}
      className="rnkup-backdrop fixed inset-0 z-[110] flex cursor-pointer items-center justify-center overflow-hidden backdrop-blur-md"
    >
      {/* Vertical energy pillar behind crest */}
      <div
        style={{
          background: `linear-gradient(to right, transparent, ${theme.primary}, #ffffff, ${theme.secondary}, transparent)`,
          filter: 'blur(18px)',
        }}
        className="rnkup-pillar pointer-events-none fixed inset-y-0 left-1/2 w-56 -translate-x-1/2"
      />

      {/* Horizontal diagonal slash beam */}
      <div
        style={{
          background: `linear-gradient(to right, transparent, ${theme.primary}, #ffffff, transparent)`,
          boxShadow: `0 0 36px ${theme.primary}`,
        }}
        className="rnkup-slash pointer-events-none fixed left-0 right-0 top-1/2 h-2 -translate-y-1/2"
      />

      {/* Rising aura rays */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {rays.map((ray, idx) => (
          <span
            key={idx}
            style={{
              left: ray.left,
              width: ray.width,
              height: '46vh',
              background: `linear-gradient(to top, transparent, ${ray.color}, transparent)`,
              '--dur': ray.dur,
              '--delay': ray.delay,
              opacity: 0.75,
            }}
            className="lvlup-ray absolute bottom-0 rounded-full blur-[0.6px]"
          />
        ))}
      </div>

      {/* Main cinematic stage */}
      <div className={`relative flex flex-col items-center justify-center ${theme.shake ? 'rnkup-shake' : ''}`}>
        {/* Expanding triple shockwaves */}
        <div
          className={`rnkup-ring-1 pointer-events-none absolute h-48 w-48 rounded-full ${theme.ringColor}`}
          style={{ boxShadow: `0 0 60px ${theme.glow}` }}
        />
        {theme.rings >= 2 && (
          <div
            className={`rnkup-ring-2 pointer-events-none absolute h-48 w-48 rounded-full ${theme.ringColor}`}
            style={{ boxShadow: `0 0 48px ${theme.glow}` }}
          />
        )}
        {theme.rings >= 3 && (
          <div
            className="rnkup-ring-3 pointer-events-none absolute h-48 w-48 rounded-full border-white/80"
            style={{ boxShadow: `0 0 56px ${theme.glow}` }}
          />
        )}

        {/* Rotating geometric sigil behind the rank crest */}
        <svg
          viewBox="0 0 320 320"
          className="rnkup-magic-ring pointer-events-none absolute h-[340px] w-[340px] opacity-35 sm:h-[420px] sm:w-[420px]"
        >
          <circle cx="160" cy="160" r="145" fill="none" stroke={theme.primary} strokeWidth="1.5" strokeDasharray="12 8" />
          <circle cx="160" cy="160" r="122" fill="none" stroke={theme.secondary} strokeWidth="1" />
          <polygon points="160,22 280,230 40,230" fill="none" stroke={theme.primary} strokeWidth="1.2" opacity="0.7" />
        </svg>
        <svg
          viewBox="0 0 320 320"
          className="rnkup-magic-ring-rev pointer-events-none absolute h-[290px] w-[290px] opacity-30 sm:h-[360px] sm:w-[360px]"
        >
          <polygon points="160,298 280,90 40,90" fill="none" stroke={theme.secondary} strokeWidth="1.2" opacity="0.8" />
          <circle cx="160" cy="160" r="95" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeDasharray="4 6" />
        </svg>

        {/* Sparkle burst */}
        <div className="pointer-events-none absolute flex items-center justify-center">
          {sparkles.map((sp) => (
            <svg
              key={sp.id}
              viewBox="0 0 24 24"
              width={sp.size}
              height={sp.size}
              style={{
                '--tx': sp.tx,
                '--ty': sp.ty,
                '--delay': sp.delay,
                fill: sp.color,
                filter: `drop-shadow(0 0 8px ${sp.color})`,
              }}
              className="lvlup-sparkle absolute"
            >
              <path d="M12 0 L14.8 9.2 L24 12 L14.8 14.8 L12 24 L9.2 14.8 L0 12 L9.2 9.2 Z" />
            </svg>
          ))}
        </div>

        {/* Old rank briefly shattering */}
        <div className="rnkup-old-badge pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-xl border border-slate-500/40 bg-slate-900/90 px-4 py-1.5 font-anime text-sm font-bold tracking-widest text-slate-400">
          {event.oldRank}
        </div>

        {/* Center Rank-Up Crest Reveal */}
        <div className="rnkup-crest pointer-events-auto relative z-10 flex flex-col items-center px-6 text-center">
          <div className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-4 py-1 text-[11px] font-bold uppercase tracking-[0.26em] ${theme.pill}`}>
            <Icon className="h-3.5 w-3.5" />
            <span>Rank Ascended</span>
          </div>

          <div
            style={{
              borderColor: theme.primary,
              boxShadow: `0 0 60px ${theme.glow}, inset 0 0 32px ${theme.glow}`,
            }}
            className="mb-3 flex h-24 w-24 items-center justify-center rounded-3xl border-2 bg-[#0a0f1c]/85 sm:h-28 sm:w-28"
          >
            <span
              className={`bg-gradient-to-b ${theme.textGrad} bg-clip-text font-anime text-6xl font-black text-transparent sm:text-7xl`}
            >
              {theme.letter}
            </span>
          </div>

          <h2
            className={`bg-gradient-to-b ${theme.textGrad} bg-clip-text font-anime text-4xl font-black tracking-[0.14em] text-transparent sm:text-6xl`}
            style={{ filter: `drop-shadow(0 0 26px ${theme.glow})` }}
          >
            {event.newRank.toUpperCase()}
          </h2>

          <div className="mt-1 font-anime text-sm font-bold uppercase tracking-[0.25em] text-white/90 sm:text-base">
            {event.newTitle}
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/15 bg-black/50 px-5 py-2 text-xs font-semibold text-slate-200">
            <span className="text-slate-400">{event.oldRank}</span>
            <span style={{ color: theme.primary }} className="font-anime font-bold">
              →
            </span>
            <span className="font-bold text-white">{event.newRank}</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono-num" style={{ color: theme.primary }}>
              LV. {event.newLevel}
            </span>
          </div>

          <p className="mt-4 max-w-sm text-xs font-medium text-slate-200/90 sm:text-sm">
            {theme.tagline}
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose?.();
            }}
            style={{
              borderColor: theme.primary,
              color: theme.primary,
            }}
            className="mt-5 rounded-xl border bg-black/45 px-6 py-2 font-anime text-xs font-bold uppercase tracking-widest transition hover:bg-white/10"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
