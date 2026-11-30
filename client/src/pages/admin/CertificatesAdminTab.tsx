import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Award,
  CheckCircle2,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";

type CertFormState = {
  id: string | null;
  title: string;
  issuer: string;
  certificateNumber: string;
  imageUrl: string;
  explanation: string;
  displayOrder: number;
  isActive: boolean;
};

const EMPTY_FORM: CertFormState = {
  id: null,
  title: "",
  issuer: "",
  certificateNumber: "",
  imageUrl: "",
  explanation: "",
  displayOrder: 1,
  isActive: true,
};

/**
 * Admin CMS tab inside Content & Settings for managing Store Certificates
 * (image upload/URL, title, issuer, reference number, text explanation, and visibility).
 */
export default function CertificatesAdminTab() {
  const {
    data: certificates = [],
    isLoading,
    refetch,
  } = trpc.certificates.listAdmin.useQuery();

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CertFormState>(EMPTY_FORM);
  const [isUploading, setIsUploading] = useState(false);

  const createMutation = trpc.certificates.create.useMutation({
    onSuccess: () => {
      toast.success("Certificate added and published.");
      setFormOpen(false);
      setForm(EMPTY_FORM);
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to add certificate"),
  });

  const updateMutation = trpc.certificates.update.useMutation({
    onSuccess: () => {
      toast.success("Certificate updated successfully.");
      setFormOpen(false);
      setForm(EMPTY_FORM);
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to update certificate"),
  });

  const deleteMutation = trpc.certificates.delete.useMutation({
    onSuccess: () => {
      toast.success("Certificate removed.");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to delete certificate"),
  });

  const openAddForm = () => {
    setForm({
      ...EMPTY_FORM,
      displayOrder: certificates.length + 1,
    });
    setFormOpen(true);
  };

  const openEditForm = (cert: any) => {
    setForm({
      id: cert.id,
      title: cert.title || "",
      issuer: cert.issuer || "",
      certificateNumber: cert.certificateNumber || "",
      imageUrl: cert.imageUrl || "",
      explanation: cert.explanation || "",
      displayOrder: Number(cert.displayOrder ?? 1),
      isActive: Boolean(cert.isActive),
    });
    setFormOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.match(/^image\/(png|jpe?g|webp)$/i)) {
      toast.error("Please select a PNG, JPEG, or WEBP image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image exceeds 10 MB size limit.");
      return;
    }

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await fetch("/api/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              fileName: file.name,
              fileData: reader.result as string,
              mimeType: file.type,
            }),
          });
          const data = await res.json();
          if (data.success && data.url) {
            setForm((prev) => ({ ...prev, imageUrl: data.url }));
            toast.success("Certificate image uploaded.");
          } else {
            toast.error(data.error || "Upload failed.");
          }
        } catch {
          toast.error("Network error while uploading image.");
        } finally {
          setIsUploading(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      toast.error("Could not read image file.");
      setIsUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || form.title.trim().length < 2) {
      toast.error("Please enter a certificate title.");
      return;
    }
    if (!form.imageUrl.trim()) {
      toast.error("Please upload a certificate image or provide an image URL.");
      return;
    }
    if (!form.explanation.trim() || form.explanation.trim().length < 5) {
      toast.error("Please enter a text explanation for this certificate.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      issuer: form.issuer.trim(),
      certificateNumber: form.certificateNumber.trim(),
      imageUrl: form.imageUrl.trim(),
      explanation: form.explanation.trim(),
      displayOrder: Number(form.displayOrder) || 0,
      isActive: form.isActive,
    };

    if (form.id) {
      updateMutation.mutate({ id: form.id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header Bar */}
      <div className="bg-[#FFFDF8] border border-[#DEDFD5] p-5 rounded-xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#123D28] flex items-center gap-2">
            <Award size={20} className="text-[#AE6A2B]" />
            Store Certificates Management
          </h3>
          <p className="text-xs text-[#6C7167] mt-0.5">
            Add, edit, or reorder quality certificates shown on the public{" "}
            <span className="font-mono text-[#123D28]">/certificates</span> page linked from the footer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/certificates"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#DEDFD5] bg-white hover:bg-[#FAF6EE] text-[#123D28] transition-colors"
          >
            <ExternalLink size={13} />
            Preview Page
          </a>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-[#123D28] hover:bg-[#1A4D33] text-white transition-colors shadow-2xs"
          >
            <Plus size={14} />
            Add Certificate
          </button>
        </div>
      </div>

      {/* Add / Edit Form Panel */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#D4CBB8] rounded-xl p-5 sm:p-6 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#EFECE4]">
            <h4 className="font-serif text-base font-bold text-[#123D28]">
              {form.id ? "Edit Certificate" : "Add New Certificate"}
            </h4>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setForm(EMPTY_FORM);
              }}
              className="p-1.5 rounded-lg text-[#6C7167] hover:bg-[#FAF6EE] hover:text-[#123D28]"
              aria-label="Close form"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Image Upload + Live Preview */}
            <div className="lg:col-span-5 space-y-3">
              <label className="block text-xs font-bold text-[#123D28]">
                Certificate Image *
              </label>

              <div className="border border-dashed border-[#CFC7B4] rounded-xl bg-[#FAF6EE] p-4 flex flex-col items-center justify-center text-center min-h-[210px]">
                {form.imageUrl ? (
                  <img
                    src={form.imageUrl}
                    alt="Certificate preview"
                    className="max-h-44 w-auto object-contain rounded-lg border border-[#E2DBCB] bg-white mb-3"
                  />
                ) : (
                  <div className="text-[#8E734B] mb-3">
                    <ImageIcon size={36} className="mx-auto mb-1 opacity-70" />
                    <span className="text-[11px]">No image selected yet</span>
                  </div>
                )}

                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#123D28] hover:bg-[#1A4D33] text-white text-xs font-semibold cursor-pointer transition-colors">
                  {isUploading ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload size={13} />
                      <span>{form.imageUrl ? "Replace Image" : "Upload Image"}</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageUpload}
                    disabled={isUploading}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C7167] mb-1">
                  Or Image URL / Path
                </label>
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="/uploads/certificate.png or https://..."
                  className="w-full px-3 py-2 text-xs border border-[#DEDFD5] rounded-lg bg-[#FBF8F0]"
                />
              </div>
            </div>

            {/* Right: Metadata & Explanation */}
            <div className="lg:col-span-7 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#123D28] mb-1">
                  Certificate Title *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., FSSAI Food Safety Registration"
                  className="w-full px-3 py-2 text-xs border border-[#DEDFD5] rounded-lg bg-[#FBF8F0]"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#123D28] mb-1">
                    Issuing Authority / Body
                  </label>
                  <input
                    type="text"
                    value={form.issuer}
                    onChange={(e) => setForm((p) => ({ ...p, issuer: e.target.value }))}
                    placeholder="e.g., Food Safety & Standards Authority"
                    className="w-full px-3 py-2 text-xs border border-[#DEDFD5] rounded-lg bg-[#FBF8F0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#123D28] mb-1">
                    Certificate / License No.
                  </label>
                  <input
                    type="text"
                    value={form.certificateNumber}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, certificateNumber: e.target.value }))
                    }
                    placeholder="Optional reference number"
                    className="w-full px-3 py-2 text-xs border border-[#DEDFD5] rounded-lg bg-[#FBF8F0]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#123D28] mb-1">
                  Text Explanation *
                </label>
                <textarea
                  rows={5}
                  value={form.explanation}
                  onChange={(e) => setForm((p) => ({ ...p, explanation: e.target.value }))}
                  placeholder="Explain what this certificate guarantees and how it assures quality for customers..."
                  className="w-full px-3 py-2 text-xs border border-[#DEDFD5] rounded-lg bg-[#FBF8F0] leading-relaxed"
                  required
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#6C7167] mb-1">
                      Display Order
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={9999}
                      value={form.displayOrder}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, displayOrder: Number(e.target.value) || 0 }))
                      }
                      className="w-20 px-2.5 py-1.5 text-xs border border-[#DEDFD5] rounded-lg bg-[#FBF8F0]"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#123D28] cursor-pointer mt-4">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                      className="rounded border-[#CFC7B4] text-[#123D28]"
                    />
                    Visible on public /certificates page
                  </label>
                </div>

                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setFormOpen(false);
                      setForm(EMPTY_FORM);
                    }}
                    className="px-4 py-2 rounded-lg border border-[#DEDFD5] text-xs font-semibold text-[#4B5046] hover:bg-[#FAF6EE]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving || isUploading}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#123D28] hover:bg-[#1A4D33] text-white text-xs font-bold disabled:opacity-60 transition-colors"
                  >
                    <Save size={13} />
                    <span>{isSaving ? "Saving..." : form.id ? "Update Certificate" : "Save Certificate"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Existing Certificates List */}
      {isLoading ? (
        <div className="bg-white border border-[#DEDFD5] rounded-xl p-8 text-center text-xs text-[#6C7167]">
          Loading certificates...
        </div>
      ) : certificates.length === 0 ? (
        <div className="bg-white border border-dashed border-[#DEDFD5] rounded-xl p-10 text-center space-y-3">
          <Award size={36} className="mx-auto text-[#AE6A2B] opacity-75" />
          <p className="text-sm font-bold text-[#123D28]">No certificates configured yet</p>
          <p className="text-xs text-[#6C7167]">
            Click "Add Certificate" above to publish your first certificate image and explanation.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {certificates.map((cert: any) => (
            <div
              key={cert.id}
              className="bg-[#FFFDF8] border border-[#DEDFD5] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start shadow-2xs"
            >
              <img
                src={cert.imageUrl}
                alt={cert.title}
                className="w-full sm:w-44 h-32 object-contain rounded-lg border border-[#E5DECF] bg-white shrink-0"
              />

              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-serif text-base font-bold text-[#123D28]">{cert.title}</h4>
                  {cert.isActive ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      <CheckCircle2 size={10} /> Published
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                      Hidden
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-[#6C7167] bg-[#FAF6EE] px-2 py-0.5 rounded border border-[#EFE9DB]">
                    Order: {cert.displayOrder}
                  </span>
                </div>

                {(cert.issuer || cert.certificateNumber) && (
                  <div className="text-[11px] font-semibold text-[#8E734B]">
                    {[cert.issuer, cert.certificateNumber && `Ref: ${cert.certificateNumber}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                )}

                <p className="text-xs text-[#4B5046] leading-relaxed line-clamp-3 whitespace-pre-line">
                  {cert.explanation}
                </p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-[#EFECE4]">
                <button
                  type="button"
                  onClick={() => openEditForm(cert)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DEDFD5] bg-white hover:bg-[#FAF6EE] text-[#123D28] text-xs font-semibold transition-colors"
                >
                  <Edit2 size={12} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateMutation.mutate({ id: cert.id, isActive: !cert.isActive })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DEDFD5] bg-white hover:bg-[#FAF6EE] text-[#4B5046] text-xs font-semibold transition-colors"
                  title={cert.isActive ? "Hide from public page" : "Publish to public page"}
                >
                  {cert.isActive ? <EyeOff size={12} /> : <Eye size={12} />}
                  {cert.isActive ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete certificate "${cert.title}"?`)) {
                      deleteMutation.mutate({ id: cert.id });
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold transition-colors"
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
