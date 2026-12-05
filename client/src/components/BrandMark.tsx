import React from "react";

interface BrandMarkProps {
  inverse?: boolean;
  compact?: boolean;
  dark?: boolean;
  className?: string;
}

export default function BrandMark({ inverse = false, compact = false, dark = false, className = "" }: BrandMarkProps) {
  if (compact) {
    return (
      <div
        className={`brand-mark ${inverse ? "brand-mark-inverse" : ""} inline-flex items-center gap-1.5 select-none shrink-0 ${className}`}
        aria-label="TRINAYAA — Pure Seeds · Raw Powders · True Herbs"
      >
        <img
          src="/images/brand/emblem_crisp.png"
          alt="TRINAYAA Emblem"
          className="h-7 sm:h-7.5 w-auto object-contain shrink-0 drop-shadow-xs"
        />
        <div className="flex flex-col items-start justify-center text-left leading-none">
          <div
            className={`font-serif text-[15px] sm:text-[16px] font-bold tracking-[0.08em] leading-tight select-none text-left ${
              inverse ? "text-white" : "text-[#7A1B28]"
            }`}
            style={{ fontFamily: "'Cinzel', Georgia, serif" }}
          >
            TRINAYAA
          </div>
          <div
            className={`flex items-center justify-start text-[6px] sm:text-[6.5px] font-semibold tracking-[0.03em] uppercase mt-0.5 leading-none text-left ${
              inverse ? "text-[#E5DECF]" : "text-[#123D28]"
            }`}
            style={{ fontFamily: "'Montserrat', system-ui, sans-serif" }}
          >
            <span className="whitespace-nowrap">PURE SEEDS . RAW POWDERS . TRUE HERBS</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`brand-mark ${inverse ? "brand-mark-inverse" : ""} inline-flex items-center gap-1.5 sm:gap-2 select-none ${className}`}
      aria-label="TRINAYAA — Pure Seeds · Raw Powders · True Herbs"
    >
      <img
        src="/images/brand/emblem_crisp.png"
        alt="TRINAYAA Emblem"
        className="h-9 sm:h-10 md:h-11 w-auto object-contain shrink-0 drop-shadow-xs"
      />
      <div className="flex flex-col items-start justify-center text-left leading-none">
        {/* Left-aligned TRINAYAA wordmark beside the emblem */}
        <div
          className={`font-serif text-[19px] sm:text-[21px] md:text-[23px] tracking-[0.1em] leading-tight select-none text-left font-bold ${
            inverse ? "text-white" : "text-[#7A1B28]"
          }`}
          style={{ fontFamily: "'Cinzel', Georgia, serif" }}
        >
          TRINAYAA
        </div>
        <div
          className={`flex items-center justify-start text-[7.5px] sm:text-[8.5px] md:text-[9px] font-bold tracking-[0.05em] uppercase mt-0.5 leading-none text-left ${
            inverse ? "text-[#E5DECF]" : "text-[#123D28]"
          }`}
          style={{ fontFamily: "'Montserrat', system-ui, sans-serif" }}
        >
          <span className="whitespace-nowrap">PURE SEEDS . RAW POWDERS . TRUE HERBS</span>
        </div>
      </div>
    </div>
  );
}
