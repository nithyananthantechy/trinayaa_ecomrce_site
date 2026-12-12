import React from "react";
import { useLocation } from "wouter";
import { Mail, Phone, ShieldCheck, Wrench } from "lucide-react";
import BrandMark from "./BrandMark";
import { OFFICIAL_BRAND_INFO } from "@shared/brandInfo";

interface StorefrontMaintenanceProps {
  message?: string;
}

export default function StorefrontMaintenance({ message }: StorefrontMaintenanceProps) {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-[#FAF7EB] text-[#123D28] flex flex-col justify-between p-6 font-sans">
      <div className="max-w-xl w-full mx-auto my-auto bg-white border border-[#E5DECF] rounded-3xl p-8 sm:p-10 shadow-sm text-center">
        <div className="flex justify-center mb-6">
          <BrandMark />
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold mb-4">
          <Wrench size={14} />
          <span>Storefront Maintenance Mode</span>
        </div>

        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123D28] mb-3">
          We&apos;ll Be Back Soon
        </h1>

        <p className="text-sm text-[#4B5046] leading-relaxed mb-6">
          {message ||
            "We are currently updating our botanical store. We'll be back online shortly!"}
        </p>

        <div className="bg-[#FAF7EB] border border-[#E5DECF] rounded-2xl p-4 text-xs text-[#4B5046] space-y-2 mb-6">
          <div className="font-bold text-[#123D28] uppercase tracking-wider text-[11px]">
            Need Urgent Assistance?
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6">
            <a
              href="mailto:support@trinayaa.in"
              className="inline-flex items-center gap-1.5 font-semibold text-[#123D28] hover:text-[#AE6A2B]"
            >
              <Mail size={14} /> support@trinayaa.in
            </a>
            <a
              href="tel:+919876543210"
              className="inline-flex items-center gap-1.5 font-semibold text-[#123D28] hover:text-[#AE6A2B]"
            >
              <Phone size={14} /> +91 98765 43210
            </a>
          </div>
        </div>

        <div className="pt-4 border-t border-[#F0EBE0] flex items-center justify-center">
          <button
            type="button"
            onClick={() => setLocation("/admin/login")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6C7167] hover:text-[#123D28] transition-colors cursor-pointer"
          >
            <ShieldCheck size={14} />
            <span>Administrator Sign In</span>
          </button>
        </div>
      </div>

      <footer className="text-center text-[11px] text-[#6C7167] pt-6">
        © 2026 {OFFICIAL_BRAND_INFO.tradeName} · {OFFICIAL_BRAND_INFO.shortAddress}
      </footer>
    </div>
  );
}
