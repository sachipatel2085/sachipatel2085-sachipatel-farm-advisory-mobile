import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import {
  Leaf,
  Sprout,
  IndianRupee,
  TrendingUp,
  ScanLine,
  AlertTriangle,
  CloudRain,
  ThermometerSnowflake,
  Sun,
  Clock,
} from "lucide-react-native";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { fetchWithCache } from "../utils/offlineCache";
import KisanVanLoader from "../components/KisanVanLoader";

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const { colors } = useTheme();

  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const [dashRes, alertRes] = await Promise.allSettled([
        fetchWithCache("dashboard_stats", async () => (await api.get("/dashboard")).data),
        fetchWithCache("weather_alerts", async () => (await api.get("/weather/alerts")).data),
      ]);
      if (dashRes.status === "fulfilled") {
        setStats(dashRes.value.data);
      }
      if (alertRes.status === "fulfilled") {
        setAlerts(alertRes.value.data?.alerts || []);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const totals = stats?.totals || {};
  const recentActivity = stats?.recentActivity || [];

  const getAlertIcon = (type) => {
    if (type === "frost_risk") return <ThermometerSnowflake size={18} color="#38bdf8" />;
    if (type === "spray_delay_rain") return <CloudRain size={18} color="#f59e0b" />;
    if (type === "heatwave_stress") return <Sun size={18} color="#fb923c" />;
    return <AlertTriangle size={18} color="#f43f5e" />;
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bgPrimary }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#10b981" />
      }
    >
      {/* Greeting Header */}
      <View style={styles.header}>
        <Text style={[styles.greeting, { color: colors.textPrimary }]}>
          Namaste, {user?.name || "Farmer"}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {t("dashboard.subtitle", "Real-time crop telemetry, weather alerts & farm care")}
        </Text>
      </View>

      {/* Primary CTA: AI Crop Doctor */}
      <TouchableOpacity
        style={styles.scanCta}
        onPress={() => navigation.navigate("Scan")}
        activeOpacity={0.88}
      >
        <View style={styles.scanCtaIcon}>
          <ScanLine size={24} color="#ffffff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.scanCtaTitle}>
            {t("dashboard.plantDoctor", "AI Plant Doctor")}
          </Text>
          <Text style={styles.scanCtaDesc}>
            {t("dashboard.scanDescription", "Snap a leaf, stem, or tuber to get instant CIB&RC medicine dosages")}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Summary Telemetry Grid */}
      {loading ? (
        <KisanVanLoader title="Loading your farm telemetry..." />
      ) : (
        <>
          <View style={styles.grid}>
            <StatCard
              colors={colors}
              icon={<Leaf size={18} color="#10b981" />}
              label={t("dashboard.totalFarms", "Total Farms")}
              value={String(totals.farms ?? 0)}
              sub={`${totals.totalArea ?? 0} ${t("common.acres", "Acres")}`}
            />
            <StatCard
              colors={colors}
              icon={<Sprout size={18} color="#38bdf8" />}
              label={t("dashboard.activeCrops", "Active Crops")}
              value={String(totals.activeCrops ?? 0)}
              sub={`${totals.crops ?? 0} total`}
            />
            <StatCard
              colors={colors}
              icon={<IndianRupee size={18} color="#f59e0b" />}
              label={t("dashboard.revenue", "Revenue")}
              value={`₹${Number(totals.totalIncome ?? 0).toLocaleString("en-IN")}`}
              sub={`Exp: ₹${Number(totals.totalExpense ?? 0).toLocaleString("en-IN")}`}
            />
            <StatCard
              colors={colors}
              icon={<TrendingUp size={18} color="#10b981" />}
              label={t("dashboard.growth", "Net Profit")}
              value={`₹${Number(totals.totalProfit ?? 0).toLocaleString("en-IN")}`}
              sub={`${totals.growth ?? 0}% margin`}
            />
          </View>

          {/* Weather Smart Alerts */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              {t("weather.smartAlerts", "Weather-Triggered Smart Alerts")}
            </Text>
            {alerts.length === 0 ? (
              <Text style={{ color: "#10b981", fontSize: 13 }}>
                ✓ {t("weather.noAlerts", "Weather conditions are optimal.")}
              </Text>
            ) : (
              alerts.slice(0, 4).map((alert) => (
                <View
                  key={alert.id}
                  style={[styles.alertRow, { borderColor: colors.border }]}
                >
                  {getAlertIcon(alert.type)}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.alertTitle, { color: colors.textPrimary }]}>
                      {alert.title?.[language] || alert.title?.en || "Weather Alert"}
                    </Text>
                    <Text style={[styles.alertAction, { color: colors.textSecondary }]}>
                      {alert.recommendedAction?.[language] || alert.recommendedAction?.en || ""}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Recent Activity */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              {t("dashboard.recentActivity", "Live Farm Activities")}
            </Text>
            {recentActivity.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                No recent farm logs yet. Add a farm or scan a crop to begin.
              </Text>
            ) : (
              recentActivity.map((act) => (
                <View key={act.id} style={[styles.activityRow, { borderColor: colors.border }]}>
                  <Clock size={14} color={colors.textMuted} style={{ marginTop: 2 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.textPrimary, fontSize: 13 }}>{act.text}</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>
                      {act.time}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

function StatCard({ colors, icon, label, value, sub }) {
  return (
    <View
      style={[
        styles.statCard,
        { backgroundColor: colors.bgSurface, borderColor: colors.border },
      ]}
    >
      <View style={styles.statHeader}>
        {icon}
        <Text style={[styles.statLabel, { color: colors.textSecondary }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={[styles.statValue, { color: colors.textPrimary }]}>{value}</Text>
      <Text style={[styles.statSub, { color: colors.textMuted }]}>{sub}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  header: { gap: 4 },
  greeting: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 13 },
  scanCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#059669",
    borderRadius: 16,
    padding: 16,
  },
  scanCtaIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  scanCtaTitle: { color: "#ffffff", fontSize: 16, fontWeight: "700" },
  scanCtaDesc: { color: "#d1fae5", fontSize: 12, marginTop: 2 },
  loaderWrap: { paddingVertical: 40, alignItems: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statCard: {
    width: "48.4%",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  statHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  statLabel: { fontSize: 12, fontWeight: "600", flex: 1 },
  statValue: { fontSize: 19, fontWeight: "700", marginTop: 4 },
  statSub: { fontSize: 11 },
  sectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  alertRow: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    alignItems: "flex-start",
  },
  alertTitle: { fontSize: 13, fontWeight: "600" },
  alertAction: { fontSize: 12, lineHeight: 17 },
  activityRow: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
});
