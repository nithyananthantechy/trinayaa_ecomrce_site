import React from "react";
import { trpc } from "@/lib/trpc";
import { PieChart as PieChartIcon, RefreshCw } from "lucide-react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";

interface RetailIncomeSplitModuleProps {
  branchId?: string;
  branchName?: string;
}

const SLICE_COLORS = [
  "#123D28", // Trinayaa Primary
  "#AE6A2B", // Warm Gold
  "#7A1B28", // Maroon
  "#2563EB", // Royal Blue
  "#0D9488", // Teal
  "#D97706", // Amber
  "#7C3AED", // Violet
  "#94A3B8", // Unallocated / Neutral
];

const formatINR = (val: number) =>
  `₹${Math.round(Number(val || 0)).toLocaleString("en-IN")}`;

export default function RetailIncomeSplitModule({ branchId, branchName }: RetailIncomeSplitModuleProps) {
  const { data, isLoading, refetch } = trpc.retail.incomeSplit.useQuery({
    branchId,
  });

  const slices = data?.slices || [];
  const chartData = slices.filter((s: any) => s.percentage > 0);

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-2xs overflow-hidden font-sans text-xs">
      {/* Header */}
      <div className="px-6 py-4 bg-[#123D28] text-white flex flex-wrap items-center justify-between gap-4 border-b border-emerald-900">
        <div>
          <h2 className="font-serif font-bold text-lg flex items-center gap-2">
            <PieChartIcon size={18} />
            Income Split {branchName ? `· ${branchName}` : ""}
          </h2>
          <p className="text-[11px] text-emerald-100/90 mt-0.5">
            Branch income &amp; profit split: Trinayaa (Primary) combined as a single slice, with each other split shown individually.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div className="p-6 space-y-6">
        {isLoading || !data ? (
          <div className="py-10 text-center text-[#64748B]">Loading branch income split...</div>
        ) : (
          <>
            {/* Branch Summary KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-xl bg-[#FAF8F2] border border-[#E2E8F0]">
                <div className="text-[11px] font-bold uppercase text-[#64748B]">Split Base ({data.baseMode})</div>
                <div className="text-2xl font-serif font-bold text-[#123D28] mt-1">
                  {formatINR(data.baseAmount)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
                <div className="text-[11px] font-bold uppercase text-[#64748B]">Branch Collected Income</div>
                <div className="text-2xl font-serif font-bold text-[#0F172A] mt-1">
                  {formatINR(data.branchCollected)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
                <div className="text-[11px] font-bold uppercase text-[#64748B]">Branch Expenses</div>
                <div className="text-2xl font-serif font-bold text-rose-700 mt-1">
                  −{formatINR(data.totalExpenses)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <div className="text-[11px] font-bold uppercase text-emerald-800">Branch Net Profit</div>
                <div className="text-2xl font-serif font-bold text-emerald-900 mt-1">
                  {formatINR(data.branchNetProfit)}
                </div>
              </div>
            </div>

            {/* Pie Chart + Breakdown Table */}
            <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-center">
              <div className="bg-[#FAF8F2] border border-[#E2E8F0] rounded-2xl p-4 flex flex-col items-center">
                <div className="font-serif font-bold text-sm text-[#123D28] mb-2">
                  Split Distribution (%)
                </div>
                <div className="w-full h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        dataKey="percentage"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={92}
                        paddingAngle={2}
                      >
                        {chartData.map((entry: any, idx: number) => (
                          <Cell
                            key={entry.id}
                            fill={
                              entry.id === "unallocated"
                                ? "#CBD5E1"
                                : SLICE_COLORS[idx % (SLICE_COLORS.length - 1)]
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: any, _name: any, props: any) => [
                          `${Number(value).toFixed(1)}% (${formatINR(props?.payload?.amount || 0)})`,
                          props?.payload?.name || "Split",
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="border border-[#E2E8F0] rounded-2xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                      <th className="py-3 px-4">Split</th>
                      <th className="py-3 px-3">Topic</th>
                      <th className="py-3 px-3 text-right">Split %</th>
                      <th className="py-3 px-4 text-right">Branch Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {slices.map((s: any, idx: number) => {
                      const color =
                        s.id === "unallocated"
                          ? "#CBD5E1"
                          : SLICE_COLORS[idx % (SLICE_COLORS.length - 1)];
                      return (
                        <tr key={s.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 px-4 font-bold text-[#0F172A] flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <span>{s.name}</span>
                          </td>
                          <td className="py-3 px-3">
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                              {s.topic}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold">
                            {Number(s.percentage).toFixed(1)}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-[#123D28]">
                            {formatINR(s.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
