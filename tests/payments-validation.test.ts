import { describe, expect, it } from "vitest";
import { simulatedGateway } from "@/lib/payments";
import { admissionSchema, feePaySchema, loginSchema, marksSchema } from "@/lib/validation";

describe("simulated gateway", () => {
  it("is idempotent for the same key", async () => {
    const req = {
      invoiceId: "inv_1", studentId: "stu_1", amount: 3000,
      method: "bkash" as const, idempotencyKey: "test-key-123456",
    };
    const a = await simulatedGateway.charge(req);
    const b = await simulatedGateway.charge(req);
    expect(a.status).toBe("PAID");
    expect(a.trxId).toBe(b.trxId);
    expect(a.simulated).toBe(true);
  });
  it("fails non-positive amounts", async () => {
    const r = await simulatedGateway.charge({
      invoiceId: "i", studentId: "s", amount: 0,
      method: "card", idempotencyKey: "test-key-000000",
    });
    expect(r.status).toBe("FAILED");
  });
});

describe("validation", () => {
  it("accepts a valid login and rejects bad email", () => {
    expect(loginSchema.safeParse({ email: "a@b.edu", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
  });
  it("rejects marks above 100", () => {
    expect(marksSchema.safeParse({
      examId: "e", subjectId: "s", rows: [{ studentId: "x", marks: 101 }],
    }).success).toBe(false);
  });
  it("requires idempotency key for fee payment", () => {
    expect(feePaySchema.safeParse({ invoiceId: "i", method: "bkash" }).success).toBe(false);
  });
  it("validates admission fields", () => {
    expect(admissionSchema.safeParse({
      applicantName: "Test", classApplied: "নবম শ্রেণি",
      guardianName: "Guardian", guardianPhone: "01812345678",
      email: "g@example.com",
    }).success).toBe(true);
  });
});
