import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  FileText,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  Lock,
  Ban,
  Upload,
  Image as ImageIcon,
} from "lucide-react";

const DURATION_PRESETS = [
  { label: "15 Mins", minutes: 15 },
  { label: "30 Mins", minutes: 30 },
  { label: "1 Hour", minutes: 60 },
  { label: "4 Hours", minutes: 240 },
  { label: "24 Hours", minutes: 1440 },
  { label: "7 Days", minutes: 10080 },
];

export default function RetailDocsAdminTab() {
  const { data: docs = [], refetch: refetchDocs } = trpc.admin.retail.docs.listDocs.useQuery();
  const { data: requests = [], refetch: refetchRequests } = trpc.admin.retail.docs.listRequests.useQuery();

  // Allocation controls per request ID
  const [selectedDocByReq, setSelectedDocByReq] = useState<Record<string, string>>({});
  const [minutesByReq, setMinutesByReq] = useState<Record<string, number>>({});
  const [notesByReq, setNotesByReq] = useState<Record<string, string>>({});

  // Document Editor Modal State
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [editingDocId, setEditingDocId] = useState<string | undefined>(undefined);
  const [docTitle, setDocTitle] = useState("");
  const [docType, setDocType] = useState("AGREEMENT");
  const [docDesc, setDocDesc] = useState("");
  const [docContent, setDocContent] = useState("");
  const [docFileUrl, setDocFileUrl] = useState("");
  const [docActive, setDocActive] = useState(true);

  const allocateMutation = trpc.admin.retail.docs.allocateAccess.useMutation({
    onSuccess: (res) => {
      toast.success(`Allocated view-only access to ${res?.branchCode} until ${res?.expiresAt ? new Date(res.expiresAt).toLocaleString() : ""}`);
      refetchRequests();
    },
    onError: (err) => toast.error(err.message || "Failed to allocate access"),
  });

  const revokeMutation = trpc.admin.retail.docs.revokeAccess.useMutation({
    onSuccess: (res) => {
      toast.info(`Request ${res?.id} marked as ${res?.status}`);
      refetchRequests();
    },
    onError: (err) => toast.error(err.message || "Failed to update request"),
  });

  const saveDocMutation = trpc.admin.retail.docs.saveDoc.useMutation({
    onSuccess: () => {
      toast.success(editingDocId ? "Agreement document updated" : "Agreement document created");
      setIsDocModalOpen(false);
      refetchDocs();
    },
    onError: (err) => toast.error(err.message || "Failed to save agreement document"),
  });

  const deleteDocMutation = trpc.admin.retail.docs.deleteDoc.useMutation({
    onSuccess: () => {
      toast.success("Agreement document deleted");
      refetchDocs();
    },
    onError: (err) => toast.error(err.message || "Failed to delete document"),
  });

  const openNewDocModal = () => {
    setEditingDocId(undefined);
    setDocTitle("");
    setDocType("AGREEMENT");
    setDocDesc("");
    setDocContent("");
    setDocFileUrl("");
    setDocActive(true);
    setIsDocModalOpen(true);
  };

  const openEditDocModal = (doc: any) => {
    setEditingDocId(doc.id);
    setDocTitle(doc.title || "");
    setDocType(doc.docType || "AGREEMENT");
    setDocDesc(doc.description || "");
    setDocContent(doc.content || "");
    setDocFileUrl(doc.fileUrl || "");
    setDocActive(doc.isActive !== false);
    setIsDocModalOpen(true);
  };

  const pendingCount = requests.filter((r: any) => r.status === "PENDING").length;
  const activeCount = requests.filter((r: any) => r.isAccessible).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFDF8] border border-[#DEDFD5] rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#123D28]/10 text-[#123D28]">
              Content &amp; Settings
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-800">
              Time-Limited View-Only Permissions
            </span>
          </div>
          <h2 className="font-serif text-xl font-bold text-[#123D28] flex items-center gap-2">
            <ShieldCheck size={20} /> Retail Store Docs &amp; Agreement Permissions
          </h2>
          <p className="text-xs text-[#6C7167] mt-0.5">
            Approve retail branch requests for agreement documents and allocate strict view-only access windows.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              refetchRequests();
              refetchDocs();
            }}
            className="px-3 py-2 rounded-lg border border-[#DEDFD5] bg-white hover:bg-[#F7F5EE] text-xs font-semibold text-[#123D28] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} /> Refresh
          </button>
          <button
            type="button"
            onClick={openNewDocModal}
            className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus size={14} /> Add Agreement Document
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DEDFD5] rounded-xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7167]">Pending Requests</p>
          <p className="font-serif text-2xl font-bold text-amber-700 mt-1">{pendingCount}</p>
        </div>
        <div className="bg-white border border-[#DEDFD5] rounded-xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7167]">Active View Allocations</p>
          <p className="font-serif text-2xl font-bold text-emerald-700 mt-1">{activeCount}</p>
        </div>
        <div className="bg-white border border-[#DEDFD5] rounded-xl p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6C7167]">Agreement Documents</p>
          <p className="font-serif text-2xl font-bold text-[#123D28] mt-1">{docs.length}</p>
        </div>
      </div>

      {/* Section 1: Retail Branch Document Requests & Time Allocation */}
      <div className="bg-white border border-[#DEDFD5] rounded-2xl p-5 shadow-xs space-y-4">
        <div>
          <h3 className="font-serif text-base font-bold text-[#123D28] flex items-center gap-2">
            <Clock size={17} /> Retail Branch Document Requests &amp; Time Allocation
          </h3>
          <p className="text-xs text-[#6C7167]">
            Allocate how long a retail branch can view an agreement document. Access expires automatically after the allocated time.
          </p>
        </div>

        {requests.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DEDFD5] bg-[#FAF8F2] p-8 text-center text-xs text-[#6C7167]">
            No agreement document requests from retail branches yet.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req: any) => {
              const selectedDocId = selectedDocByReq[req.id] || req.docId || docs[0]?.id || "";
              const allocatedMinutes = minutesByReq[req.id] ?? req.allocatedMinutes ?? 60;
              const adminNotes = notesByReq[req.id] ?? req.adminNotes ?? "";

              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#FCFBF8] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#123D28] text-white">
                          {req.branchCode}
                        </span>
                        <span className="font-bold text-sm text-[#123D28]">{req.branchName}</span>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                            req.status === "PENDING"
                              ? "bg-amber-100 text-amber-800"
                              : req.isAccessible
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {req.isAccessible ? `ACTIVE · ${Math.ceil(req.remainingSeconds / 60)}m left` : req.status}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#0F172A] mt-1.5">
                        Requested: {req.requestedDocTitle}
                      </p>
                      {req.reason && (
                        <p className="text-xs text-[#64748B] mt-0.5">Reason: {req.reason}</p>
                      )}
                      <p className="text-[11px] text-[#94A3B8] mt-1">
                        Requested by {req.requestedBy} on {new Date(req.createdAt).toLocaleString()}
                        {req.expiresAt && ` · Expires: ${new Date(req.expiresAt).toLocaleString()}`}
                      </p>
                    </div>
                  </div>

                  {/* Allocation Controls */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-[#E2E8F0] items-end">
                    <div className="md:col-span-4">
                      <label className="block text-[10px] font-bold text-[#64748B] uppercase mb-1">
                        Agreement Document to Grant
                      </label>
                      <select
                        value={selectedDocId}
                        onChange={(e) =>
                          setSelectedDocByReq((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
                      >
                        {docs.map((d: any) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-3">
                      <label className="block text-[10px] font-bold text-[#64748B] uppercase mb-1">
                        Allocate View Duration
                      </label>
                      <select
                        value={allocatedMinutes}
                        onChange={(e) =>
                          setMinutesByReq((prev) => ({ ...prev, [req.id]: Number(e.target.value) }))
                        }
                        className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
                      >
                        {DURATION_PRESETS.map((p) => (
                          <option key={p.minutes} value={p.minutes}>
                            {p.label} ({p.minutes} mins)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-[#64748B] uppercase mb-1">
                        Custom Mins
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={43200}
                        value={allocatedMinutes}
                        onChange={(e) =>
                          setMinutesByReq((prev) => ({
                            ...prev,
                            [req.id]: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label className="block text-[10px] font-bold text-[#64748B] uppercase mb-1">
                        Admin Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={adminNotes}
                        onChange={(e) =>
                          setNotesByReq((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="e.g. Approved for audit"
                        className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {req.isAccessible && (
                      <button
                        type="button"
                        onClick={() =>
                          revokeMutation.mutate({
                            requestId: req.id,
                            status: "REVOKED",
                            adminNotes,
                          })
                        }
                        disabled={revokeMutation.isPending}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Ban size={13} /> Revoke Access
                      </button>
                    )}

                    {req.status === "PENDING" && (
                      <button
                        type="button"
                        onClick={() =>
                          revokeMutation.mutate({
                            requestId: req.id,
                            status: "REJECTED",
                            adminNotes,
                          })
                        }
                        disabled={revokeMutation.isPending}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle size={13} /> Reject
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedDocId) {
                          toast.error("Please select an agreement document first");
                          return;
                        }
                        allocateMutation.mutate({
                          requestId: req.id,
                          docId: selectedDocId,
                          allocatedMinutes,
                          adminNotes: adminNotes || undefined,
                        });
                      }}
                      disabled={allocateMutation.isPending}
                      className="px-4 py-1.5 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <CheckCircle2 size={14} />
                      {req.isAccessible ? "Update / Extend Time" : "Approve & Allocate View Time"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Store Agreement Documents Library */}
      <div className="bg-white border border-[#DEDFD5] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-serif text-base font-bold text-[#123D28] flex items-center gap-2">
              <FileText size={17} /> Store Agreement Documents Library
            </h3>
            <p className="text-xs text-[#6C7167]">
              Manage agreement documents available for branch request and view-only allocation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {docs.map((doc: any) => (
            <div
              key={doc.id}
              className="rounded-xl border border-[#E2E8F0] bg-[#FAF8F2] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#123D28]/10 text-[#123D28]">
                    {doc.docType}
                  </span>
                  <span className="text-[10px] font-semibold text-[#64748B] flex items-center gap-1">
                    <Lock size={11} /> View-Only in Retail
                  </span>
                </div>
                <h4 className="font-serif font-bold text-sm text-[#123D28]">{doc.title}</h4>
                {doc.description && (
                  <p className="text-xs text-[#64748B] mt-1">{doc.description}</p>
                )}
                {doc.fileUrl && (
                  <div className="mt-2.5 rounded-lg border border-[#E2E8F0] bg-white p-1.5 overflow-hidden">
                    <img
                      src={doc.fileUrl}
                      alt={doc.title}
                      className="w-full h-28 object-contain rounded"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => openEditDocModal(doc)}
                  className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 size={12} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete "${doc.title}"?`)) {
                      deleteDocMutation.mutate({ id: doc.id });
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add/Edit Agreement Document Modal */}
      {isDocModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <h3 className="font-serif text-lg font-bold text-[#123D28]">
              {editingDocId ? "Edit Agreement Document" : "Add Agreement Document"}
            </h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveDocMutation.mutate({
                  id: editingDocId,
                  title: docTitle,
                  docType,
                  description: docDesc || undefined,
                  content: docContent,
                  fileUrl: docFileUrl.trim() || null,
                  isActive: docActive,
                });
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1 text-[#0F172A]">Document Title</label>
                  <input
                    type="text"
                    required
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="e.g. Store Franchise Agreement 2026"
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:outline-none focus:border-[#123D28]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Document Type</label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:outline-none focus:border-[#123D28]"
                  >
                    <option value="AGREEMENT">Agreement</option>
                    <option value="LEASE_AGREEMENT">Lease Agreement</option>
                    <option value="LICENSE">License / Permit</option>
                    <option value="COMPLIANCE">Compliance Policy</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Short Description</label>
                <input
                  type="text"
                  value={docDesc}
                  onChange={(e) => setDocDesc(e.target.value)}
                  placeholder="Summary visible in branch request catalog"
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:outline-none focus:border-[#123D28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">
                  Agreement Content (View-Only Text)
                </label>
                <textarea
                  required
                  rows={6}
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Enter the full agreement clauses..."
                  className="w-full p-2.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:outline-none focus:border-[#123D28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">
                  Document Image / Scan (Displayed View-Only in Retail)
                </label>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#123D28]/30 bg-[#FAF8F2] hover:bg-[#123D28] hover:text-white text-[#123D28] font-bold text-xs cursor-pointer transition-colors">
                      <Upload size={13} /> Upload Image
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 4 * 1024 * 1024) {
                            toast.error("Please select an image smaller than 4 MB");
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === "string") {
                              setDocFileUrl(reader.result);
                              toast.success(`Attached "${file.name}"`);
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>

                    {docFileUrl && (
                      <button
                        type="button"
                        onClick={() => setDocFileUrl("")}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer"
                      >
                        Remove Image
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    value={docFileUrl}
                    onChange={(e) => setDocFileUrl(e.target.value)}
                    placeholder="Or paste image URL (/images/docs/... or https://...)"
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:outline-none focus:border-[#123D28]"
                  />

                  {docFileUrl ? (
                    <div className="rounded-xl border border-[#CBD5E1] bg-[#FAF8F2] p-2">
                      <img
                        src={docFileUrl}
                        alt="Agreement preview"
                        className="w-full max-h-48 object-contain rounded-lg bg-white"
                      />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3 text-[11px] text-[#64748B] flex items-center gap-2">
                      <ImageIcon size={14} /> No image attached yet. Upload a scan or paste an image URL.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setIsDocModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveDocMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold cursor-pointer"
                >
                  {saveDocMutation.isPending ? "Saving..." : "Save Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
