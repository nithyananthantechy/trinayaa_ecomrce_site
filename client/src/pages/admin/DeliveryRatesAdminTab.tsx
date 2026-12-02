import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { MapPin, Truck, Plus, Edit2, Trash2, RefreshCw } from "lucide-react";

export default function DeliveryRatesAdminTab() {
  const { data, refetch, isLoading } = trpc.admin.retail.pinDelivery.getConfig.useQuery();
  const slabs = data?.slabs || [];
  const overrides = data?.overrides || [];

  // Slab Form State
  const [editingSlabId, setEditingSlabId] = useState<string | undefined>(undefined);
  const [label, setLabel] = useState("");
  const [minKm, setMinKm] = useState("");
  const [maxKm, setMaxKm] = useState("");
  const [fee, setFee] = useState("");

  // Override Form State
  const [storePin, setStorePin] = useState("638004");
  const [customerPin, setCustomerPin] = useState("");
  const [overrideKm, setOverrideKm] = useState("");
  const [overrideFee, setOverrideFee] = useState("");

  const upsertSlabMutation = trpc.admin.retail.pinDelivery.upsertSlab.useMutation({
    onSuccess: () => {
      toast.success(editingSlabId ? "Distance slab updated" : "Distance slab added");
      setEditingSlabId(undefined);
      setLabel("");
      setMinKm("");
      setMaxKm("");
      setFee("");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to save slab"),
  });

  const deleteSlabMutation = trpc.admin.retail.pinDelivery.deleteSlab.useMutation({
    onSuccess: () => {
      toast.success("Distance slab deleted");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to delete slab"),
  });

  const upsertOverrideMutation = trpc.admin.retail.pinDelivery.upsertOverride.useMutation({
    onSuccess: () => {
      toast.success("Pin-to-Pin distance override saved");
      setCustomerPin("");
      setOverrideKm("");
      setOverrideFee("");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to save override"),
  });

  const deleteOverrideMutation = trpc.admin.retail.pinDelivery.deleteOverride.useMutation({
    onSuccess: () => {
      toast.success("Pin override deleted");
      refetch();
    },
    onError: (err) => toast.error(err.message || "Failed to delete override"),
  });

  return (
    <div className="space-y-6">
      <div className="bg-[#FFFDF8] border border-[#DEDFD5] rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#123D28]/10 text-[#123D28]">
              Content &amp; Settings
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
              Nearest Branch Auto-Routing
            </span>
          </div>
          <h2 className="font-serif text-xl font-bold text-[#123D28] flex items-center gap-2">
            <Truck size={20} /> Pin-to-Pin Distance Delivery Pricing
          </h2>
          <p className="text-xs text-[#6C7167]">
            Configure km-to-price slabs and exact Store PIN → Customer PIN overrides used by Retail Pin-to-Pin Delivery Billing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="px-3 py-2 rounded-lg border border-[#DEDFD5] bg-white hover:bg-[#F7F5EE] text-xs font-semibold text-[#123D28] flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* Section 1: Distance Slabs (km -> Price) */}
      <div className="bg-white border border-[#DEDFD5] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-serif text-base font-bold text-[#123D28]">
              Distance Slabs (km → Delivery Fee ₹)
            </h3>
            <p className="text-xs text-[#6C7167]">
              Retail billing calculates Customer PIN to Nearest Store PIN distance (km) and applies the matching slab price.
            </p>
          </div>
          {editingSlabId && (
            <button
              type="button"
              onClick={() => {
                setEditingSlabId(undefined);
                setLabel("");
                setMinKm("");
                setMaxKm("");
                setFee("");
              }}
              className="text-xs font-semibold text-[#64748B] hover:text-[#123D28] cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            upsertSlabMutation.mutate({
              id: editingSlabId,
              label: label.trim(),
              minKm: Number(minKm),
              maxKm: Number(maxKm),
              fee: Number(fee),
            });
          }}
          className="bg-[#FAF8F2] border border-[#E2E8F0] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end text-xs"
        >
          <div className="lg:col-span-4">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Slab Name
            </label>
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Local City (0 - 5 km)"
              className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Min (km)
            </label>
            <input
              type="number"
              step="0.01"
              min={0}
              required
              value={minKm}
              onChange={(e) => setMinKm(e.target.value)}
              className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Max (km)
            </label>
            <input
              type="number"
              step="0.01"
              min={0}
              required
              value={maxKm}
              onChange={(e) => setMaxKm(e.target.value)}
              className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Delivery Fee (₹)
            </label>
            <input
              type="number"
              min={0}
              required
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg"
            />
          </div>
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={upsertSlabMutation.isPending}
              className="w-full py-2 px-3 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus size={14} /> {editingSlabId ? "Update" : "Add Slab"}
            </button>
          </div>
        </form>

        {isLoading ? (
          <div className="p-6 text-center text-xs text-[#6C7167]">Loading distance slabs...</div>
        ) : (
          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] text-[#64748B] uppercase text-[10px] font-bold border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-3">Slab Label</th>
                  <th className="px-4 py-3">Distance Range</th>
                  <th className="px-4 py-3 text-right">Delivery Price</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {slabs.map((s: any) => (
                  <tr key={s.id} className="hover:bg-[#FAF8F2]/60">
                    <td className="px-4 py-3 font-bold text-[#123D28]">{s.label}</td>
                    <td className="px-4 py-3 font-mono">
                      {s.min_km} km – {s.max_km} km
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      ₹{Number(s.fee).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSlabId(s.id);
                          setLabel(s.label);
                          setMinKm(String(s.min_km));
                          setMaxKm(String(s.max_km));
                          setFee(String(s.fee));
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#CBD5E1] bg-white text-xs font-semibold cursor-pointer"
                      >
                        <Edit2 size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSlabMutation.mutate({ id: s.id })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2: Exact Store PIN -> Customer PIN Overrides */}
      <div className="bg-white border border-[#DEDFD5] rounded-2xl p-5 shadow-xs space-y-4">
        <div>
          <h3 className="font-serif text-base font-bold text-[#123D28] flex items-center gap-2">
            <MapPin size={17} /> Exact Store PIN → Customer PIN Distance Overrides
          </h3>
          <p className="text-xs text-[#6C7167]">
            Optionally lock an exact road distance (km) and custom fee for specific Store PIN &amp; Customer PIN pairs.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            upsertOverrideMutation.mutate({
              storePin: storePin.trim(),
              customerPin: customerPin.trim(),
              distanceKm: Number(overrideKm),
              customFee: overrideFee.trim() !== "" ? Number(overrideFee) : null,
            });
          }}
          className="bg-[#FAF8F2] border border-[#E2E8F0] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end text-xs"
        >
          <div className="lg:col-span-3">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Store PIN (6-digit)
            </label>
            <input
              type="text"
              required
              maxLength={6}
              value={storePin}
              onChange={(e) => setStorePin(e.target.value)}
              placeholder="638004"
              className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg font-mono"
            />
          </div>
          <div className="lg:col-span-3">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Customer PIN (6-digit)
            </label>
            <input
              type="text"
              required
              maxLength={6}
              value={customerPin}
              onChange={(e) => setCustomerPin(e.target.value)}
              placeholder="638011"
              className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg font-mono"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Distance (km)
            </label>
            <input
              type="number"
              step="0.1"
              min={0}
              required
              value={overrideKm}
              onChange={(e) => setOverrideKm(e.target.value)}
              placeholder="8.5"
              className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Custom Fee ₹ (Opt.)
            </label>
            <input
              type="number"
              min={0}
              value={overrideFee}
              onChange={(e) => setOverrideFee(e.target.value)}
              placeholder="Auto slab"
              className="w-full p-2 bg-white border border-[#CBD5E1] rounded-lg"
            />
          </div>
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={upsertOverrideMutation.isPending}
              className="w-full py-2 px-3 rounded-lg bg-[#123D28] hover:bg-[#1E5638] text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus size={14} /> Save Pin Pair
            </button>
          </div>
        </form>

        {overrides.length > 0 && (
          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F2] text-[#64748B] uppercase text-[10px] font-bold border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-2.5">Store PIN</th>
                  <th className="px-4 py-2.5">Customer PIN</th>
                  <th className="px-4 py-2.5">Distance (km)</th>
                  <th className="px-4 py-2.5 text-right">Fee</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {overrides.map((o: any) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2.5 font-mono font-bold">{o.store_pin}</td>
                    <td className="px-4 py-2.5 font-mono font-bold">{o.customer_pin}</td>
                    <td className="px-4 py-2.5">{o.distance_km} km</td>
                    <td className="px-4 py-2.5 text-right">
                      {o.custom_fee !== null && o.custom_fee !== undefined
                        ? `₹${Number(o.custom_fee).toLocaleString("en-IN")}`
                        : "Uses km slab"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteOverrideMutation.mutate({ id: o.id })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
