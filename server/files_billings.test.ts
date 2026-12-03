import { describe, expect, it, afterAll } from "vitest";
import { appRouter } from "./routers";

describe("Admin Files & Billings Vault", () => {
  let createdId = "";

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

  afterAll(async () => {
    if (createdId) {
      try {
        await superAdminCaller.admin.filesBillings.delete({ id: createdId });
      } catch {
        // already deleted
      }
    }
  });

  it("creates, filters, updates status, and deletes a file/billing record", async () => {
    const doc = await superAdminCaller.admin.filesBillings.create({
      financialYear: "FY 2026-27",
      month: "December",
      title: "GSTR-3B Monthly Return",
      description: "Filed GST return for December",
      filingStatus: "PENDING",
      fileName: "gstr3b_dec.png",
      fileType: "image/png",
      fileData: "data:image/png;base64,iVBORw0KGgo=",
    });

    expect(doc).toBeDefined();
    expect(doc?.title).toBe("GSTR-3B Monthly Return");
    expect(doc?.filingStatus).toBe("PENDING");
    createdId = doc!.id;

    const list = await superAdminCaller.admin.filesBillings.list({
      financialYear: "FY 2026-27",
      month: "December",
      search: "GSTR-3B",
    });
    expect(list.some((d) => d.id === createdId)).toBe(true);

    const updated = await superAdminCaller.admin.filesBillings.updateStatus({
      id: createdId,
      filingStatus: "FILED",
    });
    expect(updated.filingStatus).toBe("FILED");

    const delRes = await superAdminCaller.admin.filesBillings.delete({ id: createdId });
    expect(delRes.deleted).toBe(true);
    createdId = "";
  });
});
