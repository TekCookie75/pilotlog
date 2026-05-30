// src/components/layout/TabBar.jsx
// iOS-style tab navigation. Fixed to the bottom on mobile; on desktop (>=1024px) it
// becomes a vertical instrument left-rail (Section 8.2). Active item carries the amber
// signature accent + a lamp dot and a sliding indicator bar (left rail) / top bar (mobile).
import { LayoutDashboard, BookOpen, Plane, Settings } from 'lucide-react';

export const TABS = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'log',      label: 'Log',      Icon: BookOpen },
  { id: 'aircraft', label: 'Aircraft', Icon: Plane },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export default function TabBar({ active, onChange }) {
  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 inset-x-0 z-20 flex border-t border-bezel
                 bg-[#0B131C]/95 backdrop-blur pb-[env(safe-area-inset-bottom)]
                 lg:static lg:z-auto lg:flex-col lg:w-56 lg:h-screen lg:shrink-0
                 lg:border-t-0 lg:border-r lg:border-bezel lg:bg-[#0B131C] lg:backdrop-blur-none lg:pb-0"
    >
      {/* Brand — only visible in the desktop sidebar; tail-number styled wordmark. */}
      <div className="hidden lg:flex items-center gap-2.5 px-5 py-5 border-b border-bezel">
        <span className="text-accent-amber text-xl" aria-hidden="true">✈</span>
        <span className="font-display font-bold tracking-[0.18em] text-[#E8EDF2] text-sm uppercase">
          Pilot<span className="text-accent-amber">Log</span>
        </span>
      </div>

      {TABS.map(({ id, label, Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-current={isActive ? 'page' : undefined}
            aria-label={label}
            className={`group relative flex-1 lg:flex-none flex flex-col lg:flex-row items-center
                        lg:gap-3 gap-1 py-2.5 lg:px-5 lg:py-3 transition-colors
                        ${isActive
                          ? 'text-accent-amber lg:bg-[#11202D]'
                          : 'text-[#8A9BB0] hover:text-[#E8EDF2]'}`}
          >
            {/* Active indicator: top bar on mobile, left bar on the desktop rail. */}
            <span
              aria-hidden="true"
              className={`absolute transition-all duration-200
                          top-0 left-1/2 -translate-x-1/2 h-0.5 rounded-full
                          lg:top-1/2 lg:left-0 lg:-translate-x-0 lg:-translate-y-1/2 lg:h-7 lg:w-0.5
                          ${isActive
                            ? 'w-8 lg:w-0.5 bg-accent-amber shadow-lamp-amber'
                            : 'w-0 lg:h-0 bg-transparent'}`}
            />
            <Icon size={20} aria-hidden="true" className={isActive ? 'drop-shadow-[0_0_6px_rgba(255,176,0,0.5)]' : ''} />
            <span className={`text-[11px] lg:text-sm font-medium tracking-wide
                              ${isActive ? 'font-display' : ''}`}>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
