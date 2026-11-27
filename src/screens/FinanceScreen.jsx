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
} from "react-native";
import {
  IndianRupee,
  Store,
  Plus,
  X,
  WifiOff,
  ArrowUpRight,
  ArrowDownLeft,
} from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import { fetchWithCache, formatCacheTime } from "../utils/offlineCache";

export default function FinanceScreen() {
  const { colors } = useTheme();

  const [summary, setSummary] = useState({});
  const [shops, setShops] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineInfo, setOfflineInfo] = useState(null);

  const [shopModal, setShopModal] = useState(false);
  const [shopName, setShopName] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [savingShop, setSavingShop] = useState(false);

  const loadFinance = useCallback(async () => {
    try {
      const res = await fetchWithCache("finance_bundle", async () => {
        const [r1, r2, r3] = await Promise.all([
          api.get("/finance/summary"),
          api.get("/finance/transactions"),
          api.get("/finance/shops"),
        ]);
        return {
          summary: r1.data || {},
          transactions: (r2.data || []).slice(0, 10),
          shops: r3.data || [],
        };
      });
      setSummary(res.data?.summary || {});
      setTransactions(res.data?.transactions || []);
      setShops(res.data?.shops || []);
      setOfflineInfo(res.fromCache ? formatCacheTime(res.updatedAt) : null);
    } catch (err) {
      console.warn("Load finance failed:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const handleAddShop = async () => {
    if (shopName.trim().length < 2) {
      Alert.alert("Required", "Enter shop name.");
      return;
    }
    setSavingShop(true);
    try {
      await api.post("/finance/shop", {
        name: shopName.trim(),
        phone: shopPhone.trim(),
      });
      setShopModal(false);
      setShopName("");
      setShopPhone("");
      loadFinance();
    } catch (err) {
      Alert.alert("Error", err.response?.data?.message || "Could not add shop.");
    } finally {
      setSavingShop(false);
    }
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
            loadFinance();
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

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#10b981" />
        </View>
      ) : (
        <>
          {/* Summary */}
          <View style={styles.statsRow}>
            <View
              style={[
                styles.statCard,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>Income</Text>
              <Text style={{ color: "#10b981", fontSize: 17, fontWeight: "800" }}>
                ₹{Number(summary.income || 0).toLocaleString("en-IN")}
              </Text>
            </View>
            <View
              style={[
                styles.statCard,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>Expense</Text>
              <Text style={{ color: "#f43f5e", fontSize: 17, fontWeight: "800" }}>
                ₹{Number(summary.expense || 0).toLocaleString("en-IN")}
              </Text>
            </View>
            <View
              style={[
                styles.statCard,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>Profit</Text>
              <Text style={{ color: "#38bdf8", fontSize: 17, fontWeight: "800" }}>
                ₹{Number(summary.profit || 0).toLocaleString("en-IN")}
              </Text>
            </View>
          </View>

          {/* Agro Shops */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <View style={styles.rowGap}>
                <Store size={16} color="#10b981" />
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  Agro Shops &amp; Credit Ledger
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShopModal(true)} style={styles.miniAdd}>
                <Plus size={14} color="#10b981" />
                <Text style={{ color: "#10b981", fontSize: 12, fontWeight: "700" }}>
                  Add Shop
                </Text>
              </TouchableOpacity>
            </View>

            {shops.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                No agro-input shops added yet.
              </Text>
            ) : (
              shops.map((s) => (
                <View
                  key={s._id}
                  style={[styles.rowItem, { borderColor: colors.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 14 }}>
                      {s.name || s.shopName}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                      Credit: ₹{s.totalCredit || 0} • Paid: ₹{s.totalPaid || 0}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: Number(s.balance || 0) > 0 ? "#f59e0b" : "#10b981",
                      fontWeight: "800",
                      fontSize: 14,
                    }}
                  >
                    ₹{s.balance || 0}
                  </Text>
                </View>
              ))
            )}
          </View>

          {/* Recent Transactions */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowGap}>
              <IndianRupee size={16} color="#10b981" />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Recent Transactions
              </Text>
            </View>

            {transactions.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                No transactions recorded yet.
              </Text>
            ) : (
              transactions.map((tx, idx) => {
                const isIncome = tx.type === "income" || tx.type === "payment";
                return (
                  <View
                    key={tx._id || idx}
                    style={[styles.rowItem, { borderColor: colors.border }]}
                  >
                    {isIncome ? (
                      <ArrowDownLeft size={16} color="#10b981" />
                    ) : (
                      <ArrowUpRight size={16} color="#f43f5e" />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "600" }}>
                        {tx.title || tx.description || tx.category || "Farm Entry"}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                        {tx.date ? new Date(tx.date).toLocaleDateString("en-IN") : ""}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: isIncome ? "#10b981" : "#f43f5e",
                        fontWeight: "700",
                        fontSize: 14,
                      }}
                    >
                      {isIncome ? "+" : "-"}₹{tx.amount || 0}
                    </Text>
                  </View>
                );
              })
            )}
          </View>
        </>
      )}

      {/* ADD SHOP MODAL */}
      <Modal visible={shopModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Add Agro Shop
              </Text>
              <TouchableOpacity onPress={() => setShopModal(false)}>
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
              placeholder="Shop Name (e.g. Patel Agro Center)"
              placeholderTextColor={colors.textMuted}
              value={shopName}
              onChangeText={setShopName}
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
              placeholder="Phone Number (optional)"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              value={shopPhone}
              onChangeText={setShopPhone}
            />

            <TouchableOpacity
              style={[styles.saveBtn, savingShop && { opacity: 0.65 }]}
              onPress={handleAddShop}
              disabled={savingShop}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
                {savingShop ? "Saving..." : "Save Shop"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  center: { paddingVertical: 40, alignItems: "center" },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  sectionCard: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  miniAdd: { flexDirection: "row", alignItems: "center", gap: 4 },
  rowItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderTopWidth: 1,
    paddingTop: 10,
  },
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
