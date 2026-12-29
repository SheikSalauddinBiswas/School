/**
 * Payment gateway adapter boundary.
 * Production: implement PaymentGateway with bKash PGW / SSLCommerz / Nagad
 * using merchant credentials from environment variables, verify the IPN/
 * callback signature server-side, then mark the invoice paid.
 * This build ships the simulated adapter only — no real money moves and
 * the UI labels it as such.
 */
import { isDemoMode } from "./env";

export interface PaymentRequest {
  invoiceId: string;
  studentId: string;
  amount: number;
  method: "bkash" | "nagad" | "card";
  idempotencyKey: string;
}
export interface PaymentResult {
  status: "PAID" | "FAILED";
  trxId: string;
  method: string;
  simulated: boolean;
}
export interface PaymentGateway {
  readonly name: string;
  readonly simulated: boolean;
  charge(req: PaymentRequest): Promise<PaymentResult>;
}

function trxFromKey(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return "SIM" + h.toString(36).toUpperCase().padStart(8, "0");
}

export const simulatedGateway: PaymentGateway = {
  name: "Simulated gateway (demo)",
  simulated: true,
  async charge(req) {
    // Simulated charges exist in demo mode only; routes return
    // 503 payment_not_configured before reaching here in production.
    if (!isDemoMode()) return { status: "FAILED", trxId: trxFromKey(req.idempotencyKey), method: req.method, simulated: true };
    if (req.amount <= 0) return { status: "FAILED", trxId: trxFromKey(req.idempotencyKey), method: req.method, simulated: true };
    return { status: "PAID", trxId: trxFromKey(req.idempotencyKey), method: req.method, simulated: true };
  },
};

export function getGateway(): PaymentGateway {
  // When merchant credentials are configured, return the real adapter here.
  return simulatedGateway;
}
