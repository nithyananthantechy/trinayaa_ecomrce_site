import React, { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Phone,
  Plus,
  Search,
  Trash2,
  FileText,
  Lock,
  Eye,
  Clock,
  Send,
  X,
  BookOpen,
  ShieldAlert,
} from "lucide-react";

type ContactCategory =
  | "CLIENT"
  | "EVERY_NUMBER"
  | "MANAGER"
  | "SHOP_OWNER"
  | "LINEMAN"
  | "MEDICAL"
  | "FIRE_STATION";

const CONTACT_CATEGORIES: Array<{ value: ContactCategory; label: string }> = [
  { value: "CLIENT", label: "Client" },
  { value: "EVERY_NUMBER", label: "Every Number" },
  { value: "MANAGER", label: "Manager" },
  { value: "SHOP_OWNER", label: "Shop Owner" },
  { value: "LINEMAN", label: "Lineman" },
  { value: "MEDICAL", label: "Medical" },
  { value: "FIRE_STATION", label: "Fire Station" },
];

const CATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  CONTACT_CATEGORIES.map((c) => [c.value, c.label])
);

function formatRemainingTime(seconds: number): string {
  if (seconds <= 0) return "Expired";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m left`;
  if (mins > 0) return `${mins}m ${secs}s left`;
  return `${secs}s left`;
}

export default function RetailDirectoryModule({ branchCode }: { branchCode?: string }) {
  const [subTab, setSubTab] = useState<"contacts" | "docs">("contacts");

  // ==========================================
  // 1. CONTACTS STATE & QUERIES
  // ==========================================
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [contactSearch, setContactSearch] = useState("");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCategory, setNewCategory] = useState<ContactCategory>("CLIENT");
  const [newNotes, setNewNotes] = useState("");

  const { data: contacts = [], refetch: refetchContacts } =
    trpc.retail.directory.listContacts.useQuery({ category: selectedCategory });

  const createContactMutation = trpc.retail.directory.createContact.useMutation({
    onSuccess: () => {
      toast.success("Contact added to directory");
      setNewName("");
      setNewPhone("");
      setNewNotes("");
      refetchContacts();
    },
    onError: (err) => toast.error(err.message || "Failed to add contact"),
  });

  const deleteContactMutation = trpc.retail.directory.deleteContact.useMutation({
    onSuccess: () => {
      toast.success("Contact removed");
      refetchContacts();
    },
    onError: (err) => toast.error(err.message || "Failed to delete contact"),
  });

  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c: any) =>
        (c.name || "").toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q) ||
        (c.notes || "").toLowerCase().includes(q)
    );
  }, [contacts, contactSearch]);

  // ==========================================
  // 2. STORE DOCS (AGREEMENT DOCUMENTS)
  // ==========================================
  const [selectedCatalogDocId, setSelectedCatalogDocId] = useState<string>("");
  const [customDocTitle, setCustomDocTitle] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [viewingRequestId, setViewingRequestId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { data: catalogDocs = [] } = trpc.retail.docs.listCatalog.useQuery();
  const { data: myRequests = [], refetch: refetchMyRequests } =
    trpc.retail.docs.listMyRequests.useQuery(undefined, {
      refetchInterval: 15000,
    });

  const requestAccessMutation = trpc.retail.docs.requestAccess.useMutation({
    onSuccess: () => {
      toast.success("Agreement document request sent to Super Admin");
      setCustomDocTitle("");
      setRequestReason("");
      refetchMyRequests();
    },
    onError: (err) => toast.error(err.message || "Failed to request document"),
  });

  const {
    data: viewedPayload,
    isLoading: viewLoading,
    error: viewError,
  } = trpc.retail.docs.viewDocument.useQuery(
    { requestId: viewingRequestId || "" },
    { enabled: Boolean(viewingRequestId), retry: false }
  );

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden flex flex-col">
      {/* Module Header */}
      <div className="px-6 py-4 bg-gradient-to-r from-[#123D28] to-[#1E5638] text-white flex flex-wrap items-center justify-between gap-4 border-b border-emerald-900">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-xs flex items-center justify-center border border-white/20">
            <BookOpen size={20} className="text-white" />
          </div>
          <div>
            <h2 className="font-serif font-bold text-lg text-white tracking-wide">
              Retail Directory
            </h2>
            <p className="text-xs text-white/80">
              Branch Contacts by Category &amp; Time-Allocated Agreement Store Docs
            </p>
          </div>
        </div>

        {/* Split into 2 tabs: Contacts | Store Docs */}
        <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-xl border border-white/20">
          <button
            type="button"
            onClick={() => setSubTab("contacts")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              subTab === "contacts"
                ? "bg-white text-[#123D28] shadow-xs"
                : "text-white/90 hover:bg-white/10"
            }`}
          >
            <Phone size={13} /> Contacts
          </button>
          <button
            type="button"
            onClick={() => setSubTab("docs")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              subTab === "docs"
                ? "bg-white text-[#123D28] shadow-xs"
                : "text-white/90 hover:bg-white/10"
            }`}
          >
            <FileText size={13} /> Store Docs
          </button>
        </div>
      </div>

      {/* ========================================== */}
      {/* TAB 1: CONTACTS                            */}
      {/* ========================================== */}
      {subTab === "contacts" && (
        <div className="p-5 sm:p-6 space-y-5">
          {/* Add Contact Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newName.trim() || !newPhone.trim()) {
                toast.error("Please enter contact name and phone number");
                return;
              }
              createContactMutation.mutate({
                category: newCategory,
                name: newName.trim(),
                phone: newPhone.trim(),
                notes: newNotes.trim() || undefined,
              });
            }}
            className="bg-[#FAF8F2] border border-[#E2E8F0] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
          >
            <div className="lg:col-span-3">
              <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as ContactCategory)}
                className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
              >
                {CONTACT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-3">
              <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                Contact Name
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Name / Station"
                className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                Phone Number
              </label>
              <input
                type="text"
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+91..."
                className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Shift / Area"
                className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
              />
            </div>
            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={createContactMutation.isPending}
                className="w-full py-2 px-3 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} /> Add Contact
              </button>
            </div>
          </form>

          {/* Category Filter Pills + Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory("ALL")}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  selectedCategory === "ALL"
                    ? "bg-[#123D28] text-white border-[#123D28]"
                    : "bg-white text-[#64748B] border-[#CBD5E1] hover:border-[#123D28]"
                }`}
              >
                All
              </button>
              {CONTACT_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setSelectedCategory(cat.value)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    selectedCategory === cat.value
                      ? "bg-[#123D28] text-white border-[#123D28]"
                      : "bg-white text-[#64748B] border-[#CBD5E1] hover:border-[#123D28]"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64 shrink-0">
              <Search size={14} className="absolute left-3 top-2.5 text-[#94A3B8]" />
              <input
                type="text"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Search contacts..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:bg-white focus:outline-none focus:border-[#123D28]"
              />
            </div>
          </div>

          {/* Contacts Grid */}
          {filteredContacts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#FAF8F2] p-8 text-center text-xs text-[#64748B]">
              No contacts found in this category. Add your branch Client, Manager, Shop Owner, Lineman, Medical, or Fire Station numbers above.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredContacts.map((c: any) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex flex-col justify-between gap-3 shadow-2xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FAF8F2] text-[#123D28] border border-[#E2E8F0]">
                        {CATEGORY_LABEL_MAP[c.category] || c.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteContactMutation.mutate({ id: c.id })}
                        className="text-[#94A3B8] hover:text-rose-600 p-1 cursor-pointer"
                        title="Delete Contact"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <h4 className="font-serif font-bold text-sm text-[#123D28]">{c.name}</h4>
                    {c.notes && <p className="text-xs text-[#64748B] mt-0.5">{c.notes}</p>}
                  </div>

                  <a
                    href={`tel:${String(c.phone || "").replace(/[^0-9+]/g, "")}`}
                    className="inline-flex items-center gap-2 text-xs font-bold text-[#123D28] bg-[#FAF8F2] hover:bg-[#123D28] hover:text-white border border-[#E2E8F0] px-3 py-2 rounded-lg transition-colors"
                  >
                    <Phone size={13} /> {c.phone}
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================== */}
      {/* TAB 2: STORE DOCS (AGREEMENT DOCUMENTS)    */}
      {/* ========================================== */}
      {subTab === "docs" && (
        <div className="p-5 sm:p-6 space-y-5">
          {/* Request Agreement Document Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const selectedCatalog = catalogDocs.find((d: any) => d.id === selectedCatalogDocId);
              const title = customDocTitle.trim() || selectedCatalog?.title || "";
              if (!title) {
                toast.error("Please choose an agreement document or enter a document title");
                return;
              }
              requestAccessMutation.mutate({
                docId: selectedCatalog?.id,
                requestedDocTitle: title,
                reason: requestReason.trim() || undefined,
              });
            }}
            className="bg-[#FAF8F2] border border-[#E2E8F0] rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-serif font-bold text-sm text-[#123D28] flex items-center gap-1.5">
                  <Lock size={14} /> Request Agreement Document (View-Only)
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Agreement documents require Super Admin approval and are only viewable for the allocated time window.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                  Select Store Agreement
                </label>
                <select
                  value={selectedCatalogDocId}
                  onChange={(e) => setSelectedCatalogDocId(e.target.value)}
                  className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
                >
                  <option value="">-- Choose Document / Custom --</option>
                  {catalogDocs.map((d: any) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                  Or Custom Title
                </label>
                <input
                  type="text"
                  value={customDocTitle}
                  onChange={(e) => setCustomDocTitle(e.target.value)}
                  placeholder="Optional custom doc name"
                  className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                  Reason for Viewing
                </label>
                <input
                  type="text"
                  value={requestReason}
                  onChange={(e) => setRequestReason(e.target.value)}
                  placeholder="e.g. Store inspection / audit"
                  className="w-full p-2 text-xs bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#123D28]"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={requestAccessMutation.isPending}
                  className="w-full py-2 px-3 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send size={13} /> Request
                </button>
              </div>
            </div>
          </form>

          {/* Branch Document Requests & Allocated Access List */}
          <div className="space-y-3">
            <h3 className="font-serif font-bold text-sm text-[#123D28]">
              Branch Store Document Requests &amp; View Permissions
            </h3>

            {myRequests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#FAF8F2] p-8 text-center text-xs text-[#64748B]">
                No agreement document requests yet. Submit a request above for Super Admin time allocation.
              </div>
            ) : (
              <div className="space-y-2.5">
                {myRequests.map((req: any) => {
                  const expiresMs = req.expiresAt ? new Date(req.expiresAt).getTime() : 0;
                  const liveRemainingSec =
                    req.status === "APPROVED" && expiresMs > nowTick
                      ? Math.max(0, Math.floor((expiresMs - nowTick) / 1000))
                      : 0;
                  const canView = req.status === "APPROVED" && liveRemainingSec > 0;

                  return (
                    <div
                      key={req.id}
                      className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-serif font-bold text-sm text-[#123D28]">
                            {req.requestedDocTitle}
                          </h4>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                              canView
                                ? "bg-emerald-100 text-emerald-800"
                                : req.status === "PENDING"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {canView
                              ? `Viewable · ${formatRemainingTime(liveRemainingSec)}`
                              : req.status === "APPROVED"
                                ? "EXPIRED"
                                : req.status}
                          </span>
                        </div>
                        {req.reason && (
                          <p className="text-xs text-[#64748B]">Reason: {req.reason}</p>
                        )}
                        <p className="text-[11px] text-[#94A3B8] flex items-center gap-1.5 flex-wrap">
                          <Clock size={11} />
                          <span>Requested {new Date(req.createdAt).toLocaleString()}</span>
                          {req.expiresAt && (
                            <span>· Access Window Ends: {new Date(req.expiresAt).toLocaleString()}</span>
                          )}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {canView ? (
                          <button
                            type="button"
                            onClick={() => setViewingRequestId(req.id)}
                            className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                          >
                            <Eye size={14} /> View Document (Read-Only)
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold">
                            <Lock size={13} />
                            {req.status === "PENDING"
                              ? "Awaiting Admin Allocation"
                              : "Access Locked"}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Read-Only Agreement Document Viewer Modal */}
      {viewingRequestId && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl select-none">
            <div className="px-5 py-3.5 bg-[#123D28] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Lock size={16} className="shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-serif font-bold text-sm truncate">
                    {viewedPayload?.document?.title || "Store Agreement Document"}
                  </h3>
                  <p className="text-[10px] text-white/80">
                    READ-ONLY · {branchCode || "RETAIL"} · Viewing expires{" "}
                    {viewedPayload?.request?.expiresAt
                      ? new Date(viewedPayload.request.expiresAt).toLocaleString()
                      : "soon"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingRequestId(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                aria-label="Close document viewer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs text-[#0F172A]">
              {viewLoading ? (
                <div className="p-8 text-center text-[#64748B]">Loading protected agreement document...</div>
              ) : viewError ? (
                <div className="p-6 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                  <ShieldAlert size={16} />
                  <span>{viewError.message}</span>
                </div>
              ) : (
                <>
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] font-semibold text-amber-900 flex items-center justify-between">
                    <span>Strict View-Only Mode (Downloading &amp; Editing Disabled)</span>
                    <span className="font-mono">
                      {formatRemainingTime(
                        viewedPayload?.request?.expiresAt
                          ? Math.max(
                              0,
                              Math.floor(
                                (new Date(viewedPayload.request.expiresAt).getTime() - nowTick) / 1000
                              )
                            )
                          : 0
                      )}
                    </span>
                  </div>

                  {viewedPayload?.document?.fileUrl && (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#FAF8F2] p-2.5 overflow-hidden">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
                        Attached Agreement Scan / Document Image (View-Only)
                      </p>
                      {String(viewedPayload.document.fileUrl).startsWith("data:application/pdf") ||
                      String(viewedPayload.document.fileUrl).toLowerCase().endsWith(".pdf") ? (
                        <iframe
                          src={`${viewedPayload.document.fileUrl}#toolbar=0&navpanes=0`}
                          title={viewedPayload.document.title}
                          className="w-full h-80 rounded-lg border border-[#E2E8F0] bg-white"
                        />
                      ) : (
                        <img
                          src={viewedPayload.document.fileUrl}
                          alt={viewedPayload.document.title}
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                          className="w-full max-h-96 object-contain rounded-lg bg-white pointer-events-none select-none"
                        />
                      )}
                    </div>
                  )}

                  <div className="rounded-xl border border-[#E2E8F0] bg-[#FAF8F2] p-4 whitespace-pre-wrap leading-relaxed font-sans text-xs text-[#0F172A]">
                    {viewedPayload?.document?.content}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
