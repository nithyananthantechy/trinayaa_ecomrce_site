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
    () => docs.length > 0 && docs.every((d: any) => selectedIds.includes(d.id)),
    [docs, selectedIds]
  );

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(docs.map((d: any) => d.id));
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

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Top Toolbar: Search + Financial Year + Month + New Doc */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Bar */}
          <div className="relative flex-1 min-w-[220px]">
            <Search size={15} className="absolute left-3 top-2.5 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search file name, description, month..."
              className="w-full pl-9 pr-3 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:outline-none focus:border-[#123D28]"
            />
          </div>

          {/* Financial Year Dropdown */}
          <select
            value={financialYear}
            onChange={(e) => setFinancialYear(e.target.value)}
            aria-label="Financial Year"
            className="px-3 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg font-semibold text-[#0F172A] focus:outline-none focus:border-[#123D28]"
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
            className="px-3 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg font-semibold text-[#0F172A] focus:outline-none focus:border-[#123D28]"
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
            className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus size={15} /> New Doc
          </button>
        </div>

        {/* Below Toolbar: Download Selected Files */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSelected}
              disabled={selectedIds.length === 0}
              className={`px-3.5 py-1.5 rounded-lg font-bold flex items-center gap-1.5 border transition-colors ${
                selectedIds.length > 0
                  ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300 cursor-pointer"
                  : "bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed"
              }`}
            >
              <Download size={14} />
              Download Selected ({selectedIds.length})
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                Clear selection
              </button>
            )}
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            Showing <span className="font-bold text-[#0F172A]">{docs.length}</span> document(s)
          </div>
        </div>
      </div>

      {/* Table Layout */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all documents"
                    className="w-4 h-4 accent-[#123D28] cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3">Month</th>
                <th className="py-3 px-3">What File Is That</th>
                <th className="py-3 px-3">Filing Status</th>
                <th className="py-3 px-4 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#64748B]">
                    Loading files &amp; billings...
                  </td>
                </tr>
              ) : docs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#64748B]">
                    <FolderOpen size={28} className="mx-auto mb-2 text-slate-300" />
                    <div className="font-semibold text-[#0F172A]">No documents found</div>
                    <p className="text-[11px] mt-0.5">Click "New Doc" above to add a file, bill, or filing record.</p>
                  </td>
                </tr>
              ) : (
                docs.map((doc: any) => {
                  const isChecked = selectedIds.includes(doc.id);
                  const isFiled = doc.filingStatus === "FILED";
                  return (
                    <tr
                      key={doc.id}
                      className={`hover:bg-[#F8FAFC] transition-colors ${isChecked ? "bg-emerald-50/40" : ""}`}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelect(doc.id)}
                          aria-label={`Select ${doc.title}`}
                          className="w-4 h-4 accent-[#123D28] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-bold text-[#0F172A]">{doc.month}</div>
                        <div className="text-[10px] font-mono text-[#64748B]">{doc.financialYear}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#123D28] flex items-center gap-1.5">
                          <FileText size={13} className="shrink-0 text-[#64748B]" />
                          <span>{doc.title}</span>
                        </div>
                        {doc.description && (
                          <div className="text-[11px] text-[#64748B] mt-0.5 line-clamp-1">
                            {doc.description}
                          </div>
                        )}
                        {doc.fileName && (
                          <span className="inline-block mt-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {doc.fileName}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            updateStatusMutation.mutate({
                              id: doc.id,
                              filingStatus: isFiled ? "PENDING" : "FILED",
                            })
                          }
                          title="Click to toggle filing status"
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                            isFiled
                              ? "bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200"
                              : "bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-200"
                          }`}
                        >
                          {isFiled ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                          {isFiled ? "Filed" : "Pending"}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setViewingDoc(doc)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-[#123D28] text-[#123D28] hover:text-white border border-[#CBD5E1] font-bold transition-colors cursor-pointer"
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
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setIsNewOpen(false)}
              className="absolute right-4 top-4 text-[#94A3B8] hover:text-[#475569] p-1 cursor-pointer"
            >
              <X size={18} />
            </button>

            <h3 className="font-serif font-bold text-lg text-[#123D28] mb-1">Add New Document / Billing</h3>
            <p className="text-[#64748B] mb-4">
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
                  <label className="block font-semibold mb-1 text-[#0F172A]">Financial Year</label>
                  <select
                    value={newFy}
                    onChange={(e) => setNewFy(e.target.value)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-semibold"
                  >
                    {FINANCIAL_YEARS.map((fy) => (
                      <option key={fy} value={fy}>
                        {fy}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Month</label>
                  <select
                    value={newMonth}
                    onChange={(e) => setNewMonth(e.target.value)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-semibold"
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
                <label className="block font-semibold mb-1 text-[#0F172A]">What File Is That (Title) *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. GSTR-3B Return, Electricity Bill, Supplier Invoice"
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md focus:bg-white focus:outline-none focus:border-[#123D28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Description of What</label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Enter details, bill number, amount, or notes..."
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md focus:bg-white focus:outline-none focus:border-[#123D28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Filing Status</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewStatus("FILED")}
                    className={`py-2 px-3 rounded-lg border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      newStatus === "FILED"
                        ? "bg-emerald-100 border-emerald-500 text-emerald-900"
                        : "bg-white border-[#CBD5E1] text-[#64748B]"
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
                        : "bg-white border-[#CBD5E1] text-[#64748B]"
                    }`}
                  >
                    <XCircle size={14} /> Pending (Red)
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Upload Image or Document</label>
                <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-[#CBD5E1] rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] cursor-pointer transition-colors">
                  <Upload size={18} className="text-[#123D28] mb-1" />
                  <span className="font-semibold text-[#0F172A]">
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
                    className="mt-2 max-h-40 rounded-lg border border-[#E2E8F0] object-contain"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setIsNewOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-[#475569] font-semibold cursor-pointer"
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
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setViewingDoc(null)}
              className="absolute right-4 top-4 text-[#94A3B8] hover:text-[#475569] p-1 cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                  {viewingDoc.financialYear} · {viewingDoc.month}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    viewingDoc.filingStatus === "FILED"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {viewingDoc.filingStatus === "FILED" ? "Filed" : "Pending"}
                </span>
              </div>
              <h3 className="font-serif font-bold text-lg text-[#123D28]">{viewingDoc.title}</h3>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="text-[10px] font-bold uppercase text-[#64748B] mb-1">Description</div>
              <p className="text-[#0F172A] whitespace-pre-wrap">
                {viewingDoc.description || "No description provided."}
              </p>
            </div>

            {viewingDoc.fileData ? (
              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase text-[#64748B]">
                  Attachment: {viewingDoc.fileName}
                </div>
                {viewingDoc.fileType?.startsWith("image/") ? (
                  <img
                    src={viewingDoc.fileData}
                    alt={viewingDoc.title}
                    className="w-full max-h-80 rounded-xl border border-[#E2E8F0] object-contain bg-[#F8FAFC]"
                  />
                ) : (
                  <div className="p-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#0F172A] truncate">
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
              <div className="p-3 rounded-xl border border-dashed border-[#CBD5E1] text-[#64748B] text-center">
                No image or file attached to this record.
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-[#F1F5F9]">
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
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-bold flex items-center gap-1 cursor-pointer"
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
