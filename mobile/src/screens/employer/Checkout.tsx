import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/api";
import type { PaymentMethod } from "@/api/types";
import { Banner, Button, Card, Row, Screen, T } from "@/components/ui";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { notify, peso } from "@/utils";

const METHODS: { id: PaymentMethod; label: string; note: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = [
  { id: "gcash", label: "GCash", note: "Pay with your GCash wallet", icon: "phone-portrait-outline" },
  { id: "maya", label: "Maya", note: "Pay with your Maya wallet", icon: "wallet-outline" },
  { id: "card", label: "Credit / debit card", note: "Visa or Mastercard", icon: "card-outline" },
  { id: "online_banking", label: "Online banking", note: "BPI or UnionBank", icon: "business-outline" },
];

export default function Checkout({ route, navigation }: Props<"Checkout">) {
  const { c } = useTheme();
  const p = route.params;
  const [method, setMethod] = useState<PaymentMethod>("gcash");
  const [busy, setBusy] = useState(false);

  const pay = async () => {
    setBusy(true);
    try {
      const returnUrl = Linking.createURL("payments/return");
      const base = { paymentMethod: method, returnUrl };
      const { paymentId, checkoutUrl } = await api.checkout(p.purpose === "recruitment"
        ? { ...base, purpose: "recruitment", recruitmentRequestId: p.recruitmentRequestId }
        : { ...base, purpose: "featured", jobId: p.jobId, days: p.days });
      // Secure hosted checkout (PayMongo). Card details and wallet logins never touch this app.
      const result = await WebBrowser.openAuthSessionAsync(checkoutUrl, returnUrl);
      const cancelled = result.type !== "success" || /[?&]result=cancelled\b/.test(result.url);
      if (cancelled) {
        // Closed or cancelled: have the server check with the provider and release the request so it can be paid again.
        try {
          const { status: s } = await api.cancelPayment(paymentId);
          if (s !== "Paid") { notify("Payment cancelled", "You haven't been charged. You can try again whenever you're ready."); navigation.goBack(); return; }
        } catch (e) { notify("Payment status unclear", `${(e as Error).message} Check Payment history shortly.`); navigation.goBack(); return; }
      }
      // The provider's webhook may lag the redirect, so confirm the final status with the server.
      let status = "Pending";
      for (let i = 0; i < 6 && status === "Pending"; i++) {
        status = (await api.payment(paymentId)).payment.paymentStatus;
        if (status === "Pending") await new Promise((r) => setTimeout(r, 2000));
      }
      if (status === "Paid") notify("Payment received", "Thank you! Your receipt is ready.");
      else if (status === "Pending") notify("Payment not completed yet", "If you've paid, it may take a moment to confirm. Check Payment history shortly.");
      else notify("Payment didn't go through", "You haven't been charged. You can try again.");
      navigation.replace("PaymentReceipt", { id: paymentId });
    } catch (e) { notify("Couldn't start payment", (e as Error).message); setBusy(false); }
  };

  return (
    <Screen footer={<Button title={`Pay ${peso(p.amount)}`} icon="lock-closed-outline" onPress={pay} loading={busy} />}>
      <Card><T v="label">Order summary</T><T v="h3">{p.label}</T><Row style={{ justifyContent: "space-between" }}><T v="muted">Total</T><T v="h2">{peso(p.amount)}</T></Row></Card>
      <T v="h3">Payment method</T>
      {METHODS.map((m) => (
        <Pressable key={m.id} onPress={() => setMethod(m.id)}>
          <Card style={method === m.id ? { borderColor: c.green, borderWidth: 2 } : undefined}>
            <Row><Ionicons name={m.icon} size={24} color={c.green} /><T v="h3" style={{ flex: 1 }}>{m.label}</T><Ionicons name={method === m.id ? "radio-button-on" : "radio-button-off"} size={20} color={c.green} /></Row>
            <T v="small">{m.note}</T>
          </Card>
        </Pressable>
      ))}
      <Banner>You'll complete payment on PayMongo's secure page. SkillLink never sees your card or wallet details.</Banner>
    </Screen>
  );
}
