import { describe, expect, it, beforeAll, afterEach, vi } from "vitest";
import express from "express";
import { Readable } from "node:stream";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { appRouter } from "./routers";
import * as db from "./db";

function createMockContext(user: any = null) {
  return {
    user,
    req: {
      protocol: "https",
      headers: {
        "x-forwarded-for": `127.0.0.${Math.floor(Math.random() * 200) + 1}`,
      },
      socket: { remoteAddress: "127.0.0.1" },
    } as any,
    res: {
      cookie: () => {},
      clearCookie: () => {},
    } as any,
  };
}

describe("TRINAYAA Phase 1 — Payment Security Hardening", () => {
  const ts = Date.now();
  const customerUser = {
    id: `usr_p1_sec_${ts}`,
    name: "Phase 1 Security Test Customer",
    email: `p1_sec_${ts}@trinayaa.test`,
    phone: "9876501234",
    role: "CUSTOMER",
  };

  let testProduct: any;
  const origEnv = {
    NODE_ENV: process.env.NODE_ENV,
    RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
    PAYMENT_GATEWAY_KEY_ID: process.env.PAYMENT_GATEWAY_KEY_ID,
    PAYMENT_GATEWAY_KEY_SECRET: process.env.PAYMENT_GATEWAY_KEY_SECRET,
    NEXT_PUBLIC_RAZORPAY_KEY_ID: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
  };

  beforeAll(() => {
    const dbInst = db.getDatabase();
    dbInst.prepare(`
      INSERT OR REPLACE INTO users (id, email, passwordHash, name, phone, role, status, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, 'CUSTOMER', 'ACTIVE', datetime('now'), datetime('now'))
    `).run(customerUser.id, customerUser.email, "hash_p1_test", customerUser.name, customerUser.phone);

    const allProds = db.productsRepo.getAll({ limit: 5 });
    testProduct = allProds[0];
    expect(testProduct).toBeDefined();

    // Ensure enough stock for test orders
    if ((testProduct.stock ?? 0) < 20) {
      db.productsRepo.update(testProduct.id, { stock: 50 });
      testProduct = db.productsRepo.getById(testProduct.id);
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const [key, val] of Object.entries(origEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  });

  async function createTestOrder() {
    const caller = appRouter.createCaller(createMockContext(customerUser));
    return caller.orders.create({
      customerName: customerUser.name,
      customerEmail: customerUser.email,
      customerPhone: customerUser.phone,
      shippingAddress: {
        street: "123 Botanical Lane",
        city: "Erode",
        state: "Tamil Nadu",
        pinCode: "638002",
      },
      items: [
        {
          productId: testProduct.id,
          packSize: "100g",
          quantity: 1,
        },
      ],
      paymentMethod: "RAZORPAY",
    });
  }

  it("1. Rejects missing Razorpay credentials in production for createRazorpayOrder (never generates fake order ID)", async () => {
    const order = await createTestOrder();
    (process.env as any).NODE_ENV = "production";
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.PAYMENT_GATEWAY_KEY_ID;
    delete process.env.PAYMENT_GATEWAY_KEY_SECRET;
    delete process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

    const caller = appRouter.createCaller(createMockContext(customerUser));
    await expect(caller.payments.createRazorpayOrder({ orderId: order.id })).rejects.toThrow(
      /not configured/i
    );

    const fresh = db.ordersRepo.getById(order.id);
    expect(fresh.razorpayOrderId).toBeFalsy();
    expect(fresh.paymentStatus).toBe("PENDING");
  });

  it("2. Rejects Razorpay API failure in production without falling back to simulated order ID", async () => {
    const order = await createTestOrder();
    (process.env as any).NODE_ENV = "production";
    process.env.RAZORPAY_KEY_ID = "rzp_live_validkey123";
    process.env.RAZORPAY_KEY_SECRET = "live_secret_valid_123456";

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        text: async () => "Bad Gateway",
      })
    );

    const caller = appRouter.createCaller(createMockContext(customerUser));
    await expect(caller.payments.createRazorpayOrder({ orderId: order.id })).rejects.toThrow(
      /failed to initialize payment/i
    );

    const fresh = db.ordersRepo.getById(order.id);
    expect(fresh.razorpayOrderId).toBeFalsy();
    expect(fresh.paymentStatus).toBe("PENDING");
  });

  it("3. Rejects missing Razorpay secret in production for verifySignature and verifyPayment", async () => {
    const order = await createTestOrder();
    (process.env as any).NODE_ENV = "production";
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.PAYMENT_GATEWAY_KEY_SECRET;

    const caller = appRouter.createCaller(createMockContext(customerUser));
    await expect(
      caller.payments.verifySignature({
        orderId: order.id,
        razorpayOrderId: "order_prod_missing_secret",
        razorpayPaymentId: "pay_123",
        razorpaySignature: "simulated_valid_test_signature",
      })
    ).rejects.toThrow(/not configured/i);

    await expect(
      caller.payments.verifyPayment({
        orderId: order.id,
        razorpayOrderId: "order_prod_missing_secret",
        razorpayPaymentId: "pay_123",
        razorpaySignature: "simulated_valid_test_signature",
      })
    ).rejects.toThrow(/not configured/i);

    const fresh = db.ordersRepo.getById(order.id);
    expect(fresh.paymentStatus).toBe("PENDING");
  });

  it("4. Rejects placeholder Razorpay secret in production for verifySignature", async () => {
    const order = await createTestOrder();
    (process.env as any).NODE_ENV = "production";
    process.env.RAZORPAY_KEY_SECRET = "placeholder_secret_key_value";

    const caller = appRouter.createCaller(createMockContext(customerUser));
    await expect(
      caller.payments.verifySignature({
        orderId: order.id,
        razorpayOrderId: "order_prod_placeholder",
        razorpayPaymentId: "pay_123",
        razorpaySignature: "anything",
      })
    ).rejects.toThrow(/not configured/i);

    const fresh = db.ordersRepo.getById(order.id);
    expect(fresh.paymentStatus).toBe("PENDING");
  });

  it("5. Rejects invalid signature in production and marks payment FAILED without deducting stock", async () => {
    const order = await createTestOrder();
    const stockBefore = (db.productsRepo.getById(testProduct.id) as any).stock;

    (process.env as any).NODE_ENV = "production";
    process.env.RAZORPAY_KEY_SECRET = "real_prod_secret_987654";

    const caller = appRouter.createCaller(createMockContext(customerUser));
    await expect(
      caller.payments.verifySignature({
        orderId: order.id,
        razorpayOrderId: "order_real_123",
        razorpayPaymentId: "pay_real_456",
        razorpaySignature: "simulated_valid_test_signature",
      })
    ).rejects.toThrow(/verification failed/i);

    const fresh = db.ordersRepo.getById(order.id);
    expect(fresh.paymentStatus).toBe("FAILED");
    expect((db.productsRepo.getById(testProduct.id) as any).stock).toBe(stockBefore);
  });

  it("6. Accepts valid HMAC-SHA256 signature in production and rejects cross-order replay", async () => {
    const orderA = await createTestOrder();
    const orderB = await createTestOrder();
    const secret = "real_prod_secret_987654";

    (process.env as any).NODE_ENV = "production";
    process.env.RAZORPAY_KEY_ID = "rzp_live_valid123";
    process.env.RAZORPAY_KEY_SECRET = secret;

    // Bind distinct razorpayOrderIds
    const dbInstance = db.getDatabase();
    dbInstance.prepare("UPDATE orders SET razorpayOrderId = ? WHERE id = ?").run("order_A_111", orderA.id);
    dbInstance.prepare("UPDATE orders SET razorpayOrderId = ? WHERE id = ?").run("order_B_222", orderB.id);

    const caller = appRouter.createCaller(createMockContext(customerUser));

    // Attempt replay of order_B's valid signature onto orderA
    const sigB = crypto.createHmac("sha256", secret).update("order_B_222|pay_B_222").digest("hex");
    await expect(
      caller.payments.verifySignature({
        orderId: orderA.id,
        razorpayOrderId: "order_B_222",
        razorpayPaymentId: "pay_B_222",
        razorpaySignature: sigB,
      })
    ).rejects.toThrow(/does not match/i);

    // Valid signature for orderA succeeds
    const sigA = crypto.createHmac("sha256", secret).update("order_A_111|pay_A_111").digest("hex");
    const stockBefore = (db.productsRepo.getById(testProduct.id) as any).stock;
    const res = await caller.payments.verifySignature({
      orderId: orderA.id,
      razorpayOrderId: "order_A_111",
      razorpayPaymentId: "pay_A_111",
      razorpaySignature: sigA,
    });

    expect(res.success).toBe(true);
    expect(res.order.paymentStatus).toBe("PAID");
    expect(res.order.orderStatus).toBe("Confirmed");
    expect((db.productsRepo.getById(testProduct.id) as any).stock).toBe(stockBefore - 1);
  });

  it("7. Prevents duplicate stock deduction even after order progresses to Shipped", async () => {
    const order = await createTestOrder();
    const secret = "real_prod_secret_987654";
    (process.env as any).NODE_ENV = "production";
    process.env.RAZORPAY_KEY_SECRET = secret;

    const dbInstance = db.getDatabase();
    dbInstance.prepare("UPDATE orders SET razorpayOrderId = ? WHERE id = ?").run("order_ship_1", order.id);

    const sig = crypto.createHmac("sha256", secret).update("order_ship_1|pay_ship_1").digest("hex");
    const caller = appRouter.createCaller(createMockContext(customerUser));

    await caller.payments.verifySignature({
      orderId: order.id,
      razorpayOrderId: "order_ship_1",
      razorpayPaymentId: "pay_ship_1",
      razorpaySignature: sig,
    });

    const stockAfterFirst = (db.productsRepo.getById(testProduct.id) as any).stock;

    // Progress order to Shipped
    db.ordersRepo.updateStatus(order.id, "Shipped", "Dispatched", "Admin");

    // Duplicate confirmation (e.g., delayed webhook or retry)
    const dup = db.ordersRepo.confirmPayment(order.id, { gatewayPaymentId: "pay_ship_1" });
    expect(dup.paymentStatus).toBe("PAID");
    expect(dup.orderStatus).toBe("Shipped");
    expect((db.productsRepo.getById(testProduct.id) as any).stock).toBe(stockAfterFirst);
  });

  it("8. Preserves explicit non-production dev/test simulation behavior", async () => {
    const order = await createTestOrder();
    (process.env as any).NODE_ENV = "test";
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    const caller = appRouter.createCaller(createMockContext(customerUser));
    const rzpOrder = await caller.payments.createRazorpayOrder({ orderId: order.id });
    expect(rzpOrder.razorpayOrderId).toMatch(/^order_/);

    const res = await caller.payments.verifySignature({
      orderId: order.id,
      razorpayOrderId: rzpOrder.razorpayOrderId,
      razorpayPaymentId: "pay_dev_sim",
      razorpaySignature: "simulated_valid_test_signature",
    });
    expect(res.success).toBe(true);
    expect(res.order.paymentStatus).toBe("PAID");
  });

  it("9. Captures rawBody in express.json and verifies Razorpay webhook HMAC using exact raw bytes", async () => {
    const indexSrc = fs.readFileSync(path.resolve(process.cwd(), "server/_core/index.ts"), "utf-8");
    expect(indexSrc).toContain("req.rawBody = buf");
    expect(indexSrc).not.toContain("(req as any).rawBody || JSON.stringify(req.body)");

    // Test express.json({ verify }) in-memory with non-canonical whitespace
    const webhookSecret = "whsec_exact_raw_bytes_test";
    const jsonParser = express.json({
      limit: "2mb",
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    });

    // Deliberately formatted with spaces so JSON.stringify(req.body) would produce a DIFFERENT HMAC
    const rawPayload = '{  "event" : "payment.captured" , "payload" : { "payment" : { "entity" : { "id" : "pay_raw_1" } } } }';
    const rawBuf = Buffer.from(rawPayload, "utf8");
    const validRawSig = crypto.createHmac("sha256", webhookSecret).update(rawBuf).digest("hex");

    const mockReq: any = Readable.from([rawBuf]);
    mockReq.headers = {
      "content-type": "application/json",
      "content-length": String(rawBuf.length),
      "x-razorpay-signature": validRawSig,
    };
    const mockRes: any = {};

    await new Promise<void>((resolve, reject) => {
      jsonParser(mockReq, mockRes, (err?: any) => (err ? reject(err) : resolve()));
    });

    expect(Buffer.isBuffer(mockReq.rawBody)).toBe(true);
    expect(mockReq.body?.event).toBe("payment.captured");

    const expectedFromRaw = crypto.createHmac("sha256", webhookSecret).update(mockReq.rawBody).digest("hex");
    expect(expectedFromRaw).toBe(validRawSig);

    const expectedFromStringify = crypto
      .createHmac("sha256", webhookSecret)
      .update(JSON.stringify(mockReq.body))
      .digest("hex");
    expect(expectedFromStringify).not.toBe(validRawSig);
  });
});
