// src/components/layout/TabBar.jsx
// iOS-style tab navigation. Fixed to the bottom on mobile; on desktop (>=1024px) it
// becomes a vertical nav on the left (Section 8.2).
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
      className="fixed bottom-0 inset-x-0 z-20 flex border-t border-[#2A3F52]
                 bg-[#0F1923]/95 backdrop-blur
                 lg:static lg:z-auto lg:flex-col lg:w-56 lg:h-screen lg:shrink-0
                 lg:border-t-0 lg:border-r lg:bg-[#0F1923] lg:backdrop-blur-none"
    >
      {/* Brand — only visible in the desktop sidebar */}
      <div className="hidden lg:flex items-center gap-2 px-5 py-4 border-b border-[#2A3F52]">
        <span className="text-xl">✈</span>
        <span className="text-white font-semibold tracking-wide">PilotLog</span>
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
            className={`flex-1 lg:flex-none flex flex-col lg:flex-row items-center
                        lg:gap-3 gap-1 py-2.5 lg:px-5 lg:py-3 transition-colors
                        ${isActive
                          ? 'text-[#3B82F6] lg:bg-[#1C2B3A]'
                          : 'text-[#8A9BB0] hover:text-[#E8EDF2]'}`}
          >
            <Icon size={20} aria-hidden="true" />
            <span className="text-[11px] lg:text-sm font-medium">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
