import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../lib/api';
import { AnalyticsData } from '../types';

export function ReportsPage() {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<AnalyticsData>(`/analytics?period=${period}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [period]);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Period', 'Label', 'Meals Rescued', 'Kg Saved', 'CO2 Prevented (kg)'],
      ...data.timeSeries.map((r) => [period, r.label, String(r.meals), String(r.kg), String(r.co2)]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `foodbridge-${period}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#111C16]">Reports &amp; Food Waste Analytics</h2>
          <p className="text-xs text-slate-600 mt-1">
            Daily, weekly, and monthly surplus rescue metrics, category splits, and CO₂ impact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  period === p
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 hover:text-[#111C16]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#111C16] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {loading || !data ? (
        <div className="h-96 rounded-xl border border-slate-200 bg-slate-100 animate-pulse" />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Total Meals Rescued</p>
              <p className="mt-1 text-2xl font-bold text-[#111C16] font-mono tabular-nums">
                {data.summary.totalMealsRescued.toLocaleString()}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Surplus Weight Saved</p>
              <p className="mt-1 text-2xl font-bold text-emerald-800 font-mono tabular-nums">
                {data.summary.totalKgSaved} kg
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">CO₂ Emissions Prevented</p>
              <p className="mt-1 text-2xl font-bold text-[#111C16] font-mono tabular-nums">
                {data.summary.co2PreventedKg} kg
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Waste Prevention Rate</p>
              <p className="mt-1 text-2xl font-bold text-orange-600 font-mono tabular-nums">
                {data.summary.wasteReductionRate}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-sm font-bold text-[#111C16] mb-4">
                Meals Rescued &amp; Weight Saved ({period})
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="meals"
                      name="Meals (servings)"
                      stroke="#15803D"
                      fill="#DCFCE7"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="kg"
                      name="Weight (kg)"
                      stroke="#EA580C"
                      fill="#FFEDD5"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-sm font-bold text-[#111C16] mb-4">Diet Split</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.dietBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                    >
                      <Cell fill="#15803D" />
                      <Cell fill="#EA580C" />
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-6 text-xs text-slate-600 mt-2">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-700" />
                  Vegetarian ({data.dietBreakdown[0]?.value ?? 0})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-600" />
                  Non-Veg ({data.dietBreakdown[1]?.value ?? 0})
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-bold text-[#111C16] mb-4">Donations by Food Category</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.categoryBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="servings" name="Servings" fill="#15803D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
