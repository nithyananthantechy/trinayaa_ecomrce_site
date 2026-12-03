import { describe, expect, it, afterAll } from "vitest";
import { appRouter } from "./routers";
import * as db from "./db";
import { getDatabase } from "./db";

describe("Branch creation with inline POS login credentials", () => {
  const uniqueSuffix = Date.now();
  const testCode = `TST-${uniqueSuffix.toString().slice(-5)}`;
  const testLoginId = `branch_user_${uniqueSuffix}`;
  const testPassword = "BranchPass2026!";
  let createdBranchId = "";
  let createdUserId = "";

  const superAdminCaller = appRouter.createCaller({
    user: {
      id: "usr_super_test",
      email: "super@trinayaa.test",
      name: "Super Admin Test",
      role: "SUPER_ADMIN",
      status: "ACTIVE",
    } as any,
    req: { headers: {}, socket: { remoteAddress: "127.0.0.1" } } as any,
    res: { cookie: () => {}, clearCookie: () => {} } as any,
  });

  const publicCaller = appRouter.createCaller({
    user: null,
    req: { headers: {}, socket: { remoteAddress: "127.0.0.1" } } as any,
    res: { cookie: () => {}, clearCookie: () => {} } as any,
  });

  afterAll(() => {
    const rawDb = getDatabase();
    if (createdUserId) {
      rawDb.prepare("DELETE FROM users WHERE id = ?").run(createdUserId);
    }
    if (createdBranchId) {
      rawDb.prepare("DELETE FROM retail_branch_stock WHERE branch_id = ?").run(createdBranchId);
      rawDb.prepare("DELETE FROM retail_branches WHERE id = ?").run(createdBranchId);
    }
  });

  it("creates a physical retail branch and its POS login user together", async () => {
    const branch = await superAdminCaller.admin.retail.branches.create({
      code: testCode,
      name: `Test Branch ${uniqueSuffix}`,
      address: "123 Herbal Street",
      city: "Salem",
      state: "Tamil Nadu",
      pinCode: "636001",
      phone: "+91 9876543210",
      loginId: testLoginId,
      loginPassword: testPassword,
      handlerName: "Salem Cashier",
    });

    expect(branch).toBeDefined();
    expect(branch.id).toBeTruthy();
    expect(branch.loginId).toBe(testLoginId);
    createdBranchId = branch.id;

    const handler = db.usersRepo.getByEmail(testLoginId);
    expect(handler).toBeDefined();
    expect(handler.role).toBe("RETAIL_SHOP_HANDLER");
    expect(handler.branchId).toBe(branch.id);
    createdUserId = handler.id;
  });

  it("allows logging into /retail/login using the non-email User ID", async () => {
    const res = await publicCaller.auth.retailLogin({
      email: testLoginId,
      password: testPassword,
    });

    expect(res.user).toBeDefined();
    expect(res.user.role).toBe("RETAIL_SHOP_HANDLER");
    expect(res.user.email).toBe(testLoginId);
    expect(res.token).toBeTruthy();
  });

  it("updates POS login ID and password via admin.retail.branches.update", async () => {
    const updatedLoginId = `updated_${testLoginId}`;
    const updatedPassword = "UpdatedPass2026!";

    const updated = await superAdminCaller.admin.retail.branches.update({
      id: createdBranchId,
      loginId: updatedLoginId,
      loginPassword: updatedPassword,
      handlerName: "Updated Salem Cashier",
    });

    expect(updated?.handlerLoginId).toBe(updatedLoginId);
    expect(updated?.handlerName).toBe("Updated Salem Cashier");

    const loginRes = await publicCaller.auth.retailLogin({
      email: updatedLoginId,
      password: updatedPassword,
    });
    expect(loginRes.user.email).toBe(updatedLoginId);
    expect(loginRes.user.role).toBe("RETAIL_SHOP_HANDLER");
  });
});
