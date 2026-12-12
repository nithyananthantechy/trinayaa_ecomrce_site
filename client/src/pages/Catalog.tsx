import { resolveProductImage, getCategoryPlaceholder } from "../lib/productImage";
import { useState, useMemo, useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Leaf,
  ShieldCheck,
  Truck,
  Package,
  Heart,
  ShoppingBag,
  ArrowRight,
  Search,
  Filter,
  ArrowUpDown,
  Menu,
  UserRound,
  Instagram,
  Facebook,
  ChevronRight,
  CheckCircle2,
  X,
  Building2,
  Check
} from "lucide-react";

import BrandMark from "@/components/BrandMark";
import BulkEnquiryDialog from "@/components/BulkEnquiryDialog";
import MobileNavDrawer from "@/components/MobileNavDrawer";
import StoreFooter from "@/components/StoreFooter";


function TrustRow() {
  return (
    <section className="trust-row" aria-label="Why Trinayaa">
      <div><Leaf size={27} strokeWidth={1.4} /><span><strong>Quality Sourcing</strong><small>Carefully selected natural ingredients</small></span></div>
      <div><ShieldCheck size={27} strokeWidth={1.4} /><span><strong>Secure Checkout</strong><small>Safe and trusted payments</small></span></div>
      <div><Package size={27} strokeWidth={1.4} /><span><strong>Careful Packing</strong><small>Hygienic and secure packaging</small></span></div>
      <div><Truck size={27} strokeWidth={1.4} /><span><strong>Pan India Delivery</strong><small>Delivering natural wellness across India</small></span></div>
    </section>
  );
}

function formatINR(value: number) {
  return `₹${value.toLocaleString("en-IN")}`;
}

export default function Catalog() {
  const [, setLocation] = useLocation();
  const [, categoryParams] = useRoute("/categories/:slug");
  const { data: currentUser } = trpc.auth.me.useQuery();

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("featured");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [wishlist, setWishlist] = useState<Set<string>>(new Set());

  const { data: dbWishlistIds = [], refetch: refetchWishlistIds } = trpc.wishlist.getIds.useQuery(undefined, {
    enabled: Boolean(currentUser),
    retry: false,
  });

  useEffect(() => {
    if (dbWishlistIds && dbWishlistIds.length > 0) {
      setWishlist(new Set(dbWishlistIds));
    }
  }, [dbWishlistIds]);

  const toggleWishlistMutation = trpc.wishlist.toggle.useMutation({
    onSuccess: (res) => {
      refetchWishlistIds();
      toast.success(res.wishlisted ? "Added to your wishlist" : "Removed from your wishlist");
    },
  });
  const [shoppingMode, setShoppingMode] = useState<"home" | "business">("home");
  const [bulkDialogOpen, setBulkDialogOpen] = useState<boolean>(false);
  const [bulkInitialProduct, setBulkInitialProduct] = useState<{ sku: string; name: string; productId?: string } | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Determine active category from route slug if on /categories/:slug
  useEffect(() => {
    if (categoryParams?.slug) {
      const slug = categoryParams.slug.toLowerCase();
      if (slug.includes("seed")) {
        setSelectedCategory("Seeds");
      } else if (slug.includes("powder")) {
        setSelectedCategory("Raw Powders");
      } else if (slug.includes("herb")) {
        setSelectedCategory("Herbs");
      } else if (slug.includes("hair")) {
        setSelectedCategory("Hair Care");
      } else if (slug.includes("skin")) {
        setSelectedCategory("Skin Care");
      } else if (slug.includes("health")) {
        setSelectedCategory("Health Care");
      } else {
        setSelectedCategory("All");
      }
    } else {
      setSelectedCategory("All");
    }
  }, [categoryParams?.slug]);

  // Query products with active filter
  const { data: dbProducts = [], isLoading } = trpc.products.list.useQuery({
    category: selectedCategory === "All" ? undefined : selectedCategory,
    limit: 200,
  });

  // Cart operations
  const guestToken = typeof window !== "undefined" ? localStorage.getItem("trinayaa_guest_token") || undefined : undefined;
  const cartQuery = trpc.cart.get.useQuery({ guestToken });
  const addToCartMutation = trpc.cart.add.useMutation({
    onSuccess: () => {
      toast.success("Added to cart");
      cartQuery.refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to add to cart"),
  });

  const cartCount = cartQuery.data?.items?.reduce((sum: number, item: any) => sum + item.quantity, 0) || 0;
  const [addedMap, setAddedMap] = useState<Record<string, boolean>>({});
  const [isCartBumping, setIsCartBumping] = useState(false);
  const [showPlusOne, setShowPlusOne] = useState(false);
  const [isWishlistBumping, setIsWishlistBumping] = useState(false);
  const [animatingWishlistIds, setAnimatingWishlistIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const handleCartAdd = () => {
      setIsCartBumping(true);
      setShowPlusOne(true);
      const t1 = setTimeout(() => setIsCartBumping(false), 600);
      const t2 = setTimeout(() => setShowPlusOne(false), 950);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    };
    const handleWishlistAdd = () => {
      setIsWishlistBumping(true);
      const t = setTimeout(() => setIsWishlistBumping(false), 650);
      return () => clearTimeout(t);
    };
    window.addEventListener("trinayaa-cart-added", handleCartAdd);
    window.addEventListener("trinayaa-wishlist-added", handleWishlistAdd);
    return () => {
      window.removeEventListener("trinayaa-cart-added", handleCartAdd);
      window.removeEventListener("trinayaa-wishlist-added", handleWishlistAdd);
    };
  }, []);

  // Filter and sort products
  const products = useMemo(() => {
    let list = [...dbProducts];
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.nameEn?.toLowerCase().includes(q) ||
          p.nameTa?.toLowerCase().includes(q) ||
          p.sku?.toLowerCase().includes(q) ||
          p.shortDesc?.toLowerCase().includes(q)
      );
    }

    if (sort === "price-low") {
      list.sort((a, b) => a.price - b.price);
    } else if (sort === "price-high") {
      list.sort((a, b) => b.price - a.price);
    } else if (sort === "name") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [dbProducts, search, sort]);

  const toggleWishlist = (id: string) => {
    const isAdding = !wishlist.has(id);
    if (currentUser) {
      toggleWishlistMutation.mutate({ productId: id });
    }
    if (isAdding) {
      setAnimatingWishlistIds((prev) => new Set(prev).add(id));
      window.dispatchEvent(new CustomEvent("trinayaa-wishlist-added", { detail: { id } }));
      setTimeout(() => {
        setAnimatingWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }, 950);
    }
    setWishlist((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const categoryMeta: Record<string, { title: string; subtitle: string }> = {
    All: {
      title: "All Botanical Products",
      subtitle: "Explore our full catalogue of 100% natural herbs, pure seeds, and raw powders sourced from Tamil Nadu.",
    },
    Seeds: {
      title: "Natural Botanical Seeds",
      subtitle: "Sun-dried, whole, pure seeds packed fresh for daily wellness, nutrition, and traditional haircare rituals.",
    },
    "Raw Powders": {
      title: "Pure Raw Powders",
      subtitle: "Micro-pulverized raw herbal powders with zero fillers, maltodextrin, or anti-caking chemicals.",
    },
    Herbs: {
      title: "Authentic True Herbs",
      subtitle: "Traditional roots, barks, flowers, and leaves harvested at peak potency from Western Tamil Nadu.",
    },
    "Health Care": {
      title: "Health & Immunity Care",
      subtitle: "Traditional herbal remedies to support vitality, digestion, stamina, and natural body balance.",
    },
    "Hair Care": {
      title: "Botanical Hair Care",
      subtitle: "Time-tested natural ingredients like Amla, Shikakai, Bhringraj, and Fenugreek for strong, radiant hair.",
    },
    "Skin Care": {
      title: "Pure Herbal Skin Care",
      subtitle: "Raw botanical powders for traditional herbal ubtans, face packs, and natural skin glow.",
    },
  };

  const currentMeta = categoryMeta[selectedCategory] || categoryMeta.All;

  return (
    <div className="site-shell min-h-screen bg-[#FBF8F0] text-[#123D28]">
      {/* Utility Bar */}
      <div className="utility-bar">
        <div className="utility-inner">
          <div className="utility-links">
            <span>Pure Herbs</span><i />
            <span>Natural Seeds</span><i />
            <span>Raw Powders</span>
          </div>
          <div className="utility-links utility-right">
            <span><Truck size={14} /> Pan India Delivery <small>(T&C Apply)</small></span><i />
            <button onClick={() => setLocation("/contact")}>Support</button><i />
            <button onClick={() => setLocation("/track-order")}>Track Order</button>
            {currentUser?.role === "ADMIN" && (
              <>
                <i />
                <button onClick={() => setLocation("/admin")} className="font-bold text-[#e8bf83]">Admin Console</button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="site-header">
        <div className="site-header-inner">
          <button className="mobile-menu-button" aria-label="Open menu" onClick={() => setMobileMenuOpen(true)}><Menu size={22} /></button>
          <button className="logo-button" onClick={() => setLocation("/")}><BrandMark /></button>
          <nav className="desktop-nav" aria-label="Primary navigation">
            <button onClick={() => setLocation("/")}>Home</button>
            <button onClick={() => { setSelectedCategory("All"); setLocation("/products"); }} className="active font-bold">Products</button>
            <button onClick={() => setLocation("/bulk-enquiry")}>Bulk Enquiry</button>
            <button onClick={() => setLocation("/product-enquiry")}>New Product Enquiry</button>
            <button onClick={() => setLocation("/about")}>About</button>
            <button onClick={() => setLocation("/contact")}>Contact</button>
          </nav>
          <div className="header-actions">
            <label className="header-search">
              <Search size={18} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search catalog..."
              />
            </label>
            <button
              className={`icon-action wishlist-action ${isWishlistBumping ? "wishlist-header-anim" : ""}`}
              aria-label="Wishlist"
              onClick={() => {
                if (currentUser) {
                  setLocation("/account?tab=wishlist");
                } else {
                  toast.info("Please sign in to view your saved wishlist.");
                }
              }}
              title="Saved Wishlist"
            >
              <Heart size={21} className={wishlist.size > 0 ? "text-rose-600 fill-rose-600" : ""} />
              <span>Wishlist</span>
              {wishlist.size > 0 && <b className={isWishlistBumping ? "cart-badge-bounce" : ""}>{wishlist.size}</b>}
            </button>
            <button
              className="icon-action account-action"
              aria-label="Account"
              onClick={() => {
                if (currentUser?.role === "ADMIN" || currentUser?.role === "SUPER_ADMIN") {
                  setLocation("/admin");
                } else {
                  setLocation("/account");
                }
              }}
            >
              <UserRound size={22} />
              <span>{currentUser ? (currentUser.role === "ADMIN" ? "Admin" : currentUser.name.split(" ")[0]) : "Account"}</span>
            </button>
            <button
              className={`icon-action cart-action relative ${isCartBumping ? "cart-pop-anim" : ""}`}
              aria-label="Open cart"
              onClick={() => setLocation("/")}
            >
              <ShoppingBag size={23} className={isCartBumping ? "text-emerald-700" : ""} />
              <span>Cart</span>
              {cartCount > 0 && <b className={isCartBumping ? "cart-badge-bounce bg-emerald-700" : ""}>{cartCount}</b>}
              {showPlusOne && <span className="floating-plus-one">+1</span>}
            </button>
          </div>
        </div>
      </header>

      {/* Mode Switcher: Shop for Home / Personal vs Shop for Business */}
      <div className="bg-[#FAF7EB] border-b border-[#E5DECF] py-2.5">
        <div className="container-wide px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="inline-flex flex-wrap justify-center p-1 bg-[#ECE5D4] rounded-xl text-[11px] sm:text-xs font-semibold shadow-2xs w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setShoppingMode("home")}
              className={`flex-1 sm:flex-initial justify-center px-3 sm:px-4 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${shoppingMode === "home"
                  ? "bg-[#123D28] text-white shadow-xs font-bold"
                  : "text-[#4A5546] hover:text-[#123D28]"
                }`}
            >
              <span>🌿 Shop for Home</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShoppingMode("business");
                setBulkInitialProduct(undefined);
                setBulkDialogOpen(true);
              }}
              className={`flex-1 sm:flex-initial justify-center px-3 sm:px-4 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${shoppingMode === "business"
                  ? "bg-[#123D28] text-white shadow-xs font-bold"
                  : "text-[#4A5546] hover:text-[#123D28]"
                }`}
            >
              <Building2 size={13} />
              <span>🏢 Wholesale</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setBulkInitialProduct(undefined);
                setBulkDialogOpen(true);
              }}
              className="text-xs text-[#8E5E28] hover:text-[#6D451B] font-semibold flex items-center gap-1.5 bg-[#FFF9ED] hover:bg-[#FDF2DC] border border-[#DECFB5] px-3.5 py-1.5 rounded-lg transition-colors shadow-2xs"
            >
              <Building2 size={13} className="text-[#AE6A2B]" />
              <span>Need 25kg+ commercial supply? <strong>Request Bulk Quote &rarr;</strong></span>
            </button>
          </div>
        </div>
      </div>

      {/* Catalog Category Banner */}
      <div className="bg-[#FAF3E5] border-b border-[#E5DECF] py-10 md:py-14">
        <div className="container-wide px-4">
          <nav className="text-xs text-[#6C7167] mb-4 flex items-center gap-1.5" aria-label="Breadcrumb">
            <button onClick={() => setLocation("/")} className="hover:underline">Home</button>
            <ChevronRight size={14} />
            <button onClick={() => setLocation("/products")} className="hover:underline">Catalog</button>
            {selectedCategory !== "All" && (
              <>
                <ChevronRight size={14} />
                <span className="font-bold text-[#123D28]">{selectedCategory}</span>
              </>
            )}
          </nav>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="eyebrow text-xs font-bold uppercase tracking-widest text-[#8E734B] block mb-1">
                E-Commerce Catalogue
              </span>
              <h1 className="font-serif text-3xl md:text-4xl font-bold text-[#123D28] tracking-tight">
                {currentMeta.title}
              </h1>
              <p className="text-xs md:text-sm text-[#4B5046] mt-2 max-w-2xl font-serif">
                {currentMeta.subtitle}
              </p>
            </div>
            <div className="text-xs font-semibold text-[#123D28] bg-white px-3.5 py-1.5 rounded-full border border-[#E5DECF] self-start md:self-auto shadow-xs">
              {products.length} Products Available
            </div>
          </div>
        </div>
      </div>

      <main className="container-wide py-10 px-4">
        {/* Filter Toolbar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 mb-8 pb-4 border-b border-[#E5DECF]">
          {/* Category Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
            {["All", "Seeds", "Raw Powders", "Herbs", "Health Care", "Hair Care", "Skin Care"].map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  if (cat === "All") setLocation("/products");
                  else if (cat === "Seeds") setLocation("/categories/seeds");
                  else if (cat === "Raw Powders") setLocation("/categories/raw-powders");
                  else if (cat === "Herbs") setLocation("/categories/herbs");
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${selectedCategory === cat
                    ? "bg-[#123D28] text-white shadow-xs"
                    : "bg-white text-[#4B5046] border border-[#E5DECF] hover:border-[#123D28]"
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Sort & Mobile Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <label className="md:hidden flex items-center gap-2 bg-white border border-[#E5DECF] rounded-lg px-3 py-2 text-xs text-[#4B5046]">
              <Search size={14} className="text-[#8E734B] shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search herbs, seeds, powders..."
                className="w-full bg-transparent focus:outline-none text-[#123D28]"
              />
            </label>
            <label className="flex items-center gap-2 bg-white border border-[#E5DECF] rounded-lg px-3 py-2 sm:py-1.5 text-xs text-[#4B5046]">
              <ArrowUpDown size={14} className="text-[#8E734B] shrink-0" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="bg-transparent focus:outline-none text-[#123D28] font-semibold w-full sm:w-auto"
              >
                <option value="featured">Sort by: Featured</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </label>
          </div>
        </div>

        {/* Product Grid */}
        {isLoading ? (
          <div className="py-20 text-center">
            <div className="w-10 h-10 border-4 border-[#123D28] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs text-[#6C7167]">Loading botanical products...</p>
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5DECF] p-12 text-center max-w-lg mx-auto my-8">
            <Leaf size={42} className="text-[#D5CBB5] mx-auto mb-3" />
            <h3 className="font-serif text-xl font-bold text-[#123D28] mb-1">No Botanicals Found</h3>
            <p className="text-xs text-[#4B5046] mb-4">
              Try adjusting your search terms or select another category filter.
            </p>
            <button
              onClick={() => {
                setSearch("");
                setSelectedCategory("All");
                setLocation("/products");
              }}
              className="px-5 py-2.5 bg-[#123D28] text-white text-xs font-bold rounded-lg hover:bg-[#1A4D33] transition-colors"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 md:gap-6 mb-16">
            {products.map((p: any) => (
              <article
                key={p.id}
                onClick={() => setLocation(`/products/${p.slug}`)}
                className="product-card group cursor-pointer bg-white rounded-xl sm:rounded-2xl border border-[#E5DECF] overflow-hidden hover:shadow-lg transition-all duration-300 flex flex-col justify-between min-w-0"
              >
                <div className="relative aspect-square bg-[#FAF6EE] p-2.5 sm:p-4 overflow-hidden flex items-center justify-center">
                  <img
                    src={resolveProductImage(p.sku, p.category, p.productType, p.image || p.primaryImage)}
                    alt={p.nameEn}
                    loading="lazy"
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    onError={(e: any) => {
                      e.target.src = getCategoryPlaceholder(p.category, p.productType);
                    }}
                  />
                  {p.badge && (
                    <span className="absolute top-2 left-2 sm:top-3 sm:left-3 bg-[#123D28] text-white text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {p.badge}
                    </span>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWishlist(p.id);
                    }}
                    className={`absolute top-2 right-2 sm:top-3 sm:right-3 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/90 backdrop-blur-xs flex items-center justify-center shadow-xs hover:bg-white transition-all ${animatingWishlistIds.has(p.id) ? "wishlist-pop-anim text-rose-600 scale-110" : ""
                      } ${wishlist.has(p.id) ? "text-rose-600" : "text-slate-400"
                      }`}
                  >
                    <Heart size={14} fill={wishlist.has(p.id) || animatingWishlistIds.has(p.id) ? "currentColor" : "none"} />
                    {animatingWishlistIds.has(p.id) && (
                      <span className="floating-heart">
                        <Heart size={13} fill="currentColor" />
                      </span>
                    )}
                  </button>
                </div>

                <div className="p-2.5 sm:p-4 md:p-5 flex flex-col flex-1 justify-between min-w-0">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] text-[#8E734B] font-semibold mb-1">
                      <span className="truncate max-w-[90px] sm:max-w-none">{p.category}</span>
                      <span className="text-amber-600 font-bold whitespace-nowrap">★ 4.9</span>
                    </div>
                    <h3 className="font-serif font-bold text-xs sm:text-sm md:text-base text-[#123D28] group-hover:text-[#AE6A2B] transition-colors line-clamp-2 sm:line-clamp-1 leading-snug">
                      {p.nameEn || p.name}
                    </h3>
                    {p.nameTa && (
                      <p className="text-[10px] sm:text-[11px] text-[#AE6A2B] mt-0.5 font-medium line-clamp-1">
                        {p.nameTa}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-[#F0EBE0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <div className="font-serif font-bold text-sm sm:text-base text-[#123D28]">
                        {formatINR(p.price || p.sellingPrice)}
                      </div>
                      {p.compareAt && p.compareAt > p.price && (
                        <div className="text-[10px] sm:text-[11px] text-slate-400 line-through">
                          {formatINR(p.compareAt)}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBulkInitialProduct({
                            sku: p.sku,
                            name: p.nameEn || p.name,
                            productId: p.id,
                          });
                          setBulkDialogOpen(true);
                        }}
                        className="px-2 py-1.5 bg-[#FAF5EB] hover:bg-[#F0E6D2] text-[#7C5329] border border-[#DECFB5] rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors shrink-0"
                        title="Enquire wholesale / bulk"
                      >
                        <Building2 size={13} />
                        <span className="hidden sm:inline">Bulk</span>
                      </button>
                      <button
                        type="button"
                        disabled={addedMap[p.id]}
                        onClick={(e) => {
                          e.stopPropagation();
                          setAddedMap((prev) => ({ ...prev, [p.id]: true }));
                          window.dispatchEvent(
                            new CustomEvent("trinayaa-cart-added", {
                              detail: { product: p, quantity: 1 },
                            })
                          );
                          setTimeout(() => {
                            setAddedMap((prev) => ({ ...prev, [p.id]: false }));
                          }, 1400);
                          addToCartMutation.mutate({
                            productId: p.id,
                            quantity: 1,
                            packSize: "100 g",
                            guestToken,
                          });
                        }}
                        className={`flex-1 sm:flex-initial justify-center px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap ${addedMap[p.id]
                            ? "bg-emerald-700 text-white scale-[1.03]"
                            : "bg-[#123D28] hover:bg-[#1A4D33] text-white active:scale-95"
                          }`}
                        title="Add to cart"
                      >
                        {addedMap[p.id] ? (
                          <>
                            <Check size={13} className="stroke-[2.5]" /> Added!
                          </>
                        ) : (
                          <>
                            <ShoppingBag size={13} /> Add
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <TrustRow />
      </main>

      {/* Official Site Footer */}
      <StoreFooter />

      {/* Bulk Enquiry Modal */}
      <BulkEnquiryDialog
        open={bulkDialogOpen}
        onClose={() => setBulkDialogOpen(false)}
        initialProduct={bulkInitialProduct}
      />

      {/* Mobile Navigation Drawer */}
      <MobileNavDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        isAdmin={currentUser?.role === "ADMIN" || currentUser?.role === "SUPER_ADMIN"}
      />
    </div>
  );
}

