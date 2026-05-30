// src/components/overview/AnnunciatorStrip.jsx
// Glass-cockpit annunciator panel — a row of backlit status lamps that answer
// airworthiness at a glance (the Overview hero). Purely presentational: each item
// is { id, label, state, color, sub } computed by OverviewTab from compliance +
// aircraft-currency status. Scrolls horizontally on narrow screens.
export default function AnnunciatorStrip({ items }) {
  if (!items || items.length === 0) return null;
  return (
    <section aria-label="Status annunciators" className="panel p-1.5 overflow-x-auto">
      <div className="flex min-w-max divide-x divide-bezel">
        {items.map((it) => (
          <div key={it.id} className="flex flex-col gap-1.5 px-4 py-2.5 min-w-[8rem]">
            <span className="font-display text-[10px] uppercase tracking-[0.14em] text-[#8A9BB0] truncate">
              {it.label}
            </span>
            <div className="lamp lamp-live text-[13px]" style={{ color: it.color }}>
              <span className="lamp-dot" />
              <span className="text-[#E8EDF2]">{it.state}</span>
            </div>
            {it.sub && <span className="text-[10px] font-mono text-[#8A9BB0] truncate">{it.sub}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}
