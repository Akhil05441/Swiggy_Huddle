import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

export const springTransition = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 30,
};

export function SectionPill({
  children,
  color = 'bg-white',
  dark = false,
}: {
  children: ReactNode;
  color?: string;
  dark?: boolean;
}) {
  return (
    <span
      className={`brutal-pill ${color} ${dark ? 'border-[#C8F560] text-[#121212]' : 'text-[#121212]'}`}
    >
      {children}
    </span>
  );
}

export function NumberBadge({
  num,
  bg = 'bg-[#FFD447]',
}: {
  num: number | string;
  bg?: string;
}) {
  return (
    <span
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#121212] ${bg} font-display text-xs text-[#121212]`}
    >
      {num}
    </span>
  );
}

export function BrutalHeader({
  dark = false,
  mode,
  onToggleMode,
  onGoHome,
}: {
  dark?: boolean;
  mode: 'live' | 'demo';
  onToggleMode: () => void;
  onGoHome?: () => void;
}) {
  return (
    <header
      className={`flex items-center justify-between gap-2 border-b-2 px-3 py-2.5 ${
        dark ? 'border-[#C8F560]/30 bg-[#121212] text-white' : 'border-[#121212] bg-[#F3ECE0] text-[#121212]'
      }`}
    >
      <button
        type="button"
        onClick={onGoHome}
        className="flex min-h-[36px] shrink-0 items-center gap-1.5 text-left focus:outline-none"
        title="Return to Huddle Home"
      >
        <span className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[#121212] bg-[#FC8019]" />
        <span className="font-display text-[15px] tracking-tight whitespace-nowrap">
          Swiggy Huddle
        </span>
      </button>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleMode}
          className={`whitespace-nowrap rounded-full border-2 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.11em] transition-transform active:translate-y-0.5 ${
            mode === 'live'
              ? 'border-[#121212] bg-[#FFD447] text-[#121212]'
              : dark
                ? 'border-[#C8F560] bg-[#1E1E1E] text-[#C8F560]'
                : 'border-[#121212] bg-[#C8F560] text-[#121212]'
          }`}
          title="Toggle Live Swiggy MCP vs Demo Seeded Data"
        >
          {mode === 'live' ? '● LIVE MCP' : '● DEMO'}
        </button>
        <span
          className={`whitespace-nowrap rounded-md px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] ${
            dark ? 'bg-[#C8F560] text-[#121212]' : 'bg-[#121212] text-white'
          }`}
        >
          TEAM SWIGGERS
        </span>
      </div>
    </header>
  );
}

export function BrutalFooterTag({
  slideNumber,
  label,
  dark = false,
}: {
  slideNumber: string;
  label: string;
  dark?: boolean;
}) {
  return (
    <footer
      className={`mt-auto flex items-center justify-between border-t-2 px-4 py-2.5 text-[10px] font-extrabold uppercase tracking-[0.15em] ${
        dark
          ? 'border-[#C8F560]/30 bg-[#121212] text-[#C8F560]'
          : 'border-[#121212] bg-white text-[#121212]'
      }`}
    >
      <span>
        {slideNumber} / {label}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-2 w-2 rounded-full bg-[#FC8019]" />
        FOOD FOR THOUGHT 2.0
      </span>
    </footer>
  );
}

export function StaggerCard({
  children,
  index = 0,
  className = '',
}: {
  children: ReactNode;
  index?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...springTransition, delay: Math.min(index * 0.045, 0.25) }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
