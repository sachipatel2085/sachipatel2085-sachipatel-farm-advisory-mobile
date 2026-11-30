import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import * as Location from "expo-location";
import { Leaf, MapPin, Plus, X, Crosshair, ChevronRight } from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import { useLanguage } from "../context/LanguageContext";
import { fetchWithCache } from "../utils/offlineCache";
import { SOIL_TYPES, IRRIGATION_METHODS } from "../constants/farmOptions";

export default function FarmsScreen({ navigation }) {
  const { colors } = useTheme();
  const { t } = useLanguage();

  const [farms, setFarms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  const [form, setForm] = useState({
    farmName: "",
    totalArea: "",
    soilType: "Loamy",
    irrigationType: "Drip",
    village: "",
    district: "",
    state: "Gujarat",
  });

  const loadFarms = useCallback(async () => {
    try {
      const res = await fetchWithCache("farms_list", async () => {
        const r = await api.get("/farms");
        return Array.isArray(r.data) ? r.data : [];
      });
      setFarms(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.warn("Load farms failed:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFarms();
  }, [loadFarms]);

  const detectGpsLocation = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Location Permission Needed", "Enable location to auto-fill village/district.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const places = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      if (places?.[0]) {
        const p = places[0];
        setForm((prev) => ({
          ...prev,
          village: p.city || p.subregion || prev.village,
          district: p.district || p.subregion || prev.district,
          state: p.region || prev.state,
        }));
      }
    } catch (err) {
      Alert.alert("GPS Error", "Could not detect current location.");
    } finally {
      setLocating(false);
    }
  };

  const handleCreateFarm = async () => {
    if (form.farmName.trim().length < 2) {
      Alert.alert("Invalid Farm Name", "Farm name must be at least 2 characters.");
      return;
    }
    const areaNum = Number(form.totalArea);
    if (!areaNum || areaNum <= 0) {
      Alert.alert("Invalid Area", "Enter a valid area greater than 0.");
      return;
    }

    setSaving(true);
    try {
      await api.post("/farms", {
        farmName: form.farmName.trim(),
        totalArea: areaNum,
        soilType: form.soilType.trim(),
        irrigationType: form.irrigationType.trim(),
        location: {
          village: form.village.trim(),
          district: form.district.trim(),
          state: form.state.trim(),
        },
      });
      setModalOpen(false);
      setForm({
        farmName: "",
        totalArea: "",
        soilType: "Loamy",
        irrigationType: "Drip",
        village: "",
        district: "",
        state: "Gujarat",
      });
      loadFarms();
    } catch (err) {
      Alert.alert(
        "Create Failed",
        err.response?.data?.message || "Could not create farm."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bgPrimary }]}>
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {t("farms.title", "Farm Management")}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            {farms.length} registered {farms.length === 1 ? "farm" : "farms"}
          </Text>
        </View>

        <TouchableOpacity style={styles.addBtn} onPress={() => setModalOpen(true)}>
          <Plus size={16} color="#ffffff" />
          <Text style={styles.addBtnText}>Add Farm</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#10b981" />
        </View>
      ) : (
        <FlatList
          data={farms}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadFarms();
              }}
              tintColor="#10b981"
            />
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <Leaf size={28} color="#10b981" />
              <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 15 }}>
                No Farms Added Yet
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: "center" }}>
                Tap &quot;Add Farm&quot; to register your plot area, soil type, and district.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() =>
                navigation.navigate("FarmDetails", {
                  id: item._id,
                  farmName: item.farmName,
                })
              }
              style={[
                styles.farmCard,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={styles.rowGap}>
                  <Leaf size={18} color="#10b981" />
                  <Text style={[styles.farmName, { color: colors.textPrimary }]}>
                    {item.farmName}
                  </Text>
                </View>
                <View style={styles.rowGap}>
                  <View style={styles.areaPill}>
                    <Text style={styles.areaPillText}>{item.totalArea} Acres</Text>
                  </View>
                  <ChevronRight size={16} color={colors.textMuted} />
                </View>
              </View>

              {(item.location?.village || item.location?.district || item.location?.state) && (
                <View style={styles.rowGap}>
                  <MapPin size={14} color={colors.textMuted} />
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {[item.location?.village, item.location?.district, item.location?.state]
                      .filter(Boolean)
                      .join(", ")}
                  </Text>
                </View>
              )}

              <View style={styles.metaRow}>
                {item.soilType ? (
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    Soil: {item.soilType}
                  </Text>
                ) : null}
                {item.irrigationType ? (
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    Irrigation: {item.irrigationType}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {/* ADD FARM MODAL */}
      <Modal visible={modalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Register New Farm
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurfaceSubtle,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="Farm Name (e.g. North Potato Plot)"
              placeholderTextColor={colors.textMuted}
              value={form.farmName}
              onChangeText={(v) => setForm((p) => ({ ...p, farmName: v }))}
            />

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurfaceSubtle,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="Total Area in Acres (e.g. 4.5)"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              value={form.totalArea}
              onChangeText={(v) => setForm((p) => ({ ...p, totalArea: v }))}
            />

            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
              Soil Type
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {SOIL_TYPES.map((soil) => {
                const active = form.soilType === soil;
                return (
                  <TouchableOpacity
                    key={soil}
                    onPress={() => setForm((p) => ({ ...p, soilType: soil }))}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: active ? "#10b981" : colors.border,
                      backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                    }}
                  >
                    <Text style={{ color: active ? "#10b981" : colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
                      {soil}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
              Irrigation Method
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {IRRIGATION_METHODS.map((method) => {
                const active = form.irrigationType === method;
                return (
                  <TouchableOpacity
                    key={method}
                    onPress={() => setForm((p) => ({ ...p, irrigationType: method }))}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: active ? "#10b981" : colors.border,
                      backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                    }}
                  >
                    <Text style={{ color: active ? "#10b981" : colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
                      {method}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity style={styles.gpsBtn} onPress={detectGpsLocation} disabled={locating}>
              <Crosshair size={15} color="#10b981" />
              <Text style={{ color: "#10b981", fontWeight: "600", fontSize: 13 }}>
                {locating ? "Detecting GPS Location..." : "Auto-fill Location via GPS"}
              </Text>
            </TouchableOpacity>

            <View style={styles.rowGap}>
              <TextInput
                style={[
                  styles.input,
                  { flex: 1 },
                  {
                    backgroundColor: colors.bgSurfaceSubtle,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="Village"
                placeholderTextColor={colors.textMuted}
                value={form.village}
                onChangeText={(v) => setForm((p) => ({ ...p, village: v }))}
              />
              <TextInput
                style={[
                  styles.input,
                  { flex: 1 },
                  {
                    backgroundColor: colors.bgSurfaceSubtle,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="District"
                placeholderTextColor={colors.textMuted}
                value={form.district}
                onChangeText={(v) => setForm((p) => ({ ...p, district: v }))}
              />
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, saving && { opacity: 0.65 }]}
              onPress={handleCreateFarm}
              disabled={saving}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
                {saving ? "Saving..." : "Save Farm"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  title: { fontSize: 20, fontWeight: "700" },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#059669",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addBtnText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  listContent: { padding: 16, gap: 12, paddingBottom: 32 },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
    gap: 8,
  },
  farmCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 8 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 8 },
  farmName: { fontSize: 16, fontWeight: "700" },
  areaPill: {
    backgroundColor: "rgba(16,185,129,0.14)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  areaPillText: { color: "#10b981", fontWeight: "700", fontSize: 12 },
  metaRow: { flexDirection: "row", gap: 16, marginTop: 2 },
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
  gpsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
  },
  saveBtn: {
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
});
