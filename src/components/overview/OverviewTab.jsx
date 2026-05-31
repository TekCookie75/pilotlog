// src/components/overview/OverviewTab.jsx
// Live compliance dashboard (Section 9). All data comes from useCompliance(), which
// loads every flight once and recomputes (pure) on each live PouchDB change. The
// Glass-Cockpit hero is an AnnunciatorStrip summarising legal currency + aircraft
// recency at a glance; the detailed tables answer the "why" below it.
import { useMemo } from 'react';
import { useCompliance } from '../../hooks/useCompliance.js';
import { useSettings } from '../../hooks/useSettings.js';
import { useAircraftStats } from '../../hooks/useAircraftStats.js';
import AnnunciatorStrip from './AnnunciatorStrip.jsx';
import ComplianceTable from './ComplianceTable.jsx';
import AnnualSummary from './AnnualSummary.jsx';
import Extrapolation from './Extrapolation.jsx';

// Maps every status vocabulary (legal / practice / aircraft) to one lamp colour.
const LAMP = {
  VALID: '#22C55E', WARNING: '#F59E0B', INVALID: '#EF4444',
  CURRENT: '#22C55E', RUSTY: '#F59E0B', INACTIVE: '#EF4444',
};
const lampColor = (s) => LAMP[s] ?? '#F59E0B';

export default function OverviewTab() {
  const { lapl, spl, laplPractice, splPractice, annualSummary, extrapolation, loading } = useCompliance();
  const { aircraft } = useSettings();
  const { stats } = useAircraftStats();

  // Two annunciator groups: licenses (legal currency) and aircraft (recency currency).
  const groups = useMemo(() => {
    if (loading) return [];
    const licenseItems = [
      { id: 'lapl', label: 'LAPL(A)', state: lapl.status, color: lampColor(lapl.status), sub: 'Legal · 24m' },
      { id: 'spl',  label: 'SPL (UL)', state: spl.status, color: lampColor(spl.status), sub: 'Legal · 24m' },
    ];
    const aircraftItems = aircraft.map((ac) => {
      const st = stats[ac._id]?.status ?? 'INACTIVE';
      return { id: ac._id, label: ac.registration, state: st, color: lampColor(st), sub: ac.aircraftType };
    });
    return [
      { label: 'Licenses', items: licenseItems },
      { label: 'Aircraft', items: aircraftItems, emptyText: 'No aircraft registered' },
    ];
  }, [loading, lapl, spl, aircraft, stats]);

  if (loading) {
    return (
      <div className="p-6">
        <p className="text-[#8A9BB0] text-sm font-mono">Loading compliance…</p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6 max-w-4xl mx-auto reveal-stagger">
      <AnnunciatorStrip groups={groups} />

      <section className="space-y-4">
        <h2 className="font-display text-[#8A9BB0] text-xs font-semibold uppercase tracking-[0.18em] px-1">
          24-Month Compliance
        </h2>
        <ComplianceTable
          title="LAPL(A)"
          legalBasis="FCL.140.A (EASA)"
          rows={lapl.rows}
          status={lapl.status}
          licenseColor="#60A5FA"
          practice={laplPractice}
        />
        <ComplianceTable
          title="SPL (UL)"
          legalBasis="§45 LuftPersV"
          rows={spl.rows}
          status={spl.status}
          licenseColor="#34D399"
          practice={splPractice}
        />
      </section>

      <AnnualSummary rows={annualSummary} />
      <Extrapolation data={extrapolation} />
    </div>
  );
}
