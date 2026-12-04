import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Printer,
  Plus,
  Eye,
  Trash2,
  Upload,
  FileText,
  Image as ImageIcon,
  X,
  Download,
  Lock,
  Unlock,
} from "lucide-react";

interface RetailPrintablesModuleProps {
  branchId?: string;
  branchName?: string;
}

const LAYOUT_SIZES = [
  { key: "A4", label: "A4 (210 × 297 mm)", cssSize: "A4 portrait" },
  { key: "A5", label: "A5 (148 × 210 mm)", cssSize: "A5 portrait" },
  { key: "4x6 Label", label: "4×6 Inch Label Sticker", cssSize: "4in 6in" },
  { key: "3x2 Label", label: "3×2 Inch Barcode Label", cssSize: "3in 2in" },
  { key: "80mm Thermal", label: "80mm Thermal Receipt", cssSize: "80mm auto" },
  { key: "58mm Thermal", label: "58mm Thermal Receipt", cssSize: "58mm auto" },
  { key: "Letter", label: "US Letter (8.5 × 11 in)", cssSize: "letter portrait" },
];

const PRINTER_PROFILES = [
  "System Print Dialog (Choose Printer)",
  "80mm Thermal POS Printer",
  "4x6 Barcode / Shipping Label Printer",
  "A4 Office Laser / Inkjet Printer",
];

export default function RetailPrintablesModule({ branchId, branchName }: RetailPrintablesModuleProps) {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [layoutSize, setLayoutSize] = useState("A4");
  const [preferredPrinter, setPreferredPrinter] = useState(PRINTER_PROFILES[0]);
  const [fileName, setFileName] = useState("");
  const [fileType, setFileType] = useState("");
  const [fileData, setFileData] = useState("");
  const [isLocked, setIsLocked] = useState(true);
  const [filterMode, setFilterMode] = useState<"all" | "fixed" | "custom">("all");

  const [viewingItem, setViewingItem] = useState<any | null>(null);
  const [printingItem, setPrintingItem] = useState<any | null>(null);
  const [selectedPrintProfile, setSelectedPrintProfile] = useState(PRINTER_PROFILES[0]);
  const [selectedPrintSize, setSelectedPrintSize] = useState("A4");

  const { data: items = [], isLoading, refetch } = trpc.retail.printables.list.useQuery({
    branchId,
  });

  const createMutation = trpc.retail.printables.create.useMutation({
    onSuccess: () => {
      toast.success("Printable template added");
      setIsAddOpen(false);
      setTitle("");
      setDescription("");
      setLayoutSize("A4");
      setPreferredPrinter(PRINTER_PROFILES[0]);
      setFileName("");
      setFileType("");
      setFileData("");
      setIsLocked(true);
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to add printable template"),
  });

  const toggleLockMutation = trpc.retail.printables.toggleLock.useMutation({
    onSuccess: (updated: any) => {
      toast.success(updated?.isLocked ? "Locked as Fixed Template" : "Unlocked template");
      if (viewingItem && updated) setViewingItem(updated);
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to update template lock"),
  });

  const deleteMutation = trpc.retail.printables.delete.useMutation({
    onSuccess: () => {
      toast.success("Printable template removed");
      setViewingItem(null);
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to remove printable template"),
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      toast.error("File size must be under 6 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFileName(file.name);
      setFileType(file.type || "application/octet-stream");
      setFileData(String(reader.result || ""));
    };
    reader.readAsDataURL(file);
  };

  const openPrintDialog = (item: any) => {
    setPrintingItem(item);
    setSelectedPrintSize(item.layoutSize || "A4");
    setSelectedPrintProfile(item.preferredPrinter || PRINTER_PROFILES[0]);
  };

  const executePrint = () => {
    if (!printingItem) return;
    const sizeObj = LAYOUT_SIZES.find((s) => s.key === selectedPrintSize) || LAYOUT_SIZES[0];

    const win = window.open("", "_blank", "width=900,height=720");
    if (!win) {
      toast.error("Please allow pop-ups to open the printer dialog");
      return;
    }

    const isImage = printingItem.fileType?.startsWith("image/");
    const isPdf = printingItem.fileType === "application/pdf" || printingItem.fileName?.toLowerCase().endsWith(".pdf");

    if (isPdf && printingItem.fileData) {
      win.document.write(`<!DOCTYPE html>
        <html>
          <head>
            <title>${printingItem.title}</title>
            <style>
              @page { size: ${sizeObj.cssSize}; margin: 0; }
              html, body { margin: 0; padding: 0; width: 100%; height: 100%; }
              iframe { width: 100%; height: 100%; border: none; }
            </style>
          </head>
          <body>
            <iframe id="pdfFrame" src="${printingItem.fileData}"></iframe>
            <script>
              const f = document.getElementById('pdfFrame');
              f.onload = () => { setTimeout(() => { window.focus(); window.print(); }, 400); };
            </script>
          </body>
        </html>`);
      win.document.close();
      setPrintingItem(null);
      return;
    }

    const bodyHtml = isImage && printingItem.fileData
      ? `<div class="img-wrap"><img src="${printingItem.fileData}" alt="${printingItem.title}" /></div>`
      : `<div class="text-wrap">
          <h2>${printingItem.title}</h2>
          <p class="meta">Layout: ${selectedPrintSize} · Printer Profile: ${selectedPrintProfile}</p>
          <div class="desc">${(printingItem.description || "No description provided.").replace(/\n/g, "<br/>")}</div>
        </div>`;

    win.document.write(`<!DOCTYPE html>
      <html>
        <head>
          <title>${printingItem.title}</title>
          <style>
            @page { size: ${sizeObj.cssSize}; margin: 8mm; }
            body { font-family: Arial, sans-serif; margin: 0; padding: 0; color: #0f172a; }
            .img-wrap { width: 100%; display: flex; justify-content: center; align-items: center; }
            .img-wrap img { max-width: 100%; max-height: 95vh; object-fit: contain; }
            .text-wrap { padding: 12px; }
            .meta { color: #64748b; font-size: 11px; margin-bottom: 12px; }
            .desc { font-size: 13px; line-height: 1.5; border-top: 1px solid #cbd5e1; padding-top: 10px; }
          </style>
        </head>
        <body>
          ${bodyHtml}
          <script>window.onload = () => { setTimeout(() => { window.focus(); window.print(); }, 250); };</script>
        </body>
      </html>`);
    win.document.close();
    setPrintingItem(null);
  };

  const downloadAttachment = (item: any) => {
    if (!item.fileData) return;
    const a = document.createElement("a");
    a.href = item.fileData;
    a.download = item.fileName || `${item.title.replace(/\s+/g, "_")}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-2xs overflow-hidden font-sans text-xs">
      {/* Header */}
      <div className="px-6 py-4 bg-[#123D28] text-white flex flex-wrap items-center justify-between gap-4 border-b border-emerald-900">
        <div>
          <h2 className="font-serif font-bold text-lg flex items-center gap-2">
            <Printer size={18} />
            Printables &amp; Print Templates {branchName ? `· ${branchName}` : ""}
          </h2>
          <p className="text-[11px] text-emerald-100/90 mt-0.5">
            Upload printable images or PDFs with layout size &amp; description, preview them, and choose your printer when printing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="px-3.5 py-2 rounded-lg bg-[#E5C378] hover:bg-[#d8b464] text-[#123D28] font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <Plus size={14} /> Add Printable
        </button>
      </div>

      {/* Filter Bar + Templates Grid */}
      <div className="p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "all", label: `All Printables (${items.length})` },
              { key: "fixed", label: `Fixed Templates (${items.filter((i: any) => i.isLocked).length})` },
              { key: "custom", label: `Custom / One-Time (${items.filter((i: any) => !i.isLocked).length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterMode(tab.key)}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer ${
                filterMode === tab.key
                  ? "bg-[#123D28] text-white border-[#123D28]"
                  : "bg-[#F8FAFC] text-[#475569] border-[#CBD5E1] hover:bg-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-[#64748B]">Loading printable templates...</div>
        ) : items.filter((i: any) =>
            filterMode === "fixed" ? i.isLocked : filterMode === "custom" ? !i.isLocked : true
          ).length === 0 ? (
          <div className="py-12 text-center border-2 border-dashed border-[#E2E8F0] rounded-2xl text-[#64748B]">
            <Printer size={30} className="mx-auto mb-2 text-slate-300" />
            <div className="font-semibold text-[#0F172A]">No printable templates found</div>
            <p className="text-[11px] mt-0.5">
              Click <strong>Add Printable</strong> above to upload an image or PDF template with layout size.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items
              .filter((i: any) =>
                filterMode === "fixed" ? i.isLocked : filterMode === "custom" ? !i.isLocked : true
              )
              .map((item: any) => {
              const isImage = item.fileType?.startsWith("image/");
              const isPdf = item.fileType === "application/pdf" || item.fileName?.toLowerCase().endsWith(".pdf");
              return (
                <div
                  key={item.id}
                  className="border border-[#E2E8F0] rounded-2xl p-4 bg-[#FAF8F2]/40 flex flex-col justify-between gap-3 hover:border-[#123D28] transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                          {isImage ? <ImageIcon size={11} /> : <FileText size={11} />}
                          {isImage ? "Image" : isPdf ? "PDF" : "Template"}
                        </span>
                        {item.isLocked && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            <Lock size={10} /> Fixed Template
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-[#CBD5E1] text-[#0F172A]">
                        {item.layoutSize}
                      </span>
                    </div>

                    <h3 className="font-serif font-bold text-base text-[#123D28] mb-1">{item.title}</h3>
                    <p className="text-[11px] text-[#64748B] line-clamp-2">
                      {item.description || "No description provided."}
                    </p>

                    {isImage && item.fileData && (
                      <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-white p-2 flex items-center justify-center h-32 overflow-hidden">
                        <img
                          src={item.fileData}
                          alt={item.title}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    )}
                    {isPdf && item.fileName && (
                      <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-white p-3 flex items-center gap-2 text-[#0F172A]">
                        <FileText size={16} className="text-rose-600 shrink-0" />
                        <span className="font-mono text-[11px] truncate">{item.fileName}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setViewingItem(item)}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-white hover:bg-slate-50 border border-[#CBD5E1] text-[#0F172A] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Eye size={13} /> View
                    </button>
                    <button
                      type="button"
                      onClick={() => openPrintDialog(item)}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Printer size={13} /> Print
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ADD PRINTABLE MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl relative space-y-3">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="absolute right-4 top-4 text-[#94A3B8] hover:text-[#475569] p-1 cursor-pointer"
            >
              <X size={18} />
            </button>
            <h3 className="font-serif font-bold text-lg text-[#123D28]">Add Printable Template</h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate({
                  branchId,
                  title,
                  description,
                  layoutSize,
                  preferredPrinter,
                  fileName,
                  fileType,
                  fileData,
                  isLocked,
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Template / Printable Name *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Store Pouch Sticker, Festival Poster, Counter Slip"
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Template / Printable Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe where and how this printable is used..."
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Layout Size *</label>
                  <select
                    value={layoutSize}
                    onChange={(e) => setLayoutSize(e.target.value)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-semibold"
                  >
                    {LAYOUT_SIZES.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#0F172A]">Default Printer Profile</label>
                  <select
                    value={preferredPrinter}
                    onChange={(e) => setPreferredPrinter(e.target.value)}
                    className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-semibold"
                  >
                    {PRINTER_PROFILES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Upload Image or PDF</label>
                <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-[#CBD5E1] rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] cursor-pointer">
                  <Upload size={18} className="text-[#123D28] mb-1" />
                  <span className="font-semibold text-[#0F172A]">
                    {fileName ? fileName : "Click to upload Image (PNG/JPG/WEBP) or PDF (max 6 MB)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                {fileData && fileType.startsWith("image/") && (
                  <img
                    src={fileData}
                    alt="Preview"
                    className="mt-2 max-h-40 rounded-lg border border-[#E2E8F0] object-contain"
                  />
                )}
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isLocked}
                  onChange={(e) => setIsLocked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#123D28] cursor-pointer"
                />
                <div>
                  <div className="font-bold text-amber-950 flex items-center gap-1">
                    <Lock size={12} /> Keep as Fixed Template
                  </div>
                  <div className="text-[11px] text-amber-900">
                    Locks this template so it stays saved permanently and cannot be deleted by mistake.
                  </div>
                </div>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#123D28] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {createMutation.isPending ? "Saving..." : "Save Printable"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW PRINTABLE MODAL */}
      {viewingItem && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setViewingItem(null)}
              className="absolute right-4 top-4 text-[#94A3B8] hover:text-[#475569] p-1 cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                Layout: {viewingItem.layoutSize}
              </span>
              <h3 className="font-serif font-bold text-lg text-[#123D28] mt-1">{viewingItem.title}</h3>
              <p className="text-[#64748B] mt-1">{viewingItem.description || "No description provided."}</p>
            </div>

            {viewingItem.fileData && viewingItem.fileType?.startsWith("image/") && (
              <img
                src={viewingItem.fileData}
                alt={viewingItem.title}
                className="w-full max-h-96 rounded-xl border border-[#E2E8F0] object-contain bg-[#F8FAFC]"
              />
            )}

            {viewingItem.fileData &&
              (viewingItem.fileType === "application/pdf" || viewingItem.fileName?.toLowerCase().endsWith(".pdf")) && (
                <iframe
                  src={viewingItem.fileData}
                  title={viewingItem.title}
                  className="w-full h-96 rounded-xl border border-[#E2E8F0]"
                />
              )}

            <div className="flex items-center justify-between pt-3 border-t border-[#F1F5F9] gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    toggleLockMutation.mutate({
                      id: viewingItem.id,
                      branchId,
                      isLocked: !viewingItem.isLocked,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold flex items-center gap-1 cursor-pointer"
                >
                  {viewingItem.isLocked ? <Unlock size={13} /> : <Lock size={13} />}
                  {viewingItem.isLocked ? "Unlock Template" : "Lock as Fixed"}
                </button>
                {!viewingItem.isLocked && (
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate({ id: viewingItem.id, branchId })}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {viewingItem.fileData && (
                  <button
                    type="button"
                    onClick={() => downloadAttachment(viewingItem)}
                    className="px-3.5 py-1.5 rounded-lg border border-[#CBD5E1] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={13} /> Download
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const item = viewingItem;
                    setViewingItem(null);
                    openPrintDialog(item);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[#123D28] text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer size={13} /> Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CHOOSE PRINTER & PRINT MODAL */}
      {printingItem && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setPrintingItem(null)}
              className="absolute right-4 top-4 text-[#94A3B8] hover:text-[#475569] p-1 cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <h3 className="font-serif font-bold text-lg text-[#123D28] flex items-center gap-2">
                <Printer size={18} /> Print Template: {printingItem.title}
              </h3>
              <p className="text-[#64748B] mt-0.5">
                Confirm layout size and printer profile, then select your exact printer in the system print dialog.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Paper / Layout Size</label>
                <select
                  value={selectedPrintSize}
                  onChange={(e) => setSelectedPrintSize(e.target.value)}
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-semibold"
                >
                  {LAYOUT_SIZES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-[#0F172A]">Printer Profile</label>
                <select
                  value={selectedPrintProfile}
                  onChange={(e) => setSelectedPrintProfile(e.target.value)}
                  className="w-full p-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md font-semibold"
                >
                  {PRINTER_PROFILES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={() => setPrintingItem(null)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executePrint}
                className="px-4 py-2 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer size={14} /> Open Printer &amp; Print
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
