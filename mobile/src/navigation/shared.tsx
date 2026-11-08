import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import { useTheme } from "@/theme";

export function useStackOptions(): NativeStackNavigationOptions {
  const { c } = useTheme();
  return {
    headerStyle: { backgroundColor: c.surface },
    headerTintColor: c.green,
    headerTitleStyle: { color: c.text, fontWeight: "800" },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: "minimal",
    contentStyle: { backgroundColor: c.bg },
  };
}
