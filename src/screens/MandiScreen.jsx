import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Search, TrendingUp, MapPin } from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import { useLanguage } from "../context/LanguageContext";
import { fetchWithCache } from "../utils/offlineCache";

export default function MandiScreen() {
  const { colors } = useTheme();
  const { t } = useLanguage();

  const [rates, setRates] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadRates = useCallback(async (query = "") => {
    try {
      const cacheKey = `mandi_rates_${query.trim().toLowerCase() || "all"}`;
      const res = await fetchWithCache(cacheKey, async () => {
        const r = await api.get("/mandi", {
          params: { search: query.trim() || undefined, limit: 30 },
        });
        return r.data?.data?.rates || [];
      });
      setRates(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.warn("Load mandi rates failed:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadRates(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, loadRates]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bgPrimary }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          {t("nav.mandi", "APMC Mandi Rates")}
        </Text>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <Search size={16} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.textPrimary }]}
            placeholder="Search crop, market or district..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#10b981" />
        </View>
      ) : (
        <FlatList
          data={rates}
          keyExtractor={(item, idx) => item._id || String(idx)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadRates(search);
              }}
              tintColor="#10b981"
            />
          }
          ListEmptyComponent={
            <Text style={{ color: colors.textSecondary, textAlign: "center", marginTop: 32 }}>
              No matching mandi rates found.
            </Text>
          }
          renderItem={({ item }) => {
            const change = Number(item.priceChange || 0);
            return (
              <View
                style={[
                  styles.rateCard,
                  { backgroundColor: colors.bgSurface, borderColor: colors.border },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cropTitle, { color: colors.textPrimary }]}>
                      {item.commodity || item.crop}
                    </Text>
                    <View style={styles.locRow}>
                      <MapPin size={12} color={colors.textMuted} />
                      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                        {item.market}, {item.district} ({item.state})
                      </Text>
                    </View>
                  </View>

                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.modalPrice}>₹{item.modalPrice}</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 10 }}>
                      per {item.unit || "Quintal"}
                    </Text>
                  </View>
                </View>

                <View style={[styles.priceStrip, { borderColor: colors.border }]}>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    Min: ₹{item.minPrice}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    Max: ₹{item.maxPrice}
                  </Text>
                  <View style={styles.changeRow}>
                    <TrendingUp
                      size={13}
                      color={change >= 0 ? "#10b981" : "#f43f5e"}
                    />
                    <Text
                      style={{
                        color: change >= 0 ? "#10b981" : "#f43f5e",
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      {change >= 0 ? `+₹${change}` : `-₹${Math.abs(change)}`}
                    </Text>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: 16, paddingBottom: 10, gap: 10 },
  title: { fontSize: 20, fontWeight: "700" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16, paddingTop: 6, gap: 10, paddingBottom: 32 },
  rateCard: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  cropTitle: { fontSize: 16, fontWeight: "700" },
  locRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  modalPrice: { color: "#10b981", fontSize: 18, fontWeight: "800" },
  priceStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    paddingTop: 8,
  },
  changeRow: { flexDirection: "row", alignItems: "center", gap: 4 },
});
