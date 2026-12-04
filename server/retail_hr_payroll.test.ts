import { describe, expect, it, afterAll } from "vitest";
import { appRouter } from "./routers";
import * as db from "./db";

describe("Retail HR & Payroll Module", () => {
  const branches = db.retailBranchesRepo.getAll(true);
  const branchId = branches[0]?.id || "brn_1795591406325_849";
  let createdEmpId = "";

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

  afterAll(async () => {
    if (createdEmpId) {
      try {
        await caller.retail.hr.deleteEmployee({ id: createdEmpId, branchId });
      } catch {
        // already deleted
      }
    }
  });

  it("creates staff, records monthly salary payout, and cleans up", async () => {
    const monthYear = new Date().toISOString().slice(0, 7);
    const emp: any = await caller.retail.hr.upsertEmployee({
      branchId,
      name: "Test Cashier Arun",
      designation: "Counter Cashier",
      phone: "+91 9876543210",
      monthlySalary: 15000,
      status: "ACTIVE",
    });

    expect(emp).toBeDefined();
    expect(emp.id).toBeTruthy();
    createdEmpId = emp.id;

    await caller.retail.hr.recordPayroll({
      branchId,
      employeeId: createdEmpId,
      monthYear,
      bonus: 1000,
      deductions: 500,
      paidAmount: 15500,
      paymentMode: "UPI",
      notes: "December salary settled",
    });

    const overview = await caller.retail.hr.overview({ branchId, monthYear });
    const found = overview.staff.find((s: any) => s.id === createdEmpId);
    expect(found).toBeDefined();
    expect(found?.payroll.netPayable).toBe(15500);
    expect(found?.payroll.paidAmount).toBe(15500);
    expect(found?.payroll.paymentStatus).toBe("PAID");

    const adminOverview = await caller.admin.hr.overview({ monthYear });
    const adminFound = adminOverview.staff.find((s: any) => s.id === createdEmpId);
    expect(adminFound).toBeDefined();
    expect(adminFound?.branchId).toBe(branchId);
    expect(adminFound?.payroll.paidAmount).toBe(15500);
    expect(adminOverview.branchSummaries.some((b: any) => b.branchId === branchId)).toBe(true);

    const del = await caller.retail.hr.deleteEmployee({ id: createdEmpId, branchId });
    expect(del.deleted).toBe(true);
    createdEmpId = "";
  });
});
