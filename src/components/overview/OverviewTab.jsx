// src/components/overview/OverviewTab.jsx
// Live compliance dashboard (Section 9). All data comes from useCompliance(), which
// loads every flight once and recomputes (pure) on each live PouchDB change.
import { useCompliance } from '../../hooks/useCompliance.js';
import ComplianceTable from './ComplianceTable.jsx';
import AnnualSummary from './AnnualSummary.jsx';
import Extrapolation from './Extrapolation.jsx';

export default function OverviewTab() {
  const { lapl, spl, laplPractice, splPractice, annualSummary, extrapolation, loading } = useCompliance();

  if (loading) {
    return (
      <div className="p-6">
        <p className="text-[#8A9BB0] text-sm font-mono">Loading compliance…</p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6 max-w-4xl mx-auto">
      <section className="space-y-4">
        <h2 className="text-[#8A9BB0] text-xs font-semibold uppercase tracking-wider px-1">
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
