// src/components/log/YearSelector.jsx
// Horizontal scrollable pill-buttons, one per year (Section 10.2). Years are the
// distinct years present in the flight database plus the current year.
export default function YearSelector({ years, selected, onSelect }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="tablist" aria-label="Year">
      {years.map((y) => {
        const isActive = y === selected;
        return (
          <button
            key={y}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(y)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-mono font-medium
                        border transition-colors
                        ${isActive
                          ? 'bg-accent-amber border-accent-amber text-[#19120A]'
                          : 'bg-[#1C2B3A] border-[#2A3F52] text-[#8A9BB0] hover:text-[#E8EDF2]'}`}
          >
            {y}
          </button>
        );
      })}
    </div>
  );
}
