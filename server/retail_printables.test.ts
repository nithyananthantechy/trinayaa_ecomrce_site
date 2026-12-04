import { describe, expect, it, afterAll } from "vitest";
import { appRouter } from "./routers";
import * as db from "./db";

describe("Retail Printables Module", () => {
  const branches = db.retailBranchesRepo.getAll(true);
  const branchId = branches[0]?.id || "brn_1795591406325_849";
  let createdId = "";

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
    if (createdId) {
      try {
        await caller.retail.printables.delete({ id: createdId, branchId });
      } catch {
        // already deleted
      }
    }
  });

  it("creates, lists, and deletes a printable template", async () => {
    const item = await caller.retail.printables.create({
      branchId,
      title: "Pouch 4x6 Sticker",
      description: "Front pouch botanical sticker",
      layoutSize: "4x6 Label",
      preferredPrinter: "4x6 Barcode / Shipping Label Printer",
      fileName: "sticker.png",
      fileType: "image/png",
      fileData: "data:image/png;base64,iVBORw0KGgo=",
    });

    expect(item).toBeDefined();
    expect(item?.title).toBe("Pouch 4x6 Sticker");
    expect(item?.layoutSize).toBe("4x6 Label");
    createdId = item!.id;

    const list = await caller.retail.printables.list({ branchId });
    expect(list.some((p) => p.id === createdId)).toBe(true);

    const del = await caller.retail.printables.delete({ id: createdId, branchId });
    expect(del.deleted).toBe(true);
    createdId = "";
  });
});
