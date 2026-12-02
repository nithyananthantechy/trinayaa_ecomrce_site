import React, { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  MapPin,
  Truck,
  Search,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Package,
  Store,
} from "lucide-react";

export default function RetailPinDeliveryModule({
  onSaleCompleted,
}: {
  onSaleCompleted?: (sale: any) => void;
}) {
  const [customerPin, setCustomerPin] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [saleType, setSaleType] = useState<"ON_STORE" | "CREDIT">("ON_STORE");
  const [creditDueDate, setCreditDueDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "UPI" | "CARD">("CASH");
  const [productSearch, setProductSearch] = useState("");
  const [cart, setCart] = useState<
    Array<{
      productId: string;
      sku: string;
      nameEn: string;
      packSize: string;
      unitPrice: number;
      quantity: number;
      availableStock: number;
    }>
  >([]);

  const cleanPin = customerPin.replace(/\D/g, "").slice(0, 6);
  const { data: pinCalc, isFetching: calcLoading } = trpc.retail.pinDelivery.calculate.useQuery(
    { customerPin: cleanPin },
    { enabled: cleanPin.length === 6 }
  );

  const { data: searchResults = [] } = trpc.retail.searchProducts.useQuery(
    { query: productSearch, branchId: pinCalc?.branch?.id },
    { enabled: productSearch.trim().length >= 1 }
  );

  const utils = trpc.useUtils();
  const createSaleMutation = trpc.retail.createSale.useMutation({
    onSuccess: (sale) => {
      toast.success(
        `Delivery Bill ${sale.invoice_number} assigned to ${pinCalc?.branch?.code || "Nearest Branch"}!`
      );
      setCart([]);
      setCustomerPin("");
      setCustomerName("");
      setCustomerPhone("");
      setSaleType("ON_STORE");
      setCreditDueDate("");
      setProductSearch("");
      utils.retail.payables.overview.invalidate();
      utils.admin.retail.payables.overview.invalidate();
      onSaleCompleted?.(sale);
    },
    onError: (err) => toast.error(err.message || "Failed to process delivery bill"),
  });

  const productSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );
  const deliveryFee = cleanPin.length === 6 && pinCalc ? Number(pinCalc.deliveryFee || 0) : 0;
  const grandTotal = productSubtotal + deliveryFee;

  const handleAdd = (prod: any) => {
    if (prod.stockQuantity <= 0) {
      toast.error(`"${prod.nameEn}" is out of stock in assigned branch`);
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === prod.productId);
      if (idx >= 0) {
        const next = [...prev];
        if (next[idx].quantity + 1 > prod.stockQuantity) return prev;
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          productId: prod.productId,
          sku: prod.sku,
          nameEn: prod.nameEn,
          packSize: prod.productType || "Standard Pack",
          unitPrice: prod.sellingPrice,
          quantity: 1,
          availableStock: prod.stockQuantity,
        },
      ];
    });
  };

  const handleSubmit = () => {
    if (cleanPin.length !== 6 || !pinCalc?.branch?.id) {
      toast.error("Please enter a valid 6-digit Customer PIN first");
      return;
    }
    if (cart.length === 0) {
      toast.error("Please add at least one product to the bill");
      return;
    }
    if (saleType === "CREDIT" && !creditDueDate) {
      toast.error("Please select the Date of Payment for Credit bill");
      return;
    }

    const pinNote = `Pin-to-Pin Delivery (${pinCalc.branch.pinCode} -> ${cleanPin}, ${pinCalc.distanceKm} km, Assigned: ${pinCalc.branch.code})`;
    const billingModeNote =
      saleType === "CREDIT"
        ? `Credit Sale (Date of Payment: ${creditDueDate})`
        : "On Store";

    createSaleMutation.mutate({
      branchId: pinCalc.branch.id,
      customerName: customerName.trim() || "Delivery Customer",
      customerPhone: customerPhone.trim() || undefined,
      paymentMethod,
      saleType,
      creditDueDate: saleType === "CREDIT" ? creditDueDate : undefined,
      deliveryFee,
      customerPin: cleanPin,
      distanceKm: pinCalc.distanceKm,
      notes: `${billingModeNote} | ${pinNote}`,
      items: cart.map((item) => ({
        productId: item.productId,
        sku: item.sku,
        packSize: item.packSize,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
      })),
    });
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 bg-gradient-to-r from-[#123D28] to-[#1E5638] text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center">
            <Truck size={20} className="text-white" />
          </div>
          <div>
            <h2 className="font-serif font-bold text-lg text-white">
              Pin-to-Pin Delivery &amp; Nearest Branch Billing
            </h2>
            <p className="text-xs text-white/80">
              Calculates Delivery Fee from Customer PIN → Nearest Store PIN (km) + Product Rate and assigns the bill automatically
            </p>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {/* Step 1: Customer PIN & Nearest Branch Assignment */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-5 bg-[#FAF8F2] border border-[#E2E8F0] rounded-xl p-4 space-y-3">
            <h3 className="font-serif font-bold text-sm text-[#123D28] flex items-center gap-1.5">
              <MapPin size={15} /> Customer PIN &amp; Billing Details
            </h3>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                  Customer PIN (6-digit)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={customerPin}
                  onChange={(e) => setCustomerPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="e.g. 638011"
                  className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg font-mono font-bold focus:outline-none focus:border-[#123D28]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                  Mobile (+91...)
                </label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91..."
                  className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                Customer Name
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer / Shop Name"
                className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSaleType("ON_STORE");
                  setCreditDueDate("");
                }}
                className={`py-2 rounded-lg font-bold border cursor-pointer ${
                  saleType === "ON_STORE"
                    ? "bg-[#123D28] text-white border-[#123D28]"
                    : "bg-white text-[#475569] border-[#CBD5E1]"
                }`}
              >
                On Store (C-SGA)
              </button>
              <button
                type="button"
                onClick={() => setSaleType("CREDIT")}
                className={`py-2 rounded-lg font-bold border cursor-pointer ${
                  saleType === "CREDIT"
                    ? "bg-[#123D28] text-white border-[#123D28]"
                    : "bg-white text-[#475569] border-[#CBD5E1]"
                }`}
              >
                Credit (CR-SGA)
              </button>
            </div>

            {saleType === "CREDIT" && (
              <div className="text-xs">
                <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
                  Date of Payment
                </label>
                <input
                  type="date"
                  value={creditDueDate}
                  onChange={(e) => setCreditDueDate(e.target.value)}
                  className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg"
                />
              </div>
            )}
          </div>

          {/* Nearest Branch & Distance Pricing Card */}
          <div className="lg:col-span-7 bg-[#FAF8F2] border border-[#E2E8F0] rounded-xl p-4 flex flex-col justify-between">
            <div>
              <h3 className="font-serif font-bold text-sm text-[#123D28] flex items-center gap-1.5 mb-3">
                <Store size={15} /> Nearest Branch Assignment &amp; Distance Rate
              </h3>

              {cleanPin.length < 6 ? (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-6 text-center text-xs text-[#64748B]">
                  Enter a 6-digit Customer PIN to auto-assign the nearest retail branch and calculate delivery charges.
                </div>
              ) : calcLoading ? (
                <div className="p-6 text-center text-xs text-[#64748B]">Calculating distance &amp; nearest branch...</div>
              ) : pinCalc ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5">
                    <p className="text-[10px] font-bold uppercase text-[#64748B]">Assigned Nearest Branch</p>
                    <p className="font-serif font-bold text-sm text-[#123D28] mt-1">
                      {pinCalc.branch.name}
                    </p>
                    <p className="text-[11px] font-mono text-[#64748B] mt-0.5">
                      {pinCalc.branch.code} · PIN {pinCalc.branch.pinCode}
                    </p>
                  </div>

                  <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5">
                    <p className="text-[10px] font-bold uppercase text-[#64748B]">Pin-to-Pin Distance</p>
                    <p className="font-serif font-bold text-xl text-[#123D28] mt-1">
                      {pinCalc.distanceKm} km
                    </p>
                    <p className="text-[11px] text-[#64748B] mt-0.5">{pinCalc.slabLabel}</p>
                  </div>

                  <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5">
                    <p className="text-[10px] font-bold uppercase text-[#64748B]">Delivery Charge</p>
                    <p className="font-serif font-bold text-xl text-emerald-700 mt-1">
                      ₹{deliveryFee.toLocaleString("en-IN")}
                    </p>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Admin distance rate applied
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="mt-4 pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#64748B]">Payment Mode:</span>
                {(["CASH", "UPI", "CARD"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`px-3 py-1 rounded-md font-bold border cursor-pointer ${
                      paymentMethod === m
                        ? "bg-[#123D28] text-white border-[#123D28]"
                        : "bg-white text-[#475569] border-[#CBD5E1]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-mono text-[#64748B]">
                Bill Series: {saleType === "CREDIT" ? "CR-SGA-XXXX" : "C-SGA-XXXX"}
              </span>
            </div>
          </div>
        </div>

        {/* Step 2: Search Products & Cart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 bg-[#FAF8F2] border border-[#E2E8F0] rounded-xl p-4 space-y-2.5">
            <label className="block font-serif font-bold text-sm text-[#123D28]">
              Add Products from Assigned Branch
            </label>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-2.5 text-[#94A3B8]" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search botanical product or SKU..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-lg"
              />
            </div>

            {productSearch.trim().length >= 1 && (
              <div className="border border-[#E2E8F0] rounded-lg bg-white divide-y divide-[#F1F5F9] max-h-60 overflow-y-auto">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#64748B]">No matching products</div>
                ) : (
                  searchResults.map((prod: any) => (
                    <div key={prod.id} className="p-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-[#0F172A] truncate">{prod.nameEn}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {prod.sku} · ₹{prod.sellingPrice} ({prod.stockQuantity} in stock)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAdd(prod)}
                        disabled={prod.stockQuantity <= 0}
                        className="px-2.5 py-1 rounded bg-[#123D28] text-white font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Plus size={12} /> Add
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Cart + Total Summary (Product Rate + Delivery Charge) */}
          <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-4">
            <h3 className="font-serif font-bold text-sm text-[#123D28] flex items-center gap-1.5">
              <Package size={15} /> Delivery Bill Summary
            </h3>

            {cart.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B] bg-[#FAF8F2] rounded-xl border border-dashed border-[#CBD5E1]">
                Search and add products on the left to calculate Product Rate + Delivery Charge.
              </div>
            ) : (
              <div className="divide-y divide-[#F1F5F9] border border-[#E2E8F0] rounded-xl">
                {cart.map((item) => (
                  <div key={item.productId} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-[#123D28]">{item.nameEn}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {item.sku} · ₹{item.unitPrice} × {item.quantity}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((i) =>
                                i.productId === item.productId
                                  ? { ...i, quantity: i.quantity - 1 }
                                  : i
                              )
                              .filter((i) => i.quantity > 0)
                          )
                        }
                        className="p-1 rounded border border-[#CBD5E1] cursor-pointer"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="font-bold w-5 text-center">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((i) =>
                              i.productId === item.productId && i.quantity < i.availableStock
                                ? { ...i, quantity: i.quantity + 1 }
                                : i
                            )
                          )
                        }
                        className="p-1 rounded border border-[#CBD5E1] cursor-pointer"
                      >
                        <Plus size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) => prev.filter((i) => i.productId !== item.productId))
                        }
                        className="p-1 text-rose-600 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-[#FAF8F2] rounded-xl p-4 space-y-2 text-xs border border-[#E2E8F0]">
              <div className="flex justify-between text-[#64748B]">
                <span>Product Rate (Subtotal):</span>
                <span className="font-bold text-[#0F172A]">₹{productSubtotal.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-[#64748B]">
                <span>
                  Delivery Charge ({pinCalc ? `${pinCalc.distanceKm} km` : "Enter PIN"}):
                </span>
                <span className="font-bold text-emerald-700">+ ₹{deliveryFee.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-[#E2E8F0] font-bold text-sm text-[#123D28]">
                <span>Total Payable (Product + Delivery):</span>
                <span className="font-serif text-xl font-extrabold">
                  ₹{grandTotal.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={createSaleMutation.isPending || cart.length === 0 || cleanPin.length !== 6}
              className="w-full py-3 rounded-xl bg-[#123D28] hover:bg-[#1E5638] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 size={16} />
              {createSaleMutation.isPending
                ? "Processing Delivery Bill..."
                : "Confirm Delivery Bill & Assign Nearest Branch"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
