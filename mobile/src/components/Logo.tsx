import { Image } from "react-native";

export default function Logo({ size = 40 }: { size?: number }) {
  return <Image source={require("../../assets/logo.png")} style={{ width: size, height: size }} resizeMode="contain" accessibilityLabel="SkillLink logo" />;
}
