import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Fragment, useEffect, useState } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Logo from "@/components/Logo";
import { Banner, Button, Chip, Input, PasswordInput, SwitchRow, T } from "@/components/ui";
import { PRIVACY_URL, TERMS_URL } from "@/config";
import { useAuth } from "@/context/AuthContext";
import { COURSES, YEAR_LEVELS } from "@/data/constants";
import { ROADMAPS } from "@/data/roadmaps";
import type { Props } from "@/navigation/types";
import { BRAND_GRADIENT, useTheme } from "@/theme";
import { openUrl } from "@/utils";
import { EMPTY_SIGNUP, STEPS, firstInvalidStep, stepForError, toggleInterest, validateStep, type SignupForm } from "@/utils/signupSteps";

const isEligible = (course: string) => COURSES.some((x) => x.value === course && x.eligible);

export default function StudentSignUp({ navigation }: Props<"StudentSignUp">) {
  const { signUp } = useAuth();
  const { c } = useTheme();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<SignupForm>(EMPTY_SIGNUP);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof SignupForm>(k: K) => (v: SignupForm[K]) => { setError(null); setF((p) => ({ ...p, [k]: v })); };

  const back = () => { setError(null); if (step > 0) setStep(step - 1); else navigation.goBack(); };
  // The Android back button steps back through the form instead of leaving it.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { if (step > 0) { setError(null); setStep(step - 1); return true; } return false; });
    return () => sub.remove();
  }, [step]);

  const next = () => {
    const problem = validateStep(step, f, isEligible);
    if (problem) return setError(problem);
    setError(null); setStep(step + 1);
  };

  const submit = async () => {
    const bad = firstInvalidStep(f, isEligible);
    if (bad !== null) { setStep(bad); return setError(validateStep(bad, f, isEligible)); }
    setBusy(true); setError(null);
    try {
      await signUp({ role: "student", firstName: f.firstName.trim(), lastName: f.lastName.trim(), email: f.email.trim(), password: f.password, course: f.course, yearLevel: f.yearLevel, interests: f.interests });
    } catch (e) {
      const message = (e as Error).message;
      setError(message); setStep(stepForError(message)); setBusy(false);
    }
  };

  const last = step === STEPS.length - 1;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <LinearGradient colors={[...BRAND_GRADIENT]} style={{ paddingBottom: 20 }}>
        <SafeAreaView edges={["top"]} style={{ paddingHorizontal: 16, gap: 4 }}>
          <Pressable onPress={back} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back"
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </Pressable>
          <View style={{ alignItems: "center", gap: 6 }}>
            <Logo size={52} />
            <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800" }}>Create Account</Text>
            <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "center", marginTop: 8 }}>
              {STEPS.map((label, i) => (
                <Fragment key={label}>
                  {i > 0 ? <View style={{ width: 44, height: 2, marginTop: 13, backgroundColor: i <= step ? "#4ADE80" : "rgba(255,255,255,0.25)" }} /> : null}
                  <View style={{ alignItems: "center", width: 64, gap: 4 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: i < step ? "#4ADE80" : i === step ? "#fff" : "rgba(255,255,255,0.2)" }}>
                      {i < step ? <Ionicons name="checkmark" size={16} color="#0A2E1A" /> : <Text style={{ fontWeight: "800", color: i === step ? "#0A2E1A" : "#fff" }}>{i + 1}</Text>}
                    </View>
                    <Text style={{ color: "#D1FAE5", fontSize: 11, fontWeight: "700" }}>{label}</Text>
                  </View>
                </Fragment>
              ))}
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
          {step === 0 ? (
            <>
              <T v="h2">Tell us about you</T>
              <Input label="First name" value={f.firstName} onChangeText={set("firstName")} autoComplete="given-name" />
              <Input label="Last name" value={f.lastName} onChangeText={set("lastName")} autoComplete="family-name" />
              <Input label="Email" value={f.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            </>
          ) : null}

          {step === 1 ? (
            <>
              <T v="h2">Secure your account</T>
              <PasswordInput label="Password" value={f.password} onChangeText={set("password")} hint="At least 8 characters. Avoid common passwords like 'password123'." textContentType="newPassword" />
              <PasswordInput label="Confirm password" value={f.confirm} onChangeText={set("confirm")} textContentType="newPassword" />
            </>
          ) : null}

          {step === 2 ? (
            <>
              <T v="h2">Your studies</T>
              <View style={{ gap: 8 }}>
                <T v="label">Course</T>
                {COURSES.map((x) => {
                  const on = f.course === x.value;
                  return (
                    <Pressable key={x.value} disabled={!x.eligible} onPress={() => set("course")(x.value)} accessibilityRole="radio" accessibilityState={{ selected: on, disabled: !x.eligible }}
                      style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: on ? c.green : c.border, backgroundColor: on ? c.greenLight : c.surface, opacity: x.eligible ? 1 : 0.5 }}>
                      <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={20} color={on ? c.green : c.textFaint} />
                      <T v="body" style={{ flex: 1 }}>{x.value}</T>
                      {!x.eligible ? <T v="small">Not eligible</T> : null}
                    </Pressable>
                  );
                })}
              </View>

              <View style={{ gap: 8 }}>
                <T v="label">Year level</T>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {YEAR_LEVELS.map((y) => {
                    const on = f.yearLevel === y;
                    return (
                      <Pressable key={y} onPress={() => set("yearLevel")(y)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                        style={{ flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5, borderColor: on ? c.green : c.border, backgroundColor: on ? c.green : c.surface, alignItems: "center" }}>
                        <Text style={{ fontWeight: "800", color: on ? "#fff" : c.text }}>{y}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={{ gap: 8 }}>
                <T v="label">Career interests <T v="small">(optional)</T></T>
                <T v="small">Pick the roadmaps you want to focus on. They'll be ready for you as soon as you register.</T>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {ROADMAPS.map((r) => <Chip key={r.id} label={r.title} selected={f.interests.includes(r.id)} color={r.color} onPress={() => set("interests")(toggleInterest(f.interests, r.id))} />)}
                </View>
              </View>

              <SwitchRow label="I agree to the Terms and Privacy Policy" value={f.agreed} onChange={set("agreed")} />
              {TERMS_URL || PRIVACY_URL ? <T v="muted" color={c.green} style={{ fontWeight: "700" }} onPress={() => openUrl(TERMS_URL || PRIVACY_URL)}>Read the terms</T> : null}
            </>
          ) : null}

          {error ? <Banner tone="error">{error}</Banner> : null}
        </ScrollView>

        <SafeAreaView edges={["bottom"]} style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface }}>
          <Button title={last ? "Create Account" : "Continue"} onPress={last ? submit : next} loading={busy} />
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}
