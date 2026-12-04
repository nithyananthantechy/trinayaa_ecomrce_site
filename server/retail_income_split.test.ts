import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import * as db from "./db";

describe("Retail Income Split Pie Chart", () => {
  const branches = db.retailBranchesRepo.getAll(true);
  const branchId = branches[0]?.id || "brn_1795591406325_849";

  const caller = appRouter.createCaller({
    user: {
      id: "usr_admin_test",
      email: "admin@trinayaa.test",
      name: "Super Admin Test",
      role: "SUPER_ADMIN",
      status: "ACTIVE",
    } as any,
    req: { headers: {}, socket: { remoteAddress: "127.0.0.1" } } as any,
    res: { cookie: () => {}, clearCookie: () => {} } as any,
  });

  it("combines Primary splits into one Trinayaa slice and keeps other splits separate", async () => {
    const original = await caller.admin.incomeSplit.summary();
    await caller.admin.incomeSplit.saveConfig({
      baseMode: "NET_COLLECTED",
      customBaseAmount: 0,
      rules: [
        { id: "o1", name: "Owner 1", category: "Primary", percentage: 25, notes: "" },
        { id: "o2", name: "Owner 2", category: "Primary", percentage: 25, notes: "" },
        { id: "raw", name: "Raw Products", category: "Secondary", percentage: 30, notes: "" },
        { id: "fran", name: "Franchise Split", category: "Tertiary", percentage: 20, notes: "" },
      ],
    });

    const retailSplit = await caller.retail.incomeSplit({ branchId });
    const trinayaaSlices = retailSplit.slices.filter((s) => s.name === "Trinayaa");
    expect(trinayaaSlices).toHaveLength(1);
    expect(trinayaaSlices[0].percentage).toBe(50);

    expect(retailSplit.slices.some((s) => s.name === "Raw Products" && s.percentage === 30)).toBe(true);
    expect(retailSplit.slices.some((s) => s.name === "Franchise Split" && s.percentage === 20)).toBe(true);

    // Restore original config
    await caller.admin.incomeSplit.saveConfig(original.config as any);
  });
});
