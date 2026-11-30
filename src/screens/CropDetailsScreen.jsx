import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Sprout,
  Calendar,
  TrendingUp,
  TrendingDown,
  Plus,
  Pencil,
  Trash2,
  X,
  WifiOff,
  Wheat,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import { fetchWithCache, formatCacheTime } from "../utils/offlineCache";
import DatePickerInput, { isValidISODate } from "../components/DatePickerInput";

const EXPENSE_CATEGORIES = [
  "Seeds",
  "Fertilizer",
  "Pesticide",
  "Labor",
  "Irrigation",
  "Equipment",
  "Transport",
  "Other",
];

const INCOME_CATEGORIES = ["Crop Sale", "harvest", "By-product", "Subsidy", "Other"];

const STATUS_COLORS = {
  active: "#4ade80",
  harvested: "#60a5fa",
  failed: "#f87171",
};

const formatINR = (val) => {
  const num = Number(val || 0);
  return `₹${Math.abs(num).toLocaleString("en-IN")}`;
};

const getTodayISO = () => new Date().toISOString().split("T")[0];

export default function CropDetailsScreen({ route, navigation }) {
  const { cropId } = route.params;
  const { colors } = useTheme();

  const [crop, setCrop] = useState(null);
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [cacheUpdatedAt, setCacheUpdatedAt] = useState(null);

  const [txFilter, setTxFilter] = useState("all"); // all | expense | income

  // Add / Edit Transaction Modal
  const [txModalVisible, setTxModalVisible] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [txType, setTxType] = useState("expense");
  const [txTitle, setTxTitle] = useState("");
  const [txCategory, setTxCategory] = useState("Seeds");
  const [txQty, setTxQty] = useState("");
  const [txPrice, setTxPrice] = useState("");
  const [txAmount, setTxAmount] = useState("");
  const [txDate, setTxDate] = useState(getTodayISO());
  const [txShopId, setTxShopId] = useState("");
  const [txNote, setTxNote] = useState("");
  const [savingTx, setSavingTx] = useState(false);

  // Harvest Batch Modal
  const [harvestModalVisible, setHarvestModalVisible] = useState(false);
  const [harvestQty, setHarvestQty] = useState("");
  const [harvestPrice, setHarvestPrice] = useState("");
  const [harvestNote, setHarvestNote] = useState("");
  const [savingHarvest, setSavingHarvest] = useState(false);

  // Edit Crop Modal
  const [editCropVisible, setEditCropVisible] = useState(false);
  const [editCropName, setEditCropName] = useState("");
  const [editVariety, setEditVariety] = useState("");
  const [editSeason, setEditSeason] = useState("");
  const [editDuration, setEditDuration] = useState("");
  const [savingCrop, setSavingCrop] = useState(false);

  const loadCrop = useCallback(async () => {
    try {
      const [cropRes, shopsRes] = await Promise.all([
        fetchWithCache(`crop_detail_${cropId}`, async () => {
          const res = await api.get(`/crops/${cropId}`);
          return res.data;
        }),
        fetchWithCache("finance_shops", async () => {
          const res = await api.get("/finance/shops");
          return res.data || [];
        }),
      ]);

      setCrop(cropRes.data);
      setShops(Array.isArray(shopsRes.data) ? shopsRes.data : []);
      setFromCache(cropRes.fromCache);
      setCacheUpdatedAt(cropRes.updatedAt);

      if (cropRes.data?.cropName) {
        navigation.setOptions({ title: cropRes.data.cropName });
      }
    } catch (err) {
      Alert.alert(
        "Error",
        err?.response?.data?.message || "Failed to load crop details."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [cropId, navigation]);

  useEffect(() => {
    loadCrop();
  }, [loadCrop]);

  const onRefresh = () => {
    setRefreshing(true);
    loadCrop();
  };

  const summary = useMemo(() => {
    const txns = crop?.transactions || [];
    let totalIncome = 0;
    let totalExpense = 0;
    for (const t of txns) {
      const amt = Number(t.amount || 0);
      if (t.type === "income") totalIncome += amt;
      else totalExpense += amt;
    }
    return {
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
      count: txns.length,
    };
  }, [crop]);

  const filteredTransactions = useMemo(() => {
    const txns = [...(crop?.transactions || [])].sort(
      (a, b) => new Date(b.date || 0) - new Date(a.date || 0)
    );
    if (txFilter === "all") return txns;
    return txns.filter((t) => t.type === txFilter);
  }, [crop, txFilter]);

  const openAddTxModal = (type = "expense") => {
    setEditingTx(null);
    setTxType(type);
    setTxTitle("");
    setTxCategory(
      type === "expense" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]
    );
    setTxQty("");
    setTxPrice("");
    setTxAmount("");
    setTxDate(getTodayISO());
    setTxShopId("");
    setTxNote("");
    setTxModalVisible(true);
  };

  const openEditTxModal = (txn) => {
    setEditingTx(txn);
    setTxType(txn.type || "expense");
    setTxTitle(txn.title || "");
    setTxCategory(
      txn.category ||
        (txn.type === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0])
    );
    setTxQty(txn.quantity !== undefined && txn.quantity !== null ? String(txn.quantity) : "");
    setTxPrice(txn.price !== undefined && txn.price !== null ? String(txn.price) : "");
    setTxAmount(txn.amount !== undefined && txn.amount !== null ? String(txn.amount) : "");
    setTxDate(
      txn.date ? new Date(txn.date).toISOString().split("T")[0] : getTodayISO()
    );
    setTxShopId(txn.shop ? String(txn.shop) : "");
    setTxNote(txn.note || "");
    setTxModalVisible(true);
  };

  const handleQtyOrPriceChange = (nextQty, nextPrice) => {
    setTxQty(nextQty);
    setTxPrice(nextPrice);
    const q = parseFloat(nextQty);
    const p = parseFloat(nextPrice);
    if (!Number.isNaN(q) && !Number.isNaN(p) && q > 0 && p >= 0) {
      setTxAmount(String(Math.round(q * p * 100) / 100));
    }
  };

  const handleSaveTx = async () => {
    if (!txTitle.trim()) {
      Alert.alert("Missing Title", "Please enter a title for this entry.");
      return;
    }
    const parsedAmount = parseFloat(txAmount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert("Invalid Amount", "Please enter an amount greater than 0.");
      return;
    }
    if (!isValidISODate(txDate)) {
      Alert.alert("Invalid Date", "Please select or enter a valid date (YYYY-MM-DD).");
      return;
    }

    setSavingTx(true);
    try {
      const payload = {
        title: txTitle.trim(),
        type: txType,
        amount: parsedAmount,
        category: txCategory,
        date: txDate || getTodayISO(),
        note: txNote.trim(),
      };
      if (txQty !== "" && !Number.isNaN(parseFloat(txQty))) {
        payload.quantity = parseFloat(txQty);
      }
      if (txPrice !== "" && !Number.isNaN(parseFloat(txPrice))) {
        payload.price = parseFloat(txPrice);
      }
      if (txType === "expense") {
        payload.shop = txShopId || "";
      }

      if (editingTx?._id) {
        await api.put(`/crops/${cropId}/transaction/${editingTx._id}`, payload);
      } else {
        await api.post(`/crops/${cropId}/transaction`, payload);
      }

      setTxModalVisible(false);
      await loadCrop();
    } catch (err) {
      Alert.alert(
        "Error",
        err?.response?.data?.message || "Failed to save transaction."
      );
    } finally {
      setSavingTx(false);
    }
  };

  const handleDeleteTx = (txn) => {
    Alert.alert(
      "Delete Entry",
      `Delete "${txn.title}" (${formatINR(txn.amount)})?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/crops/${cropId}/transaction/${txn._id}`);
              await loadCrop();
            } catch (err) {
              Alert.alert(
                "Error",
                err?.response?.data?.message || "Failed to delete entry."
              );
            }
          },
        },
      ]
    );
  };

  const handleSaveHarvest = async () => {
    const qty = parseFloat(harvestQty);
    const price = parseFloat(harvestPrice);
    if (Number.isNaN(qty) || qty <= 0 || Number.isNaN(price) || price <= 0) {
      Alert.alert("Invalid Input", "Enter valid quantity (kg) and rate (₹/kg).");
      return;
    }
    setSavingHarvest(true);
    try {
      await api.post(`/crops/${cropId}/harvest-batch`, {
        quantity: qty,
        price,
        note: harvestNote.trim(),
      });
      setHarvestModalVisible(false);
      setHarvestQty("");
      setHarvestPrice("");
      setHarvestNote("");
      await loadCrop();
    } catch (err) {
      Alert.alert(
        "Error",
        err?.response?.data?.message || "Failed to record harvest."
      );
    } finally {
      setSavingHarvest(false);
    }
  };

  const openEditCropModal = () => {
    if (!crop) return;
    setEditCropName(crop.cropName || "");
    setEditVariety(crop.variety || "");
    setEditSeason(crop.season || "");
    setEditDuration(String(crop.expectedDurationDays || 120));
    setEditCropVisible(true);
  };

  const handleSaveCropEdit = async () => {
    if (!editCropName.trim()) {
      Alert.alert("Missing Name", "Crop name is required.");
      return;
    }
    setSavingCrop(true);
    try {
      const normalizedSeason =
        editSeason.trim().toLowerCase() === "zaid"
          ? "summer"
          : editSeason.trim().toLowerCase();
      await api.put(`/crops/${cropId}`, {
        cropName: editCropName.trim(),
        variety: editVariety.trim(),
        season: normalizedSeason || crop.season,
        expectedDurationDays: Number(editDuration) || 120,
      });
      setEditCropVisible(false);
      await loadCrop();
    } catch (err) {
      Alert.alert(
        "Error",
        err?.response?.data?.message || "Failed to update crop."
      );
    } finally {
      setSavingCrop(false);
    }
  };

  const handleMarkFailed = () => {
    Alert.alert(
      "Mark Crop as Failed",
      "Are you sure you want to mark this crop as failed?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Mark Failed",
          style: "destructive",
          onPress: async () => {
            try {
              await api.put(`/crops/${cropId}/fail`);
              await loadCrop();
            } catch (err) {
              Alert.alert(
                "Error",
                err?.response?.data?.message || "Failed to update crop status."
              );
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View
        style={[styles.centerBox, { backgroundColor: colors.bgPrimary }]}
      >
        <ActivityIndicator size="large" color={colors.brandLight} />
      </View>
    );
  }

  if (!crop) {
    return (
      <View
        style={[styles.centerBox, { backgroundColor: colors.bgPrimary }]}
      >
        <Text style={{ color: colors.textSecondary }}>Crop not found.</Text>
      </View>
    );
  }

  const duration = crop.expectedDurationDays || 120;
  const ageDays = Math.max(0, crop.cropAgeDays || 0);
  const progressPct = Math.min(100, Math.round((ageDays / duration) * 100));
  const statusColor = STATUS_COLORS[crop.status] || "#4ade80";

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bgPrimary }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.brandLight}
        />
      }
    >
      {fromCache && (
        <View style={styles.cacheBanner}>
          <WifiOff size={14} color="#fbbf24" />
          <Text style={styles.cacheText}>
            Offline cached view{" "}
            {cacheUpdatedAt ? `(${formatCacheTime(cacheUpdatedAt)})` : ""}
          </Text>
        </View>
      )}

      {/* Crop Overview Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <View style={styles.titleRow}>
              <Sprout size={20} color={colors.brandLight} />
              <Text style={[styles.cropTitle, { color: colors.textPrimary }]}>
                {crop.cropName}
                {crop.variety ? ` (${crop.variety})` : ""}
              </Text>
            </View>
            <Text style={[styles.cropSub, { color: colors.textSecondary }]}>
              {crop.farmName || crop.farm?.farmName || "Farm"} •{" "}
              {crop.season || "Season"}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={openEditCropModal}
              style={[
                styles.smallIconBtn,
                { backgroundColor: colors.bgSurfaceSubtle },
              ]}
            >
              <Pencil size={15} color={colors.brandLight} />
            </TouchableOpacity>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: `${statusColor}22`, borderColor: statusColor },
              ]}
            >
              <Text style={[styles.statusText, { color: statusColor }]}>
                {crop.status || "active"}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaItem}>
            <Calendar size={14} color={colors.textSecondary} />
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              Sown:{" "}
              {crop.sowingDate
                ? new Date(crop.sowingDate).toLocaleDateString("en-IN")
                : "--"}
            </Text>
          </View>
          <View style={styles.metaItem}>
            <Wheat size={14} color={colors.textSecondary} />
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              Stage: {(crop.growthStage || "early").toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.progressHeader}>
          <Text style={[styles.metaText, { color: colors.textSecondary }]}>
            Age: {ageDays} / {duration} days ({progressPct}%)
          </Text>
          {crop.actualYield > 0 && (
            <Text style={[styles.metaText, { color: colors.brandLight }]}>
              Yield: {crop.actualYield} kg
            </Text>
          )}
        </View>
        <View
          style={[
            styles.progressTrack,
            { backgroundColor: colors.bgSurfaceSubtle },
          ]}
        >
          <View
            style={[
              styles.progressFill,
              { width: `${progressPct}%`, backgroundColor: colors.brandLight },
            ]}
          />
        </View>
      </View>

      {/* Financial Summary */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowBetween}>
          <View>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              CROP NET PROFIT / LOSS
            </Text>
            <Text
              style={[
                styles.netValue,
                {
                  color: summary.netProfit >= 0 ? "#4ade80" : "#f87171",
                },
              ]}
            >
              {summary.netProfit >= 0 ? "+" : "-"}
              {formatINR(summary.netProfit)}
            </Text>
          </View>
          <Text style={[styles.metaText, { color: colors.textSecondary }]}>
            {summary.count} entries
          </Text>
        </View>

        <View style={styles.splitRow}>
          <View
            style={[
              styles.splitBox,
              {
                backgroundColor: colors.bgSurfaceSubtle,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.splitHead}>
              <TrendingUp size={14} color="#4ade80" />
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                Income
              </Text>
            </View>
            <Text style={[styles.splitVal, { color: "#4ade80" }]}>
              +{formatINR(summary.totalIncome)}
            </Text>
          </View>

          <View
            style={[
              styles.splitBox,
              {
                backgroundColor: colors.bgSurfaceSubtle,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.splitHead}>
              <TrendingDown size={14} color="#f87171" />
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                Expenses
              </Text>
            </View>
            <Text style={[styles.splitVal, { color: "#f87171" }]}>
              -{formatINR(summary.totalExpense)}
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            onPress={() => openAddTxModal("expense")}
            style={[
              styles.actionBtn,
              { backgroundColor: "rgba(239, 68, 68, 0.16)", borderColor: "#ef4444" },
            ]}
          >
            <Plus size={15} color="#f87171" />
            <Text style={[styles.actionBtnText, { color: "#f87171" }]}>
              Expense
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => openAddTxModal("income")}
            style={[
              styles.actionBtn,
              { backgroundColor: "rgba(34, 197, 94, 0.16)", borderColor: "#22c55e" },
            ]}
          >
            <Plus size={15} color="#4ade80" />
            <Text style={[styles.actionBtnText, { color: "#4ade80" }]}>
              Income
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setHarvestModalVisible(true)}
            style={[
              styles.actionBtn,
              {
                backgroundColor: colors.bgSurfaceSubtle,
                borderColor: colors.brandLight,
              },
            ]}
          >
            <Wheat size={15} color={colors.brandLight} />
            <Text style={[styles.actionBtnText, { color: colors.brandLight }]}>
              Harvest
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Transactions Section */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Expenses & Income
          </Text>
          <View style={styles.filterPills}>
            {["all", "expense", "income"].map((f) => {
              const active = txFilter === f;
              return (
                <TouchableOpacity
                  key={f}
                  onPress={() => setTxFilter(f)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active
                        ? colors.brandLight
                        : colors.bgSurfaceSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? "#101A0B" : colors.textSecondary,
                      fontSize: 11,
                      fontWeight: "700",
                      textTransform: "capitalize",
                    }}
                  >
                    {f}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {filteredTransactions.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No {txFilter === "all" ? "" : txFilter} transactions recorded yet.
          </Text>
        ) : (
          filteredTransactions.map((txn) => {
            const isIncome = txn.type === "income";
            return (
              <View
                key={txn._id}
                style={[styles.txItem, { borderColor: colors.border }]}
              >
                <View
                  style={[
                    styles.txIcon,
                    {
                      backgroundColor: isIncome
                        ? "rgba(74, 222, 128, 0.14)"
                        : "rgba(248, 113, 113, 0.14)",
                    },
                  ]}
                >
                  {isIncome ? (
                    <ArrowDownLeft size={16} color="#4ade80" />
                  ) : (
                    <ArrowUpRight size={16} color="#f87171" />
                  )}
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.txTitle, { color: colors.textPrimary }]}>
                    {txn.title}
                  </Text>
                  <Text style={[styles.txMeta, { color: colors.textSecondary }]}>
                    {txn.category || "General"} •{" "}
                    {txn.date
                      ? new Date(txn.date).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "--"}
                    {txn.quantity && txn.price
                      ? ` • ${txn.quantity} × ₹${txn.price}`
                      : ""}
                  </Text>
                  {txn.note ? (
                    <Text
                      style={[styles.txNote, { color: colors.textSecondary }]}
                    >
                      {txn.note}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.txRight}>
                  <Text
                    style={[
                      styles.txAmount,
                      { color: isIncome ? "#4ade80" : "#f87171" },
                    ]}
                  >
                    {isIncome ? "+" : "-"}
                    {formatINR(txn.amount)}
                  </Text>
                  <View style={styles.txBtns}>
                    <TouchableOpacity
                      onPress={() => openEditTxModal(txn)}
                      style={[
                        styles.txActionIcon,
                        { backgroundColor: colors.bgSurfaceSubtle },
                      ]}
                    >
                      <Pencil size={13} color={colors.brandLight} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDeleteTx(txn)}
                      style={[
                        styles.txActionIcon,
                        { backgroundColor: "rgba(239, 68, 68, 0.14)" },
                      ]}
                    >
                      <Trash2 size={13} color="#f87171" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Mark Failed Option for Active Crop */}
      {crop.status === "active" && (
        <TouchableOpacity
          onPress={handleMarkFailed}
          style={[styles.failBtn, { borderColor: "#ef4444" }]}
        >
          <AlertTriangle size={15} color="#f87171" />
          <Text style={styles.failBtnText}>Mark Crop as Failed</Text>
        </TouchableOpacity>
      )}

      {/* ADD / EDIT TRANSACTION MODAL */}
      <Modal
        visible={txModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTxModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.bgPrimary, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                {editingTx ? "Edit Entry" : "Add Entry"}
              </Text>
              <TouchableOpacity onPress={() => setTxModalVisible(false)}>
                <X size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Type toggle (locked when editing to preserve yield/credit integrity) */}
              <View
                style={[
                  styles.typeToggle,
                  {
                    backgroundColor: colors.bgSurface,
                    borderColor: colors.border,
                    opacity: editingTx ? 0.7 : 1,
                  },
                ]}
              >
                <TouchableOpacity
                  disabled={!!editingTx}
                  onPress={() => {
                    setTxType("expense");
                    setTxCategory(EXPENSE_CATEGORIES[0]);
                  }}
                  style={[
                    styles.typeOption,
                    txType === "expense" && { backgroundColor: "#ef4444" },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        txType === "expense" ? "#ffffff" : colors.textSecondary,
                      fontWeight: "700",
                      fontSize: 13,
                    }}
                  >
                    Expense
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={!!editingTx}
                  onPress={() => {
                    setTxType("income");
                    setTxCategory(INCOME_CATEGORIES[0]);
                    setTxShopId("");
                  }}
                  style={[
                    styles.typeOption,
                    txType === "income" && { backgroundColor: "#22c55e" },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        txType === "income" ? "#ffffff" : colors.textSecondary,
                      fontWeight: "700",
                      fontSize: 13,
                    }}
                  >
                    Income
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Title *
              </Text>
              <TextInput
                value={txTitle}
                onChangeText={setTxTitle}
                placeholder="e.g. Urea Bag, Wheat Sale"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgSurface,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Category
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.modalChips}
              >
                {(txType === "expense"
                  ? EXPENSE_CATEGORIES
                  : INCOME_CATEGORIES
                ).map((cat) => {
                  const selected = txCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setTxCategory(cat)}
                      style={[
                        styles.modalChip,
                        {
                          backgroundColor: selected
                            ? colors.bgSurfaceSubtle
                            : colors.bgSurface,
                          borderColor: selected
                            ? colors.brandLight
                            : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: selected
                            ? colors.brandLight
                            : colors.textSecondary,
                          fontSize: 12,
                          fontWeight: "600",
                        }}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.rowInputs}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.fieldLabel, { color: colors.textSecondary }]}
                  >
                    Qty (optional)
                  </Text>
                  <TextInput
                    value={txQty}
                    onChangeText={(val) => handleQtyOrPriceChange(val, txPrice)}
                    keyboardType="numeric"
                    placeholder="e.g. 5"
                    placeholderTextColor={colors.textSecondary}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.bgSurface,
                        borderColor: colors.border,
                        color: colors.textPrimary,
                      },
                    ]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.fieldLabel, { color: colors.textSecondary }]}
                  >
                    Rate ₹ (optional)
                  </Text>
                  <TextInput
                    value={txPrice}
                    onChangeText={(val) => handleQtyOrPriceChange(txQty, val)}
                    keyboardType="numeric"
                    placeholder="e.g. 300"
                    placeholderTextColor={colors.textSecondary}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.bgSurface,
                        borderColor: colors.border,
                        color: colors.textPrimary,
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.rowInputs}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.fieldLabel, { color: colors.textSecondary }]}
                  >
                    Total Amount (₹) *
                  </Text>
                  <TextInput
                    value={txAmount}
                    onChangeText={setTxAmount}
                    keyboardType="numeric"
                    placeholder="e.g. 1500"
                    placeholderTextColor={colors.textSecondary}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.bgSurface,
                        borderColor: colors.border,
                        color: colors.textPrimary,
                      },
                    ]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <DatePickerInput
                    label="Date (YYYY-MM-DD)"
                    value={txDate}
                    onChange={setTxDate}
                  />
                </View>
              </View>

              {txType === "expense" && shops.length > 0 && (
                <>
                  <Text
                    style={[styles.fieldLabel, { color: colors.textSecondary }]}
                  >
                    Agro Shop (optional Udhar)
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.modalChips}
                  >
                    <TouchableOpacity
                      onPress={() => setTxShopId("")}
                      style={[
                        styles.modalChip,
                        {
                          backgroundColor: !txShopId
                            ? colors.bgSurfaceSubtle
                            : colors.bgSurface,
                          borderColor: !txShopId
                            ? colors.brandLight
                            : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: !txShopId
                            ? colors.brandLight
                            : colors.textSecondary,
                          fontSize: 12,
                        }}
                      >
                        Cash / Direct
                      </Text>
                    </TouchableOpacity>
                    {shops.map((item) => {
                      const s = item.shop || item;
                      const sid = String(s._id);
                      const selected = txShopId === sid;
                      return (
                        <TouchableOpacity
                          key={sid}
                          onPress={() => setTxShopId(sid)}
                          style={[
                            styles.modalChip,
                            {
                              backgroundColor: selected
                                ? colors.bgSurfaceSubtle
                                : colors.bgSurface,
                              borderColor: selected
                                ? colors.brandLight
                                : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color: selected
                                ? colors.brandLight
                                : colors.textSecondary,
                              fontSize: 12,
                            }}
                          >
                            {s.name || s.shopName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Note (optional)
              </Text>
              <TextInput
                value={txNote}
                onChangeText={setTxNote}
                placeholder="Any extra details..."
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgSurface,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
              />

              <TouchableOpacity
                disabled={savingTx}
                onPress={handleSaveTx}
                style={[
                  styles.submitBtn,
                  {
                    backgroundColor: colors.brandLight,
                    opacity: savingTx ? 0.6 : 1,
                  },
                ]}
              >
                {savingTx ? (
                  <ActivityIndicator color="#101A0B" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {editingTx ? "Update Entry" : "Save Entry"}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* RECORD HARVEST MODAL */}
      <Modal
        visible={harvestModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setHarvestModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.bgPrimary, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Record Harvest Sale
              </Text>
              <TouchableOpacity onPress={() => setHarvestModalVisible(false)}>
                <X size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.rowInputs}>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.fieldLabel, { color: colors.textSecondary }]}
                >
                  Quantity (kg) *
                </Text>
                <TextInput
                  value={harvestQty}
                  onChangeText={setHarvestQty}
                  keyboardType="numeric"
                  placeholder="e.g. 500"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.bgSurface,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.fieldLabel, { color: colors.textSecondary }]}
                >
                  Price (₹/kg) *
                </Text>
                <TextInput
                  value={harvestPrice}
                  onChangeText={setHarvestPrice}
                  keyboardType="numeric"
                  placeholder="e.g. 24"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.bgSurface,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                />
              </View>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Note (optional)
            </Text>
            <TextInput
              value={harvestNote}
              onChangeText={setHarvestNote}
              placeholder="e.g. Sold at Unjha Mandi"
              placeholderTextColor={colors.textSecondary}
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurface,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />

            <TouchableOpacity
              disabled={savingHarvest}
              onPress={handleSaveHarvest}
              style={[
                styles.submitBtn,
                {
                  backgroundColor: colors.brandLight,
                  opacity: savingHarvest ? 0.6 : 1,
                },
              ]}
            >
              {savingHarvest ? (
                <ActivityIndicator color="#101A0B" />
              ) : (
                <Text style={styles.submitBtnText}>Save Harvest</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* EDIT CROP MODAL */}
      <Modal
        visible={editCropVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditCropVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.bgPrimary, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Edit Crop
              </Text>
              <TouchableOpacity onPress={() => setEditCropVisible(false)}>
                <X size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Crop Name *
            </Text>
            <TextInput
              value={editCropName}
              onChangeText={setEditCropName}
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurface,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />

            <View style={styles.rowInputs}>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.fieldLabel, { color: colors.textSecondary }]}
                >
                  Variety
                </Text>
                <TextInput
                  value={editVariety}
                  onChangeText={setEditVariety}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.bgSurface,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.fieldLabel, { color: colors.textSecondary }]}
                >
                  Season
                </Text>
                <TextInput
                  value={editSeason}
                  onChangeText={setEditSeason}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.bgSurface,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                />
              </View>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Expected Duration (Days)
            </Text>
            <TextInput
              value={editDuration}
              onChangeText={setEditDuration}
              keyboardType="numeric"
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurface,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />

            <TouchableOpacity
              disabled={savingCrop}
              onPress={handleSaveCropEdit}
              style={[
                styles.submitBtn,
                {
                  backgroundColor: colors.brandLight,
                  opacity: savingCrop ? 0.6 : 1,
                },
              ]}
            >
              {savingCrop ? (
                <ActivityIndicator color="#101A0B" />
              ) : (
                <Text style={styles.submitBtnText}>Update Crop</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 36, gap: 12 },
  centerBox: { flex: 1, alignItems: "center", justifyContent: "center" },
  cacheBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "rgba(251, 191, 36, 0.12)",
  },
  cacheText: { color: "#fbbf24", fontSize: 12 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 12 },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  cropTitle: { fontSize: 19, fontWeight: "800", flexShrink: 1 },
  cropSub: { fontSize: 12, marginTop: 4 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  smallIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusText: { fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  metaGrid: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { fontSize: 12 },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressTrack: { height: 8, borderRadius: 4, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 4 },
  sectionLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.6 },
  netValue: { fontSize: 26, fontWeight: "800", marginTop: 2 },
  splitRow: { flexDirection: "row", gap: 10 },
  splitBox: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  splitHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  splitVal: { fontSize: 16, fontWeight: "700" },
  actionRow: { flexDirection: "row", gap: 8 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  actionBtnText: { fontSize: 12, fontWeight: "700" },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  filterPills: { flexDirection: "row", gap: 6 },
  filterPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  emptyText: { fontSize: 13, textAlign: "center", paddingVertical: 16 },
  txItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  txIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  txTitle: { fontSize: 14, fontWeight: "700" },
  txMeta: { fontSize: 11, marginTop: 2 },
  txNote: { fontSize: 11, fontStyle: "italic", marginTop: 2 },
  txRight: { alignItems: "flex-end", gap: 6 },
  txAmount: { fontSize: 14, fontWeight: "700" },
  txBtns: { flexDirection: "row", gap: 6 },
  txActionIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  failBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: "rgba(239, 68, 68, 0.08)",
  },
  failBtnText: { color: "#f87171", fontSize: 13, fontWeight: "700" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 18,
    maxHeight: "88%",
    gap: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  typeToggle: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    marginTop: 8,
    gap: 4,
  },
  typeOption: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: "center",
  },
  fieldLabel: { fontSize: 12, fontWeight: "600", marginTop: 10, marginBottom: 4 },
  modalChips: { gap: 8, paddingVertical: 2 },
  modalChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  rowInputs: { flexDirection: "row", gap: 10 },
  submitBtn: {
    marginTop: 16,
    marginBottom: 10,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  submitBtnText: { color: "#101A0B", fontSize: 15, fontWeight: "800" },
});
