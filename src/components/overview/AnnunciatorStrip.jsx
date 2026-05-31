// src/components/overview/AnnunciatorStrip.jsx
// Glass-cockpit status cluster (the Overview hero). A two-row instrument widget:
// each row is a labelled group of backlit lamp chips that answer airworthiness at a
// glance. Purely presentational — OverviewTab passes `groups`, each:
//   { label, items: [{ id, label, state, color, sub }], emptyText? }
// Rows scroll horizontally when their chips overflow.

function Lamp({ it }) {
  return (
    <div className="flex flex-col gap-1 px-3 py-2 rounded-lg border border-bezel bg-[#0F1923]/50 min-w-[7.5rem]">
      <span className="font-display text-[10px] uppercase tracking-[0.12em] text-[#8A9BB0] truncate">
        {it.label}
      </span>
      <div className="lamp lamp-live text-[12px]" style={{ color: it.color }}>
        <span className="lamp-dot" />
        <span className="text-[#E8EDF2]">{it.state}</span>
      </div>
      {it.sub && <span className="text-[10px] font-mono text-[#8A9BB0] truncate">{it.sub}</span>}
    </div>
  );
}

function Row({ label, items, emptyText }) {
  return (
    <div className="flex items-stretch gap-3 p-3">
      <div className="shrink-0 w-16 sm:w-20 flex items-center">
        <span className="font-display text-[10px] sm:text-[11px] font-semibold uppercase
                         tracking-[0.16em] text-[#8A9BB0] leading-tight">
          {label}
        </span>
      </div>
      <div className="flex-1 min-w-0 overflow-x-auto">
        {items.length === 0 ? (
          <p className="text-[#8A9BB0] text-xs font-mono py-3">{emptyText}</p>
        ) : (
          <div className="flex gap-2 min-w-max">
            {items.map((it) => <Lamp key={it.id} it={it} />)}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AnnunciatorStrip({ groups }) {
  if (!groups || groups.length === 0) return null;
  return (
    <section aria-label="Status annunciators" className="panel divide-y divide-bezel">
      {groups.map((g) => (
        <Row key={g.label} label={g.label} items={g.items} emptyText={g.emptyText} />
      ))}
    </section>
  );
}
