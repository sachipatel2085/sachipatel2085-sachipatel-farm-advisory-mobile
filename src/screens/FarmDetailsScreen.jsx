import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
  useWindowDimensions,
} from "react-native";
import * as Location from "expo-location";
import {
  Wheat,
  MapPin,
  Sprout,
  Calendar,
  TrendingUp,
  Pencil,
  Trash2,
  Plus,
  X,
  SlidersHorizontal,
  WifiOff,
  Crosshair,
} from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import { fetchWithCache, formatCacheTime } from "../utils/offlineCache";
import DatePickerInput, { isValidISODate } from "../components/DatePickerInput";
import { SOIL_TYPES, IRRIGATION_METHODS } from "../constants/farmOptions";

const SEASONS = [
  { value: "kharif", label: "Kharif" },
  { value: "rabi", label: "Rabi" },
  { value: "summer", label: "Summer / Zaid" },
];
const CROP_STATUS_FILTERS = [
  { id: "", label: "All" },
  { id: "active", label: "Active" },
  { id: "harvested", label: "Harvested" },
  { id: "failed", label: "Failed" },
];

export default function FarmDetailsScreen({ route, navigation }) {
  const { id, farmName: initialName } = route.params || {};
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 640;

  const [farm, setFarm] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [crops, setCrops] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineInfo, setOfflineInfo] = useState(null);

  // Crops filters
  const [statusFilter, setStatusFilter] = useState("");
  const [showAddCrop, setShowAddCrop] = useState(false);
  const [savingCrop, setSavingCrop] = useState(false);
  const [cropForm, setCropForm] = useState({
    cropName: "",
    variety: "",
    season: "rabi",
    duration: "110",
    sowingDate: new Date().toISOString().slice(0, 10),
  });

  // History filters
  const [showHistoryFilters, setShowHistoryFilters] = useState(false);
  const [seasonFilter, setSeasonFilter] = useState("");
  const [cropFilter, setCropFilter] = useState("");
  const [sortType, setSortType] = useState("profitDesc");

  // Edit farm modal
  const [showEdit, setShowEdit] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [locating, setLocating] = useState(false);
  const [editForm, setEditForm] = useState({
    farmName: "",
    totalArea: "",
    soilType: "",
    irrigationType: "",
    village: "",
    district: "",
    state: "",
  });

  const loadAll = useCallback(async () => {
    try {
      const res = await fetchWithCache(`farm_details_${id}`, async () => {
        const [fRes, aRes, cRes, hRes] = await Promise.all([
          api.get(`/farms/${id}`),
          api.get(`/farms/${id}/analytics`).catch(() => ({ data: null })),
          api.get(`/crops/farm/${id}`).catch(() => ({ data: [] })),
          api.get(`/farms/${id}/history`).catch(() => ({ data: [] })),
        ]);
        return {
          farm: fRes.data,
          analytics: aRes.data,
          crops: Array.isArray(cRes.data) ? cRes.data : [],
          history: Array.isArray(hRes.data) ? hRes.data : [],
        };
      });

      const payload = res.data || {};
      if (payload.farm) {
        setFarm(payload.farm);
        navigation.setOptions({ title: payload.farm.farmName || initialName || "Farm Details" });
        setEditForm({
          farmName: payload.farm.farmName || "",
          totalArea: String(payload.farm.totalArea || ""),
          soilType: payload.farm.soilType || "",
          irrigationType: payload.farm.irrigationType || "",
          village: payload.farm.location?.village || "",
          district: payload.farm.location?.district || "",
          state: payload.farm.location?.state || "",
        });
      }
      setAnalytics(payload.analytics || null);
      setCrops(payload.crops || []);
      setHistory(payload.history || []);
      setOfflineInfo(res.fromCache ? formatCacheTime(res.updatedAt) : null);
    } catch (err) {
      console.warn("Load farm details failed:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, initialName, navigation]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddCrop = async () => {
    if (cropForm.cropName.trim().length < 2) {
      Alert.alert("Required", "Enter a crop name (e.g. Potato).");
      return;
    }
    if (!isValidISODate(cropForm.sowingDate)) {
      Alert.alert("Invalid Date", "Please select or enter a valid sowing date (YYYY-MM-DD).");
      return;
    }
    setSavingCrop(true);
    try {
      await api.post("/crops", {
        farmId: farm?._id || id,
        cropName: cropForm.cropName.trim(),
        variety: cropForm.variety.trim() || "Standard",
        season: cropForm.season,
        expectedDurationDays: Number(cropForm.duration) || 100,
        sowingDate: cropForm.sowingDate,
      });
      setShowAddCrop(false);
      setCropForm({
        cropName: "",
        variety: "",
        season: "rabi",
        duration: "110",
        sowingDate: new Date().toISOString().slice(0, 10),
      });
      loadAll();
    } catch (err) {
      Alert.alert("Create Failed", err.response?.data?.message || "Could not add crop.");
    } finally {
      setSavingCrop(false);
    }
  };

  const handleDetectGps = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return;
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const places = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      if (places?.[0]) {
        const p = places[0];
        setEditForm((prev) => ({
          ...prev,
          village: p.city || p.subregion || prev.village,
          district: p.district || p.subregion || prev.district,
          state: p.region || prev.state,
        }));
      }
    } finally {
      setLocating(false);
    }
  };

  const handleSaveEdit = async () => {
    if (editForm.farmName.trim().length < 2) {
      Alert.alert("Invalid Name", "Farm name must be at least 2 characters.");
      return;
    }
    const areaNum = Number(editForm.totalArea);
    if (!areaNum || areaNum <= 0) {
      Alert.alert("Invalid Area", "Enter a valid area greater than 0.");
      return;
    }
    setSavingEdit(true);
    try {
      await api.put(`/farms/${id}`, {
        farmName: editForm.farmName.trim(),
        totalArea: areaNum,
        soilType: editForm.soilType.trim(),
        irrigationType: editForm.irrigationType.trim(),
        location: {
          village: editForm.village.trim(),
          district: editForm.district.trim(),
          state: editForm.state.trim(),
        },
      });
      setShowEdit(false);
      loadAll();
    } catch (err) {
      Alert.alert("Update Failed", err.response?.data?.message || "Could not update farm.");
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      "Delete Farm",
      `Are you sure you want to permanently remove "${farm?.farmName || "this farm"}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/farms/${id}`);
              navigation.goBack();
            } catch (err) {
              Alert.alert("Delete Failed", err.response?.data?.message || "Could not delete farm.");
            }
          },
        },
      ]
    );
  };

  const filteredCrops = crops.filter(
    (c) => !statusFilter || (c.status || "").toLowerCase() === statusFilter
  );

  const processedHistory = history
    .filter(
      (h) =>
        (!seasonFilter || h.season === seasonFilter) &&
        (!cropFilter || h.cropName === cropFilter)
    )
    .sort((a, b) => {
      if (sortType === "profitDesc") return (b.profit || 0) - (a.profit || 0);
      if (sortType === "profitAsc") return (a.profit || 0) - (b.profit || 0);
      return 0;
    });

  const statItemWidth = isTablet ? "31.8%" : "48.2%";
  const specItemWidth = isTablet ? "23.5%" : "48.2%";

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bgPrimary }]}>
        <ActivityIndicator size="large" color="#10b981" />
      </View>
    );
  }

  if (!farm) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bgPrimary, padding: 24 }]}>
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "700" }}>
          Farm not found
        </Text>
      </View>
    );
  }

  const avgHealth = Math.max(0, Math.min(100, Number(analytics?.avgHealth ?? 0)));

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bgPrimary }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAll();
          }}
          tintColor="#10b981"
        />
      }
    >
      {offlineInfo && (
        <View style={styles.offlineBanner}>
          <WifiOff size={14} color="#f59e0b" />
          <Text style={styles.offlineText}>Offline Mode • Cached {offlineInfo}</Text>
        </View>
      )}

      {/* HEADER */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.rowGap}>
              <Wheat size={20} color="#10b981" />
              <Text style={[styles.farmTitle, { color: colors.textPrimary }]}>
                {farm.farmName}
              </Text>
            </View>
            {(farm.location?.village || farm.location?.district || farm.location?.state) && (
              <View style={styles.rowGap}>
                <MapPin size={14} color={colors.textMuted} />
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                  {[farm.location?.village, farm.location?.district, farm.location?.state]
                    .filter(Boolean)
                    .join(", ")}
                </Text>
              </View>
            )}
          </View>
          <View style={styles.activeBadge}>
            <Text style={styles.activeBadgeText}>Active</Text>
          </View>
        </View>

        {/* FARM SPECIFICATIONS */}
        <View style={styles.grid}>
          <StatBox
            width={specItemWidth}
            colors={colors}
            title="Total Area"
            value={`${farm.totalArea || "--"} Acres`}
          />
          <StatBox
            width={specItemWidth}
            colors={colors}
            title="Soil Type"
            value={farm.soilType || "Not set"}
          />
          <StatBox
            width={specItemWidth}
            colors={colors}
            title="Irrigation"
            value={farm.irrigationType || "Rainfed"}
          />
          <StatBox width={specItemWidth} colors={colors} title="Status" value="Active" tone="green" />
        </View>
      </View>

      {/* ANALYTICS */}
      {analytics && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Farm Analytics
          </Text>

          <View style={styles.grid}>
            <StatBox
              width={statItemWidth}
              colors={colors}
              title="Total Crops"
              value={String(analytics.totalCrops ?? 0)}
            />
            <StatBox
              width={statItemWidth}
              colors={colors}
              title="Farm Health"
              value={`${avgHealth}%`}
            />
            <StatBox
              width={statItemWidth}
              colors={colors}
              title="Total Yield"
              value={`${analytics.totalYield ?? 0} kg`}
            />
            <StatBox
              width={statItemWidth}
              colors={colors}
              title="Income"
              value={`₹${Number(analytics.totalIncome ?? 0).toLocaleString("en-IN")}`}
              tone="green"
            />
            <StatBox
              width={statItemWidth}
              colors={colors}
              title="Expense"
              value={`₹${Number(analytics.totalExpense ?? 0).toLocaleString("en-IN")}`}
              tone="red"
            />
            <StatBox
              width={statItemWidth}
              colors={colors}
              title="Net Profit"
              value={`₹${Number(analytics.profit ?? 0).toLocaleString("en-IN")}`}
              tone={Number(analytics.profit ?? 0) >= 0 ? "green" : "red"}
            />
          </View>

          <View style={styles.progressWrap}>
            <View style={styles.rowBetween}>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Farm Health Index
              </Text>
              <Text style={{ color: "#10b981", fontWeight: "700", fontSize: 12 }}>
                {avgHealth}%
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${avgHealth}%` }]} />
            </View>
          </View>
        </View>
      )}

      {/* CROPS SECTION */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowBetween}>
          <View style={styles.rowGap}>
            <Sprout size={18} color="#10b981" />
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              My Crops ({filteredCrops.length})
            </Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddCrop(true)}>
            <Plus size={15} color="#fff" />
            <Text style={styles.addBtnText}>Add Crop</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipRow}>
            {CROP_STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.id;
              return (
                <TouchableOpacity
                  key={f.id || "all"}
                  onPress={() => setStatusFilter(f.id)}
                  style={[
                    styles.chip,
                    {
                      borderColor: active ? "#10b981" : colors.border,
                      backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? "#10b981" : colors.textSecondary,
                      fontSize: 12,
                      fontWeight: active ? "700" : "500",
                    }}
                  >
                    {f.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {filteredCrops.length === 0 ? (
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
            No crops found for this farm. Tap &quot;Add Crop&quot; to start tracking.
          </Text>
        ) : (
          filteredCrops.map((crop) => {
            const ageDays = crop.sowingDate
              ? Math.max(0, Math.floor((Date.now() - new Date(crop.sowingDate)) / 86400000))
              : 0;
            const pct = Math.min(100, Math.round((ageDays / (crop.duration || 100)) * 100));
            return (
              <View
                key={crop._id}
                style={[styles.subItem, { borderColor: colors.border }]}
              >
                <View style={styles.rowBetween}>
                  <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "700" }}>
                    {crop.cropName} {crop.variety ? `(${crop.variety})` : ""}
                  </Text>
                  <Text style={{ color: "#10b981", fontSize: 11, fontWeight: "700", textTransform: "uppercase" }}>
                    {crop.status || "active"}
                  </Text>
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  {crop.season || "Season"} • Sown{" "}
                  {crop.sowingDate ? new Date(crop.sowingDate).toLocaleDateString("en-IN") : "--"}
                </Text>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${pct}%` }]} />
                </View>
                <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                  <TouchableOpacity
                    onPress={() =>
                      navigation.navigate("CropDetails", {
                        cropId: crop._id,
                        cropName: crop.cropName,
                      })
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Sprout size={13} color={colors.textPrimary} />
                    <Text style={{ color: colors.textPrimary, fontSize: 11, fontWeight: "700" }}>
                      Crop Details
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      navigation.navigate("Finance", {
                        preselectedCropId: crop._id,
                        preselectedFarmId: farm?._id,
                        openAddModal: true,
                      })
                    }
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: colors.brandLight,
                    }}
                  >
                    <TrendingUp size={13} color={colors.brandLight} />
                    <Text style={{ color: colors.brandLight, fontSize: 11, fontWeight: "700" }}>
                      + Expense / Income
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* FARM HISTORY SECTION */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Farm History ({processedHistory.length})
          </Text>
          <TouchableOpacity
            onPress={() => setShowHistoryFilters((p) => !p)}
            style={[styles.filterBtn, { borderColor: colors.border }]}
          >
            <SlidersHorizontal size={14} color={colors.textSecondary} />
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
              Filters
            </Text>
          </TouchableOpacity>
        </View>

        {showHistoryFilters && (
          <View style={styles.filterPanel}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipRow}>
                {["", ...new Set(history.map((h) => h.season).filter(Boolean))].map((s) => {
                  const active = seasonFilter === s;
                  return (
                    <TouchableOpacity
                      key={s || "all_s"}
                      onPress={() => setSeasonFilter(s)}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? "#10b981" : colors.border,
                          backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? "#10b981" : colors.textSecondary, fontSize: 11 }}>
                        {s || "All Seasons"}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.chipRow}>
              {[
                { id: "profitDesc", label: "Profit: High → Low" },
                { id: "profitAsc", label: "Profit: Low → High" },
              ].map((s) => {
                const active = sortType === s.id;
                return (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => setSortType(s.id)}
                    style={[
                      styles.chip,
                      {
                        borderColor: active ? "#10b981" : colors.border,
                        backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? "#10b981" : colors.textSecondary, fontSize: 11 }}>
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {processedHistory.length === 0 ? (
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
            No seasonal crop history recorded yet.
          </Text>
        ) : (
          processedHistory.map((h) => {
            const profit = Number(h.profit || 0);
            return (
              <View
                key={h.cropId}
                style={[styles.subItem, { borderColor: colors.border }]}
              >
                <View style={styles.rowBetween}>
                  <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 14 }}>
                    {h.cropName} ({h.season})
                  </Text>
                  <View style={styles.rowGap}>
                    <TrendingUp size={13} color={profit >= 0 ? "#10b981" : "#f43f5e"} />
                    <Text
                      style={{
                        color: profit >= 0 ? "#10b981" : "#f43f5e",
                        fontWeight: "700",
                        fontSize: 13,
                      }}
                    >
                      ₹{profit}
                    </Text>
                  </View>
                </View>

                <View style={styles.rowGap}>
                  <Calendar size={12} color={colors.textMuted} />
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                    {h.sowingDate ? new Date(h.sowingDate).toLocaleDateString("en-IN") : "--"}
                  </Text>
                </View>

                <View style={styles.historyMetrics}>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    Yield: {h.production || 0} kg
                  </Text>
                  <Text style={{ color: "#10b981", fontSize: 12 }}>
                    In: ₹{h.income || 0}
                  </Text>
                  <Text style={{ color: "#f43f5e", fontSize: 12 }}>
                    Exp: ₹{h.expense || 0}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* EDIT & DELETE ACTIONS */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: "#2563eb" }]}
          onPress={() => setShowEdit(true)}
        >
          <Pencil size={15} color="#fff" />
          <Text style={styles.actionBtnText}>Edit Farm</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: "#e11d48" }]}
          onPress={confirmDelete}
        >
          <Trash2 size={15} color="#fff" />
          <Text style={styles.actionBtnText}>Delete Farm</Text>
        </TouchableOpacity>
      </View>

      {/* ADD CROP MODAL */}
      <Modal visible={showAddCrop} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Add Crop</Text>
              <TouchableOpacity onPress={() => setShowAddCrop(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary },
              ]}
              placeholder="Crop Name (e.g. Potato, Watermelon)"
              placeholderTextColor={colors.textMuted}
              value={cropForm.cropName}
              onChangeText={(v) => setCropForm((p) => ({ ...p, cropName: v }))}
            />
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary },
              ]}
              placeholder="Variety (e.g. Kufri Pukhraj)"
              placeholderTextColor={colors.textMuted}
              value={cropForm.variety}
              onChangeText={(v) => setCropForm((p) => ({ ...p, variety: v }))}
            />

            <View style={styles.chipRow}>
              {SEASONS.map((s) => {
                const active = cropForm.season === s.value;
                return (
                  <TouchableOpacity
                    key={s.value}
                    onPress={() => setCropForm((p) => ({ ...p, season: s.value }))}
                    style={[
                      styles.chip,
                      {
                        borderColor: active ? "#10b981" : colors.border,
                        backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? "#10b981" : colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.rowGap}>
              <TextInput
                style={[
                  styles.input,
                  { flex: 1, backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary },
                ]}
                placeholder="Duration (days)"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={cropForm.duration}
                onChangeText={(v) => setCropForm((p) => ({ ...p, duration: v }))}
              />
              <DatePickerInput
                containerStyle={{ flex: 1.3 }}
                inputBg={colors.bgSurfaceSubtle}
                value={cropForm.sowingDate}
                onChange={(v) => setCropForm((p) => ({ ...p, sowingDate: v }))}
              />
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, savingCrop && { opacity: 0.65 }]}
              onPress={handleAddCrop}
              disabled={savingCrop}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
                {savingCrop ? "Adding Crop..." : "Save Crop"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* EDIT FARM MODAL */}
      <Modal visible={showEdit} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Edit Farm</Text>
              <TouchableOpacity onPress={() => setShowEdit(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary },
              ]}
              placeholder="Farm Name"
              placeholderTextColor={colors.textMuted}
              value={editForm.farmName}
              onChangeText={(v) => setEditForm((p) => ({ ...p, farmName: v }))}
            />

            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary },
              ]}
              placeholder="Area (Acres)"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              value={editForm.totalArea}
              onChangeText={(v) => setEditForm((p) => ({ ...p, totalArea: v }))}
            />

            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
              Soil Type
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipRow}>
                {SOIL_TYPES.map((soil) => {
                  const active = editForm.soilType === soil;
                  return (
                    <TouchableOpacity
                      key={soil}
                      onPress={() => setEditForm((p) => ({ ...p, soilType: soil }))}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? "#10b981" : colors.border,
                          backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? "#10b981" : colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
                        {soil}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
              Irrigation Method
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipRow}>
                {IRRIGATION_METHODS.map((method) => {
                  const active = editForm.irrigationType === method;
                  return (
                    <TouchableOpacity
                      key={method}
                      onPress={() => setEditForm((p) => ({ ...p, irrigationType: method }))}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? "#10b981" : colors.border,
                          backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? "#10b981" : colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
                        {method}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <TouchableOpacity style={styles.rowGap} onPress={handleDetectGps} disabled={locating}>
              <Crosshair size={15} color="#10b981" />
              <Text style={{ color: "#10b981", fontWeight: "600", fontSize: 13 }}>
                {locating ? "Detecting GPS..." : "Auto-fill Location via GPS"}
              </Text>
            </TouchableOpacity>

            <View style={styles.rowGap}>
              <TextInput
                style={[
                  styles.input,
                  { flex: 1, backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary },
                ]}
                placeholder="Village"
                placeholderTextColor={colors.textMuted}
                value={editForm.village}
                onChangeText={(v) => setEditForm((p) => ({ ...p, village: v }))}
              />
              <TextInput
                style={[
                  styles.input,
                  { flex: 1, backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary },
                ]}
                placeholder="District"
                placeholderTextColor={colors.textMuted}
                value={editForm.district}
                onChangeText={(v) => setEditForm((p) => ({ ...p, district: v }))}
              />
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, savingEdit && { opacity: 0.65 }]}
              onPress={handleSaveEdit}
              disabled={savingEdit}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
                {savingEdit ? "Saving..." : "Save Changes"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function StatBox({ width, colors, title, value, tone }) {
  const valColor =
    tone === "green" ? "#10b981" : tone === "red" ? "#f43f5e" : colors.textPrimary;
  return (
    <View
      style={[
        styles.statBox,
        {
          width,
          backgroundColor: colors.bgSurfaceSubtle,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={{ color: colors.textMuted, fontSize: 11 }} numberOfLines={1}>
        {title}
      </Text>
      <Text style={{ color: valColor, fontSize: 15, fontWeight: "700" }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 36 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "rgba(245,158,11,0.12)",
  },
  offlineText: { color: "#f59e0b", fontSize: 12, fontWeight: "600" },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 8 },
  farmTitle: { fontSize: 20, fontWeight: "700" },
  activeBadge: {
    backgroundColor: "rgba(16,185,129,0.16)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeBadgeText: { color: "#10b981", fontSize: 12, fontWeight: "700" },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statBox: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 3 },
  progressWrap: { gap: 6, marginTop: 2 },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(148,163,184,0.2)",
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: "#10b981", borderRadius: 4 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#059669",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  addBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
  subItem: { borderTopWidth: 1, paddingTop: 12, gap: 6 },
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  filterPanel: { gap: 10 },
  historyMetrics: { flexDirection: "row", justifyContent: "space-between", marginTop: 2 },
  actionRow: { flexDirection: "row", gap: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    paddingVertical: 13,
  },
  actionBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },
  saveBtn: {
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
});
