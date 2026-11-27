import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sprout,
  WifiOff,
} from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import { fetchWithCache, formatCacheTime } from "../utils/offlineCache";

const PRIORITY_FILTERS = [
  { id: "all", label: "All" },
  { id: "high", label: "Urgent" },
  { id: "medium", label: "Action" },
  { id: "low", label: "Good Practice" },
];

export default function AdvisoryScreen() {
  const { colors } = useTheme();

  const [advisoryData, setAdvisoryData] = useState({ stats: {}, crops: [] });
  const [priority, setPriority] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineInfo, setOfflineInfo] = useState(null);

  const loadAdvisories = useCallback(async () => {
    try {
      const res = await fetchWithCache("advisories_all", async () => {
        const r = await api.get("/advisory");
        return r.data || { stats: {}, crops: [] };
      });
      setAdvisoryData(res.data || { stats: {}, crops: [] });
      setOfflineInfo(res.fromCache ? formatCacheTime(res.updatedAt) : null);
    } catch (err) {
      console.warn("Load advisories failed:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAdvisories();
  }, [loadAdvisories]);

  const stats = advisoryData?.stats || {};
  const crops = advisoryData?.crops || [];

  const flattened = [];
  crops.forEach((cropGroup) => {
    const cropTitle = cropGroup.cropName || cropGroup.crop?.cropName || "Crop";
    (cropGroup.advisories || []).forEach((adv, idx) => {
      const prio = (adv.priority || adv.severity || "medium").toLowerCase();
      if (priority === "all" || prio === priority) {
        flattened.push({
          ...adv,
          _key: `${cropGroup.cropId || cropTitle}_${idx}`,
          cropTitle,
          prio,
        });
      }
    });
  });

  const getPrioColor = (prio) => {
    if (prio === "high" || prio === "urgent") return "#f43f5e";
    if (prio === "low") return "#10b981";
    return "#f59e0b";
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bgPrimary }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAdvisories();
          }}
          tintColor="#10b981"
        />
      }
    >
      {offlineInfo && (
        <View style={styles.offlineBanner}>
          <WifiOff size={14} color="#f59e0b" />
          <Text style={styles.offlineText}>
            Offline Mode • Cached {offlineInfo}
          </Text>
        </View>
      )}

      {/* Summary Stats */}
      <View style={styles.statsRow}>
        <View
          style={[
            styles.statBox,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <AlertTriangle size={16} color="#f43f5e" />
          <Text style={[styles.statVal, { color: colors.textPrimary }]}>
            {stats.urgentAlerts ?? 0}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 11 }}>Urgent</Text>
        </View>
        <View
          style={[
            styles.statBox,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <Clock size={16} color="#f59e0b" />
          <Text style={[styles.statVal, { color: colors.textPrimary }]}>
            {stats.pendingActions ?? 0}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 11 }}>Actions</Text>
        </View>
        <View
          style={[
            styles.statBox,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <CheckCircle2 size={16} color="#10b981" />
          <Text style={[styles.statVal, { color: colors.textPrimary }]}>
            {stats.goodPractices ?? 0}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 11 }}>Practices</Text>
        </View>
      </View>

      {/* Filter Chips */}
      <View style={styles.chipRow}>
        {PRIORITY_FILTERS.map((f) => {
          const active = priority === f.id;
          return (
            <TouchableOpacity
              key={f.id}
              onPress={() => setPriority(f.id)}
              style={[
                styles.chip,
                {
                  borderColor: active ? "#10b981" : colors.border,
                  backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurface,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? "#10b981" : colors.textSecondary,
                  fontWeight: active ? "700" : "500",
                  fontSize: 12,
                }}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#10b981" />
        </View>
      ) : flattened.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <Sparkles size={26} color="#10b981" />
          <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 15 }}>
            No Advisories Found
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: "center" }}>
            Register a farm and active crop to receive stage-by-stage care advisories.
          </Text>
        </View>
      ) : (
        flattened.map((adv) => {
          const accent = getPrioColor(adv.prio);
          return (
            <View
              key={adv._key}
              style={[
                styles.advCard,
                {
                  backgroundColor: colors.bgSurface,
                  borderColor: colors.border,
                  borderLeftColor: accent,
                },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={styles.cropTag}>
                  <Sprout size={13} color="#10b981" />
                  <Text style={{ color: "#10b981", fontSize: 11, fontWeight: "700" }}>
                    {adv.cropTitle}
                  </Text>
                </View>
                <Text style={{ color: accent, fontSize: 11, fontWeight: "700", textTransform: "uppercase" }}>
                  {adv.category || adv.prio}
                </Text>
              </View>

              <Text style={[styles.advTitle, { color: colors.textPrimary }]}>
                {adv.title || "Crop Care Recommendation"}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
                {adv.description || adv.message || adv.recommendation}
              </Text>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "rgba(245,158,11,0.12)",
  },
  offlineText: { color: "#f59e0b", fontSize: 12, fontWeight: "600" },
  statsRow: { flexDirection: "row", gap: 10 },
  statBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
    gap: 4,
  },
  statVal: { fontSize: 18, fontWeight: "700" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  center: { paddingVertical: 40, alignItems: "center" },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  advCard: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cropTag: { flexDirection: "row", alignItems: "center", gap: 5 },
  advTitle: { fontSize: 15, fontWeight: "700" },
});
