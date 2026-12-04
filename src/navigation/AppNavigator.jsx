import React, { useState } from "react";
import { View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  LayoutDashboard,
  Users,
  TrendingUp,
  User,
} from "lucide-react-native";

import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import AnimatedSplash from "../components/AnimatedSplash";
import WelcomeScreen from "../screens/WelcomeScreen";
import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";
import DashboardScreen from "../screens/DashboardScreen";
import FarmsScreen from "../screens/FarmsScreen";
import FarmDetailsScreen from "../screens/FarmDetailsScreen";
import CropDetailsScreen from "../screens/CropDetailsScreen";
import AgronomistPanelScreen from "../screens/AgronomistPanelScreen";
import AdminPanelScreen from "../screens/AdminPanelScreen";
import ScannerScreen from "../screens/ScannerScreen";
import MandiScreen from "../screens/MandiScreen";
import AdvisoryScreen from "../screens/AdvisoryScreen";
import TasksScreen from "../screens/TasksScreen";
import FinanceScreen from "../screens/FinanceScreen";
import CommunityScreen from "../screens/CommunityScreen";
import ProfileScreen from "../screens/ProfileScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bgSurface },
        headerTintColor: colors.textPrimary,
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: colors.bgSurface,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: "#8AD83A",
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tab.Screen
        name="Home"
        component={DashboardScreen}
        options={{
          title: "KisanVan",
          tabBarLabel: "Dashboard",
          tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Community"
        component={CommunityScreen}
        options={{
          title: "Farmer Community",
          tabBarLabel: "Community",
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Mandi"
        component={MandiScreen}
        options={{
          title: "Mandi Rates",
          tabBarLabel: "Mandi Rate",
          tabBarIcon: ({ color, size }) => <TrendingUp color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: "Profile & Settings",
          tabBarLabel: "Profile",
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { token, loading } = useAuth();
  const { colors } = useTheme();
  const [splashDone, setSplashDone] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgPrimary }}>
      {!loading && (
        <NavigationContainer>
          {token ? (
            <Stack.Navigator
              screenOptions={{
                headerStyle: { backgroundColor: colors.bgSurface },
                headerTintColor: colors.textPrimary,
                headerShadowVisible: false,
              }}
            >
              <Stack.Screen
                name="MainTabs"
                component={MainTabs}
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="Farms"
                component={FarmsScreen}
                options={{ title: "My Farms" }}
              />
              <Stack.Screen
                name="Scan"
                component={ScannerScreen}
                options={{ title: "AI Plant Doctor" }}
              />
              <Stack.Screen
                name="Advisory"
                component={AdvisoryScreen}
                options={{ title: "Advisory & Care" }}
              />
              <Stack.Screen
                name="Tasks"
                component={TasksScreen}
                options={{ title: "Tasks & Calendar" }}
              />
              <Stack.Screen
                name="Finance"
                component={FinanceScreen}
                options={{ title: "Finance & Ledger" }}
              />
              <Stack.Screen
                name="FarmDetails"
                component={FarmDetailsScreen}
                options={({ route }) => ({
                  title: route.params?.farmName || "Farm Details",
                })}
              />
              <Stack.Screen
                name="CropDetails"
                component={CropDetailsScreen}
                options={({ route }) => ({
                  title: route.params?.cropName || "Crop Details",
                })}
              />
              <Stack.Screen
                name="AgronomistPanel"
                component={AgronomistPanelScreen}
                options={{ title: "Agronomist Panel" }}
              />
              <Stack.Screen
                name="AdminPanel"
                component={AdminPanelScreen}
                options={{ title: "Admin Panel" }}
              />
            </Stack.Navigator>
          ) : (
            <Stack.Navigator
              initialRouteName="Welcome"
              screenOptions={{
                headerStyle: { backgroundColor: colors.bgSurface },
                headerTintColor: colors.textPrimary,
                headerShadowVisible: false,
              }}
            >
              <Stack.Screen
                name="Welcome"
                component={WelcomeScreen}
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="Login"
                component={LoginScreen}
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="Register"
                component={RegisterScreen}
                options={{ title: "Create Account" }}
              />
            </Stack.Navigator>
          )}
        </NavigationContainer>
      )}

      {!splashDone && (
        <AnimatedSplash isReady={!loading} onFinish={() => setSplashDone(true)} />
      )}
    </View>
  );
}
