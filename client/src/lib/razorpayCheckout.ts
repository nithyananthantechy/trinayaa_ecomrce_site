export interface RazorpayOrderPayload {
  orderId: string;
  orderNumber: string;
  razorpayOrderId: string;
  amount: number;
  amountInPaise: number;
  currency: string;
  keyId: string;
}

export interface RazorpayCheckoutSuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface VerifyPaymentInput {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface RunRazorpayCheckoutParams {
  order: any;
  rzpOrder: RazorpayOrderPayload;
  customer: {
    name: string;
    email: string;
    phone: string;
  };
  verifyPayment: (input: VerifyPaymentInput) => Promise<{ success: boolean; order: any }>;
  recordFailure?: (input: { orderId: string; errorDescription?: string }) => Promise<any>;
  loadScript?: () => Promise<void>;
  isProduction?: boolean;
}

let razorpayScriptPromise: Promise<void> | null = null;

export function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay Checkout requires a browser environment."));
  }
  if (typeof (window as any).Razorpay === "function") {
    return Promise.resolve();
  }
  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          razorpayScriptPromise = null;
          reject(new Error("Failed to load Razorpay Checkout. Please check your connection."));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      razorpayScriptPromise = null;
      reject(new Error("Failed to load Razorpay Checkout. Please check your connection."));
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

export function isPlaceholderRazorpayKey(keyId?: string): boolean {
  if (!keyId) return true;
  const trimmed = keyId.trim();
  if (!trimmed) return true;
  return trimmed.toLowerCase().includes("placeholder");
}

export async function runRazorpayCheckoutFlow(params: RunRazorpayCheckoutParams): Promise<any> {
  const {
    order,
    rzpOrder,
    customer,
    verifyPayment,
    recordFailure,
    loadScript = loadRazorpayCheckoutScript,
    isProduction = Boolean((import.meta as any).env?.PROD),
  } = params;

  if (!rzpOrder?.razorpayOrderId) {
    throw new Error("Missing Razorpay order ID from server.");
  }

  // Only allow simulated test verification in explicit non-production when placeholder keys are in use
  if (!isProduction && isPlaceholderRazorpayKey(rzpOrder.keyId)) {
    const simResult = await verifyPayment({
      orderId: order.id,
      razorpayOrderId: rzpOrder.razorpayOrderId,
      razorpayPaymentId: "pay_test_" + Date.now(),
      razorpaySignature: "simulated_valid_test_signature",
    });
    if (!simResult?.success) {
      throw new Error("Payment verification failed.");
    }
    return simResult.order;
  }

  if (isPlaceholderRazorpayKey(rzpOrder.keyId)) {
    throw new Error("Razorpay payment gateway is not configured for production.");
  }

  await loadScript();

  const RazorpayConstructor = (window as any).Razorpay;
  if (typeof RazorpayConstructor !== "function") {
    throw new Error("Razorpay Checkout SDK failed to initialize.");
  }

  return new Promise<any>((resolve, reject) => {
    let settled = false;
    let verifying = false;

    const failOnce = async (message: string, recordOnServer = true) => {
      if (settled) return;
      settled = true;
      if (recordOnServer && recordFailure) {
        try {
          await recordFailure({ orderId: order.id, errorDescription: message });
        } catch {
          // Best-effort failure logging
        }
      }
      reject(new Error(message));
    };

    const options = {
      key: rzpOrder.keyId,
      amount: rzpOrder.amountInPaise,
      currency: rzpOrder.currency || "INR",
      name: "TRINAYAA ENTERPRISES",
      description: `Order ${rzpOrder.orderNumber}`,
      order_id: rzpOrder.razorpayOrderId,
      prefill: {
        name: customer.name,
        email: customer.email,
        contact: customer.phone,
      },
      theme: {
        color: "#123D28",
      },
      handler: async (response: RazorpayCheckoutSuccessResponse) => {
        // Guard against duplicate callbacks from the checkout widget
        if (settled || verifying) return;
        verifying = true;

        try {
          if (
            !response?.razorpay_payment_id ||
            !response?.razorpay_order_id ||
            !response?.razorpay_signature
          ) {
            await failOnce("Incomplete payment response received from Razorpay.");
            return;
          }

          if (response.razorpay_order_id !== rzpOrder.razorpayOrderId) {
            await failOnce("Razorpay order ID mismatch. Payment verification aborted.");
            return;
          }

          const verified = await verifyPayment({
            orderId: order.id,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });

          if (!verified?.success) {
            await failOnce("Backend payment verification failed.", false);
            return;
          }

          settled = true;
          resolve(verified.order);
        } catch (err: any) {
          settled = true;
          reject(new Error(err?.message || "Payment verification failed."));
        } finally {
          verifying = false;
        }
      },
      modal: {
        ondismiss: () => {
          if (!settled && !verifying) {
            void failOnce("Payment cancelled by user.");
          }
        },
      },
    };

    const rzp = new RazorpayConstructor(options);
    if (typeof rzp.on === "function") {
      rzp.on("payment.failed", (failureResp: any) => {
        if (!settled && !verifying) {
          const reason =
            failureResp?.error?.description ||
            failureResp?.error?.reason ||
            "Payment failed at Razorpay gateway.";
          void failOnce(reason);
        }
      });
    }

    rzp.open();
  });
}
