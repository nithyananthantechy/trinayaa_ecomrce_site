import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";

describe("Member / Manager (ADMIN) vs Super Admin (SUPER_ADMIN) write permissions", () => {
  const memberCaller = appRouter.createCaller({
    user: {
      id: "usr_member_test",
      email: "member@trinayaa.test",
      name: "Member Manager",
      role: "ADMIN",
      status: "ACTIVE",
    } as any,
    req: { headers: {}, socket: { remoteAddress: "127.0.0.1" } } as any,
    res: { cookie: () => {}, clearCookie: () => {} } as any,
  });

  it("allows Member / Manager (ADMIN) to read admin queries", async () => {
    const overview = await memberCaller.admin.dashboardOverview();
    expect(overview).toBeDefined();

    const income = await memberCaller.admin.incomeSplit.summary();
    expect(income.totals).toBeDefined();
  });

  it("blocks Member / Manager (ADMIN) from non-billing/tracking mutations", async () => {
    await expect(
      memberCaller.admin.settings.setMinimumCod({ minimumCodOrderValue: 999 })
    ).rejects.toThrow(/Read-only Member\/Manager access/);

    await expect(
      memberCaller.admin.incomeSplit.saveConfig({
        baseMode: "NET_COLLECTED",
        customBaseAmount: 0,
        rules: [{ id: "r1", name: "Test", category: "Custom", percentage: 100, notes: "" }],
      })
    ).rejects.toThrow(/Read-only Member\/Manager access/);
  });

  it("allows Member / Manager (ADMIN) to call billing & tracking mutations (fails only on missing order, not FORBIDDEN)", async () => {
    await expect(
      memberCaller.admin.orders.updateStatus({
        id: "nonexistent_order_id",
        orderStatus: "Shipped",
        trackingNumber: "TRK123",
      })
    ).rejects.not.toThrow(/Read-only Member\/Manager access/);

    await expect(
      memberCaller.admin.orders.getInvoice({ orderId: "nonexistent_order_id" })
    ).rejects.not.toThrow(/Read-only Member\/Manager access/);
  });
});
