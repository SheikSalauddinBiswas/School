import { describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { createSessionToken, verifySessionToken } from "@/lib/auth";
import { MemoryStore } from "@/lib/memory-store";

describe("session token", () => {
  it("round-trips a signed session", async () => {
    const token = await createSessionToken({
      id: "usr_admin", email: "admin@campusmark.edu",
      name: "Admin", role: "ADMIN",
    });
    const user = await verifySessionToken(token);
    expect(user?.role).toBe("ADMIN");
    expect(user?.id).toBe("usr_admin");
  });
  it("rejects tampered tokens", async () => {
    const token = await createSessionToken({
      id: "u", email: "a@b.edu", name: "A", role: "STUDENT",
    });
    expect(await verifySessionToken(token + "x")).toBeNull();
    expect(await verifySessionToken("not-a-token")).toBeNull();
  });
});

describe("demo store seed", () => {
  it("seeds demo users with bcrypt passwords", async () => {
    const store = await MemoryStore.create();
    const admin = await store.findUserByEmail("admin@campusmark.edu");
    expect(admin?.role).toBe("ADMIN");
    expect(await bcrypt.compare("admin123", admin!.passwordHash)).toBe(true);
    expect(await bcrypt.compare("wrong", admin!.passwordHash)).toBe(false);
  });
  it("demo student has a due invoice and results", async () => {
    const store = await MemoryStore.create();
    const invoices = await store.listInvoicesByStudent("stu_1");
    expect(invoices.some((i) => i.status === "DUE")).toBe(true);
    const results = await store.listResultsByStudent("stu_1");
    expect(results.length).toBeGreaterThan(0);
  });
});
