import { describe, expect, it, beforeAll } from "vitest";
import { appRouter } from "./routers";
import * as db from "./db";

function createMockContext(user: any = null) {
  return {
    user,
    req: {
      protocol: "https",
      headers: { "x-forwarded-for": "10.30.40.50" },
      socket: { remoteAddress: "10.30.40.50" },
    } as any,
    res: {
      cookie: () => {},
      clearCookie: () => {},
    } as any,
  };
}

describe("TRINAYAA Phase 3 — RBAC, Branch Isolation & POS Pricing Hardening", () => {
  const ts = Date.now();
  const branchAId = `brn_p3_a_${ts}`;
  const branchBId = `brn_p3_b_${ts}`;

  const handlerA = {
    id: `usr_p3_ha_${ts}`,
    name: "Branch A Handler",
    email: `handler_a_${ts}@trinayaa.test`,
    role: "RETAIL_SHOP_HANDLER",
    branchId: branchAId,
  };

  const handlerB = {
    id: `usr_p3_hb_${ts}`,
    name: "Branch B Handler",
    email: `handler_b_${ts}@trinayaa.test`,
    role: "RETAIL_SHOP_HANDLER",
    branchId: branchBId,
  };

  const superAdmin = {
    id: `usr_p3_sa_${ts}`,
    name: "Phase 3 Super Admin",
    email: `sa_p3_${ts}@trinayaa.test`,
    role: "SUPER_ADMIN",
  };

  const customerUser = {
    id: `usr_p3_cust_${ts}`,
    name: "Phase 3 Customer",
    email: `cust_p3_${ts}@trinayaa.test`,
    role: "CUSTOMER",
  };

  let testProduct: any;
  let branchBCreditSaleId = "";

  beforeAll(() => {
    const rawDb = db.getDatabase();
    const now = new Date().toISOString();

    rawDb
      .prepare(
        `INSERT OR REPLACE INTO retail_branches (id, name, code, address, city, state, pin_code, phone, is_active, created_at, updated_at)
         VALUES (?, ?, ?, '123 Main Rd', 'Erode', 'Tamil Nadu', '638002', '9876543210', 1, ?, ?)`
      )
      .run(branchAId, "Branch A Store", `BRN_A_${ts}`, now, now);

    rawDb
      .prepare(
        `INSERT OR REPLACE INTO retail_branches (id, name, code, address, city, state, pin_code, phone, is_active, created_at, updated_at)
         VALUES (?, ?, ?, '456 Market St', 'Salem', 'Tamil Nadu', '636001', '9876543211', 1, ?, ?)`
      )
      .run(branchBId, "Branch B Store", `BRN_B_${ts}`, now, now);

    for (const u of [handlerA, handlerB, superAdmin, customerUser]) {
      rawDb
        .prepare(
          `INSERT OR REPLACE INTO users (id, email, passwordHash, name, role, branchId, status, createdAt, updatedAt)
           VALUES (?, ?, 'test_hash', ?, ?, ?, 'ACTIVE', ?, ?)`
        )
        .run(u.id, u.email, u.name, u.role, (u as any).branchId || null, now, now);
    }

    const prods = db.productsRepo.getAll({ limit: 5 });
    testProduct = prods[0];
    expect(testProduct).toBeDefined();
    expect(testProduct.sellingPrice).toBeGreaterThan(0);

    // Seed branch stock in Branch A (10 units) and Branch B (20 units)
    rawDb
      .prepare(
        `INSERT OR REPLACE INTO retail_branch_stock (id, branch_id, product_id, sku, stock_quantity, low_stock_threshold, updated_at)
         VALUES (?, ?, ?, ?, 10, 2, ?)`
      )
      .run(`rbs_a_${ts}`, branchAId, testProduct.id, testProduct.sku, now);

    rawDb
      .prepare(
        `INSERT OR REPLACE INTO retail_branch_stock (id, branch_id, product_id, sku, stock_quantity, low_stock_threshold, updated_at)
         VALUES (?, ?, ?, ?, 20, 2, ?)`
      )
      .run(`rbs_b_${ts}`, branchBId, testProduct.id, testProduct.sku, now);
  });

  it("A. RETAIL_SHOP_HANDLER accessing own branch succeeds (omitted or explicit own branchId)", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    const stockOmitted = await callerA.retail.branchStock();
    expect(stockOmitted.length).toBeGreaterThan(0);
    expect(stockOmitted[0].branchId).toBe(branchAId);

    const stockExplicit = await callerA.retail.branchStock({ branchId: branchAId });
    expect(stockExplicit.length).toBeGreaterThan(0);

    const search = await callerA.retail.searchProducts({ query: testProduct.sku, branchId: branchAId });
    expect(search.length).toBeGreaterThan(0);
  });

  it("B. RETAIL_SHOP_HANDLER requesting another branch is denied across branchStock and searchProducts", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    await expect(callerA.retail.branchStock({ branchId: branchBId })).rejects.toThrow(/not authorized/i);
    await expect(
      callerA.retail.searchProducts({ query: testProduct.sku, branchId: branchBId })
    ).rejects.toThrow(/not authorized/i);
    await expect(callerA.retail.dashboardMetrics({ branchId: branchBId })).rejects.toThrow(/not authorized/i);
    // Nonexistent branch ID also returns FORBIDDEN without leaking existence
    await expect(callerA.retail.branchStock({ branchId: "brn_nonexistent_999" })).rejects.toThrow(
      /not authorized/i
    );
  });

  it("C & N. RETAIL_SHOP_HANDLER cannot create sale or deduct stock in another branch", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    const stockBBefore = db.retailStockRepo.getItemStock(branchBId, testProduct.id)?.stock_quantity;

    await expect(
      callerA.retail.createSale({
        branchId: branchBId,
        paymentMethod: "CASH",
        items: [{ productId: testProduct.id, quantity: 1, unitPrice: testProduct.sellingPrice }],
      })
    ).rejects.toThrow(/not authorized/i);

    const stockBAfter = db.retailStockRepo.getItemStock(branchBId, testProduct.id)?.stock_quantity;
    expect(stockBAfter).toBe(stockBBefore);
  });

  it("D. RETAIL_SHOP_HANDLER reading another branch financeSummary or incomeSplit is denied", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    await expect(callerA.retail.financeSummary({ branchId: branchBId })).rejects.toThrow(/not authorized/i);
    await expect(callerA.retail.incomeSplit({ branchId: branchBId })).rejects.toThrow(/not authorized/i);
  });

  it("E. RETAIL_SHOP_HANDLER reading another branch expenses or payables is denied", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    await expect(callerA.retail.listExpenses({ branchId: branchBId })).rejects.toThrow(/not authorized/i);
    await expect(callerA.retail.payables.overview({ branchId: branchBId })).rejects.toThrow(/not authorized/i);
    await expect(
      callerA.retail.payables.upsertPayable({
        branchId: branchBId,
        vendorName: "Unauthorized Vendor",
        totalAmount: 500,
        dueDate: "2026-12-31",
      })
    ).rejects.toThrow(/not authorized/i);
  });

  it("F. RETAIL_SHOP_HANDLER reading another branch shipments is denied", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    await expect(callerA.retail.listShipments({ branchId: branchBId })).rejects.toThrow(/not authorized/i);
  });

  it("G. RETAIL_SHOP_HANDLER accessing another branch directory is denied", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    await expect(callerA.retail.directory.listContacts({ branchId: branchBId })).rejects.toThrow(
      /not authorized/i
    );
    await expect(
      callerA.retail.directory.createContact({
        branchId: branchBId,
        category: "CLIENT",
        name: "Cross Branch Contact",
        phone: "9876543210",
      })
    ).rejects.toThrow(/not authorized/i);
  });

  it("H. RETAIL_SHOP_HANDLER accessing another branch documents is denied", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    await expect(callerA.retail.docs.listMyRequests({ branchId: branchBId })).rejects.toThrow(
      /not authorized/i
    );
    await expect(
      callerA.retail.docs.requestAccess({
        branchId: branchBId,
        requestedDocTitle: "SOP Document",
      })
    ).rejects.toThrow(/not authorized/i);
  });

  it("I. SUPER_ADMIN can access another branch", async () => {
    const callerSA = appRouter.createCaller(createMockContext(superAdmin));
    const stockB = await callerSA.retail.branchStock({ branchId: branchBId });
    expect(stockB.length).toBeGreaterThan(0);
    expect(stockB[0].branchId).toBe(branchBId);

    const finB = await callerSA.retail.financeSummary({ branchId: branchBId });
    expect(finB).toBeDefined();
  });

  it("J. CUSTOMER attempting retail procedures is denied", async () => {
    const callerCust = appRouter.createCaller(createMockContext(customerUser));
    await expect(callerCust.retail.myBranch()).rejects.toThrow(/retail staff privileges/i);
    await expect(callerCust.retail.branchStock()).rejects.toThrow(/retail staff privileges/i);
    await expect(
      callerCust.retail.createSale({
        paymentMethod: "CASH",
        items: [{ productId: testProduct.id, quantity: 1 }],
      })
    ).rejects.toThrow(/retail staff privileges/i);
  });

  it("K & L. POS sale uses authoritative server price and ignores manipulated client unitPrice", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    const stockABefore = db.retailStockRepo.getItemStock(branchAId, testProduct.id)!.stock_quantity;

    // Manipulated unitPrice = 1 (instead of authoritative testProduct.sellingPrice)
    const sale = await callerA.retail.createSale({
      paymentMethod: "CASH",
      items: [
        {
          productId: testProduct.id,
          sku: "FAKE_SKU",
          packSize: "Standard",
          unitPrice: 1,
          quantity: 2,
        },
      ],
    });

    const expectedSubtotal = Number(testProduct.sellingPrice) * 2;
    expect(sale.subtotal).toBe(expectedSubtotal);
    expect(sale.total).toBe(expectedSubtotal);
    expect(sale.items[0].unit_price).toBe(Number(testProduct.sellingPrice));
    expect(sale.items[0].sku).toBe(testProduct.sku);

    const stockAAfter = db.retailStockRepo.getItemStock(branchAId, testProduct.id)!.stock_quantity;
    expect(stockAAfter).toBe(stockABefore - 2);
  });

  it("M. POS sale cannot create negative stock and rolls back atomically", async () => {
    const callerA = appRouter.createCaller(createMockContext(handlerA));
    const stockABefore = db.retailStockRepo.getItemStock(branchAId, testProduct.id)!.stock_quantity;

    await expect(
      callerA.retail.createSale({
        paymentMethod: "UPI",
        items: [{ productId: testProduct.id, quantity: stockABefore + 5 }],
      })
    ).rejects.toThrow(/insufficient branch stock/i);

    const stockAAfter = db.retailStockRepo.getItemStock(branchAId, testProduct.id)!.stock_quantity;
    expect(stockAAfter).toBe(stockABefore);
  });

  it("O. Cross-branch receivable payment on another branch credit sale is denied", async () => {
    const callerB = appRouter.createCaller(createMockContext(handlerB));
    const creditSale = await callerB.retail.createSale({
      paymentMethod: "CASH",
      saleType: "CREDIT",
      customerName: "Branch B Credit Buyer",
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
  });
});
