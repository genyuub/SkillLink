import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { DarkTheme, DefaultTheme, NavigationContainer, type LinkingOptions } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import * as Linking from "expo-linking";
import type { ComponentProps } from "react";
import { useAuth } from "@/context/AuthContext";
import { useMessagesBadge } from "@/hooks/useMessagesBadge";
import { useTheme } from "@/theme";
import { ErrorState, Loading } from "@/components/ui";
import { useStackOptions } from "./shared";
import type { AppParams, EmployerTabParams, StudentTabParams } from "./types";

import Welcome from "@/screens/auth/Welcome";
import Login from "@/screens/auth/Login";
import ChooseAccountType from "@/screens/auth/ChooseAccountType";
import StudentSignUp from "@/screens/auth/StudentSignUp";
import EmployerSignUp from "@/screens/auth/EmployerSignUp";
import { ForgotPassword, ResetPassword } from "@/screens/auth/PasswordScreens";
import Home from "@/screens/student/Home";
import Jobs from "@/screens/student/Jobs";
import JobDetail from "@/screens/student/JobDetail";
import NearbyJobs from "@/screens/student/NearbyJobs";
import SavedJobs from "@/screens/student/SavedJobs";
import MyApplications from "@/screens/student/MyApplications";
import RoadmapHub from "@/screens/student/RoadmapHub";
import RoadmapDetail from "@/screens/student/RoadmapDetail";
import Certificates from "@/screens/student/Certificates";
import CertDetail from "@/screens/student/CertDetail";
import MyCertifications from "@/screens/student/MyCertifications";
import RoadmapCertificate from "@/screens/student/RoadmapCertificate";
import Study from "@/screens/student/Study";
import RoadmapCertificates from "@/screens/student/RoadmapCertificates";
import AddCertification from "@/screens/student/AddCertification";
import MySkills from "@/screens/student/MySkills";
import MyDocuments from "@/screens/shared/MyDocuments";
import EditProfile from "@/screens/student/EditProfile";
import ProfileVisibility from "@/screens/student/ProfileVisibility";
import StudentProfile from "@/screens/student/StudentProfile";
import { Opportunities, OpportunityDetail } from "@/screens/student/Opportunities";
import Messages from "@/screens/shared/Messages";
import Chat from "@/screens/shared/Chat";
import Settings from "@/screens/shared/Settings";
import GiveFeedback from "@/screens/shared/GiveFeedback";
import Notifications from "@/screens/shared/Notifications";
import Dashboard from "@/screens/employer/Dashboard";
import JobPosts from "@/screens/employer/JobPosts";
import JobForm from "@/screens/employer/JobForm";
import JobManagement from "@/screens/employer/JobManagement";
import Applicants from "@/screens/employer/Applicants";
import ApplicationDetail from "@/screens/employer/ApplicationDetail";
import EmployerProfile from "@/screens/employer/EmployerProfile";
import EditCompanyProfile from "@/screens/employer/EditCompanyProfile";
import Verification from "@/screens/employer/Verification";
import { RecruitmentHub, RecruitmentForm, RecruitmentDetail } from "@/screens/employer/Recruitment";
import Checkout from "@/screens/employer/Checkout";
import { PaymentHistory, PaymentReceipt } from "@/screens/employer/Payments";
import FeaturedUpgrade from "@/screens/employer/FeaturedUpgrade";

const Stack = createNativeStackNavigator<AppParams>();
const StudentTab = createBottomTabNavigator<StudentTabParams>();
const EmployerTab = createBottomTabNavigator<EmployerTabParams>();
type IconName = ComponentProps<typeof Ionicons>["name"];

function useTabOptions() {
  const { c } = useTheme();
  return { headerShown: false, tabBarActiveTintColor: c.green, tabBarInactiveTintColor: c.textFaint, tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border }, tabBarLabelStyle: { fontSize: 11, fontWeight: "700" as const } };
}
const icon = (active: IconName, idle: IconName) => ({ color, size, focused }: { color: string; size: number; focused: boolean }) => <Ionicons name={focused ? active : idle} size={size} color={color} />;

function StudentTabs() {
  const opts = useTabOptions();
  const unread = useMessagesBadge();
  return (
    <StudentTab.Navigator screenOptions={opts}>
      <StudentTab.Screen name="Home" component={Home} options={{ tabBarIcon: icon("home", "home-outline") }} />
      <StudentTab.Screen name="Jobs" component={Jobs} options={{ tabBarIcon: icon("briefcase", "briefcase-outline") }} />
      <StudentTab.Screen name="Roadmap" component={RoadmapHub} options={{ tabBarIcon: icon("school", "school-outline") }} />
      <StudentTab.Screen name="Messages" component={Messages} options={{ tabBarIcon: icon("chatbubbles", "chatbubbles-outline"), tabBarBadge: unread || undefined }} />
      <StudentTab.Screen name="Profile" component={StudentProfile} options={{ tabBarIcon: icon("person", "person-outline") }} />
    </StudentTab.Navigator>
  );
}

function EmployerTabs() {
  const opts = useTabOptions();
  const unread = useMessagesBadge();
  return (
    <EmployerTab.Navigator screenOptions={opts}>
      <EmployerTab.Screen name="Dashboard" component={Dashboard} options={{ title: "Home", tabBarIcon: icon("grid", "grid-outline") }} />
      <EmployerTab.Screen name="JobPosts" component={JobPosts} options={{ title: "Job Posts", tabBarIcon: icon("briefcase", "briefcase-outline") }} />
      <EmployerTab.Screen name="PostJob" component={JobForm} options={{ title: "Post Job", tabBarIcon: icon("add-circle", "add-circle-outline") }} />
      <EmployerTab.Screen name="Messages" component={Messages} options={{ tabBarIcon: icon("chatbubbles", "chatbubbles-outline"), tabBarBadge: unread || undefined }} />
      <EmployerTab.Screen name="Profile" component={EmployerProfile} options={{ tabBarIcon: icon("business", "business-outline") }} />
    </EmployerTab.Navigator>
  );
}

const linking: LinkingOptions<AppParams> = {
  prefixes: [Linking.createURL("/"), "skilllink://"],
  config: { screens: { ResetPassword: "reset-password" } },
};

export default function RootNavigator() {
  const { user, booting, sessionUnverified, retrySession } = useAuth();
  const { c, isDark } = useTheme();
  const stackOpts = useStackOptions();
  const base = isDark ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, primary: c.green, background: c.bg, card: c.surface, text: c.text, border: c.border } };

  if (booting) return <Loading />;
  if (!user && sessionUnverified) return <ErrorState message="We couldn't reach SkillLink to restore your session. Check your connection and try again." onRetry={retrySession} />;

  // Each role gets its own navigator – the two experiences can never be mixed.
  return (
    <NavigationContainer theme={theme} linking={linking}>
      {!user ? (
        <Stack.Navigator screenOptions={stackOpts}>
          <Stack.Screen name="Welcome" component={Welcome} options={{ headerShown: false }} />
          <Stack.Screen name="Login" component={Login} options={{ title: "Sign in" }} />
          <Stack.Screen name="ChooseAccountType" component={ChooseAccountType} options={{ title: "Create account" }} />
          <Stack.Screen name="StudentSignUp" component={StudentSignUp} options={{ headerShown: false }} />
          <Stack.Screen name="EmployerSignUp" component={EmployerSignUp} options={{ title: "Employer sign up" }} />
          <Stack.Screen name="ForgotPassword" component={ForgotPassword} options={{ title: "Forgot password" }} />
          <Stack.Screen name="ResetPassword" component={ResetPassword} options={{ title: "Reset password" }} />
        </Stack.Navigator>
      ) : user.role === "student" ? (
        <Stack.Navigator key="student" screenOptions={stackOpts}>
          <Stack.Screen name="StudentTabs" component={StudentTabs} options={{ headerShown: false }} />
          <Stack.Screen name="JobDetail" component={JobDetail} options={{ title: "Job details" }} />
          <Stack.Screen name="NearbyJobs" component={NearbyJobs} options={{ title: "Jobs near you" }} />
          <Stack.Screen name="SavedJobs" component={SavedJobs} options={{ title: "Saved jobs" }} />
          <Stack.Screen name="MyApplications" component={MyApplications} options={{ title: "My applications" }} />
          <Stack.Screen name="RoadmapDetail" component={RoadmapDetail} options={{ title: "Roadmap" }} />
          <Stack.Screen name="Certificates" component={Certificates} options={{ title: "Certificates & courses" }} />
          <Stack.Screen name="CertDetail" component={CertDetail} options={{ title: "Certificate" }} />
          <Stack.Screen name="Study" component={Study} options={{ title: "Study video" }} />
          <Stack.Screen name="RoadmapCertificate" component={RoadmapCertificate} options={{ title: "Roadmap certificate" }} />
          <Stack.Screen name="RoadmapCertificates" component={RoadmapCertificates} options={{ title: "Roadmap certificates" }} />
          <Stack.Screen name="MyCertifications" component={MyCertifications} options={{ title: "My certifications" }} />
          <Stack.Screen name="AddCertification" component={AddCertification} options={{ title: "Certification" }} />
          <Stack.Screen name="MySkills" component={MySkills} options={{ title: "My skills" }} />
          <Stack.Screen name="MyDocuments" component={MyDocuments} options={{ title: "My documents" }} />
          <Stack.Screen name="EditProfile" component={EditProfile} options={{ title: "Edit profile" }} />
          <Stack.Screen name="ProfileVisibility" component={ProfileVisibility} options={{ title: "Profile visibility" }} />
          <Stack.Screen name="Opportunities" component={Opportunities} options={{ title: "Recruitment opportunities" }} />
          <Stack.Screen name="OpportunityDetail" component={OpportunityDetail} options={{ title: "Opportunity" }} />
          <Stack.Screen name="Chat" component={Chat} options={({ route }) => ({ title: route.params.title })} />
          <Stack.Screen name="Settings" component={Settings} />
          <Stack.Screen name="GiveFeedback" component={GiveFeedback} options={{ title: "Give feedback" }} />
          <Stack.Screen name="Notifications" component={Notifications} options={{ title: "Notifications" }} />
        </Stack.Navigator>
      ) : (
        <Stack.Navigator key="employer" screenOptions={stackOpts}>
          <Stack.Screen name="EmployerTabs" component={EmployerTabs} options={{ headerShown: false }} />
          <Stack.Screen name="JobForm" component={JobForm} options={{ title: "Edit job" }} />
          <Stack.Screen name="JobManagement" component={JobManagement} options={{ title: "Job management" }} />
          <Stack.Screen name="Applicants" component={Applicants} options={{ title: "Applicants" }} />
          <Stack.Screen name="ApplicationDetail" component={ApplicationDetail} options={{ title: "Application" }} />
          <Stack.Screen name="EditCompanyProfile" component={EditCompanyProfile} options={{ title: "Company profile" }} />
          <Stack.Screen name="Verification" component={Verification} options={{ title: "Verification" }} />
          <Stack.Screen name="RecruitmentHub" component={RecruitmentHub} options={{ title: "Recruitment service" }} />
          <Stack.Screen name="RecruitmentForm" component={RecruitmentForm} options={{ title: "New request" }} />
          <Stack.Screen name="RecruitmentDetail" component={RecruitmentDetail} options={{ title: "Request" }} />
          <Stack.Screen name="Checkout" component={Checkout} options={{ title: "Checkout" }} />
          <Stack.Screen name="PaymentHistory" component={PaymentHistory} options={{ title: "Payment history" }} />
          <Stack.Screen name="PaymentReceipt" component={PaymentReceipt} options={{ title: "Receipt" }} />
          <Stack.Screen name="FeaturedUpgrade" component={FeaturedUpgrade} options={{ title: "Feature your job" }} />
          <Stack.Screen name="Chat" component={Chat} options={({ route }) => ({ title: route.params.title })} />
          <Stack.Screen name="Settings" component={Settings} />
          <Stack.Screen name="GiveFeedback" component={GiveFeedback} options={{ title: "Give feedback" }} />
          <Stack.Screen name="Notifications" component={Notifications} options={{ title: "Notifications" }} />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
