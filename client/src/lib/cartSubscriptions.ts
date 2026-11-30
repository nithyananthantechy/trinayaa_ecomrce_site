export type CartSubscriptionPref = {
  enabled: boolean;
  frequency: "15_DAYS" | "30_DAYS" | "45_DAYS" | "60_DAYS" | "90_DAYS";
};

export type CartSubscriptionMap = Record<string, CartSubscriptionPref>;

const STORAGE_KEY = "trinayaa_cart_subscriptions";

export const SUBSCRIPTION_FREQUENCY_OPTIONS: {
  value: CartSubscriptionPref["frequency"];
  label: string;
  shortLabel: string;
}[] = [
  { value: "15_DAYS", label: "Every 15 Days", shortLabel: "15 Days" },
  { value: "30_DAYS", label: "Every 30 Days (Monthly)", shortLabel: "30 Days" },
  { value: "45_DAYS", label: "Every 45 Days", shortLabel: "45 Days" },
  { value: "60_DAYS", label: "Every 60 Days", shortLabel: "60 Days" },
  { value: "90_DAYS", label: "Every 90 Days", shortLabel: "90 Days" },
];

export function makeCartSubKey(productId: string, size: string): string {
  return `${productId}::${size}`;
}

export function loadCartSubscriptionMap(): CartSubscriptionMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCartSubscriptionMap(map: CartSubscriptionMap) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function setCartItemSubscriptionPref(
  productId: string,
  size: string,
  pref: CartSubscriptionPref
): CartSubscriptionMap {
  const next = { ...loadCartSubscriptionMap(), [makeCartSubKey(productId, size)]: pref };
  saveCartSubscriptionMap(next);
  return next;
}
