import { api } from "@/api";
import { Badge, Banner, Button, Card, EmptyState, ErrorState, Loading, Row, Screen, T, statusTone } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { confirm, fmtDate, notify, peso } from "@/utils";

const METHOD_LABEL = { gcash: "GCash", maya: "Maya", card: "Card", online_banking: "Online banking" } as const;

export function PaymentHistory({ navigation }: Props<"PaymentHistory">) {
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.payments());
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const list = data?.payments ?? [];
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      {list.length === 0 ? <EmptyState icon="receipt-outline" title="No payments yet" message="Recruitment and featured-job payments will appear here." /> : null}
      {list.map((p) => (
        <Card key={p.id} onPress={() => navigation.navigate("PaymentReceipt", { id: p.id })}>
          <Row style={{ justifyContent: "space-between" }}><T v="h3" style={{ flex: 1 }} numberOfLines={2}>{p.description}</T><Badge label={p.paymentStatus} tone={statusTone(p.paymentStatus)} /></Row>
          <T v="muted">{peso(p.amount)} • {METHOD_LABEL[p.paymentMethod]} • {fmtDate(p.createdAt)}</T>
        </Card>
      ))}
    </Screen>
  );
}

export function PaymentReceipt({ route }: Props<"PaymentReceipt">) {
  const { data, loading, error, reload } = useFetch(() => api.payment(route.params.id), [route.params.id]);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "Not found"} onRetry={reload} />;
  const p = data.payment;
  const refund = () => confirm("Request a refund?", "Our team will review your request and contact you.", async () => { try { await api.requestRefund(p.id); void reload(); } catch (e) { notify("Couldn't request refund", (e as Error).message); } }, "Request refund");
  const rows: [string, string][] = [
    ["Description", p.description], ["Amount", peso(p.amount)], ["Method", METHOD_LABEL[p.paymentMethod]], ["Provider", p.provider], ["Created", fmtDate(p.createdAt)],
    ...(p.paidAt ? [["Paid", fmtDate(p.paidAt)] as [string, string]] : []), ...(p.receiptNumber ? [["Receipt no.", p.receiptNumber] as [string, string]] : []), ["Reference", p.id],
  ];
  return (
    <Screen>
      <Row style={{ justifyContent: "space-between" }}><T v="title">{p.paymentStatus === "Paid" ? "Payment receipt" : "Payment"}</T><Badge label={p.paymentStatus} tone={statusTone(p.paymentStatus)} /></Row>
      {p.paymentStatus === "Pending" ? <Banner>We're waiting for confirmation from the payment provider. Pull to refresh in a moment.</Banner> : null}
      {p.paymentStatus === "Failed" || p.paymentStatus === "Cancelled" ? <Banner tone="error">This payment wasn't completed and you haven't been charged.</Banner> : null}
      <Card>{rows.map(([k, v]) => <Row key={k} style={{ justifyContent: "space-between", alignItems: "flex-start" }}><T v="muted">{k}</T><T v="h3" style={{ fontSize: 13, flex: 1, textAlign: "right" }}>{v}</T></Row>)}</Card>
      {p.paymentStatus === "Paid" ? <Button variant="outline" title="Request refund" onPress={refund} /> : null}
      {p.paymentStatus === "Refund Requested" ? <Banner>Your refund request is being reviewed.</Banner> : null}
    </Screen>
  );
}
