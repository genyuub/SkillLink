import { get, post } from "../client";
import type { Payment, PaymentMethod } from "../types";

/** Backend: routes/payments.js. (The provider webhook is server-to-server and is not called by the app.) */
export const paymentsApi = {
  checkout: (data: { purpose: "recruitment" | "featured"; recruitmentRequestId?: string; jobId?: string; days?: number; paymentMethod: PaymentMethod; returnUrl: string }) =>
    post<{ paymentId: string; checkoutUrl: string }>("/api/payments/checkout", data),
  payments: () => get<{ payments: Payment[] }>("/api/payments"),
  payment: (id: string) => get<{ payment: Payment }>(`/api/payments/${id}`),
  /** Call when the user closes/cancels the hosted checkout so the request becomes payable again. */
  cancelPayment: (id: string) => post<{ status: string }>(`/api/payments/${id}/cancel`),
  requestRefund: (id: string) => post<{ status: string }>(`/api/payments/${id}/refund`),
};
