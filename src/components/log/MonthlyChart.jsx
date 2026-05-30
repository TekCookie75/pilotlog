// src/components/log/MonthlyChart.jsx
// Monthly bars: flight hours (blue) + landings (green), Jan–Dec (Section 10.6).
import { useMemo } from 'react';
import {
  Chart as ChartJS,
  BarElement, CategoryScale, LinearScale, Tooltip, Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { minutesToHHMM } from '../../utils/time.js';

// Register only the Chart.js pieces we use, so the bundle stays tree-shaken.
ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function MonthlyChart({ flights }) {
  // Single O(n) pass — NOT a nested filter per month (that would be O(n×12) and
  // re-run every render). Recalculates only when the flights array reference changes.
  const buckets = useMemo(() => {
    const b = Array.from({ length: 12 }, () => ({ minutes: 0, landings: 0 }));
    for (const f of flights) {
      const m = new Date(f.date).getMonth(); // 0 = Jan, 11 = Dec
      b[m].minutes  += f.durationMinutes;
      b[m].landings += f.landings;
    }
    return b;
  }, [flights]);

  const data = {
    labels: MONTHS,
    datasets: [
      {
        label: 'Hours',
        data: buckets.map(b => b.minutes / 60),
        backgroundColor: '#60A5FA',
        borderRadius: 3,
        maxBarThickness: 22,
        // Stash minutes so the tooltip can show exact h:mm.
        _minutes: buckets.map(b => b.minutes),
        yAxisID: 'y',
      },
      {
        label: 'Landings',
        data: buckets.map(b => b.landings),
        backgroundColor: '#34D399',
        borderRadius: 3,
        maxBarThickness: 22,
        yAxisID: 'yLandings',
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: '#8A9BB0' } },
      tooltip: {
        backgroundColor: '#16232F',
        borderColor: '#2A3F52',
        borderWidth: 1,
        titleColor: '#E8EDF2',
        bodyColor: '#E8EDF2',
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx) => {
            if (ctx.dataset.label === 'Hours') {
              const mins = ctx.dataset._minutes?.[ctx.dataIndex] ?? Math.round(ctx.parsed.y * 60);
              return `Hours: ${minutesToHHMM(mins)}`;
            }
            return `Landings: ${ctx.parsed.y}`;
          },
        },
      },
    },
    scales: {
      x: { ticks: { color: '#8A9BB0' }, grid: { color: '#2A3F52' } },
      y: {
        position: 'left', beginAtZero: true,
        ticks: { color: '#8A9BB0' }, grid: { color: '#2A3F52' },
        title: { display: true, text: 'Hours', color: '#8A9BB0' },
      },
      yLandings: {
        position: 'right', beginAtZero: true,
        ticks: { color: '#8A9BB0', precision: 0 }, grid: { drawOnChartArea: false },
        title: { display: true, text: 'Landings', color: '#8A9BB0' },
      },
    },
  };

  return (
    <div className="panel p-4">
      <h3 className="font-display text-white font-semibold mb-3">Monthly</h3>
      <div className="h-64">
        <Bar data={data} options={options} />
      </div>
    </div>
  );
}
