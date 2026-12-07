import { describe, expect, it, afterEach, vi } from "vitest";
import { runRazorpayCheckoutFlow } from "../client/src/lib/razorpayCheckout";

describe("TRINAYAA Phase 1A — Real Razorpay Checkout Integration", () => {
  const baseOrder = {
    id: "ord_p1a_1",
    orderNumber: "TRN-90001",
    total: 499,
    paymentStatus: "PENDING",
    orderStatus: "Pending",
  };

  const baseRzpOrder = {
    orderId: "ord_p1a_1",
    orderNumber: "TRN-90001",
    razorpayOrderId: "order_rzp_server_123",
    amount: 499,
    amountInPaise: 49900,
    currency: "INR",
    keyId: "rzp_live_public_key_123",
  };

  const customer = {
    name: "Ananya",
    email: "ananya@trinayaa.test",
    phone: "9876543210",
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("1. Launches Razorpay Checkout with server-created order and completes only after backend verification", async () => {
    let capturedOptions: any = null;
    const MockRazorpay = vi.fn().mockImplementation((opts: any) => {
      capturedOptions = opts;
      return {
        open: () => {
          void opts.handler({
            razorpay_payment_id: "pay_real_999",
            razorpay_order_id: "order_rzp_server_123",
            razorpay_signature: "sig_real_hmac_abc",
          });
        },
        on: vi.fn(),
      };
    });

    vi.stubGlobal("window", { Razorpay: MockRazorpay });

    const verifyPayment = vi.fn().mockResolvedValue({
      success: true,
      order: { ...baseOrder, paymentStatus: "PAID", orderStatus: "Confirmed" },
    });
    const recordFailure = vi.fn();

    const result = await runRazorpayCheckoutFlow({
      order: baseOrder,
      rzpOrder: baseRzpOrder,
      customer,
      verifyPayment,
      recordFailure,
      loadScript: async () => {},
      isProduction: true,
    });

    expect(MockRazorpay).toHaveBeenCalledTimes(1);
    expect(capturedOptions.key).toBe("rzp_live_public_key_123");
    expect(capturedOptions.amount).toBe(49900);
    expect(capturedOptions.order_id).toBe("order_rzp_server_123");
    expect(verifyPayment).toHaveBeenCalledWith({
      orderId: "ord_p1a_1",
      razorpayOrderId: "order_rzp_server_123",
      razorpayPaymentId: "pay_real_999",
      razorpaySignature: "sig_real_hmac_abc",
    });
    expect(recordFailure).not.toHaveBeenCalled();
    expect(result.paymentStatus).toBe("PAID");
    expect(result.orderStatus).toBe("Confirmed");
  });

  it("2. Handles user cancellation via modal.ondismiss and records failure", async () => {
    const MockRazorpay = vi.fn().mockImplementation((opts: any) => ({
      open: () => {
        opts.modal.ondismiss();
      },
      on: vi.fn(),
    }));

    vi.stubGlobal("window", { Razorpay: MockRazorpay });

    const verifyPayment = vi.fn();
    const recordFailure = vi.fn().mockResolvedValue({ success: true });

    await expect(
      runRazorpayCheckoutFlow({
        order: baseOrder,
        rzpOrder: baseRzpOrder,
        customer,
        verifyPayment,
        recordFailure,
        loadScript: async () => {},
        isProduction: true,
      })
    ).rejects.toThrow(/cancelled/i);

    expect(verifyPayment).not.toHaveBeenCalled();
    expect(recordFailure).toHaveBeenCalledWith({
      orderId: "ord_p1a_1",
      errorDescription: "Payment cancelled by user.",
    });
  });

  it("3. Rejects mismatched razorpay_order_id from checkout callback without calling backend verify", async () => {
    const MockRazorpay = vi.fn().mockImplementation((opts: any) => ({
      open: () => {
        void opts.handler({
          razorpay_payment_id: "pay_tampered_1",
          razorpay_order_id: "order_rzp_DIFFERENT_999",
          razorpay_signature: "sig_tampered",
        });
      },
      on: vi.fn(),
    }));

    vi.stubGlobal("window", { Razorpay: MockRazorpay });

    const verifyPayment = vi.fn();
    const recordFailure = vi.fn().mockResolvedValue({ success: true });

    await expect(
      runRazorpayCheckoutFlow({
        order: baseOrder,
        rzpOrder: baseRzpOrder,
        customer,
        verifyPayment,
        recordFailure,
        loadScript: async () => {},
        isProduction: true,
      })
    ).rejects.toThrow(/mismatch/i);

    expect(verifyPayment).not.toHaveBeenCalled();
    expect(recordFailure).toHaveBeenCalledTimes(1);
  });

  it("4. Does not mark order paid when backend verification fails after checkout success", async () => {
    const MockRazorpay = vi.fn().mockImplementation((opts: any) => ({
      open: () => {
        void opts.handler({
          razorpay_payment_id: "pay_real_888",
          razorpay_order_id: "order_rzp_server_123",
          razorpay_signature: "sig_invalid",
        });
      },
      on: vi.fn(),
    }));

    vi.stubGlobal("window", { Razorpay: MockRazorpay });

    const verifyPayment = vi.fn().mockRejectedValue(new Error("Payment signature verification failed."));

    await expect(
      runRazorpayCheckoutFlow({
        order: baseOrder,
        rzpOrder: baseRzpOrder,
        customer,
        verifyPayment,
        loadScript: async () => {},
        isProduction: true,
      })
    ).rejects.toThrow(/verification failed/i);

    expect(verifyPayment).toHaveBeenCalledTimes(1);
  });

  it("5. Ignores duplicate checkout callbacks so verification runs only once", async () => {
    const MockRazorpay = vi.fn().mockImplementation((opts: any) => ({
      open: () => {
        const payload = {
          razorpay_payment_id: "pay_dup_1",
          razorpay_order_id: "order_rzp_server_123",
          razorpay_signature: "sig_dup_1",
        };
        void opts.handler(payload);
        void opts.handler(payload);
        opts.modal.ondismiss();
      },
      on: vi.fn(),
    }));

    vi.stubGlobal("window", { Razorpay: MockRazorpay });

    const verifyPayment = vi.fn().mockResolvedValue({
      success: true,
      order: { ...baseOrder, paymentStatus: "PAID", orderStatus: "Confirmed" },
    });
    const recordFailure = vi.fn();

    const result = await runRazorpayCheckoutFlow({
      order: baseOrder,
      rzpOrder: baseRzpOrder,
      customer,
      verifyPayment,
      recordFailure,
      loadScript: async () => {},
      isProduction: true,
    });

    expect(verifyPayment).toHaveBeenCalledTimes(1);
    expect(recordFailure).not.toHaveBeenCalled();
    expect(result.paymentStatus).toBe("PAID");
  });

  it("6. Never runs simulated verification in production when keyId is placeholder", async () => {
    const verifyPayment = vi.fn();
    await expect(
      runRazorpayCheckoutFlow({
        order: baseOrder,
        rzpOrder: { ...baseRzpOrder, keyId: "rzp_test_placeholder_key_id" },
        customer,
        verifyPayment,
        isProduction: true,
      })
    ).rejects.toThrow(/not configured for production/i);

    expect(verifyPayment).not.toHaveBeenCalled();
  });

  it("7. Preserves non-production simulation only when explicitly non-production and placeholder key", async () => {
    const verifyPayment = vi.fn().mockResolvedValue({
      success: true,
      order: { ...baseOrder, paymentStatus: "PAID" },
    });

    const result = await runRazorpayCheckoutFlow({
      order: baseOrder,
      rzpOrder: { ...baseRzpOrder, keyId: "rzp_test_placeholder_key_id" },
      customer,
      verifyPayment,
      isProduction: false,
    });

    expect(verifyPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: "ord_p1a_1",
        razorpayOrderId: "order_rzp_server_123",
        razorpaySignature: "simulated_valid_test_signature",
      })
    );
    expect(result.paymentStatus).toBe("PAID");
  });
});
