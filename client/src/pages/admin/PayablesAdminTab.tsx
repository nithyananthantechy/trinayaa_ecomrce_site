import React, { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Receipt,
  Calendar,
  CheckCircle2,
  CreditCard,
  Wallet,
  RefreshCw,
  IndianRupee,
  Plus,
} from "lucide-react";

export default function PayablesAdminTab() {
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [dueFilter, setDueFilter] = useState<"ALL" | "DUE_TODAY" | "OVERDUE" | "PENDING" | "PAID">("ALL");

  const { data: branches = [] } = trpc.admin.retail.branches.list.useQuery();
  const { data, refetch, isLoading } = trpc.admin.retail.payables.overview.useQuery(
    selectedBranchId ? { branchId: selectedBranchId } : undefined,
    { refetchOnMount: "always" }
  );

  const payables = data?.payables || [];
  const receivables = data?.receivables || [];
  const summary = data?.summary || {
    totalPayables: 0,
    pendingPayables: 0,
    totalReceivables: 0,
    pendingReceivables: 0,
    remainingPendingPayment: 0,
    dueTodayCount: 0,
    overdueCount: 0,
  };

  // Pay Payable Modal State
  const [payingBill, setPayingBill] = useState<any | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"UPI" | "BANK_TRANSFER" | "CASH" | "CARD">("UPI");
  const [payRef, setPayRef] = useState("");

  // Collect Receivable Modal State
  const [collectingSale, setCollectingSale] = useState<any | null>(null);
  const [collectAmount, setCollectAmount] = useState("");

  // Admin Add Payable Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newBranchId, setNewBranchId] = useState("");
  const [newVendor, setNewVendor] = useState("");
  const [newBillNo, setNewBillNo] = useState("");
  const [newCat, setNewCat] = useState("SUPPLIER");
  const [newAmount, setNewAmount] = useState("");
  const [newDueDate, setNewDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newNotes, setNewNotes] = useState("");

  const payMutation = trpc.admin.retail.payables.payPayable.useMutation({
    onSuccess: () => {
      toast.success("Payable payment recorded by Admin");
      setPayingBill(null);
      setPayAmount("");
      setPayRef("");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to pay bill"),
  });

  const collectMutation = trpc.admin.retail.payables.collectReceivable.useMutation({
    onSuccess: () => {
      toast.success("Credit receivable payment collected");
      setCollectingSale(null);
      setCollectAmount("");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to collect receivable"),
  });

  const addPayableMutation = trpc.admin.retail.payables.upsertPayable.useMutation({
    onSuccess: () => {
      toast.success("Payable bill added");
      setIsAddOpen(false);
      setNewVendor("");
      setNewBillNo("");
      setNewAmount("");
      setNewNotes("");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to add payable"),
  });

  const filteredPayables = useMemo(() => {
    return payables.filter((p: any) => {
      if (dueFilter === "DUE_TODAY") return p.isDueToday;
      if (dueFilter === "OVERDUE") return p.isOverdue;
      if (dueFilter === "PENDING") return p.status !== "PAID";
      if (dueFilter === "PAID") return p.status === "PAID";
      return true;
    });
  }, [payables, dueFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFDF8] border border-[#DEDFD5] rounded-2xl p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#123D28]/10 text-[#123D28]">
              Store Management
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-800">
              Due Day Settlement &amp; Credit Tracking
            </span>
          </div>
          <h2 className="font-serif text-xl font-bold text-[#123D28] flex items-center gap-2">
            <Receipt size={20} /> Payables &amp; Receivables
          </h2>
          <p className="text-xs text-[#6C7167]">
            Pay branch bills updated by Retail Managers on due day, and monitor Retail Cart Credit receivables &amp; remaining pending payments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#DEDFD5] bg-white text-xs font-semibold text-[#123D28]"
          >
            <option value="">All Branches</option>
            {branches.map((b: any) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-2 rounded-lg border border-[#DEDFD5] bg-white hover:bg-[#F7F5EE] text-xs font-semibold text-[#123D28] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} /> Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              setNewBranchId(selectedBranchId || branches[0]?.id || "");
              setIsAddOpen(true);
            }}
            className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> Add Payable Bill
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DEDFD5] rounded-xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7167]">Payables (Pending)</p>
          <p className="font-serif text-2xl font-bold text-[#123D28] mt-1">
            ₹{summary.pendingPayables.toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-[#6C7167] mt-0.5">
            Total Billed: ₹{summary.totalPayables.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="bg-white border border-[#DEDFD5] rounded-xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7167]">
            Receivables (Retail Credit)
          </p>
          <p className="font-serif text-2xl font-bold text-emerald-700 mt-1">
            ₹{summary.pendingReceivables.toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-[#6C7167] mt-0.5">
            Total Credit Sales: ₹{summary.totalReceivables.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="bg-white border border-[#DEDFD5] rounded-xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7167]">
            Remaining / Pending Payment
          </p>
          <p className="font-serif text-2xl font-bold text-amber-700 mt-1">
            ₹{summary.remainingPendingPayment.toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-[#6C7167] mt-0.5">
            Total Unsettled Balance
          </p>
        </div>

        <div className="bg-white border border-[#DEDFD5] rounded-xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7167]">
            Due Today / Overdue
          </p>
          <p className="font-serif text-2xl font-bold text-rose-700 mt-1">
            {summary.dueTodayCount} / {summary.overdueCount}
          </p>
          <p className="text-[11px] text-[#6C7167] mt-0.5">
            Requires immediate attention
          </p>
        </div>
      </div>

      {/* Payables Table with Due Day Filter & Pay Action */}
      <div className="bg-white border border-[#DEDFD5] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-base font-bold text-[#123D28]">
              Payables Ledger (Admin Payment &amp; Due Day Schedule)
            </h3>
            <p className="text-xs text-[#6C7167]">
              Bills updated by Retail Managers — click &ldquo;Pay Bill&rdquo; to record full or partial settlement.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", label: "All" },
                { id: "DUE_TODAY", label: "Due Today" },
                { id: "OVERDUE", label: "Overdue" },
                { id: "PENDING", label: "Pending" },
                { id: "PAID", label: "Paid" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setDueFilter(f.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                  dueFilter === f.id
                    ? "bg-[#123D28] text-white border-[#123D28]"
                    : "bg-white text-[#6C7167] border-[#DEDFD5]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="p-6 text-center text-xs text-[#6C7167]">Loading payables...</div>
        ) : filteredPayables.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#6C7167] bg-[#FAF8F2] rounded-xl border border-dashed border-[#DEDFD5]">
            No payable bills match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] text-[#64748B] uppercase text-[10px] font-bold border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Vendor / Bill</th>
                  <th className="px-4 py-3">Due Day</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Admin Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredPayables.map((bill: any) => (
                  <tr key={bill.id} className="hover:bg-[#FAF8F2]/60">
                    <td className="px-4 py-3">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#123D28]/10 text-[#123D28]">
                        {bill.branchCode}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#123D28]">{bill.vendorName}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {bill.billNumber || "No Bill #"} · {bill.category}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium flex items-center gap-1">
                        <Calendar size={12} className="text-[#64748B]" /> {bill.dueDate}
                      </div>
                      {bill.isDueToday && (
                        <span className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          DUE TODAY
                        </span>
                      )}
                      {bill.isOverdue && (
                        <span className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                          OVERDUE
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">₹{bill.totalAmount.toLocaleString("en-IN")}</td>
                    <td className="px-4 py-3 text-right text-emerald-700 font-semibold">
                      ₹{bill.paidAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-amber-700">
                      ₹{bill.remainingAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                          bill.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : bill.status === "PARTIAL"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {bill.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {bill.remainingAmount > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingBill(bill);
                            setPayAmount(String(bill.remainingAmount));
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold cursor-pointer"
                        >
                          <CreditCard size={12} /> Pay Bill
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 size={13} /> Paid ({bill.paymentMethod || "Settled"})
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Receivables Ledger (Credit Sales from Retail Cart) */}
      <div className="bg-white border border-[#DEDFD5] rounded-2xl p-5 shadow-xs space-y-4">
        <div>
          <h3 className="font-serif text-base font-bold text-[#123D28] flex items-center gap-2">
            <Wallet size={17} /> Retail Credit Receivables (From Retail Cart Purchase Type: Credit)
          </h3>
          <p className="text-xs text-[#6C7167]">
            All Credit sales billed in Retail POS with scheduled Date of Payment and remaining balance.
          </p>
        </div>

        {receivables.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#6C7167] bg-[#FAF8F2] rounded-xl border border-dashed border-[#DEDFD5]">
            No Retail Credit receivables found.
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] text-[#64748B] uppercase text-[10px] font-bold border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Customer / Invoice</th>
                  <th className="px-4 py-3">Date of Payment</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Received</th>
                  <th className="px-4 py-3 text-right">Remaining / Pending</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {receivables.map((rec: any) => (
                  <tr key={rec.id} className="hover:bg-[#FAF8F2]/60">
                    <td className="px-4 py-3">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#123D28]/10 text-[#123D28]">
                        {rec.branchCode}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#123D28]">{rec.customerName}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {rec.invoiceNumber} {rec.customerPhone ? `· ${rec.customerPhone}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{rec.dueDate}</div>
                      {rec.isDueToday && (
                        <span className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          DUE TODAY
                        </span>
                      )}
                      {rec.isOverdue && (
                        <span className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                          OVERDUE
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">₹{rec.total.toLocaleString("en-IN")}</td>
                    <td className="px-4 py-3 text-right text-emerald-700 font-semibold">
                      ₹{rec.paidAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-amber-700">
                      ₹{rec.remainingAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                          rec.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : rec.status === "PARTIAL"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {rec.remainingAmount > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCollectingSale(rec);
                            setCollectAmount(String(rec.remainingAmount));
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold cursor-pointer"
                        >
                          <IndianRupee size={12} /> Collect
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 size={13} /> Settled
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Admin Pay Bill Modal */}
      {payingBill && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-serif text-lg font-bold text-[#123D28]">Pay Branch Bill</h3>
            <p className="text-xs text-[#64748B]">
              <strong>{payingBill.vendorName}</strong> ({payingBill.branchCode}) · Due {payingBill.dueDate} · Remaining: ₹
              {payingBill.remainingAmount.toLocaleString("en-IN")}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(payAmount);
                if (!amt || amt <= 0) {
                  toast.error("Enter valid payment amount");
                  return;
                }
                payMutation.mutate({
                  id: payingBill.id,
                  amount: amt,
                  paymentMethod: payMethod,
                  paymentReference: payRef.trim() || undefined,
                });
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Payment Amount (₹)</label>
                <input
                  type="number"
                  min={1}
                  max={payingBill.remainingAmount}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full p-2.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as any)}
                  className="w-full p-2.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                >
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer / NEFT / IMPS</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Reference / UTR (Optional)</label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="UTR / Cheque / Receipt #"
                  className="w-full p-2.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingBill(null)}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold cursor-pointer"
                >
                  {payMutation.isPending ? "Paying..." : "Confirm Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Collect Receivable Modal */}
      {collectingSale && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-serif text-lg font-bold text-[#123D28]">Collect Credit Receivable</h3>
            <p className="text-xs text-[#64748B]">
              Invoice <strong>{collectingSale.invoiceNumber}</strong> · {collectingSale.customerName} (Remaining: ₹
              {collectingSale.remainingAmount.toLocaleString("en-IN")})
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(collectAmount);
                if (!amt || amt <= 0) {
                  toast.error("Enter valid amount");
                  return;
                }
                collectMutation.mutate({ saleId: collectingSale.id, amount: amt });
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Amount Collected (₹)</label>
                <input
                  type="number"
                  min={1}
                  max={collectingSale.remainingAmount}
                  required
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full p-2.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCollectingSale(null)}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={collectMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold cursor-pointer"
                >
                  {collectMutation.isPending ? "Saving..." : "Confirm Collection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Add Payable Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-serif text-lg font-bold text-[#123D28]">Add Payable Bill</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newBranchId || !newVendor.trim() || !Number(newAmount)) {
                  toast.error("Please fill branch, vendor, and amount");
                  return;
                }
                addPayableMutation.mutate({
                  branchId: newBranchId,
                  vendorName: newVendor.trim(),
                  billNumber: newBillNo.trim() || undefined,
                  category: newCat,
                  totalAmount: Number(newAmount),
                  dueDate: newDueDate,
                  notes: newNotes.trim() || undefined,
                });
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Branch</label>
                <select
                  value={newBranchId}
                  onChange={(e) => setNewBranchId(e.target.value)}
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                >
                  {branches.map((b: any) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Vendor / Payee</label>
                <input
                  type="text"
                  required
                  value={newVendor}
                  onChange={(e) => setNewVendor(e.target.value)}
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Bill #</label>
                  <input
                    type="text"
                    value={newBillNo}
                    onChange={(e) => setNewBillNo(e.target.value)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Category</label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                  >
                    <option value="SUPPLIER">Supplier</option>
                    <option value="RENT">Rent</option>
                    <option value="UTILITIES">Utilities</option>
                    <option value="LOGISTICS">Logistics</option>
                    <option value="MAINTENANCE">Maintenance</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Amount (₹)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Due Date</label>
                  <input
                    type="date"
                    required
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Notes</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addPayableMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold cursor-pointer"
                >
                  {addPayableMutation.isPending ? "Saving..." : "Save Bill"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
