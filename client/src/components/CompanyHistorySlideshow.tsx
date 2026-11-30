import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";

type HistorySlide = {
  step: string;
  tag: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  icon: "origin" | "craft" | "purity" | "reach";
};

const COMPANY_HISTORY_SLIDES: HistorySlide[] = [
  {
    step: "01",
    tag: "Our Origin",
    title: "Born in Erode, Tamil Nadu",
    subtitle: "TRINAYAA ENTERPRISES · Moolapalayam, Erode – 638002",
    description:
      "Founded in India’s Turmeric Heartland with one clear conviction: everyday wellness begins with clean, uncompromised single-origin botanicals sourced directly from smallholder farming communities across Western Tamil Nadu.",
    highlights: ["Direct Farm Sourcing", "Single-Origin Harvest", "Zero Middlemen"],
    icon: "origin",
  },
  {
    step: "02",
    tag: "Traditional Craft",
    title: "Solar Dried & Slowly Pulverized",
    subtitle: "Erode River Basins & Western Ghats Foothills",
    description:
      "Raw seeds, leaves, roots, and barks are harvested at peak potency, thoroughly cleaned of chaff, dried via traditional solar and shade methods, and slowly milled at low temperatures to protect volatile essential oils.",
    highlights: ["Low-Temp Milling", "Retained Essential Oils", "No Fillers"],
    icon: "craft",
  },
  {
    step: "03",
    tag: "Purity Standard",
    title: "162 Lab-Tested Botanicals",
    subtitle: "24 Seeds · 63 Raw Powders · 75 Whole Herbs",
    description:
      "Every batch is checked for moisture, purity, and microbial safety before being sealed in multi-layer food-grade resealable pouches—shielding pure botanicals from humidity, UV light, and oxidation.",
    highlights: ["Lab Tested Purity", "Zero Preservatives", "Airtight Pouches"],
    icon: "purity",
  },
  {
    step: "04",
    tag: "Pan-India Reach",
    title: "Packed Fresh & Dispatched Fast",
    subtitle: "Serving Households & Wholesale Partners",
    description:
      "Hygienically packed at our Erode facility and dispatched within 24–48 hours across India (2–3 business days across South India; free delivery on orders above ₹799), supporting daily home rituals and bulk B2B supply.",
    highlights: ["24–48 Hr Dispatch", "Free Delivery ₹799+", "Retail & Bulk B2B"],
    icon: "reach",
  },
];

const AUTO_ADVANCE_MS = 10000;

function SlideIcon({ kind }: { kind: HistorySlide["icon"] }) {
  switch (kind) {
    case "origin":
      return <MapPin size={24} className="text-[#AE6A2B]" />;
    case "craft":
      return <Sparkles size={24} className="text-[#AE6A2B]" />;
    case "purity":
      return <ShieldCheck size={24} className="text-[#AE6A2B]" />;
    case "reach":
      return <Truck size={24} className="text-[#AE6A2B]" />;
  }
}

/**
 * Interactive 4-slide company history & details carousel.
 * Automatically advances every 5 seconds while supporting horizontal user scrolling,
 * pointer dragging, arrow controls, and direct tab selection.
 */
export default function CompanyHistorySlideshow() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [interactionTick, setInteractionTick] = useState(0);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const scrollIgnoreUntilRef = useRef<number>(0);
  const scrollDebounceRef = useRef<number | null>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; scrollLeft: number }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
  });

  const scrollToSlide = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    scrollIgnoreUntilRef.current = Date.now() + 550;
    track.scrollTo({
      left: index * track.clientWidth,
      behavior: "smooth",
    });
  };

  const goToSlide = (index: number) => {
    const normalized = (index + COMPANY_HISTORY_SLIDES.length) % COMPANY_HISTORY_SLIDES.length;
    setActiveIndex(normalized);
    setInteractionTick((t) => t + 1);
    scrollToSlide(normalized);
  };

  // Auto-advance every 5 seconds; resets countdown on user interaction
  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % COMPANY_HISTORY_SLIDES.length;
        scrollToSlide(next);
        return next;
      });
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [interactionTick]);

  // Keep slide alignment clean if viewport resizes
  useEffect(() => {
    const handleResize = () => {
      const track = trackRef.current;
      if (!track) return;
      track.scrollTo({ left: activeIndex * track.clientWidth, behavior: "auto" });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [activeIndex]);

  // Clean up any pending scroll debounce timer on unmount
  useEffect(() => {
    return () => {
      if (scrollDebounceRef.current !== null) {
        window.clearTimeout(scrollDebounceRef.current);
      }
    };
  }, []);

  const handleUserScroll = () => {
    if (Date.now() < scrollIgnoreUntilRef.current) return;
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;

    if (scrollDebounceRef.current !== null) {
      window.clearTimeout(scrollDebounceRef.current);
    }
    scrollDebounceRef.current = window.setTimeout(() => {
      const idx = Math.round(track.scrollLeft / track.clientWidth);
      const clamped = Math.max(0, Math.min(COMPANY_HISTORY_SLIDES.length - 1, idx));
      setActiveIndex((prev) => {
        if (prev !== clamped) {
          setInteractionTick((t) => t + 1);
        }
        return clamped;
      });
    }, 90);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const track = trackRef.current;
    if (!track) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      scrollLeft: track.scrollLeft,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const track = trackRef.current;
    if (!track) return;
    const dx = e.clientX - dragStateRef.current.startX;
    track.scrollLeft = dragStateRef.current.scrollLeft - dx;
  };

  const handlePointerUp = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const idx = Math.round(track.scrollLeft / track.clientWidth);
    goToSlide(idx);
  };

  return (
    <div
      className="my-7 bg-white/95 border border-[#E5DECF] rounded-2xl p-5 sm:p-8 text-left shadow-sm relative"
      role="region"
      aria-roledescription="carousel"
      aria-label="TRINAYAA Company History and Heritage Details"
    >
      {/* Top Bar: Step Tabs + Arrow Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4 mb-5 border-b border-[#EFE9DB]">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Company history slides">
          {COMPANY_HISTORY_SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.step}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => goToSlide(idx)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#123D28] text-white shadow-xs"
                    : "bg-[#F6F1E6] text-[#4B5046] hover:bg-[#EAE2D0]"
                }`}
              >
                <span className={isActive ? "text-[#E5C378] mr-1.5" : "text-[#8E734B] mr-1.5"}>
                  {slide.step}
                </span>
                {slide.tag}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            aria-label="Previous history slide"
            onClick={() => goToSlide(activeIndex - 1)}
            className="w-8 h-8 rounded-full border border-[#DFD6C3] bg-[#FAF6EE] hover:bg-[#EFE7D6] text-[#123D28] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            aria-label="Next history slide"
            onClick={() => goToSlide(activeIndex + 1)}
            className="w-8 h-8 rounded-full border border-[#DFD6C3] bg-[#FAF6EE] hover:bg-[#EFE7D6] text-[#123D28] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Horizontally Scrollable Snap Track */}
      <div
        ref={trackRef}
        onScroll={handleUserScroll}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="flex overflow-x-auto snap-x snap-mandatory cursor-grab active:cursor-grabbing select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {COMPANY_HISTORY_SLIDES.map((slide) => (
          <article
            key={slide.step}
            className="w-full shrink-0 snap-start px-0.5 sm:px-2 min-h-[160px] sm:min-h-[145px] flex items-center"
            aria-label={`${slide.tag}: ${slide.title}`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start gap-4 w-full">
              <div className="w-12 h-12 rounded-2xl bg-[#FAF3E5] border border-[#E6DDC8] flex items-center justify-center shrink-0">
                <SlideIcon kind={slide.icon} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                  <h4 className="font-serif text-xl sm:text-2xl font-bold text-[#123D28]">
                    {slide.title}
                  </h4>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#8E734B]">
                    {slide.subtitle}
                  </span>
                </div>
                <p className="text-sm sm:text-base text-[#4B5046] leading-relaxed mb-4">
                  {slide.description}
                </p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  {slide.highlights.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#123D28]"
                    >
                      <CheckCircle2 size={14} className="text-[#AE6A2B]" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Bottom Dot Progress Strip */}
      <div className="flex items-center justify-center gap-2.5 mt-5">
        {COMPANY_HISTORY_SLIDES.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={slide.step}
              type="button"
              aria-label={`Go to slide ${idx + 1}: ${slide.title}`}
              onClick={() => goToSlide(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                isActive ? "w-8 bg-[#123D28]" : "w-2.5 bg-[#D6CCB8] hover:bg-[#AE6A2B]/60"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
