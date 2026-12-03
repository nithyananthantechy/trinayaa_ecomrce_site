import React, { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Globe,
  Store,
  CreditCard,
  Wallet,
  TrendingUp,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  PieChart,
  Calculator,
  Calendar,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

type BaseMode = "NET_COLLECTED" | "TOTAL_COLLECTED" | "TOTAL_GROSS" | "CUSTOM";

interface SplitRule {
  id: string;
  name: string;
  category: string;
  percentage: number;
  notes: string;
}

const formatINR = (val: number) =>
  `₹${Math.round(Number(val || 0)).toLocaleString("en-IN")}`;

export default function IncomeSplitTab() {
  const [periodPreset, setPeriodPreset] = useState<"all" | "today" | "month" | "custom">("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const queryInput = useMemo(() => {
    if (periodPreset === "today") {
      const today = new Date().toISOString().slice(0, 10);
      return { startDate: today, endDate: today };
    }
    if (periodPreset === "month") {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
      return { startDate: firstDay, endDate: lastDay };
    }
    if (periodPreset === "custom") {
      return {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };
    }
    return undefined;
  }, [periodPreset, startDate, endDate]);

  const { data, isLoading, refetch } = trpc.admin.incomeSplit.summary.useQuery(queryInput);

  const [baseMode, setBaseMode] = useState<BaseMode>("NET_COLLECTED");
  const [customBaseAmount, setCustomBaseAmount] = useState<number>(0);
  const [rules, setRules] = useState<SplitRule[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    if (data?.config && !hasUnsavedChanges) {
      setBaseMode(data.config.baseMode as BaseMode);
      setCustomBaseAmount(Number(data.config.customBaseAmount || 0));
      setRules(
        data.config.rules.map((r: any) => ({
          id: r.id,
          name: r.name,
          category: r.category || "Custom",
          percentage: Number(r.percentage || 0),
          notes: r.notes || "",
        }))
      );
    }
  }, [data?.config, hasUnsavedChanges]);

  const saveConfigMutation = trpc.admin.incomeSplit.saveConfig.useMutation({
    onSuccess: () => {
      toast.success("Income & profit split configuration saved");
      setHasUnsavedChanges(false);
      refetch();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to save split configuration");
    },
  });

  const baseAmount = useMemo(() => {
    if (!data) return customBaseAmount;
    switch (baseMode) {
      case "NET_COLLECTED":
        return Math.max(0, data.totals.netCollectedProfit);
      case "TOTAL_COLLECTED":
        return Math.max(0, data.totals.totalCollectedIncome);
      case "TOTAL_GROSS":
        return Math.max(0, data.totals.totalGrossRevenue);
      case "CUSTOM":
        return Math.max(0, Number(customBaseAmount || 0));
      default:
        return 0;
    }
  }, [data, baseMode, customBaseAmount]);

  const totalPercentage = useMemo(
    () => rules.reduce((sum, r) => sum + (Number(r.percentage) || 0), 0),
    [rules]
  );

  const totalAllocatedAmount = useMemo(
    () => rules.reduce((sum, r) => sum + (baseAmount * (Number(r.percentage) || 0)) / 100, 0),
    [rules, baseAmount]
  );

  const remainingPercentage = Math.max(0, 100 - totalPercentage);
  const remainingAmount = baseAmount - totalAllocatedAmount;

  const updateRule = (id: string, patch: Partial<SplitRule>) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setHasUnsavedChanges(true);
  };

  const addRule = (preset?: Partial<SplitRule>) => {
    const newRule: SplitRule = {
      id: `split_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: preset?.name || "New Split Allocation",
      category: preset?.category || "Custom",
      percentage: preset?.percentage ?? 10,
      notes: preset?.notes || "",
    };
    setRules((prev) => [...prev, newRule]);
    setHasUnsavedChanges(true);
  };

  const removeRule = (id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
    setHasUnsavedChanges(true);
  };

  const applyTwoOwnerTemplate = () => {
    setRules([
      { id: "owner_1", name: "Owner 1 Share", category: "Owner Split", percentage: 25, notes: "Partner A profit share" },
      { id: "owner_2", name: "Owner 2 Share", category: "Owner Split", percentage: 25, notes: "Partner B profit share" },
      { id: "raw_product", name: "Raw Product & Sourcing", category: "Raw Product", percentage: 30, notes: "Seeds, herbs, powders & milling" },
      { id: "franchise", name: "Franchise / Branch Split", category: "Franchise", percentage: 20, notes: "Retail branch & franchise allocation" },
    ]);
    setHasUnsavedChanges(true);
  };

  const handleSave = () => {
    if (rules.length === 0) {
      toast.error("Please add at least one split rule");
      return;
    }
    if (rules.some((r) => !r.name.trim())) {
      toast.error("Every split rule must have a name");
      return;
    }
    if (totalPercentage > 100) {
      toast.error("Total split percentage cannot exceed 100%");
      return;
    }
    saveConfigMutation.mutate({
      baseMode,
      customBaseAmount: Number(customBaseAmount || 0),
      rules: rules.map((r) => ({
        ...r,
        name: r.name.trim(),
        percentage: Number(r.percentage || 0),
      })),
    });
  };

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* Header & Date Filter */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <PieChart size={18} className="text-[#123D28]" />
            <h2 className="font-serif font-bold text-lg text-[#123D28]">
              Consolidated Income &amp; Profit Split
            </h2>
          </div>
          <p className="text-[#64748B] mt-0.5">
            Combined revenue from Website orders, In-Store POS, and Credit collections, with configurable owner, raw-product, and franchise splits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "today", "month", "custom"] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setPeriodPreset(preset)}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer ${
                periodPreset === preset
                  ? "bg-[#123D28] text-white border-[#123D28]"
                  : "bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]"
              }`}
            >
              {preset === "all" && "All Time"}
              {preset === "today" && "Today"}
              {preset === "month" && "This Month"}
              {preset === "custom" && "Custom Range"}
            </button>
          ))}
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#123D28] font-bold hover:bg-[#FBF8F0] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {periodPreset === "custom" && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5 font-bold text-[#123D28]">
            <Calendar size={14} /> Date Range:
          </div>
          <div className="flex items-center gap-2">
            <label className="font-semibold text-[#64748B]">From</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="p-1.5 border border-[#CBD5E1] rounded-md bg-[#F8FAFC]"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="font-semibold text-[#64748B]">To</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="p-1.5 border border-[#CBD5E1] rounded-md bg-[#F8FAFC]"
            />
          </div>
        </div>
      )}

      {/* Top Income KPI Cards */}
      {isLoading || !data ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center text-[#64748B]">
          Loading consolidated income summary...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {/* 1. Total Collected Income */}
            <div className="bg-[#123D28] text-white rounded-2xl p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                  Total Collected Income
                </span>
                <Wallet size={16} className="text-emerald-200" />
              </div>
              <div className="text-2xl font-serif font-bold mt-2">
                {formatINR(data.totals.totalCollectedIncome)}
              </div>
              <div className="text-[11px] text-emerald-100 mt-1.5">
                Gross incl. Pending Credit: <span className="font-bold">{formatINR(data.totals.totalGrossRevenue)}</span>
              </div>
            </div>

            {/* 2. Website Income */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Website Orders
                </span>
                <Globe size={16} className="text-sky-700" />
              </div>
              <div className="text-2xl font-serif font-bold text-[#0F172A] mt-2">
                {formatINR(data.website.total)}
              </div>
              <div className="text-[11px] text-[#64748B] mt-1.5 space-y-0.5">
                <div>{data.website.ordersCount} orders · Paid: <span className="font-semibold text-[#0F172A]">{formatINR(data.website.onlinePaid)}</span></div>
                <div>COD: <span className="font-semibold text-[#0F172A]">{formatINR(data.website.cod)}</span></div>
              </div>
            </div>

            {/* 3. In-Store POS Income */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  In-Store POS
                </span>
                <Store size={16} className="text-emerald-700" />
              </div>
              <div className="text-2xl font-serif font-bold text-[#0F172A] mt-2">
                {formatINR(data.inStore.total)}
              </div>
              <div className="text-[11px] text-[#64748B] mt-1.5">
                {data.inStore.salesCount} bills · Cash {formatINR(data.inStore.cash)} · UPI {formatINR(data.inStore.upi)} · Card {formatINR(data.inStore.card)}
              </div>
            </div>

            {/* 4. Credit Sales & Collections */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Credit Sales
                </span>
                <CreditCard size={16} className="text-amber-700" />
              </div>
              <div className="text-2xl font-serif font-bold text-[#0F172A] mt-2">
                {formatINR(data.credit.billedTotal)}
              </div>
              <div className="text-[11px] text-[#64748B] mt-1.5 space-y-0.5">
                <div>Collected: <span className="font-semibold text-emerald-700">{formatINR(data.credit.collected)}</span></div>
                <div>Pending: <span className="font-semibold text-amber-700">{formatINR(data.credit.pending)}</span></div>
              </div>
            </div>

            {/* 5. Net Profit (After Expenses) */}
            <div className="bg-[#FAF8F2] border border-[#E2BA89] rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A1B28]">
                  Net Profit (Collected)
                </span>
                <TrendingUp size={16} className="text-[#7A1B28]" />
              </div>
              <div className="text-2xl font-serif font-bold text-[#123D28] mt-2">
                {formatINR(data.totals.netCollectedProfit)}
              </div>
              <div className="text-[11px] text-[#64748B] mt-1.5">
                Branch Expenses: <span className="font-semibold text-rose-700">−{formatINR(data.expenses.total)}</span>
              </div>
            </div>
          </div>

          {/* Per-Branch Breakdown Table */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-2xs">
            <h3 className="font-serif font-bold text-base text-[#123D28] mb-3">
              Branch-Wise Retail Income &amp; Credit Breakdown
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                    <th className="py-2 pr-3">Branch</th>
                    <th className="py-2 px-3 text-right">In-Store POS</th>
                    <th className="py-2 px-3 text-right">Credit Billed</th>
                    <th className="py-2 px-3 text-right">Credit Collected</th>
                    <th className="py-2 px-3 text-right">Credit Pending</th>
                    <th className="py-2 px-3 text-right">Expenses</th>
                    <th className="py-2 pl-3 text-right">Net Branch Cash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {data.branchBreakdown.map((b: any) => {
                    const netBranch = b.inStoreTotal + b.creditCollected - b.expensesTotal;
                    return (
                      <tr key={b.branchId} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 mr-2">
                            {b.branchCode}
                          </span>
                          {b.branchName}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatINR(b.inStoreTotal)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatINR(b.creditBilled)}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700">{formatINR(b.creditCollected)}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-700">{formatINR(b.creditPending)}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-rose-700">{formatINR(b.expensesTotal)}</td>
                        <td className="py-2.5 pl-3 text-right font-mono font-bold text-[#123D28]">{formatINR(netBranch)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Profit / Income Split Calculator */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Calculator size={17} className="text-[#123D28]" />
                  <h3 className="font-serif font-bold text-base text-[#123D28]">
                    Admin Income &amp; Profit Split Calculator
                  </h3>
                </div>
                <p className="text-[#64748B] mt-0.5">
                  Configure how total income or net profit is split across Owners, Raw Products, Franchise shares, or custom buckets.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={applyTwoOwnerTemplate}
                  className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] font-semibold text-[#0F172A] cursor-pointer"
                >
                  Reset 2-Owner + Raw + Franchise
                </button>
                <button
                  type="button"
                  onClick={() => addRule({ name: "New Split", category: "Custom", percentage: 0 })}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={13} /> Add Split Row
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saveConfigMutation.isPending}
                  className="px-4 py-1.5 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save size={13} />
                  {saveConfigMutation.isPending ? "Saving..." : "Save Split Config"}
                </button>
              </div>
            </div>

            {/* Split Base Selector */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
              {[
                {
                  key: "NET_COLLECTED" as BaseMode,
                  label: "Net Collected Profit",
                  sub: `Income − Expenses (${formatINR(data.totals.netCollectedProfit)})`,
                },
                {
                  key: "TOTAL_COLLECTED" as BaseMode,
                  label: "Total Collected Income",
                  sub: `Web + POS + Credit Paid (${formatINR(data.totals.totalCollectedIncome)})`,
                },
                {
                  key: "TOTAL_GROSS" as BaseMode,
                  label: "Total Gross Revenue",
                  sub: `Incl. Pending Credit (${formatINR(data.totals.totalGrossRevenue)})`,
                },
                {
                  key: "CUSTOM" as BaseMode,
                  label: "Custom Base Amount",
                  sub: "Enter manual ₹ amount to split",
                },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setBaseMode(opt.key);
                    setHasUnsavedChanges(true);
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    baseMode === opt.key
                      ? "border-[#123D28] bg-[#FAF8F2] ring-2 ring-[#123D28]/20"
                      : "border-[#CBD5E1] bg-white hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="font-bold text-[#0F172A]">{opt.label}</div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">{opt.sub}</div>
                </button>
              ))}
            </div>

            {baseMode === "CUSTOM" && (
              <div className="p-3 rounded-xl bg-[#FAF8F2] border border-[#E2BA89] flex flex-wrap items-center gap-3">
                <label className="font-bold text-[#123D28]">Custom Split Base Amount (₹):</label>
                <input
                  type="number"
                  min={0}
                  value={customBaseAmount}
                  onChange={(e) => {
                    setCustomBaseAmount(Number(e.target.value) || 0);
                    setHasUnsavedChanges(true);
                  }}
                  className="w-48 p-2 bg-white border border-[#CBD5E1] rounded-md font-mono font-bold text-[#0F172A]"
                />
              </div>
            )}

            {/* Split Rules Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                    <th className="py-2 pr-2">Split Name</th>
                    <th className="py-2 px-2">Category</th>
                    <th className="py-2 px-2 w-28">Split %</th>
                    <th className="py-2 px-2 text-right">Calculated Share (₹)</th>
                    <th className="py-2 px-2">Notes</th>
                    <th className="py-2 pl-2 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {rules.map((rule) => {
                    const shareAmount = (baseAmount * (Number(rule.percentage) || 0)) / 100;
                    return (
                      <tr key={rule.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2 pr-2">
                          <input
                            type="text"
                            value={rule.name}
                            onChange={(e) => updateRule(rule.id, { name: e.target.value })}
                            placeholder="e.g. Owner 1 Share"
                            className="w-full p-1.5 border border-[#CBD5E1] rounded bg-white font-semibold text-[#0F172A]"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <select
                            value={rule.category}
                            onChange={(e) => updateRule(rule.id, { category: e.target.value })}
                            className="p-1.5 border border-[#CBD5E1] rounded bg-white text-[#0F172A]"
                          >
                            <option value="Owner Split">Owner Split</option>
                            <option value="Raw Product">Raw Product</option>
                            <option value="Franchise">Franchise</option>
                            <option value="Operations">Operations</option>
                            <option value="Reserve">Reserve Fund</option>
                            <option value="Custom">Custom</option>
                          </select>
                        </td>
                        <td className="py-2 px-2">
                          <div className="relative">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.5"
                              value={rule.percentage}
                              onChange={(e) => updateRule(rule.id, { percentage: Number(e.target.value) || 0 })}
                              className="w-full p-1.5 pr-6 border border-[#CBD5E1] rounded bg-white font-mono font-bold text-[#0F172A]"
                            />
                            <span className="absolute right-2 top-1.5 text-[#64748B] font-bold">%</span>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold text-[#123D28] text-sm">
                          {formatINR(shareAmount)}
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            value={rule.notes}
                            onChange={(e) => updateRule(rule.id, { notes: e.target.value })}
                            placeholder="Optional note..."
                            className="w-full p-1.5 border border-[#E2E8F0] rounded bg-[#F8FAFC] text-[#475569]"
                          />
                        </td>
                        <td className="py-2 pl-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeRule(rule.id)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                            title="Remove row"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Allocation Summary Bar */}
            <div
              className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                totalPercentage > 100
                  ? "bg-rose-50 border-rose-200 text-rose-900"
                  : totalPercentage === 100
                    ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                    : "bg-amber-50 border-amber-200 text-amber-950"
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {totalPercentage > 100 ? (
                  <AlertTriangle size={16} className="text-rose-600" />
                ) : (
                  <CheckCircle2 size={16} className="text-emerald-700" />
                )}
                <span>
                  Base: {formatINR(baseAmount)} · Allocated: {totalPercentage.toFixed(1)}% ({formatINR(totalAllocatedAmount)})
                </span>
              </div>
              <div className="font-mono font-bold">
                {totalPercentage > 100
                  ? `Over-allocated by ${(totalPercentage - 100).toFixed(1)}%`
                  : `Unallocated: ${remainingPercentage.toFixed(1)}% (${formatINR(remainingAmount)})`}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
