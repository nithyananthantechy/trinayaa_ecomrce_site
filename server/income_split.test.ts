import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";

describe("Admin Income & Profit Split", () => {
  const adminCaller = appRouter.createCaller({
    user: {
      id: "usr_admin_test",
      email: "admin@trinayaa.test",
      name: "Admin Test",
      role: "SUPER_ADMIN",
      status: "ACTIVE",
    } as any,
    req: { headers: {}, socket: { remoteAddress: "127.0.0.1" } } as any,
    res: { cookie: () => {}, clearCookie: () => {} } as any,
  });

  it("returns consolidated website, in-store, credit, expenses, and split config", async () => {
    const res = await adminCaller.admin.incomeSplit.summary();
    expect(res.website).toBeDefined();
    expect(typeof res.website.total).toBe("number");
    expect(res.inStore).toBeDefined();
    expect(typeof res.inStore.total).toBe("number");
    expect(res.credit).toBeDefined();
    expect(typeof res.credit.billedTotal).toBe("number");
    expect(res.totals).toBeDefined();
    expect(res.totals.totalGrossRevenue).toBeGreaterThanOrEqual(0);
    expect(res.config).toBeDefined();
    expect(Array.isArray(res.config.rules)).toBe(true);
    expect(res.config.rules.length).toBeGreaterThan(0);
  });

  it("saves and reloads custom split configuration", async () => {
    const original = await adminCaller.admin.incomeSplit.summary();
    const saved = await adminCaller.admin.incomeSplit.saveConfig({
      baseMode: "NET_COLLECTED",
      customBaseAmount: 0,
      rules: [
        { id: "o1", name: "Owner 1", category: "Owner Split", percentage: 30, notes: "Partner 1" },
        { id: "o2", name: "Owner 2", category: "Owner Split", percentage: 30, notes: "Partner 2" },
        { id: "raw", name: "Raw Product", category: "Raw Product", percentage: 25, notes: "Sourcing" },
        { id: "fran", name: "Franchise", category: "Franchise", percentage: 15, notes: "Branch" },
      ],
    });
    expect(saved.rules).toHaveLength(4);

    const reloaded = await adminCaller.admin.incomeSplit.summary();
    expect(reloaded.config.rules[0].name).toBe("Owner 1");
    expect(reloaded.config.rules[0].percentage).toBe(30);

    // Restore original config
    await adminCaller.admin.incomeSplit.saveConfig(original.config as any);
  });
});
