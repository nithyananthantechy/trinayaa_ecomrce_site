import React, { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Search,
  Plus,
  Download,
  Eye,
  FileText,
  X,
  Upload,
  CheckCircle2,
  XCircle,
  Trash2,
  FolderOpen,
} from "lucide-react";

const FINANCIAL_YEARS = ["FY 2024-25", "FY 2025-26", "FY 2026-27", "FY 2027-28"];
const MONTHS = [
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
  "January",
  "February",
  "March",
];

export default function FilesBillingsTab() {
  const [search, setSearch] = useState("");
  const [financialYear, setFinancialYear] = useState("ALL");
  const [month, setMonth] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "FILED" | "PENDING">("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // New Doc Modal State
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [newFy, setNewFy] = useState("FY 2026-27");
  const [newMonth, setNewMonth] = useState("December");
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newStatus, setNewStatus] = useState<"FILED" | "PENDING">("PENDING");
  const [newFileName, setNewFileName] = useState("");
  const [newFileType, setNewFileType] = useState("");
  const [newFileData, setNewFileData] = useState("");

  // View Modal State
  const [viewingDoc, setViewingDoc] = useState<any | null>(null);

  const { data: docs = [], isLoading, refetch } = trpc.admin.filesBillings.list.useQuery({
    financialYear,
    month,
    search,
  });

  const visibleDocs = useMemo(() => {
    if (statusFilter === "ALL") return docs;
    return docs.filter((d: any) => d.filingStatus === statusFilter);
  }, [docs, statusFilter]);

  const filedCount = useMemo(
    () => docs.filter((d: any) => d.filingStatus === "FILED").length,
    [docs]
  );
  const pendingCount = useMemo(
    () => docs.filter((d: any) => d.filingStatus !== "FILED").length,
    [docs]
  );

  const createMutation = trpc.admin.filesBillings.create.useMutation({
    onSuccess: () => {
      toast.success("Document saved to Files & Billings");
      setIsNewOpen(false);
      setNewTitle("");
      setNewDescription("");
      setNewStatus("PENDING");
      setNewFileName("");
      setNewFileType("");
      setNewFileData("");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to save document"),
  });

  const updateStatusMutation = trpc.admin.filesBillings.updateStatus.useMutation({
    onSuccess: (updated) => {
      toast.success(`Status updated to ${updated.filingStatus === "FILED" ? "Filed" : "Pending"}`);
      refetch();
      if (viewingDoc && viewingDoc.id === updated.id) {
        setViewingDoc(updated);
      }
    },
    onError: (err) => toast.error(err.message || "Failed to update status"),
  });

  const deleteMutation = trpc.admin.filesBillings.delete.useMutation({
    onSuccess: () => {
      toast.success("Document removed");
      setViewingDoc(null);
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to delete document"),
  });

  const allSelected = useMemo(
    () => visibleDocs.length > 0 && visibleDocs.every((d: any) => selectedIds.includes(d.id)),
    [visibleDocs, selectedIds]
  );

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleDocs.map((d: any) => d.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be under 5 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setNewFileName(file.name);
      setNewFileType(file.type || "application/octet-stream");
      setNewFileData(String(reader.result || ""));
    };
    reader.readAsDataURL(file);
  };

  const downloadSingleDoc = (doc: any) => {
    const link = document.createElement("a");
    if (doc.fileData) {
      link.href = doc.fileData;
      link.download = doc.fileName || `${doc.title.replace(/\s+/g, "_")}`;
    } else {
      const textContent = [
        `Document: ${doc.title}`,
        `Financial Year: ${doc.financialYear}`,
        `Month: ${doc.month}`,
        `Filing Status: ${doc.filingStatus}`,
        `Description: ${doc.description || "-"}`,
      ].join("\n");
      const blob = new Blob([textContent], { type: "text/plain;charset=utf-8" });
      link.href = URL.createObjectURL(blob);
      link.download = `${doc.title.replace(/\s+/g, "_")}_${doc.month}_${doc.financialYear.replace(/\s+/g, "_")}.txt`;
    }
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadSelected = () => {
    const selectedDocs = docs.filter((d: any) => selectedIds.includes(d.id));
    if (selectedDocs.length === 0) {
      toast.error("Please select at least one document to download");
      return;
    }
    selectedDocs.forEach((doc: any, idx: number) => {
      setTimeout(() => downloadSingleDoc(doc), idx * 180);
    });
    toast.success(`Downloading ${selectedDocs.length} selected file(s)`);
  };

  const handleDownloadAll = () => {
    if (visibleDocs.length === 0) {
      toast.error("No documents available to download");
      return;
    }
    visibleDocs.forEach((doc: any, idx: number) => {
      setTimeout(() => downloadSingleDoc(doc), idx * 180);
    });
    toast.success(`Downloading all ${visibleDocs.length} file(s)`);
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* TRINAYAA Header & Summary Strip */}
      <div className="bg-[#FFFDF8] border border-[#DEDFD5] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#AE6A2B]">
              Compliance &amp; Records
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EAF2ED] text-[#123D28] font-bold">
              TRINAYAA Vault
            </span>
          </div>
          <h2 className="font-serif text-xl font-bold text-[#123D28] mt-1 flex items-center gap-2">
            <FolderOpen size={20} className="text-[#123D28]" /> Files &amp; Billings Vault
          </h2>
          <p className="text-[#6C7167] mt-0.5">
            Organize monthly GST filings, bills, and supporting documents by Financial Year and Month.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-[#FBF8F0] border border-[#DEDFD5] text-center min-w-[84px]">
            <div className="text-[10px] font-bold uppercase text-[#6C7167]">Total</div>
            <div className="text-base font-serif font-bold text-[#123D28]">{docs.length}</div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center min-w-[84px]">
            <div className="text-[10px] font-bold uppercase text-emerald-800">Filed</div>
            <div className="text-base font-serif font-bold text-emerald-900">{filedCount}</div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-center min-w-[84px]">
            <div className="text-[10px] font-bold uppercase text-rose-800">Pending</div>
            <div className="text-base font-serif font-bold text-rose-900">{pendingCount}</div>
          </div>
        </div>
      </div>

      {/* Top Toolbar: Search + Financial Year + Month + New Doc */}
      <div className="bg-[#FFFDF8] border border-[#DEDFD5] rounded-2xl p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto_auto] gap-2.5 items-center">
          {/* Search Bar */}
          <div className="relative">
            <Search size={15} className="absolute left-3 top-2.5 text-[#6C7167]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search file name, description, month..."
              className="w-full pl-9 pr-3 py-2 bg-[#FBF8F0] border border-[#DEDFD5] rounded-lg text-[#1A2C20] focus:bg-white focus:outline-none focus:border-[#123D28]"
            />
          </div>

          {/* Financial Year Dropdown */}
          <select
            value={financialYear}
            onChange={(e) => setFinancialYear(e.target.value)}
            aria-label="Financial Year"
            className="px-3 py-2 bg-[#FBF8F0] border border-[#DEDFD5] rounded-lg font-semibold text-[#123D28] focus:bg-white focus:outline-none focus:border-[#123D28]"
          >
            <option value="ALL">All Financial Years</option>
            {FINANCIAL_YEARS.map((fy) => (
              <option key={fy} value={fy}>
                {fy}
              </option>
            ))}
          </select>

          {/* Month Dropdown */}
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Month"
            className="px-3 py-2 bg-[#FBF8F0] border border-[#DEDFD5] rounded-lg font-semibold text-[#123D28] focus:bg-white focus:outline-none focus:border-[#123D28]"
          >
            <option value="ALL">All Months</option>
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          {/* New Doc Button */}
          <button
            type="button"
            onClick={() => setIsNewOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus size={15} /> New Doc
          </button>
        </div>

        {/* Below Toolbar: Download Selected Files & Quick Status Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-[#EFECE4]">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadSelected}
              disabled={selectedIds.length === 0}
              className={`px-3.5 py-1.5 rounded-lg font-bold flex items-center gap-1.5 border transition-colors ${
                selectedIds.length > 0
                  ? "bg-[#123D28] hover:bg-[#1E5638] text-white border-[#123D28] cursor-pointer"
                  : "bg-[#FBF8F0] text-[#9CA396] border-[#DEDFD5] cursor-not-allowed"
              }`}
            >
              <Download size={14} />
              Download Selected ({selectedIds.length})
            </button>
            <button
              type="button"
              onClick={handleDownloadAll}
              disabled={visibleDocs.length === 0}
              className={`px-3.5 py-1.5 rounded-lg font-bold flex items-center gap-1.5 border transition-colors ${
                visibleDocs.length > 0
                  ? "bg-[#EAF2ED] hover:bg-emerald-100 text-[#123D28] border-emerald-300 cursor-pointer"
                  : "bg-[#FBF8F0] text-[#9CA396] border-[#DEDFD5] cursor-not-allowed"
              }`}
            >
              <Download size={14} />
              Download All ({visibleDocs.length})
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[11px] font-semibold text-[#7A1B28] hover:underline cursor-pointer"
              >
                Clear selection
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {(["ALL", "FILED", "PENDING"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer transition-colors ${
                  statusFilter === st
                    ? "bg-[#123D28] text-white border-[#123D28]"
                    : "bg-[#FBF8F0] text-[#6C7167] border-[#DEDFD5] hover:text-[#123D28]"
                }`}
              >
                {st === "ALL" ? "All" : st === "FILED" ? "Filed" : "Pending"}
              </button>
            ))}
            <span className="ml-2 text-[11px] text-[#6C7167] font-medium">
              Showing <strong className="text-[#123D28]">{visibleDocs.length}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Table Layout */}
      <div className="bg-[#FFFDF8] border border-[#DEDFD5] rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FBF8F0] border-b border-[#DEDFD5] text-[11px] uppercase tracking-wider text-[#123D28]">
                <th className="py-3 px-4 w-12 text-center">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all documents"
                    className="w-4 h-4 accent-[#123D28] cursor-pointer align-middle"
                  />
                </th>
                <th className="py-3 px-4 w-44">Month</th>
                <th className="py-3 px-4">What File Is That</th>
                <th className="py-3 px-4 w-40 text-center">Filing Status</th>
                <th className="py-3 px-4 w-28 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#6C7167]">
                    Loading files &amp; billings...
                  </td>
                </tr>
              ) : visibleDocs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#6C7167]">
                    <FolderOpen size={28} className="mx-auto mb-2 text-[#AE6A2B]/50" />
                    <div className="font-semibold text-[#123D28]">No documents found</div>
                    <p className="text-[11px] mt-0.5">Click "New Doc" above to add a file, bill, or filing record.</p>
                  </td>
                </tr>
              ) : (
                visibleDocs.map((doc: any) => {
                  const isChecked = selectedIds.includes(doc.id);
                  const isFiled = doc.filingStatus === "FILED";
                  return (
                    <tr
                      key={doc.id}
                      className={`hover:bg-[#FBF8F0]/70 transition-colors ${isChecked ? "bg-[#EAF2ED]/50" : ""}`}
                    >
                      <td className="py-3.5 px-4 text-center align-middle">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelect(doc.id)}
                          aria-label={`Select ${doc.title}`}
                          className="w-4 h-4 accent-[#123D28] cursor-pointer align-middle"
                        />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                        <div className="font-bold text-[#123D28]">{doc.month}</div>
                        <span className="inline-block mt-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FBF8F0] border border-[#DEDFD5] text-[#AE6A2B] font-semibold">
                          {doc.financialYear}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 align-middle">
                        <div className="font-bold text-[#123D28] flex items-center gap-1.5">
                          <FileText size={14} className="shrink-0 text-[#AE6A2B]" />
                          <span>{doc.title}</span>
                        </div>
                        {doc.description && (
                          <div className="text-[11px] text-[#6C7167] mt-0.5 line-clamp-1">
                            {doc.description}
                          </div>
                        )}
                        {doc.fileName && (
                          <span className="inline-block mt-1 text-[10px] font-mono px-2 py-0.5 rounded bg-[#FBF8F0] border border-[#DEDFD5] text-[#123D28]">
                            {doc.fileName}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-center align-middle">
                        <button
                          type="button"
                          onClick={() =>
                            updateStatusMutation.mutate({
                              id: doc.id,
                              filingStatus: isFiled ? "PENDING" : "FILED",
                            })
                          }
                          title="Click to toggle filing status"
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                            isFiled
                              ? "bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200"
                              : "bg-rose-100 text-rose-900 border-rose-300 hover:bg-rose-200"
                          }`}
                        >
                          {isFiled ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                          {isFiled ? "Filed" : "Pending"}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap align-middle">
                        <button
                          type="button"
                          onClick={() => setViewingDoc(doc)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FBF8F0] hover:bg-[#123D28] text-[#123D28] hover:text-white border border-[#DEDFD5] font-bold transition-colors cursor-pointer"
                        >
                          <Eye size={13} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* NEW DOC MODAL */}
      {isNewOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#FFFDF8] border border-[#DEDFD5] rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setIsNewOpen(false)}
              className="absolute right-4 top-4 text-[#6C7167] hover:text-[#123D28] p-1 cursor-pointer"
            >
              <X size={18} />
            </button>

            <h3 className="font-serif font-bold text-lg text-[#123D28] mb-1">Add New Document / Billing</h3>
            <p className="text-[#6C7167] mb-4">
              Record a monthly filing, bill, or document with description and image/file attachment.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTitle.trim()) {
                  toast.error("Please enter what file this is");
                  return;
                }
                createMutation.mutate({
                  financialYear: newFy,
                  month: newMonth,
                  title: newTitle.trim(),
                  description: newDescription.trim(),
                  filingStatus: newStatus,
                  fileName: newFileName,
                  fileType: newFileType,
                  fileData: newFileData,
                });
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1 text-[#123D28]">Financial Year</label>
                  <select
                    value={newFy}
                    onChange={(e) => setNewFy(e.target.value)}
                    className="w-full p-2 bg-[#FBF8F0] border border-[#DEDFD5] rounded-md font-semibold text-[#1A2C20]"
                  >
                    {FINANCIAL_YEARS.map((fy) => (
                      <option key={fy} value={fy}>
                        {fy}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#123D28]">Month</label>
                  <select
                    value={newMonth}
                    onChange={(e) => setNewMonth(e.target.value)}
                    className="w-full p-2 bg-[#FBF8F0] border border-[#DEDFD5] rounded-md font-semibold text-[#1A2C20]"
                  >
                    {MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#123D28]">What File Is That (Title) *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. GSTR-3B Return, Electricity Bill, Supplier Invoice"
                  className="w-full p-2 bg-[#FBF8F0] border border-[#DEDFD5] rounded-md focus:bg-white focus:outline-none focus:border-[#123D28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#123D28]">Description of What</label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Enter details, bill number, amount, or notes..."
                  className="w-full p-2 bg-[#FBF8F0] border border-[#DEDFD5] rounded-md focus:bg-white focus:outline-none focus:border-[#123D28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#123D28]">Filing Status</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewStatus("FILED")}
                    className={`py-2 px-3 rounded-lg border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      newStatus === "FILED"
                        ? "bg-emerald-100 border-emerald-500 text-emerald-900"
                        : "bg-[#FBF8F0] border-[#DEDFD5] text-[#6C7167]"
                    }`}
                  >
                    <CheckCircle2 size={14} /> Filed (Green)
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewStatus("PENDING")}
                    className={`py-2 px-3 rounded-lg border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      newStatus === "PENDING"
                        ? "bg-rose-100 border-rose-500 text-rose-900"
                        : "bg-[#FBF8F0] border-[#DEDFD5] text-[#6C7167]"
                    }`}
                  >
                    <XCircle size={14} /> Pending (Red)
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#123D28]">Upload Image or Document</label>
                <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-[#DEDFD5] rounded-xl bg-[#FBF8F0] hover:bg-[#F3EDE0]/60 cursor-pointer transition-colors">
                  <Upload size={18} className="text-[#123D28] mb-1" />
                  <span className="font-semibold text-[#123D28]">
                    {newFileName ? newFileName : "Click to upload Image / PDF / DOCX (max 5 MB)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                {newFileData && newFileType.startsWith("image/") && (
                  <img
                    src={newFileData}
                    alt="Preview"
                    className="mt-2 max-h-40 rounded-lg border border-[#DEDFD5] object-contain"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EFECE4]">
                <button
                  type="button"
                  onClick={() => setIsNewOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#DEDFD5] text-[#6C7167] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {createMutation.isPending ? "Saving..." : "Save Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW DOC MODAL */}
      {viewingDoc && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#FFFDF8] border border-[#DEDFD5] rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setViewingDoc(null)}
              className="absolute right-4 top-4 text-[#6C7167] hover:text-[#123D28] p-1 cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#FBF8F0] border border-[#DEDFD5] text-[#AE6A2B] font-bold">
                  {viewingDoc.financialYear} · {viewingDoc.month}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    viewingDoc.filingStatus === "FILED"
                      ? "bg-emerald-100 text-emerald-900"
                      : "bg-rose-100 text-rose-900"
                  }`}
                >
                  {viewingDoc.filingStatus === "FILED" ? "Filed" : "Pending"}
                </span>
              </div>
              <h3 className="font-serif font-bold text-lg text-[#123D28]">{viewingDoc.title}</h3>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FBF8F0] border border-[#DEDFD5]">
              <div className="text-[10px] font-bold uppercase text-[#AE6A2B] mb-1">Description</div>
              <p className="text-[#1A2C20] whitespace-pre-wrap">
                {viewingDoc.description || "No description provided."}
              </p>
            </div>

            {viewingDoc.fileData ? (
              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase text-[#6C7167]">
                  Attachment: {viewingDoc.fileName}
                </div>
                {viewingDoc.fileType?.startsWith("image/") ? (
                  <img
                    src={viewingDoc.fileData}
                    alt={viewingDoc.title}
                    className="w-full max-h-80 rounded-xl border border-[#DEDFD5] object-contain bg-[#FBF8F0]"
                  />
                ) : (
                  <div className="p-4 rounded-xl border border-[#DEDFD5] bg-[#FBF8F0] flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#123D28] truncate">
                      {viewingDoc.fileName || "Attached Document"}
                    </span>
                    <button
                      type="button"
                      onClick={() => downloadSingleDoc(viewingDoc)}
                      className="px-3 py-1.5 rounded-lg bg-[#123D28] text-white font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Download size={13} /> Download
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-xl border border-dashed border-[#DEDFD5] text-[#6C7167] text-center">
                No image or file attached to this record.
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-[#EFECE4]">
              <button
                type="button"
                onClick={() => deleteMutation.mutate({ id: viewingDoc.id })}
                disabled={deleteMutation.isPending}
                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={13} /> Delete
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadSingleDoc(viewingDoc)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#EAF2ED] hover:bg-emerald-100 text-[#123D28] border border-emerald-200 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download size={13} /> Download
                </button>
                <button
                  type="button"
                  onClick={() => setViewingDoc(null)}
                  className="px-4 py-1.5 rounded-lg bg-[#123D28] text-white font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
