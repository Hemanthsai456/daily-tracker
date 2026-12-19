import { useEffect } from 'react';
import { Sparkles, Zap } from 'lucide-react';

const RAYS = [
  { left: '6%', width: '2px', dur: '1.1s', delay: '0s', color: 'rgba(251, 191, 36, 0.65)' },
  { left: '14%', width: '3px', dur: '1.35s', delay: '0.18s', color: 'rgba(56, 189, 248, 0.6)' },
  { left: '23%', width: '2px', dur: '0.95s', delay: '0.08s', color: 'rgba(253, 224, 71, 0.7)' },
  { left: '34%', width: '3px', dur: '1.25s', delay: '0.28s', color: 'rgba(56, 189, 248, 0.5)' },
  { left: '46%', width: '2px', dur: '1.05s', delay: '0.05s', color: 'rgba(251, 191, 36, 0.75)' },
  { left: '57%', width: '3px', dur: '1.3s', delay: '0.22s', color: 'rgba(253, 224, 71, 0.65)' },
  { left: '68%', width: '2px', dur: '1.0s', delay: '0.12s', color: 'rgba(56, 189, 248, 0.65)' },
  { left: '79%', width: '3px', dur: '1.2s', delay: '0.32s', color: 'rgba(251, 191, 36, 0.7)' },
  { left: '89%', width: '2px', dur: '1.15s', delay: '0.15s', color: 'rgba(167, 243, 208, 0.55)' },
  { left: '95%', width: '2px', dur: '0.9s', delay: '0.02s', color: 'rgba(253, 224, 71, 0.6)' },
];

const SPARKLES = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const dist = 130 + (i % 3) * 65;
  return {
    id: i,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist)}px`,
    delay: `${(i % 6) * 0.045}s`,
    size: i % 3 === 0 ? 18 : i % 2 === 0 ? 13 : 9,
    color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#38bdf8' : '#fef3c7',
  };
});

export default function LevelUpOverlay({ event, onClose }) {
  useEffect(() => {
    if (!event) return;
    const timer = setTimeout(() => {
      onClose?.();
    }, 3800);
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
  }, [event, onClose]);

  if (!event) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-live="assertive"
      aria-label={`Level up to level ${event.newLevel}`}
      className="lvlup-backdrop fixed inset-0 z-[100] flex cursor-pointer items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.22)_0%,rgba(14,26,48,0.92)_48%,rgba(6,10,18,0.96)_100%)] backdrop-blur-sm"
    >
      {/* Initial golden impact flash */}
      <div className="lvlup-flash pointer-events-none fixed inset-0 bg-gradient-to-t from-amber-300/60 via-sky-200/30 to-transparent" />

      {/* Dragon Ball style rising ki speed rays */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {RAYS.map((ray, idx) => (
          <span
            key={idx}
            style={{
              left: ray.left,
              width: ray.width,
              height: '38vh',
              background: `linear-gradient(to top, transparent, ${ray.color}, transparent)`,
              '--dur': ray.dur,
              '--delay': ray.delay,
            }}
            className="lvlup-ray absolute bottom-0 rounded-full blur-[0.5px]"
          />
        ))}
      </div>

      {/* Expanding double shockwave rings */}
      <div className="pointer-events-none relative flex items-center justify-center">
        <div className="lvlup-ring absolute h-44 w-44 rounded-full border-amber-300/80 shadow-[0_0_50px_rgba(251,191,36,0.5)]" />
        <div className="lvlup-ring-delay absolute h-44 w-44 rounded-full border-sky-300/70 shadow-[0_0_40px_rgba(56,189,248,0.45)]" />

        {/* Pulsing golden-sky aura halo */}
        <div className="lvlup-aura absolute h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.35)_0%,rgba(56,189,248,0.18)_45%,transparent_72%)] blur-xl" />

        {/* Pokemon-inspired twinkling stardust burst */}
        {SPARKLES.map((sp) => (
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
              filter: `drop-shadow(0 0 6px ${sp.color})`,
            }}
            className="lvlup-sparkle absolute"
          >
            <path d="M12 0 L14.8 9.2 L24 12 L14.8 14.8 L12 24 L9.2 14.8 L0 12 L9.2 9.2 Z" />
          </svg>
        ))}

        {/* Center banner */}
        <div className="pointer-events-auto relative z-10 flex flex-col items-center px-6 text-center">
          <div className="lvlup-slam mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-amber-400/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.35)]">
            <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
            <span>{event.rank} · {event.title}</span>
          </div>

          <h2 className="lvlup-slam bg-gradient-to-b from-white via-amber-200 to-amber-400 bg-clip-text font-anime text-5xl font-black tracking-[0.12em] text-transparent drop-shadow-[0_0_32px_rgba(251,191,36,0.65)] sm:text-7xl">
            LEVEL UP!
          </h2>

          <div className="lvlup-num-pop mt-5 flex items-center gap-4 rounded-2xl border border-amber-300/35 bg-[#0d1424]/80 px-6 py-3 shadow-[0_0_40px_rgba(56,189,248,0.22)]">
            <span className="font-mono-num text-xl font-semibold text-slate-400 sm:text-2xl">
              LV. {event.oldLevel}
            </span>
            <span className="font-anime text-lg font-bold text-amber-300">→</span>
            <span className="font-mono-num text-3xl font-extrabold text-amber-300 drop-shadow-[0_0_16px_rgba(251,191,36,0.7)] sm:text-4xl">
              LV. {event.newLevel}
            </span>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-xs font-medium text-sky-100/90 sm:text-sm">
            <Sparkles className="h-4 w-4 text-sky-300" />
            <span>Your consistency just broke through — keep the aura rising!</span>
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose?.();
            }}
            className="mt-5 rounded-xl border border-amber-300/40 bg-amber-400/20 px-5 py-1.5 font-anime text-xs font-bold uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/30"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
