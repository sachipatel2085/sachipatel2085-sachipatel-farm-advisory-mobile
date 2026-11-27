import React from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from "react-native";
import {
  Sparkles,
  Calendar,
  IndianRupee,
  Users,
  Settings,
  ChevronRight,
} from "lucide-react-native";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";

const HUB_ITEMS = [
  {
    route: "Advisory",
    title: "Advisory & Care",
    desc: "Stage-by-stage crop guidance and urgent alerts",
    icon: Sparkles,
    color: "#10b981",
  },
  {
    route: "Tasks",
    title: "Tasks & Calendar",
    desc: "Irrigation, spray schedules & daily reminders",
    icon: Calendar,
    color: "#38bdf8",
  },
  {
    route: "Finance",
    title: "Finance & Ledger",
    desc: "Income, expenses, and agro-shop credit accounts",
    icon: IndianRupee,
    color: "#f59e0b",
  },
  {
    route: "Community",
    title: "Farmer Community",
    desc: "Ask questions and read verified agronomist answers",
    icon: Users,
    color: "#a78bfa",
  },
  {
    route: "Profile",
    title: "Profile & Account Settings",
    desc: "Personal info, language, theme & password",
    icon: Settings,
    color: "#94a3b8",
  },
];

export default function MoreScreen({ navigation }) {
  const { colors } = useTheme();
  const { user } = useAuth();

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bgPrimary }]}
      contentContainerStyle={styles.content}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          Farm Tools &amp; Account
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
          Signed in as {user?.name || "Farmer"}
        </Text>
      </View>

      <View
        style={[
          styles.listCard,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        {HUB_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <TouchableOpacity
              key={item.route}
              onPress={() => navigation.navigate(item.route)}
              style={[
                styles.row,
                idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
              ]}
            >
              <View
                style={[
                  styles.iconBox,
                  { backgroundColor: `${item.color}1F` },
                ]}
              >
                <Icon size={20} color={item.color} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                  {item.title}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  {item.desc}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textMuted} />
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  header: { gap: 4 },
  title: { fontSize: 21, fontWeight: "700" },
  listCard: { borderWidth: 1, borderRadius: 18, overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontSize: 15, fontWeight: "700" },
});
