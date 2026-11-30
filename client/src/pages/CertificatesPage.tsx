import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import BrandMark from "@/components/BrandMark";
import StoreFooter from "@/components/StoreFooter";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Leaf,
  Maximize2,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";

/**
 * Public Certificates Showcase Page (/certificates).
 * Displays store quality, hygiene, and compliance certificates with image zoom
 * and detailed text explanations managed from Admin Content & Settings.
 */
export default function CertificatesPage() {
  const [, setLocation] = useLocation();
  const { data: certificates = [], isLoading } = trpc.certificates.listPublic.useQuery();
  const { data: currentUser } = trpc.auth.me.useQuery();
  const [zoomedCert, setZoomedCert] = useState<{
    title: string;
    imageUrl: string;
    issuer?: string;
    certificateNumber?: string;
  } | null>(null);

  return (
    <div className="site-shell min-h-screen bg-[#FBF8F0] text-[#123D28] flex flex-col">
      {/* Top Utility Bar */}
      <div className="utility-bar">
        <div className="utility-inner">
          <div className="utility-links">
            <span><Leaf size={13} /> Pure Herbs</span><i />
            <span>Natural Seeds</span><i />
            <span>Raw Powders</span>
          </div>
          <div className="utility-links utility-right">
            <span><Truck size={14} /> Pan India Delivery <small>(T&amp;C Apply)</small></span><i />
            <button onClick={() => setLocation("/contact")}>Support</button><i />
            <button onClick={() => setLocation("/track-order")}>Track Order</button>
            {currentUser?.role === "ADMIN" && (
              <>
                <i />
                <button onClick={() => setLocation("/admin")} className="font-bold text-[#e8bf83]">
                  Admin Console
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Storefront Header */}
      <header className="site-header">
        <div className="site-header-inner">
          <button className="logo-button" onClick={() => setLocation("/")}>
            <BrandMark />
          </button>
          <nav className="desktop-nav" aria-label="Primary navigation">
            <button onClick={() => setLocation("/")}>Home</button>
            <button onClick={() => setLocation("/products")}>Products</button>
            <button onClick={() => setLocation("/bulk-enquiry")}>Bulk Enquiry</button>
            <button onClick={() => setLocation("/product-enquiry")}>New Product Enquiry</button>
            <button onClick={() => setLocation("/about")}>About</button>
            <button onClick={() => setLocation("/contact")}>Contact</button>
          </nav>
          <div className="header-actions">
            <button className="icon-action" onClick={() => setLocation("/products")}>
              <ArrowLeft size={18} />
              <span>Catalogue</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 container-wide py-10 md:py-14 px-4">
        {/* Breadcrumb */}
        <nav className="text-xs text-[#6B7280] mb-6 flex items-center gap-2" aria-label="Breadcrumb">
          <button onClick={() => setLocation("/")} className="hover:underline">
            Home
          </button>
          <span>/</span>
          <span className="text-[#123D28] font-semibold">Certificates</span>
        </nav>

        {/* Page Intro */}
        <div className="bg-[#FAF3E5] border border-[#E5DECF] rounded-3xl p-7 sm:p-10 mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="eyebrow text-xs font-bold uppercase tracking-widest text-[#AE6A2B] block mb-2">
              QUALITY ASSURANCE &amp; COMPLIANCE
            </span>
            <h1 className="font-serif text-3xl md:text-4xl font-bold text-[#123D28] leading-tight mb-3">
              Official Store Certificates &amp; Standards
            </h1>
            <p className="text-xs sm:text-sm text-[#4B5046] leading-relaxed">
              Every batch of TRINAYAA pure seeds, raw powders, and whole herbs undergoes strict purity,
              moisture, and hygienic packing checks in Erode, Tamil Nadu. Review our published certifications
              and quality standards below.
            </p>
          </div>
          <div className="inline-flex items-center gap-2.5 bg-white border border-[#DFD6C3] rounded-2xl px-4 py-3 shadow-2xs shrink-0 self-start md:self-auto">
            <ShieldCheck size={24} className="text-[#123D28]" />
            <div className="text-left">
              <div className="text-xs font-bold text-[#123D28]">Verified Documentation</div>
              <div className="text-[11px] text-[#6C7167]">
                {certificates.length} Published {certificates.length === 1 ? "Certificate" : "Certificates"}
              </div>
            </div>
          </div>
        </div>

        {/* Certificates List */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-64 rounded-3xl bg-white border border-[#E5DECF] animate-pulse"
              />
            ))}
          </div>
        ) : certificates.length === 0 ? (
          <div className="bg-white border border-[#E5DECF] rounded-3xl p-12 text-center max-w-2xl mx-auto">
            <Award size={44} className="mx-auto text-[#AE6A2B] mb-3 opacity-80" />
            <h2 className="font-serif text-xl font-bold text-[#123D28] mb-2">
              Certificates Under Review
            </h2>
            <p className="text-xs sm:text-sm text-[#6C7167] mb-6">
              Our updated quality certificates are currently being uploaded by TRINAYAA administration.
            </p>
            <button
              onClick={() => setLocation("/products")}
              className="px-6 py-2.5 bg-[#123D28] text-white text-xs font-bold rounded-xl hover:bg-[#1A4D33] transition-colors"
            >
              Browse Botanical Catalogue
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {certificates.map((cert: any, idx: number) => (
              <article
                key={cert.id}
                className="bg-white border border-[#E5DECF] rounded-3xl overflow-hidden shadow-xs hover:shadow-md transition-shadow grid grid-cols-1 lg:grid-cols-12"
              >
                {/* Certificate Image */}
                <div className="lg:col-span-5 bg-[#FAF6EE] border-b lg:border-b-0 lg:border-r border-[#EFE9DB] p-5 sm:p-6 flex flex-col items-center justify-center relative group">
                  <button
                    type="button"
                    onClick={() => setZoomedCert(cert)}
                    className="relative w-full max-w-md rounded-2xl overflow-hidden border border-[#DED5C3] bg-white shadow-2xs cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#123D28]"
                    title="Click to view full certificate image"
                  >
                    <img
                      src={cert.imageUrl}
                      alt={cert.title}
                      className="w-full h-auto max-h-[340px] object-contain mx-auto block transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#123D28]/85 text-white text-[10px] font-semibold shadow-sm backdrop-blur-xs">
                      <Maximize2 size={11} /> Zoom
                    </span>
                  </button>
                </div>

                {/* Explanation & Details */}
                <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAF2ED] text-[#123D28] border border-[#C5DCCB] text-[11px] font-bold">
                      <CheckCircle2 size={12} /> Certificate #{String(idx + 1).padStart(2, "0")}
                    </span>
                    {cert.certificateNumber && (
                      <span className="px-2.5 py-1 rounded-full bg-[#FAF6EE] border border-[#E2DBCB] text-[#8E734B] font-mono text-[11px] font-semibold">
                        Ref: {cert.certificateNumber}
                      </span>
                    )}
                  </div>

                  <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#123D28] mb-2 leading-snug">
                    {cert.title}
                  </h2>

                  {cert.issuer && (
                    <p className="text-xs font-bold uppercase tracking-wider text-[#AE6A2B] mb-4">
                      Issued By: {cert.issuer}
                    </p>
                  )}

                  <div className="text-sm sm:text-base text-[#4B5046] leading-relaxed whitespace-pre-line">
                    {cert.explanation}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Image Zoom Lightbox */}
      {zoomedCert && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedCert(null)}
          role="dialog"
          aria-modal="true"
          aria-label={zoomedCert.title}
        >
          <div
            className="relative bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-auto p-4 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 mb-4 border-b border-[#E5DECF]">
              <div>
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#123D28]">
                  {zoomedCert.title}
                </h3>
                {(zoomedCert.issuer || zoomedCert.certificateNumber) && (
                  <p className="text-xs text-[#6C7167] mt-0.5">
                    {[zoomedCert.issuer, zoomedCert.certificateNumber && `Ref: ${zoomedCert.certificateNumber}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setZoomedCert(null)}
                aria-label="Close certificate preview"
                className="w-8 h-8 rounded-full bg-[#FAF6EE] hover:bg-[#EFE7D6] text-[#123D28] flex items-center justify-center shrink-0"
              >
                <X size={18} />
              </button>
            </div>
            <img
              src={zoomedCert.imageUrl}
              alt={zoomedCert.title}
              className="w-full h-auto max-h-[75vh] object-contain mx-auto rounded-lg"
            />
          </div>
        </div>
      )}

      <StoreFooter />
    </div>
  );
}
