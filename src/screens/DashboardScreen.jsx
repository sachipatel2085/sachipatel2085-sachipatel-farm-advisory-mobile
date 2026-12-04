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
  Sparkles,
  Calendar,
  Users,
  User,
  ChevronRight,
  Shield,
  ShieldCheck,
} from "lucide-react-native";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { fetchWithCache } from "../utils/offlineCache";
import KisanVanLoader from "../components/KisanVanLoader";

const FEATURE_CATEGORIES = [
  {
    id: "field_ops",
    title: "Field & Crop Operations",
    layout: "hero_plus_pair",
    items: [
      {
        route: "Farms",
        title: "My Farms & Crops",
        desc: "Manage plots, soil types, irrigation methods & full crop lifecycles",
        icon: Leaf,
      },
      {
        route: "Advisory",
        title: "Advisory & Care",
        desc: "Stage-by-stage crop guidance",
        icon: Sparkles,
      },
      {
        route: "Tasks",
        title: "Tasks & Calendar",
        desc: "Irrigation & spray schedules",
        icon: Calendar,
      },
    ],
  },
  {
    id: "market_finance",
    title: "Market & Finance",
    layout: "strip_plus_ticket",
    items: [
      {
        route: "Mandi",
        title: "Mandi Rates",
        desc: "Live market prices, commodity trends & nearby mandi rates",
        icon: TrendingUp,
      },
      {
        route: "Finance",
        title: "Finance & Ledger",
        desc: "Track crop-wise expenses, harvest income, net profit & agro-shop Udhar",
        icon: IndianRupee,
      },
    ],
  },
  {
    id: "community_account",
    title: "Community & Account",
    layout: "grouped_list",
    items: [
      {
        route: "Community",
        title: "Farmer Community",
        desc: "Ask questions & read verified agronomist answers",
        icon: Users,
      },
      {
        route: "Profile",
        title: "Profile & Settings",
        desc: "Account info, language, theme & password",
        icon: User,
      },
    ],
  },
];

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

      {/* Primary CTA: AI Plant Doctor */}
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
        <ChevronRight size={18} color="#d1fae5" />
      </TouchableOpacity>

      {/* Summary Telemetry Grid */}
      {loading ? (
        <KisanVanLoader title="Loading your farm telemetry..." />
      ) : (
        <>
          <View style={styles.grid}>
            <StatCard
              colors={colors}
              icon={<Leaf size={18} color={colors.brandLight} />}
              label={t("dashboard.totalFarms", "Total Farms")}
              value={String(totals.farms ?? 0)}
              sub={`${totals.totalArea ?? 0} ${t("common.acres", "Acres")}`}
              onPress={() => navigation.navigate("Farms")}
            />
            <StatCard
              colors={colors}
              icon={<Sprout size={18} color={colors.brandLight} />}
              label={t("dashboard.activeCrops", "Active Crops")}
              value={String(totals.activeCrops ?? 0)}
              sub={`${totals.crops ?? 0} total`}
              onPress={() => navigation.navigate("Farms")}
            />
            <StatCard
              colors={colors}
              icon={<IndianRupee size={18} color={colors.brandLight} />}
              label={t("dashboard.revenue", "Revenue")}
              value={`₹${Number(totals.totalIncome ?? 0).toLocaleString("en-IN")}`}
              sub={`Exp: ₹${Number(totals.totalExpense ?? 0).toLocaleString("en-IN")}`}
              onPress={() => navigation.navigate("Finance")}
            />
            <StatCard
              colors={colors}
              icon={<TrendingUp size={18} color={colors.brandLight} />}
              label={t("dashboard.growth", "Net Profit")}
              value={`₹${Number(totals.totalProfit ?? 0).toLocaleString("en-IN")}`}
              sub={`${totals.growth ?? 0}% margin`}
              onPress={() => navigation.navigate("Finance")}
            />
          </View>

          {/* Category-wise Feature Showcase */}
          <View style={styles.categoriesWrap}>
            {FEATURE_CATEGORIES.map((cat) => (
              <View key={cat.id} style={styles.categoryBlock}>
                <Text
                  style={[
                    styles.categoryTitle,
                    { color: colors.textPrimary },
                  ]}
                >
                  {cat.title}
                </Text>

                {/* Layout 1: Full-width Hero + Horizontal Pair */}
                {cat.layout === "hero_plus_pair" && (
                  <View style={styles.bentoStack}>
                    {(() => {
                      const hero = cat.items[0];
                      const HeroIcon = hero.icon;
                      return (
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => navigation.navigate(hero.route)}
                          style={[
                            styles.heroCard,
                            {
                              backgroundColor: colors.bgSurface,
                              borderColor: colors.border,
                              borderLeftColor: colors.brandLight,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.heroIconWrap,
                              { backgroundColor: colors.bgSurfaceSubtle },
                            ]}
                          >
                            <HeroIcon size={22} color={colors.brandLight} />
                          </View>
                          <View style={{ flex: 1, gap: 3 }}>
                            <Text
                              style={[
                                styles.heroTitle,
                                { color: colors.textPrimary },
                              ]}
                            >
                              {hero.title}
                            </Text>
                            <Text
                              style={[
                                styles.heroDesc,
                                { color: colors.textSecondary },
                              ]}
                            >
                              {hero.desc}
                            </Text>
                          </View>
                          <ChevronRight size={18} color={colors.textMuted} />
                        </TouchableOpacity>
                      );
                    })()}

                    <View style={styles.pairRow}>
                      {cat.items.slice(1).map((item) => {
                        const Icon = item.icon;
                        return (
                          <TouchableOpacity
                            key={item.route}
                            activeOpacity={0.85}
                            onPress={() => navigation.navigate(item.route)}
                            style={[
                              styles.pairCard,
                              {
                                backgroundColor: colors.bgSurface,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.pairIconBox,
                                { backgroundColor: colors.bgSurfaceSubtle },
                              ]}
                            >
                              <Icon size={18} color={colors.brandLight} />
                            </View>
                            <Text
                              style={[
                                styles.pairTitle,
                                { color: colors.textPrimary },
                              ]}
                              numberOfLines={1}
                            >
                              {item.title}
                            </Text>
                            <Text
                              style={[
                                styles.pairDesc,
                                { color: colors.textSecondary },
                              ]}
                              numberOfLines={2}
                            >
                              {item.desc}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}

                {/* Layout 2: Market Strip + Wide Ledger Ticket */}
                {cat.layout === "strip_plus_ticket" && (
                  <View style={styles.bentoStack}>
                    {(() => {
                      const mandi = cat.items[0];
                      const MandiIcon = mandi.icon;
                      const finance = cat.items[1];
                      const FinanceIcon = finance.icon;
                      return (
                        <>
                          <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => navigation.navigate(mandi.route)}
                            style={[
                              styles.stripCard,
                              {
                                backgroundColor: colors.bgSurface,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.stripIconBox,
                                { backgroundColor: colors.bgSurfaceSubtle },
                              ]}
                            >
                              <MandiIcon size={20} color={colors.brandLight} />
                            </View>
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text
                                style={[
                                  styles.stripTitle,
                                  { color: colors.textPrimary },
                                ]}
                              >
                                {mandi.title}
                              </Text>
                              <Text
                                style={[
                                  styles.stripDesc,
                                  { color: colors.textSecondary },
                                ]}
                              >
                                {mandi.desc}
                              </Text>
                            </View>
                            <ChevronRight size={18} color={colors.textMuted} />
                          </TouchableOpacity>

                          <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => navigation.navigate(finance.route)}
                            style={[
                              styles.ticketCard,
                              {
                                backgroundColor: colors.bgSurface,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.ticketAccentBar,
                                { backgroundColor: colors.brandLight },
                              ]}
                            />
                            <View
                              style={[
                                styles.heroIconWrap,
                                { backgroundColor: colors.bgSurfaceSubtle },
                              ]}
                            >
                              <FinanceIcon size={22} color={colors.brandLight} />
                            </View>
                            <View style={{ flex: 1, gap: 3 }}>
                              <Text
                                style={[
                                  styles.heroTitle,
                                  { color: colors.textPrimary },
                                ]}
                              >
                                {finance.title}
                              </Text>
                              <Text
                                style={[
                                  styles.heroDesc,
                                  { color: colors.textSecondary },
                                ]}
                              >
                                {finance.desc}
                              </Text>
                            </View>
                            <ChevronRight size={18} color={colors.textMuted} />
                          </TouchableOpacity>
                        </>
                      );
                    })()}
                  </View>
                )}

                {/* Layout 3: Grouped Interactive List */}
                {cat.layout === "grouped_list" && (
                  <View
                    style={[
                      styles.groupedCard,
                      {
                        backgroundColor: colors.bgSurface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {cat.items.map((item, idx) => {
                      const Icon = item.icon;
                      return (
                        <TouchableOpacity
                          key={item.route}
                          activeOpacity={0.82}
                          onPress={() => navigation.navigate(item.route)}
                          style={[
                            styles.groupedRow,
                            idx > 0 && {
                              borderTopWidth: 1,
                              borderTopColor: colors.border,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.stripIconBox,
                              { backgroundColor: colors.bgSurfaceSubtle },
                            ]}
                          >
                            <Icon size={19} color={colors.brandLight} />
                          </View>
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text
                              style={[
                                styles.stripTitle,
                                { color: colors.textPrimary },
                              ]}
                            >
                              {item.title}
                            </Text>
                            <Text
                              style={[
                                styles.stripDesc,
                                { color: colors.textSecondary },
                              ]}
                            >
                              {item.desc}
                            </Text>
                          </View>
                          <ChevronRight size={17} color={colors.textMuted} />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            ))}

            {(user?.role === "agronomist" ||
              user?.role === "admin" ||
              user?.role === "moderator") && (
              <View style={styles.categoryBlock}>
                <Text
                  style={[styles.categoryTitle, { color: colors.textPrimary }]}
                >
                  Management Panels
                </Text>
                <View style={styles.bentoStack}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => navigation.navigate("AgronomistPanel")}
                    style={[
                      styles.stripCard,
                      {
                        backgroundColor: colors.bgSurface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.stripIconBox,
                        { backgroundColor: colors.bgSurfaceSubtle },
                      ]}
                    >
                      <ShieldCheck size={20} color={colors.brandLight} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[
                          styles.stripTitle,
                          { color: colors.textPrimary },
                        ]}
                      >
                        Agronomist Panel
                      </Text>
                      <Text
                        style={[
                          styles.stripDesc,
                          { color: colors.textSecondary },
                        ]}
                      >
                        Add &amp; manage crop advisories and general crop tasks
                      </Text>
                    </View>
                    <ChevronRight size={18} color={colors.textMuted} />
                  </TouchableOpacity>

                  {(user?.role === "admin" || user?.role === "moderator") && (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => navigation.navigate("AdminPanel")}
                      style={[
                        styles.ticketCard,
                        {
                          backgroundColor: colors.bgSurface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.ticketAccentBar,
                          { backgroundColor: colors.brandLight },
                        ]}
                      />
                      <View
                        style={[
                          styles.heroIconWrap,
                          { backgroundColor: colors.bgSurfaceSubtle },
                        ]}
                      >
                        <Shield size={22} color={colors.brandLight} />
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text
                          style={[
                            styles.heroTitle,
                            { color: colors.textPrimary },
                          ]}
                        >
                          Admin Control Panel
                        </Text>
                        <Text
                          style={[
                            styles.heroDesc,
                            { color: colors.textSecondary },
                          ]}
                        >
                          Approve agronomists, manage users, advisories &amp; community
                        </Text>
                      </View>
                      <ChevronRight size={18} color={colors.textMuted} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}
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

function StatCard({ colors, icon, label, value, sub, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      disabled={!onPress}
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
    </TouchableOpacity>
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
  categoriesWrap: { gap: 18 },
  categoryBlock: { gap: 10 },
  categoryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  categoryTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  categoryDot: { width: 8, height: 8, borderRadius: 4 },
  categoryTitle: { fontSize: 15, fontWeight: "700" },
  categoryBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  categoryBadgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  bentoStack: { gap: 10 },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: 14,
  },
  heroIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: { fontSize: 15, fontWeight: "700" },
  heroDesc: { fontSize: 12, lineHeight: 17 },
  rowInline: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  miniTag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  miniTagText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.4 },
  pairRow: { flexDirection: "row", gap: 10 },
  pairCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    gap: 6,
  },
  pairTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  pairIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  pairTitle: { fontSize: 14, fontWeight: "700" },
  pairDesc: { fontSize: 11, lineHeight: 15 },
  scanPill: {
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  scanPillText: { color: "#ffffff", fontSize: 10, fontWeight: "800" },
  stripCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
  },
  stripIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  stripTitle: { fontSize: 14, fontWeight: "700" },
  stripDesc: { fontSize: 12, lineHeight: 16 },
  ticketCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    overflow: "hidden",
    position: "relative",
  },
  ticketAccentBar: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
  },
  groupedCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  groupedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
  },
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
