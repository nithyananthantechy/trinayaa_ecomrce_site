import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Users,
  Plus,
  Edit2,
  Trash2,
  Wallet,
  CheckCircle2,
  Clock,
  X,
  IndianRupee,
  Phone,
  Calendar,
  RefreshCw,
  Store,
} from "lucide-react";

const formatINR = (val: number) =>
  `₹${Math.round(Number(val || 0)).toLocaleString("en-IN")}`;

export default function AdminHrPayrollTab() {
  const [monthYear, setMonthYear] = useState(() => new Date().toISOString().slice(0, 7));
  const [branchFilter, setBranchFilter] = useState<string>("ALL");

  // Add / Edit Employee Modal State
  const [isEmpModalOpen, setIsEmpModalOpen] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [empBranchId, setEmpBranchId] = useState<string>("");
  const [empName, setEmpName] = useState("");
  const [empDesignation, setEmpDesignation] = useState("Counter Cashier");
  const [empPhone, setEmpPhone] = useState("");
  const [empSalary, setEmpSalary] = useState<number | "">(12000);
  const [empJoinDate, setEmpJoinDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [empStatus, setEmpStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");

  // Record Salary Payment Modal State
  const [payingStaff, setPayingStaff] = useState<any | null>(null);
  const [bonus, setBonus] = useState<number>(0);
  const [deductions, setDeductions] = useState<number>(0);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<"CASH" | "UPI" | "CARD" | "BANK">("CASH");
  const [payNotes, setPayNotes] = useState("");

  const { data, isLoading, refetch } = trpc.admin.hr.overview.useQuery({
    monthYear,
    branchId: branchFilter,
  });

  const upsertEmployeeMutation = trpc.admin.hr.upsertEmployee.useMutation({
    onSuccess: () => {
      toast.success(editingEmpId ? "Staff profile updated" : "Staff member added");
      setIsEmpModalOpen(false);
      setEditingEmpId(null);
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to save staff member"),
  });

  const deleteEmployeeMutation = trpc.admin.hr.deleteEmployee.useMutation({
    onSuccess: () => {
      toast.success("Staff member removed");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to remove staff member"),
  });

  const recordPayrollMutation = trpc.admin.hr.recordPayroll.useMutation({
    onSuccess: () => {
      toast.success("Salary payout recorded");
      setPayingStaff(null);
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to record salary payout"),
  });

  const branches = data?.branches || [];
  const branchSummaries = data?.branchSummaries || [];
  const staff = data?.staff || [];
  const summary = data?.summary || {
    totalBranches: 0,
    totalActiveStaff: 0,
    totalStaff: 0,
    totalMonthlyPayroll: 0,
    totalPaid: 0,
    totalPending: 0,
  };

  const openAddEmployee = () => {
    setEditingEmpId(null);
    setEmpBranchId(
      branchFilter !== "ALL" ? branchFilter : branches[0]?.id || ""
    );
    setEmpName("");
    setEmpDesignation("Counter Cashier");
    setEmpPhone("");
    setEmpSalary(12000);
    setEmpJoinDate(new Date().toISOString().slice(0, 10));
    setEmpStatus("ACTIVE");
    setIsEmpModalOpen(true);
  };

  const openEditEmployee = (s: any) => {
    setEditingEmpId(s.id);
    setEmpBranchId(s.branchId);
    setEmpName(s.name);
    setEmpDesignation(s.designation);
    setEmpPhone(s.phone || "");
    setEmpSalary(s.monthlySalary);
    setEmpJoinDate(s.joinDate || new Date().toISOString().slice(0, 10));
    setEmpStatus(s.status);
    setIsEmpModalOpen(true);
  };

  const openPaySalary = (s: any) => {
    setPayingStaff(s);
    setBonus(s.payroll.bonus || 0);
    setDeductions(s.payroll.deductions || 0);
    const defaultNet = Math.max(0, (s.monthlySalary || 0) + (s.payroll.bonus || 0) - (s.payroll.deductions || 0));
    setPaidAmount(s.payroll.paidAmount > 0 ? s.payroll.paidAmount : defaultNet);
    setPaymentMode((s.payroll.paymentMode as any) || "CASH");
    setPayNotes(s.payroll.notes || "");
  };

  return (
    <div className="space-y-5 font-sans text-xs">
      {/* Header & Controls */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users size={18} className="text-[#123D28]" />
            <h2 className="font-serif font-bold text-lg text-[#123D28]">
              Retail HR &amp; Payroll (All Branches)
            </h2>
          </div>
          <p className="text-[#64748B] mt-0.5">
            Live staff and monthly payroll records synced from every physical retail branch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            aria-label="Filter by Branch"
            className="px-3 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg font-semibold text-[#0F172A] focus:outline-none focus:border-[#123D28]"
          >
            <option value="ALL">All Retail Branches ({branches.length})</option>
            {branches.map((b: any) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-2.5 py-1.5">
            <Calendar size={13} className="text-[#64748B]" />
            <input
              type="month"
              value={monthYear}
              onChange={(e) => setMonthYear(e.target.value)}
              className="bg-transparent font-bold text-[#0F172A] focus:outline-none cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#123D28] font-bold hover:bg-[#FBF8F0] flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw size={13} /> Refresh
          </button>

          <button
            type="button"
            onClick={openAddEmployee}
            className="px-3.5 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus size={14} /> Add Staff
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-[#64748B]">Retail Branches</div>
          <div className="text-2xl font-serif font-bold text-[#0F172A] mt-1">{summary.totalBranches}</div>
        </div>
        <div className="bg-[#FAF8F2] border border-[#E2E8F0] rounded-2xl p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-[#64748B]">Active Staff</div>
          <div className="text-2xl font-serif font-bold text-[#123D28] mt-1">
            {summary.totalActiveStaff}
            <span className="text-xs font-sans font-normal text-[#64748B] ml-1">/ {summary.totalStaff}</span>
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-[#64748B]">Monthly Payroll</div>
          <div className="text-2xl font-serif font-bold text-[#0F172A] mt-1">
            {formatINR(summary.totalMonthlyPayroll)}
          </div>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-emerald-800">Salary Paid</div>
          <div className="text-2xl font-serif font-bold text-emerald-900 mt-1">
            {formatINR(summary.totalPaid)}
          </div>
        </div>
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-amber-800">Pending Salary</div>
          <div className="text-2xl font-serif font-bold text-amber-900 mt-1">
            {formatINR(summary.totalPending)}
          </div>
        </div>
      </div>

      {/* Branch-Wise Summary */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-2xs">
        <h3 className="font-serif font-bold text-base text-[#123D28] mb-3 flex items-center gap-2">
          <Store size={16} /> Branch-Wise HR &amp; Payroll Summary ({monthYear})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {branchSummaries.map((b: any) => (
            <button
              key={b.branchId}
              type="button"
              onClick={() => setBranchFilter(branchFilter === b.branchId ? "ALL" : b.branchId)}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                branchFilter === b.branchId
                  ? "border-[#123D28] bg-[#FAF8F2] ring-2 ring-[#123D28]/20"
                  : "border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                  {b.branchCode}
                </span>
                <span className="text-[11px] font-bold text-[#64748B]">
                  {b.activeCount} active staff
                </span>
              </div>
              <div className="font-bold text-[#0F172A] truncate">{b.branchName}</div>
              <div className="mt-2 pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px]">
                <span>Payroll: <strong className="font-mono">{formatINR(b.totalMonthlyPayroll)}</strong></span>
                <span className="text-emerald-700 font-bold">Paid {formatINR(b.totalPaid)}</span>
                <span className="text-amber-700 font-bold">Due {formatINR(b.totalPending)}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* All-Branches Staff & Payroll Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] uppercase text-[#64748B]">
                <th className="py-3 px-4">Branch</th>
                <th className="py-3 px-3">Staff Member</th>
                <th className="py-3 px-3">Designation</th>
                <th className="py-3 px-3 text-right">Base Salary</th>
                <th className="py-3 px-3 text-right">Bonus / Ded.</th>
                <th className="py-3 px-3 text-right">Net Payable</th>
                <th className="py-3 px-3 text-right">Paid</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[#64748B]">
                    Loading HR &amp; Payroll across branches...
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#64748B]">
                    <Users size={28} className="mx-auto mb-2 text-slate-300" />
                    <div className="font-semibold text-[#0F172A]">No staff members recorded yet</div>
                    <p className="text-[11px] mt-0.5">
                      Staff added by Retail Managers in any branch POS (or via "Add Staff" here) will appear automatically.
                    </p>
                  </td>
                </tr>
              ) : (
                staff.map((s: any) => {
                  const p = s.payroll;
                  return (
                    <tr key={s.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 mr-1.5">
                          {s.branchCode}
                        </span>
                        <span className="text-[11px] text-[#475569]">{s.branchName}</span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#0F172A]">{s.name}</div>
                        {s.phone && (
                          <div className="text-[10px] text-[#64748B] flex items-center gap-1 mt-0.5">
                            <Phone size={10} /> {s.phone}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#475569]">{s.designation}</td>
                      <td className="py-3 px-3 text-right font-mono">{formatINR(p.baseSalary)}</td>
                      <td className="py-3 px-3 text-right font-mono text-[11px]">
                        <span className="text-emerald-700">+{formatINR(p.bonus)}</span>
                        {" / "}
                        <span className="text-rose-700">−{formatINR(p.deductions)}</span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#123D28]">
                        {formatINR(p.netPayable)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                        {formatINR(p.paidAmount)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            p.paymentStatus === "PAID"
                              ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                              : p.paymentStatus === "PARTIAL"
                                ? "bg-amber-100 text-amber-800 border-amber-200"
                                : "bg-rose-100 text-rose-800 border-rose-200"
                          }`}
                        >
                          {p.paymentStatus === "PAID" ? <CheckCircle2 size={10} /> : <Clock size={10} />}
                          {p.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPaySalary(s)}
                            className="px-2.5 py-1 rounded-md bg-[#123D28] hover:bg-[#1E5638] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Wallet size={11} /> Pay Salary
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditEmployee(s)}
                            className="p-1.5 rounded-md border border-[#CBD5E1] text-[#475569] hover:text-[#123D28] hover:bg-slate-50 cursor-pointer"
                            title="Edit Staff"
                          >
                            <Edit2 size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteEmployeeMutation.mutate({ id: s.id, branchId: s.branchId })}
                            className="p-1.5 rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete Staff"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / EDIT STAFF MODAL */}
      {isEmpModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-3">
            <button
              type="button"
              onClick={() => setIsEmpModalOpen(false)}
              className="absolute right-4 top-4 text-[#94A3B8] hover:text-[#475569] p-1 cursor-pointer"
            >
              <X size={18} />
            </button>
            <h3 className="font-serif font-bold text-lg text-[#123D28]">
              {editingEmpId ? "Edit Staff Member" : "Add Branch Staff Member"}
            </h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!empBranchId) {
                  toast.error("Please select a retail branch");
                  return;
                }
                upsertEmployeeMutation.mutate({
                  id: editingEmpId || undefined,
                  branchId: empBranchId,
                  name: empName,
                  designation: empDesignation,
                  phone: empPhone,
                  monthlySalary: Number(empSalary || 0),
                  joinDate: empJoinDate,
                  status: empStatus,
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Retail Branch *</label>
                <select
                  required
                  disabled={Boolean(editingEmpId)}
                  value={empBranchId}
                  onChange={(e) => setEmpBranchId(e.target.value)}
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-semibold disabled:opacity-60"
                >
                  {branches.map((b: any) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Full Name *</label>
                <input
                  type="text"
                  required
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  placeholder="e.g. Karthik R"
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Designation *</label>
                  <input
                    type="text"
                    required
                    value={empDesignation}
                    onChange={(e) => setEmpDesignation(e.target.value)}
                    placeholder="Cashier / Packer / Manager"
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Phone</label>
                  <input
                    type="text"
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Monthly Salary (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={empSalary}
                    onChange={(e) => setEmpSalary(e.target.value === "" ? "" : Number(e.target.value))}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Join Date</label>
                  <input
                    type="date"
                    value={empJoinDate}
                    onChange={(e) => setEmpJoinDate(e.target.value)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Status</label>
                  <select
                    value={empStatus}
                    onChange={(e) => setEmpStatus(e.target.value as "ACTIVE" | "INACTIVE")}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-semibold"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setIsEmpModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={upsertEmployeeMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#123D28] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {upsertEmployeeMutation.isPending ? "Saving..." : "Save Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD SALARY PAYOUT MODAL */}
      {payingStaff && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-3">
            <button
              type="button"
              onClick={() => setPayingStaff(null)}
              className="absolute right-4 top-4 text-[#94A3B8] hover:text-[#475569] p-1 cursor-pointer"
            >
              <X size={18} />
            </button>
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                {payingStaff.branchCode} · {monthYear}
              </span>
              <h3 className="font-serif font-bold text-lg text-[#123D28] mt-1">
                Salary Payout — {payingStaff.name}
              </h3>
              <p className="text-[#64748B]">
                {payingStaff.designation} · Base Salary {formatINR(payingStaff.monthlySalary)}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                recordPayrollMutation.mutate({
                  branchId: payingStaff.branchId,
                  employeeId: payingStaff.id,
                  monthYear,
                  bonus: Number(bonus || 0),
                  deductions: Number(deductions || 0),
                  paidAmount: Number(paidAmount || 0),
                  paymentMode,
                  notes: payNotes,
                });
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Bonus / Overtime (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={bonus}
                    onChange={(e) => setBonus(Number(e.target.value) || 0)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Deductions / Advance (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={deductions}
                    onChange={(e) => setDeductions(Number(e.target.value) || 0)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#FAF8F2] border border-[#E2E8F0] flex items-center justify-between font-bold text-[#123D28]">
                <span className="flex items-center gap-1"><IndianRupee size={13} /> Net Payable:</span>
                <span className="font-mono text-sm">
                  {formatINR(Math.max(0, (payingStaff.monthlySalary || 0) + Number(bonus || 0) - Number(deductions || 0)))}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Amount Paid Now (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(Number(e.target.value) || 0)}
                    className="w-full p-2 bg-white border border-emerald-300 rounded-md font-mono font-bold text-[#123D28]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as any)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-semibold"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK">Bank Transfer</option>
                    <option value="CARD">Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Notes</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Optional remarks..."
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setPayingStaff(null)}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordPayrollMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#123D28] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {recordPayrollMutation.isPending ? "Recording..." : "Save Payout"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
