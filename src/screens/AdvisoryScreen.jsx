import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  { id: "urgent", label: "Urgent" },
  { id: "action", label: "Action" },
  { id: "practice", label: "Good Practice" },
];

const normalizePrio = (raw) => {
  const val = (raw || "").toLowerCase();
  if (val === "red" || val === "high" || val === "urgent") return "urgent";
  if (val === "yellow" || val === "medium" || val === "action") return "action";
  return "practice";
};

export default function AdvisoryScreen() {
  const { colors } = useTheme();

  const [advisoryData, setAdvisoryData] = useState({
    stats: {},
    crops: [],
    generalRules: [],
  });
  const [viewMode, setViewMode] = useState("my_crops"); // my_crops | library
  const [priority, setPriority] = useState("all");
  const [selectedCropName, setSelectedCropName] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineInfo, setOfflineInfo] = useState(null);

  const loadAdvisories = useCallback(async () => {
    try {
      const res = await fetchWithCache("advisories_all_v2", async () => {
        const r = await api.get("/advisory");
        return r.data || { stats: {}, crops: [], generalRules: [] };
      });
      const payload = res.data || { stats: {}, crops: [], generalRules: [] };
      setAdvisoryData(payload);
      // Auto-switch to Care Library only if user has no crops at all
      if ((payload.crops || []).length === 0 && (payload.generalRules || []).length > 0) {
        setViewMode("library");
      }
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
  const generalRules = advisoryData?.generalRules || [];

  const myCropItems = useMemo(() => {
    const list = [];
    crops.forEach((cropGroup) => {
      const cropTitle = cropGroup.cropName || cropGroup.crop?.cropName || "Crop";
      (cropGroup.advisories || []).forEach((adv, idx) => {
        const prio = normalizePrio(adv.priority || adv.severity);
        if (priority === "all" || prio === priority) {
          list.push({
            ...adv,
            _key: `${cropGroup.cropId || cropTitle}_${idx}`,
            cropTitle,
            stageLabel: cropGroup.stageLabel || cropGroup.growthStage || "",
            prio,
          });
        }
      });
    });
    return list;
  }, [crops, priority]);

  const cropFilterOptions = useMemo(() => {
    const names = Array.from(
      new Set(generalRules.map((r) => r.cropName).filter(Boolean))
    );
    return ["All", ...names];
  }, [generalRules]);

  const libraryItems = useMemo(() => {
    return generalRules
      .filter((r) => {
        const prio = normalizePrio(r.priority);
        const matchPrio = priority === "all" || prio === priority;
        const matchCrop =
          selectedCropName === "All" || r.cropName === selectedCropName;
        return matchPrio && matchCrop;
      })
      .map((r, idx) => ({
        ...r,
        _key: r._id || `rule_${idx}`,
        cropTitle: r.cropName,
        prio: normalizePrio(r.priority),
      }));
  }, [generalRules, priority, selectedCropName]);

  const getPrioColor = (prio) => {
    if (prio === "urgent") return "#f43f5e";
    if (prio === "practice") return "#10b981";
    return "#f59e0b";
  };

  const displayedItems = viewMode === "my_crops" ? myCropItems : libraryItems;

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

      {/* Mode Switcher */}
      <View
        style={[
          styles.modeTabs,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => setViewMode("my_crops")}
          style={[
            styles.modeTab,
            viewMode === "my_crops" && { backgroundColor: colors.brandLight },
          ]}
        >
          <Text
            style={[
              styles.modeTabText,
              {
                color:
                  viewMode === "my_crops" ? "#13200B" : colors.textSecondary,
              },
            ]}
          >
            My Crop Advisories ({crops.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setViewMode("library")}
          style={[
            styles.modeTab,
            viewMode === "library" && { backgroundColor: colors.brandLight },
          ]}
        >
          <Text
            style={[
              styles.modeTabText,
              {
                color:
                  viewMode === "library" ? "#13200B" : colors.textSecondary,
              },
            ]}
          >
            Crop Care Guide ({generalRules.length})
          </Text>
        </TouchableOpacity>
      </View>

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

      {/* Crop Filter Chips in Library Mode */}
      {viewMode === "library" && cropFilterOptions.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {cropFilterOptions.map((cName) => {
            const active = selectedCropName === cName;
            return (
              <TouchableOpacity
                key={cName}
                onPress={() => setSelectedCropName(cName)}
                style={[
                  styles.chip,
                  {
                    borderColor: active ? "#10b981" : colors.border,
                    backgroundColor: active
                      ? "rgba(16,185,129,0.16)"
                      : colors.bgSurface,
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
                  {cName}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Priority Filter Chips */}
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
      ) : viewMode === "my_crops" ? (
        crops.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <Sparkles size={26} color="#10b981" />
            <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 15 }}>
              No Active Crops Found
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: "center" }}>
              Add an active crop on your farm for personalized alerts, or switch to Crop Care Guide above.
            </Text>
          </View>
        ) : (
          crops.map((cropGroup, cIdx) => {
            const cropTitle = cropGroup.cropName || cropGroup.crop?.cropName || "Crop";
            const filteredAdvs = (cropGroup.advisories || []).filter((adv) => {
              const prio = normalizePrio(adv.priority || adv.severity);
              return priority === "all" || prio === priority;
            });

            return (
              <View
                key={cropGroup.cropId || `crop_${cIdx}`}
                style={[
                  styles.cropGroupCard,
                  { backgroundColor: colors.bgSurface, borderColor: colors.border },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.cropTag}>
                    <Sprout size={15} color="#10b981" />
                    <Text style={[styles.advTitle, { color: colors.textPrimary }]}>
                      {cropTitle}
                    </Text>
                  </View>
                  <Text style={{ color: "#10b981", fontSize: 11, fontWeight: "700" }}>
                    Day {cropGroup.cropAgeDays ?? 0} / {cropGroup.expectedDurationDays ?? 120}
                  </Text>
                </View>

                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  {cropGroup.farmName || "Farm"} • {cropGroup.growthStageLabel || cropGroup.growthStage || "Active"}
                </Text>

                {filteredAdvs.length === 0 ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 18 }}>
                    {cropGroup.statusMessage ||
                      "No specific advisories match this filter for the current growth stage."}
                  </Text>
                ) : (
                  filteredAdvs.map((adv, idx) => {
                    const prio = normalizePrio(adv.priority || adv.severity);
                    const accent = getPrioColor(prio);
                    return (
                      <View
                        key={`${cropGroup.cropId || cropTitle}_${idx}`}
                        style={[
                          styles.advCard,
                          {
                            backgroundColor: colors.bgPrimary,
                            borderColor: colors.border,
                            borderLeftColor: accent,
                          },
                        ]}
                      >
                        <View style={styles.rowBetween}>
                          <Text style={[styles.advTitle, { color: colors.textPrimary }]}>
                            {adv.title || "Crop Care Recommendation"}
                          </Text>
                          <Text style={{ color: accent, fontSize: 11, fontWeight: "700", textTransform: "uppercase" }}>
                            {adv.category || prio}
                          </Text>
                        </View>
                        <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
                          {adv.description || adv.message || adv.recommendation}
                        </Text>
                      </View>
                    );
                  })
                )}
              </View>
            );
          })
        )
      ) : libraryItems.length === 0 ? (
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
            No advisory rules match this filter.
          </Text>
        </View>
      ) : (
        libraryItems.map((adv) => {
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
                    {adv.minDay !== undefined && adv.maxDay !== undefined
                      ? ` • Day ${adv.minDay}–${adv.maxDay}`
                      : ""}
                  </Text>
                </View>
                <Text style={{ color: accent, fontSize: 11, fontWeight: "700", textTransform: "uppercase" }}>
                  {adv.category || adv.prio}
                </Text>
              </View>

              <Text style={[styles.advTitle, { color: colors.textPrimary }]}>
                {adv.title || `${adv.cropTitle} Care Recommendation`}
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
  modeTabs: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: "center",
  },
  modeTabText: { fontSize: 12, fontWeight: "700" },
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
  cropGroupCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 10,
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
