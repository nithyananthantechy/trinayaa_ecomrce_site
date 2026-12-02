import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Receipt,
  Plus,
  Edit2,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Wallet,
  IndianRupee,
  RefreshCw,
} from "lucide-react";

export default function RetailPayablesModule() {
  const { data, refetch, isLoading } = trpc.retail.payables.overview.useQuery(undefined, {
    refetchOnMount: "always",
  });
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

  // Add / Update Bill State
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [vendorName, setVendorName] = useState("");
  const [billNumber, setBillNumber] = useState("");
  const [category, setCategory] = useState("SUPPLIER");
  const [totalAmount, setTotalAmount] = useState("");
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  // Collect Receivable Modal State
  const [collectingSale, setCollectingSale] = useState<any | null>(null);
  const [collectAmount, setCollectAmount] = useState("");

  const upsertMutation = trpc.retail.payables.upsertPayable.useMutation({
    onSuccess: () => {
      toast.success(editingId ? "Payable bill updated" : "Payable bill added for Admin payment");
      setEditingId(undefined);
      setVendorName("");
      setBillNumber("");
      setCategory("SUPPLIER");
      setTotalAmount("");
      setDueDate(new Date().toISOString().slice(0, 10));
      setNotes("");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to save payable bill"),
  });

  const collectMutation = trpc.retail.payables.recordReceivablePayment.useMutation({
    onSuccess: () => {
      toast.success("Credit receivable payment recorded");
      setCollectingSale(null);
      setCollectAmount("");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to record payment"),
  });

  const handleEditBill = (bill: any) => {
    setEditingId(bill.id);
    setVendorName(bill.vendorName || "");
    setBillNumber(bill.billNumber || "");
    setCategory(bill.category || "SUPPLIER");
    setTotalAmount(String(bill.totalAmount || ""));
    setDueDate(bill.dueDate || new Date().toISOString().slice(0, 10));
    setNotes(bill.notes || "");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-[#123D28] to-[#1E5638] text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center">
              <Receipt size={20} className="text-white" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-white">
                Payables &amp; Credit Receivables
              </h2>
              <p className="text-xs text-white/80">
                Retail Manager bill updates for Admin settlement &amp; Retail Cart Credit receivables tracking
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold border border-white/25 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-[#FAF8F2]">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Payables (Pending)</p>
            <p className="font-serif text-2xl font-bold text-[#123D28] mt-1">
              ₹{summary.pendingPayables.toLocaleString("en-IN")}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Total Bills: ₹{summary.totalPayables.toLocaleString("en-IN")}
            </p>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Receivables (Credit Sales)
            </p>
            <p className="font-serif text-2xl font-bold text-emerald-700 mt-1">
              ₹{summary.pendingReceivables.toLocaleString("en-IN")}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Total Credit: ₹{summary.totalReceivables.toLocaleString("en-IN")}
            </p>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Remaining / Pending Payment
            </p>
            <p className="font-serif text-2xl font-bold text-amber-700 mt-1">
              ₹{summary.remainingPendingPayment.toLocaleString("en-IN")}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Combined Payables + Receivables
            </p>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Due Today / Overdue
            </p>
            <p className="font-serif text-2xl font-bold text-rose-700 mt-1">
              {summary.dueTodayCount} / {summary.overdueCount}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              {summary.dueTodayCount} due today · {summary.overdueCount} overdue
            </p>
          </div>
        </div>
      </div>

      {/* Section 1: Retail Manager Update / Add Payable Bill */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-serif font-bold text-base text-[#123D28]">
              {editingId ? "Update Payable Bill" : "Update / Add Payable Bill (For Admin Payment)"}
            </h3>
            <p className="text-xs text-[#64748B]">
              Retail Manager can submit or update branch vendor bills and due dates for Admin settlement.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(undefined);
                setVendorName("");
                setBillNumber("");
                setTotalAmount("");
                setNotes("");
              }}
              className="text-xs font-semibold text-[#64748B] hover:text-[#123D28] cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const amt = Number(totalAmount);
            if (!vendorName.trim() || !amt || amt <= 0 || !dueDate) {
              toast.error("Please enter vendor name, valid amount, and due date");
              return;
            }
            upsertMutation.mutate({
              id: editingId,
              vendorName: vendorName.trim(),
              billNumber: billNumber.trim() || undefined,
              category,
              totalAmount: amt,
              dueDate,
              notes: notes.trim() || undefined,
            });
          }}
          className="bg-[#FAF8F2] border border-[#E2E8F0] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
        >
          <div className="lg:col-span-3">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Vendor / Payee Name
            </label>
            <input
              type="text"
              required
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="e.g. Packaging Supplier"
              className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Bill / Invoice #
            </label>
            <input
              type="text"
              value={billNumber}
              onChange={(e) => setBillNumber(e.target.value)}
              placeholder="INV-102"
              className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
            >
              <option value="SUPPLIER">Supplier</option>
              <option value="RENT">Rent</option>
              <option value="UTILITIES">Utilities / EB</option>
              <option value="LOGISTICS">Logistics</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Bill Amount (₹)
            </label>
            <input
              type="number"
              min={1}
              required
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              placeholder="2500"
              className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Due Date
            </label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
            />
          </div>

          <div className="lg:col-span-1">
            <button
              type="submit"
              disabled={upsertMutation.isPending}
              className="w-full py-2 px-3 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus size={14} /> {editingId ? "Save" : "Add"}
            </button>
          </div>

          <div className="sm:col-span-2 lg:col-span-12">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional bill notes for Admin (e.g. urgent vendor settlement)"
              className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
            />
          </div>
        </form>

        {/* Payables Table */}
        {isLoading ? (
          <div className="p-6 text-center text-xs text-[#64748B]">Loading branch payables...</div>
        ) : payables.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748B] bg-[#FAF8F2] rounded-xl border border-dashed border-[#CBD5E1]">
            No payable bills recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] text-[#64748B] uppercase text-[10px] font-bold border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-3">Vendor / Bill</th>
                  <th className="px-4 py-3">Due Day</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {payables.map((bill: any) => (
                  <tr key={bill.id} className="hover:bg-[#FAF8F2]/60">
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#123D28]">{bill.vendorName}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {bill.billNumber || "No Bill #"} · {bill.category}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#0F172A] flex items-center gap-1">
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
                      <button
                        type="button"
                        onClick={() => handleEditBill(bill)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#FAF8F2] text-xs font-semibold text-[#123D28] cursor-pointer"
                      >
                        <Edit2 size={12} /> Update
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2: Credit Receivables (From Retail Cart Purchase Type: Credit) */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs space-y-4">
        <div>
          <h3 className="font-serif font-bold text-base text-[#123D28] flex items-center gap-2">
            <Wallet size={17} /> Receivables (Retail Cart Credit Sales)
          </h3>
          <p className="text-xs text-[#64748B]">
            Customers who purchased on Credit from In-Store / Order with their scheduled Date of Payment.
          </p>
        </div>

        {receivables.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748B] bg-[#FAF8F2] rounded-xl border border-dashed border-[#CBD5E1]">
            No Credit sales recorded yet. Choose &ldquo;Credit&rdquo; in Retail Cart → Customer Information to track receivables here.
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] text-[#64748B] uppercase text-[10px] font-bold border-b border-[#E2E8F0]">
                <tr>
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
                      <div className="font-bold text-[#123D28]">{rec.customerName}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {rec.invoiceNumber} {rec.customerPhone ? `· ${rec.customerPhone}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#0F172A]">{rec.dueDate}</div>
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
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold cursor-pointer"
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

      {/* Collect Credit Payment Modal */}
      {collectingSale && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-serif font-bold text-lg text-[#123D28]">
              Record Credit Payment Received
            </h3>
            <p className="text-xs text-[#64748B]">
              Invoice <strong>{collectingSale.invoiceNumber}</strong> · {collectingSale.customerName} (Remaining: ₹
              {collectingSale.remainingAmount.toLocaleString("en-IN")})
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(collectAmount);
                if (!amt || amt <= 0) {
                  toast.error("Enter a valid amount");
                  return;
                }
                collectMutation.mutate({ saleId: collectingSale.id, amount: amt });
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Amount Received (₹)</label>
                <input
                  type="number"
                  min={1}
                  max={collectingSale.remainingAmount}
                  required
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full p-2.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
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
                  {collectMutation.isPending ? "Saving..." : "Confirm Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
