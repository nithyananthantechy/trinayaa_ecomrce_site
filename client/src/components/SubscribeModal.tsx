import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { CheckCircle2, Repeat, UserRound, X } from "lucide-react";

export type SubscriptionDraftItem = {
  product: {
    id: string;
    name: string;
    image?: string;
  };
  size: string;
  unitPrice: number;
  quantity: number;
  frequency: string;
};

const FREQUENCY_LABELS: Record<string, string> = {
  "15_DAYS": "Every 15 Days",
  "30_DAYS": "Every 30 Days (Monthly)",
  "45_DAYS": "Every 45 Days",
  "60_DAYS": "Every 60 Days",
  "90_DAYS": "Every 90 Days",
};

export default function SubscribeModal({
  subscribingItem,
  subscribingItems,
  open,
  onClose,
  currentUser,
  onRequireAuth,
  onSuccess,
}: {
  subscribingItem?: SubscriptionDraftItem | null;
  subscribingItems?: SubscriptionDraftItem[];
  open: boolean;
  onClose: () => void;
  currentUser: any;
  onRequireAuth: () => void;
  onSuccess?: (createdSubs: any[], sourceItems: SubscriptionDraftItem[]) => void;
}) {
  const [, setLocation] = useLocation();
  const [selectedAddressId, setSelectedAddressId] = useState<string>("default");
  const [manualAddress, setManualAddress] = useState({
    recipientName: "",
    phone: "",
    street: "",
    city: "Erode",
    state: "Tamil Nadu",
    pinCode: "638001",
  });
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [paymentPreference, setPaymentPreference] = useState<"COD" | "MANUAL_RENEWAL">("COD");
  const [createdSubs, setCreatedSubs] = useState<any[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const items: SubscriptionDraftItem[] =
    subscribingItems && subscribingItems.length > 0
      ? subscribingItems
      : subscribingItem
      ? [subscribingItem]
      : [];

  const { data: addresses = [] } = trpc.addresses.list.useQuery(undefined, {
    enabled: Boolean(currentUser && open),
  });

  const createMutation = trpc.subscriptions.create.useMutation();

  useEffect(() => {
    if (open) {
      setCreatedSubs([]);
      setIsSubmitting(false);
    }
  }, [open]);

  useEffect(() => {
    if (currentUser) {
      setManualAddress((prev) => ({
        ...prev,
        recipientName: currentUser.name || "",
        phone: currentUser.phone || "",
      }));
    }
  }, [currentUser]);

  if (!open || items.length === 0) return null;

  const itemBreakdown = items.map((it) => {
    const subtotal = it.unitPrice * it.quantity;
    const shippingFee = subtotal >= 799 ? 0 : 60;
    const totalPerCycle = subtotal + shippingFee;
    return { item: it, subtotal, shippingFee, totalPerCycle };
  });

  const combinedSubtotal = itemBreakdown.reduce((acc, row) => acc + row.subtotal, 0);
  const combinedShipping = itemBreakdown.reduce((acc, row) => acc + row.shippingFee, 0);
  const combinedCycleTotal = itemBreakdown.reduce((acc, row) => acc + row.totalPerCycle, 0);

  const handleConfirm = async () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }

    let deliveryAddress: any = null;
    if (selectedAddressId !== "manual" && addresses.length > 0) {
      const chosen = addresses.find((a: any) => a.id === selectedAddressId) || addresses[0];
      deliveryAddress = {
        recipientName: chosen.recipientName,
        phone: chosen.phone,
        street: chosen.street || chosen.addressLine1,
        city: chosen.city,
        state: chosen.state,
        pinCode: chosen.pinCode,
      };
    } else {
      if (!manualAddress.recipientName || !manualAddress.phone || !manualAddress.street || !manualAddress.pinCode) {
        toast.error("Please fill in all required delivery address fields.");
        return;
      }
      deliveryAddress = manualAddress;
    }

    setIsSubmitting(true);
    try {
      const createdList: any[] = [];
      for (const item of items) {
        const sub = await createMutation.mutateAsync({
          productId: item.product.id,
          packSize: item.size,
          quantity: item.quantity,
          frequency: item.frequency as any,
          deliveryAddress,
          deliveryInstructions: deliveryInstructions || undefined,
          paymentPreference,
        });
        createdList.push(sub);
      }
      setCreatedSubs(createdList);
      toast.success(
        createdList.length === 1
          ? `Subscription created successfully: ${createdList[0]?.subscriptionNumber || ""}`
          : `${createdList.length} subscriptions created successfully!`
      );
      onSuccess?.(createdList, items);
    } catch (err: any) {
      toast.error(err?.message || "Failed to create subscription");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-shell" role="dialog" aria-modal="true">
      <button className="drawer-overlay" onClick={onClose} aria-label="Close subscription setup" />
      <div className="relative bg-[#FBF8F0] w-full max-w-xl mx-auto rounded-2xl shadow-2xl overflow-hidden z-50 border border-[#123D28]/15 my-6 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#123D28] text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-[#E5C378]">
              <Repeat size={18} />
            </div>
            <div>
              <h2 className="text-base font-serif font-bold text-[#E5C378]">Set Up Botanical Subscription</h2>
              <p className="text-xs text-white/80">Automated recurring wellness delivery</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1 rounded-lg">
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {createdSubs.length > 0 ? (
            <div className="text-center py-6 space-y-3">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-lg font-serif font-bold text-[#123D28]">
                {createdSubs.length === 1 ? "Subscription Activated!" : `${createdSubs.length} Subscriptions Activated!`}
              </h3>
              <p className="text-xs text-[#4F554B] max-w-sm mx-auto">
                {createdSubs.length === 1 ? (
                  <>
                    Your botanical subscription{" "}
                    <span className="font-mono font-bold text-[#123D28]">{createdSubs[0]?.subscriptionNumber}</span> is now active.
                  </>
                ) : (
                  "All selected botanicals have been scheduled for automated recurring delivery."
                )}
              </p>
              <div className="space-y-2 max-w-sm mx-auto text-left">
                {createdSubs.map((createdSub) => (
                  <div
                    key={createdSub.id}
                    className="p-3 bg-white border border-[#123D28]/10 rounded-xl space-y-1 text-xs"
                  >
                    <div className="font-mono font-bold text-[#123D28] text-[11px]">{createdSub.subscriptionNumber}</div>
                    <div>
                      <strong>Product:</strong> {createdSub.productName} ({createdSub.variantLabel}) × {createdSub.quantity}
                    </div>
                    <div>
                      <strong>Frequency:</strong> {FREQUENCY_LABELS[createdSub.frequency] || "Every 30 Days"}
                    </div>
                    <div>
                      <strong>Per Cycle Total:</strong> ₹{createdSub.totalPerCycle}
                    </div>
                    <div>
                      <strong>Payment:</strong>{" "}
                      {createdSub.paymentPreference === "COD" ? "Cash on Delivery" : "Online Renewal"}
                    </div>
                    <div>
                      <strong>Next Scheduled Delivery:</strong> {createdSub.nextDeliveryDate?.slice(0, 10)}
                    </div>
                  </div>
                ))}
              </div>
              <div className="pt-2 flex justify-center gap-2">
                <button
                  type="button"
                  className="py-2 px-4 bg-[#123D28] text-white rounded-xl font-bold hover:bg-[#0B2518] transition-colors"
                  onClick={() => {
                    onClose();
                    setLocation("/account?tab=subscriptions");
                  }}
                >
                  View My Subscriptions
                </button>
                <button
                  type="button"
                  className="py-2 px-4 bg-gray-200 text-gray-800 rounded-xl font-bold hover:bg-gray-300 transition-colors"
                  onClick={onClose}
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          ) : !currentUser ? (
            <div className="text-center py-6 space-y-3">
              <UserRound size={36} className="mx-auto text-[#123D28]" />
              <h3 className="text-base font-serif font-bold text-[#123D28]">Sign In to Subscribe</h3>
              <p className="text-xs text-[#4F554B] max-w-sm mx-auto">
                Please log in or create an account to manage recurring subscription orders, addresses, and delivery schedules.
              </p>
              <button
                type="button"
                className="py-2.5 px-6 bg-[#123D28] text-white rounded-xl font-bold hover:bg-[#0B2518] transition-colors"
                onClick={() => {
                  onClose();
                  onRequireAuth();
                }}
              >
                Sign In / Register &rarr;
              </button>
            </div>
          ) : (
            <>
              {/* Product previews */}
              <div className="space-y-2">
                {itemBreakdown.map(({ item, totalPerCycle }, idx) => (
                  <div
                    key={`${item.product.id}-${item.size}-${idx}`}
                    className="flex items-center gap-3 p-3 bg-white border border-[#123D28]/15 rounded-xl"
                  >
                    <img
                      src={item.product.image || "/images/products/packaged/pouch_001.png"}
                      alt={item.product.name}
                      className="w-14 h-14 rounded-lg object-cover border border-[#123D28]/10"
                      onError={(e: any) => {
                        e.target.src = "/images/products/packaged/pouch_001.png";
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-[#123D28] text-sm truncate">{item.product.name}</div>
                      <div className="text-gray-500 text-xs">
                        Pack: {item.size} · Qty: {item.quantity}
                      </div>
                      <div className="text-xs font-semibold text-[#AE6A2B] mt-0.5">
                        {FREQUENCY_LABELS[item.frequency] || "Every 30 Days"}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-gray-500">Cycle Total</div>
                      <div className="text-sm font-bold text-[#123D28]">₹{totalPerCycle}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery Address */}
              <div className="space-y-2">
                <label className="font-bold text-[#123D28] block">Delivery Address</label>
                {addresses.length > 0 && (
                  <div className="space-y-1.5 mb-2">
                    {addresses.map((addr: any) => (
                      <label
                        key={addr.id}
                        className={`p-2.5 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-colors ${
                          selectedAddressId === addr.id ? "border-[#123D28] bg-[#EAF2ED]" : "border-gray-200 bg-white"
                        }`}
                      >
                        <input
                          type="radio"
                          name="subAddress"
                          checked={selectedAddressId === addr.id}
                          onChange={() => setSelectedAddressId(addr.id)}
                          className="mt-0.5"
                        />
                        <div className="flex-1 text-xs">
                          <span className="font-bold text-gray-900">{addr.recipientName}</span> ({addr.phone})
                          <div className="text-gray-600">
                            {addr.street || addr.addressLine1}, {addr.city}, {addr.state} - {addr.pinCode}
                          </div>
                        </div>
                      </label>
                    ))}
                    <label
                      className={`p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-colors ${
                        selectedAddressId === "manual" ? "border-[#123D28] bg-[#EAF2ED]" : "border-gray-200 bg-white"
                      }`}
                    >
                      <input
                        type="radio"
                        name="subAddress"
                        checked={selectedAddressId === "manual"}
                        onChange={() => setSelectedAddressId("manual")}
                      />
                      <span className="font-bold text-gray-900">Enter a different delivery address</span>
                    </label>
                  </div>
                )}

                {(addresses.length === 0 || selectedAddressId === "manual") && (
                  <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-gray-600 block mb-1">Recipient Name</span>
                        <input
                          type="text"
                          value={manualAddress.recipientName}
                          onChange={(e) => setManualAddress({ ...manualAddress, recipientName: e.target.value })}
                          className="w-full p-2 border border-gray-300 rounded-lg text-xs"
                          placeholder="Full Name"
                        />
                      </div>
                      <div>
                        <span className="text-gray-600 block mb-1">Phone Number</span>
                        <input
                          type="tel"
                          value={manualAddress.phone}
                          onChange={(e) => setManualAddress({ ...manualAddress, phone: e.target.value })}
                          className="w-full p-2 border border-gray-300 rounded-lg text-xs"
                          placeholder="+91 98765 43210"
                        />
                      </div>
                    </div>
                    <div>
                      <span className="text-gray-600 block mb-1">Street Address</span>
                      <input
                        type="text"
                        value={manualAddress.street}
                        onChange={(e) => setManualAddress({ ...manualAddress, street: e.target.value })}
                        className="w-full p-2 border border-gray-300 rounded-lg text-xs"
                        placeholder="House / Street / Area"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-gray-600 block mb-1">City</span>
                        <input
                          type="text"
                          value={manualAddress.city}
                          onChange={(e) => setManualAddress({ ...manualAddress, city: e.target.value })}
                          className="w-full p-2 border border-gray-300 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-gray-600 block mb-1">State</span>
                        <input
                          type="text"
                          value={manualAddress.state}
                          onChange={(e) => setManualAddress({ ...manualAddress, state: e.target.value })}
                          className="w-full p-2 border border-gray-300 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-gray-600 block mb-1">PIN Code</span>
                        <input
                          type="text"
                          value={manualAddress.pinCode}
                          onChange={(e) => setManualAddress({ ...manualAddress, pinCode: e.target.value })}
                          className="w-full p-2 border border-gray-300 rounded-lg text-xs"
                          placeholder="638001"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Delivery Instructions */}
              <div>
                <label className="font-bold text-[#123D28] block mb-1">Delivery Instructions (Optional)</label>
                <input
                  type="text"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="e.g. Leave with security / Ring bell twice"
                  className="w-full p-2 border border-gray-300 rounded-lg text-xs bg-white"
                />
              </div>

              {/* Payment Preference */}
              <div className="space-y-1.5">
                <label className="font-bold text-[#123D28] block">Payment Method per Cycle</label>
                <div className="grid grid-cols-2 gap-2">
                  <label
                    className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-colors ${
                      paymentPreference === "COD" ? "border-[#123D28] bg-[#EAF2ED]" : "border-gray-200 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentPref"
                      checked={paymentPreference === "COD"}
                      onChange={() => setPaymentPreference("COD")}
                    />
                    <div>
                      <div className="font-bold text-gray-900">Cash on Delivery</div>
                      <div className="text-[10px] text-gray-500">Pay cash upon parcel delivery</div>
                    </div>
                  </label>
                  <label
                    className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-colors ${
                      paymentPreference === "MANUAL_RENEWAL" ? "border-[#123D28] bg-[#EAF2ED]" : "border-gray-200 bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentPref"
                      checked={paymentPreference === "MANUAL_RENEWAL"}
                      onChange={() => setPaymentPreference("MANUAL_RENEWAL")}
                    />
                    <div>
                      <div className="font-bold text-gray-900">Online Renewal</div>
                      <div className="text-[10px] text-gray-500">Pay via UPI/Card per due cycle</div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="p-3 bg-white border border-[#123D28]/15 rounded-xl space-y-1">
                <div className="flex justify-between text-gray-600">
                  <span>
                    Product Subtotal ({items.reduce((acc, it) => acc + it.quantity, 0)} unit
                    {items.reduce((acc, it) => acc + it.quantity, 0) > 1 ? "s" : ""})
                  </span>
                  <span>₹{combinedSubtotal}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Shipping Fee</span>
                  <span>{combinedShipping === 0 ? <strong className="text-emerald-700">Free</strong> : `₹${combinedShipping}`}</span>
                </div>
                <div className="border-t border-gray-200 pt-1 flex justify-between font-bold text-[#123D28] text-sm">
                  <span>Per Cycle Total</span>
                  <span>₹{combinedCycleTotal}</span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  className="py-2.5 px-4 rounded-xl border border-gray-300 font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
                  onClick={onClose}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="py-2.5 px-6 rounded-xl bg-[#123D28] hover:bg-[#0B2518] text-white font-bold transition-colors flex items-center gap-2"
                  onClick={handleConfirm}
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Activating..."
                    : items.length === 1
                    ? "Confirm & Start Subscription"
                    : `Confirm & Start ${items.length} Subscriptions`}
                  <Repeat size={14} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
