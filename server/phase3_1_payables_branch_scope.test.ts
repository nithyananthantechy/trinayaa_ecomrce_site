import { describe, expect, it, beforeAll } from "vitest";
import { appRouter } from "./routers";
import * as db from "./db";

function createMockContext(user: any = null) {
  return {
    user,
    req: {
      protocol: "https",
      headers: { "x-forwarded-for": "10.31.41.51" },
      socket: { remoteAddress: "10.31.41.51" },
    } as any,
    res: {
      cookie: () => {},
      clearCookie: () => {},
    } as any,
  };
}

describe("TRINAYAA Phase 3.1 — Payables ID Scoping & Branch Ownership", () => {
  const ts = Date.now();
  const branchAId = `brn_p31_a_${ts}`;
  const branchBId = `brn_p31_b_${ts}`;

  const handlerA = {
    id: `usr_p31_ha_${ts}`,
    name: "Phase 3.1 Handler A",
    email: `p31_ha_${ts}@trinayaa.test`,
    role: "RETAIL_SHOP_HANDLER",
    branchId: branchAId,
  };

  const handlerB = {
    id: `usr_p31_hb_${ts}`,
    name: "Phase 3.1 Handler B",
    email: `p31_hb_${ts}@trinayaa.test`,
    role: "RETAIL_SHOP_HANDLER",
    branchId: branchBId,
  };

  const handlerNoBranch = {
    id: `usr_p31_hnb_${ts}`,
    name: "Phase 3.1 Unassigned Handler",
    email: `p31_hnb_${ts}@trinayaa.test`,
    role: "RETAIL_SHOP_HANDLER",
  };

  const superAdmin = {
    id: `usr_p31_sa_${ts}`,
    name: "Phase 3.1 Super Admin",
    email: `p31_sa_${ts}@trinayaa.test`,
    role: "SUPER_ADMIN",
  };

  let payableAId = "";
  let payableBId = "";
  let branchBCreditSaleId = "";
  let testProduct: any;

  beforeAll(() => {
    const rawDb = db.getDatabase();
    const now = new Date().toISOString();

    rawDb
      .prepare(
        `INSERT OR REPLACE INTO retail_branches (id, name, code, address, city, state, pin_code, phone, is_active, created_at, updated_at)
         VALUES (?, ?, ?, '100 A St', 'Erode', 'Tamil Nadu', '638002', '9876543210', 1, ?, ?)`
      )
      .run(branchAId, "P31 Branch A", `P31_A_${ts}`, now, now);

    rawDb
      .prepare(
        `INSERT OR REPLACE INTO retail_branches (id, name, code, address, city, state, pin_code, phone, is_active, created_at, updated_at)
         VALUES (?, ?, ?, '200 B St', 'Salem', 'Tamil Nadu', '636001', '9876543211', 1, ?, ?)`
      )
      .run(branchBId, "P31 Branch B", `P31_B_${ts}`, now, now);

    for (const u of [handlerA, handlerB, handlerNoBranch, superAdmin]) {
      rawDb
        .prepare(
          `INSERT OR REPLACE INTO users (id, email, passwordHash, name, role, branchId, status, createdAt, updatedAt)
           VALUES (?, ?, 'test_hash', ?, ?, ?, 'ACTIVE', ?, ?)`
        )
        .run(u.id, u.email, u.name, u.role, (u as any).branchId || null, now, now);
    }

    const prods = db.productsRepo.getAll({ limit: 3 });
    testProduct = prods[0];
    expect(testProduct).toBeDefined();

    rawDb
      .prepare(
        `INSERT OR REPLACE INTO retail_branch_stock (id, branch_id, product_id, sku, stock_quantity, low_stock_threshold, updated_at)
         VALUES (?, ?, ?, ?, 15, 2, ?)`
      )
      .run(`rbs_p31_b_${ts}`, branchBId, testProduct.id, testProduct.sku, now);

    const pA = db.retailPayablesRepo.upsertPayable({
      branchId: branchAId,
      vendorName: "Vendor Alpha",
      totalAmount: 1000,
      dueDate: "2026-12-20",
      actor: handlerA.name,
    });
    payableAId = pA.id;

    const pB = db.retailPayablesRepo.upsertPayable({
      branchId: branchBId,
      vendorName: "Vendor Beta",
      totalAmount: 2000,
      dueDate: "2026-12-25",
      actor: handlerB.name,
    });
    payableBId = pB.id;
  });

  it("A. Handler updates own-branch payable successfully", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    const updated = await callerA.retail.payables.upsertPayable({
      id: payableAId,
      vendorName: "Vendor Alpha Updated",
      totalAmount: 1500,
      dueDate: "2026-12-22",
      notes: "Own branch update",
    });

    expect(updated.id).toBe(payableAId);
    expect(updated.branchId).toBe(branchAId);
    expect(updated.vendorName).toBe("Vendor Alpha Updated");
    expect(updated.totalAmount).toBe(1500);
  });

  it("B & F. Handler attempting to update another branch payable (with omitted or spoofed branchId) is FORBIDDEN and leaves target unchanged", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));

    // Case 1: Omitting branchId while supplying Branch B's payable ID
    await expect(
      callerA.retail.payables.upsertPayable({
        id: payableBId,
        vendorName: "Tampered Beta",
        totalAmount: 1,
        dueDate: "2026-12-30",
      })
    ).rejects.toThrow(/belongs to another branch/i);

    // Case 2: Passing Branch A's branchId while supplying Branch B's payable ID
    await expect(
      callerA.retail.payables.upsertPayable({
        id: payableBId,
        branchId: branchAId,
        vendorName: "Tampered Beta 2",
        totalAmount: 1,
        dueDate: "2026-12-30",
      })
    ).rejects.toThrow(/belongs to another branch/i);

    // Case 3: Passing Branch B's branchId directly
    await expect(
      callerA.retail.payables.upsertPayable({
        id: payableBId,
        branchId: branchBId,
        vendorName: "Tampered Beta 3",
        totalAmount: 1,
        dueDate: "2026-12-30",
      })
    ).rejects.toThrow(/not authorized/i);

    // Verify Branch B's payable was NOT modified and branch_id did NOT change
    const rawDb = db.getDatabase();
    const rowB = rawDb.prepare("SELECT * FROM retail_payables WHERE id = ?").get(payableBId) as any;
    expect(rowB.branch_id).toBe(branchBId);
    expect(rowB.vendor_name).toBe("Vendor Beta");
    expect(rowB.total_amount).toBe(2000);
  });

  it("C. Handler attempting to update a nonexistent payable returns NOT_FOUND", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    await expect(
      callerA.retail.payables.upsertPayable({
        id: "rpay_does_not_exist_99999",
        vendorName: "Ghost Vendor",
        totalAmount: 500,
        dueDate: "2026-12-31",
      })
    ).rejects.toThrow(/not found/i);
  });

  it("D. Handler with no assigned branchId is FORBIDDEN", async () => {
    const callerNoBranch = appRouter.createCaller(createMockContext(handlerNoBranch));
    await expect(
      callerNoBranch.retail.payables.upsertPayable({
        vendorName: "No Branch Vendor",
        totalAmount: 500,
        dueDate: "2026-12-31",
      })
    ).rejects.toThrow(/no retail branch assigned/i);
  });

  it("E. SUPER_ADMIN can update another branch payable when specifying that branch", async () => {
    const callerSA = appRouter.createCaller(createMockContext(superAdmin));
    const updated = await callerSA.retail.payables.upsertPayable({
      id: payableBId,
      branchId: branchBId,
      vendorName: "Vendor Beta SA Verified",
      totalAmount: 2500,
      dueDate: "2026-12-28",
    });

    expect(updated.id).toBe(payableBId);
    expect(updated.branchId).toBe(branchBId);
    expect(updated.vendorName).toBe("Vendor Beta SA Verified");
    expect(updated.totalAmount).toBe(2500);
  });

  it("G. SQL-level enforcement in retailPayablesRepo.upsertPayable blocks cross-branch updates directly", () => {
    expect(() =>
      db.retailPayablesRepo.upsertPayable({
        id: payableBId,
        branchId: branchAId,
        vendorName: "Direct Repo Bypass Attempt",
        totalAmount: 1,
        dueDate: "2026-12-31",
        actor: "Malicious Caller",
      })
    ).toThrow(/belongs to another branch/i);
  });

  it("H. recordReceivablePayment remains cross-branch protected at both router and repo levels", async () => {
    const callerB = appRouter.createCaller(createMockContext(handlerB));
    const creditSale = await callerB.retail.createSale({
      paymentMethod: "CASH",
      saleType: "CREDIT",
      customerName: "P31 Credit Customer",
      items: [{ productId: testProduct.id, quantity: 1 }],
    });
    branchBCreditSaleId = creditSale.id;

    const callerA = appRouter.createCaller(createMockContext(handlerA));
    await expect(
      callerA.retail.payables.recordReceivablePayment({
        saleId: branchBCreditSaleId,
        amount: 50,
      })
    ).rejects.toThrow(/belongs to another branch/i);

    expect(() =>
      db.retailPayablesRepo.recordReceivablePayment({
        saleId: branchBCreditSaleId,
        amount: 50,
        actor: "Direct Repo Bypass",
        branchId: branchAId,
      })
    ).toThrow(/belongs to another branch/i);
  });
});
