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
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Plus,
  WifiOff,
  Layers,
  Sprout,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  Store,
  X,
  Pencil,
  Trash2,
} from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import { fetchWithCache, formatCacheTime } from "../utils/offlineCache";
import DatePickerInput, { isValidISODate } from "../components/DatePickerInput";

const PERIOD_OPTIONS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active Crops" },
  { key: "current_year", label: "Current Year" },
  { key: "past_year", label: "Past Year" },
];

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

const INCOME_CATEGORIES = ["Crop Sale", "By-product", "Subsidy", "Other"];

const formatINR = (val) => {
  const num = Number(val || 0);
  const abs = Math.abs(num);
  return `₹${abs.toLocaleString("en-IN")}`;
};

const getTodayISO = () => new Date().toISOString().split("T")[0];

export default function FinanceScreen({ navigation, route }) {
  const { colors } = useTheme();
  const currentYearDefault = new Date().getFullYear();

  const [period, setPeriod] = useState("all");
  const [selectedFarmId, setSelectedFarmId] = useState(
    route?.params?.preselectedFarmId || ""
  );
  const [activeTab, setActiveTab] = useState("crops");

  const [analytics, setAnalytics] = useState({
    period: "all",
    currentYear: currentYearDefault,
    pastYear: currentYearDefault - 1,
    overall: { totalIncome: 0, totalExpense: 0, netProfit: 0, transactionCount: 0 },
    byFarm: [],
    byCrop: [],
    recentTransactions: [],
  });
  const [farmOptions, setFarmOptions] = useState([]);
  const [cropOptions, setCropOptions] = useState([]);
  const [shops, setShops] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [cacheUpdatedAt, setCacheUpdatedAt] = useState(null);

  // Add / Edit Expense / Income Modal state
  const [entryModalVisible, setEntryModalVisible] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [entryType, setEntryType] = useState("expense");
  const [entryCropId, setEntryCropId] = useState("");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryCategory, setEntryCategory] = useState("Seeds");
  const [entryQty, setEntryQty] = useState("");
  const [entryPrice, setEntryPrice] = useState("");
  const [entryAmount, setEntryAmount] = useState("");
  const [entryDate, setEntryDate] = useState(getTodayISO());
  const [entryShopId, setEntryShopId] = useState("");
  const [entryNote, setEntryNote] = useState("");
  const [submittingEntry, setSubmittingEntry] = useState(false);

  // Add Shop Modal state
  const [shopModalVisible, setShopModalVisible] = useState(false);
  const [shopName, setShopName] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [savingShop, setSavingShop] = useState(false);

  const loadFinanceData = useCallback(async () => {
    try {
      const cacheKey = `finance_analytics_${period}_${selectedFarmId || "all"}`;
      const [analyticsRes, shopsRes] = await Promise.all([
        fetchWithCache(cacheKey, async () => {
          const params = { period };
          if (selectedFarmId) params.farmId = selectedFarmId;
          const res = await api.get("/finance/analytics", { params });
          return res.data;
        }),
        fetchWithCache("finance_shops", async () => {
          const res = await api.get("/finance/shops");
          return res.data || [];
        }),
      ]);

      const data = analyticsRes.data || {};
      setAnalytics({
        period: data.period || period,
        currentYear: data.currentYear || currentYearDefault,
        pastYear: data.pastYear || currentYearDefault - 1,
        overall: data.overall || {
          totalIncome: 0,
          totalExpense: 0,
          netProfit: 0,
          transactionCount: 0,
        },
        byFarm: data.byFarm || [],
        byCrop: data.byCrop || [],
        recentTransactions: data.recentTransactions || [],
      });

      // Keep full farm & crop options when unfiltered or merge newly seen ones
      if (!selectedFarmId && period === "all") {
        setFarmOptions(data.byFarm || []);
        setCropOptions(data.byCrop || []);
      } else {
        setFarmOptions((prev) => (prev.length > 0 ? prev : data.byFarm || []));
        setCropOptions((prev) => (prev.length > 0 ? prev : data.byCrop || []));
      }

      setShops(Array.isArray(shopsRes.data) ? shopsRes.data : []);
      setFromCache(analyticsRes.fromCache || shopsRes.fromCache);
      setCacheUpdatedAt(analyticsRes.updatedAt || shopsRes.updatedAt);
    } catch (err) {
      console.log("Finance load error:", err?.message || err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period, selectedFarmId, currentYearDefault]);

  useEffect(() => {
    loadFinanceData();
  }, [loadFinanceData]);

  // Honor navigation params from FarmDetailsScreen
  useEffect(() => {
    const params = route?.params;
    if (!params) return;
    if (params.preselectedFarmId) {
      setSelectedFarmId(params.preselectedFarmId);
    }
    if (params.preselectedCropId) {
      setEntryCropId(params.preselectedCropId);
    }
    if (params.openAddModal) {
      setEntryModalVisible(true);
    }
  }, [route?.params]);

  const onRefresh = () => {
    setRefreshing(true);
    loadFinanceData();
  };

  const openAddEntryModal = (cropId = "", defaultType = "expense") => {
    const fallbackCrop =
      cropId ||
      entryCropId ||
      analytics.byCrop?.[0]?.cropId ||
      cropOptions?.[0]?.cropId ||
      "";
    setEditingTx(null);
    setEntryType(defaultType);
    setEntryCropId(fallbackCrop);
    setEntryTitle("");
    setEntryCategory(
      defaultType === "expense" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]
    );
    setEntryQty("");
    setEntryPrice("");
    setEntryAmount("");
    setEntryDate(getTodayISO());
    setEntryShopId("");
    setEntryNote("");
    setEntryModalVisible(true);
  };

  const openEditEntryModal = (tx) => {
    setEditingTx(tx);
    setEntryType(tx.type || "expense");
    setEntryCropId(String(tx.cropId || ""));
    setEntryTitle(tx.title || "");
    setEntryCategory(
      tx.category ||
        (tx.type === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0])
    );
    setEntryQty(
      tx.quantity !== undefined && tx.quantity !== null ? String(tx.quantity) : ""
    );
    setEntryPrice(
      tx.price !== undefined && tx.price !== null ? String(tx.price) : ""
    );
    setEntryAmount(
      tx.amount !== undefined && tx.amount !== null ? String(tx.amount) : ""
    );
    setEntryDate(
      tx.date ? new Date(tx.date).toISOString().split("T")[0] : getTodayISO()
    );
    setEntryShopId(tx.shop ? String(tx.shop) : "");
    setEntryNote(tx.note || "");
    setEntryModalVisible(true);
  };

  const handleDeleteEntry = (tx) => {
    Alert.alert(
      "Delete Entry",
      `Delete "${tx.title}" (${formatINR(tx.amount)})?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/crops/${tx.cropId}/transaction/${tx._id}`);
              await loadFinanceData();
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

  const handleQtyOrPriceChange = (nextQty, nextPrice) => {
    setEntryQty(nextQty);
    setEntryPrice(nextPrice);
    const q = parseFloat(nextQty);
    const p = parseFloat(nextPrice);
    if (!Number.isNaN(q) && !Number.isNaN(p) && q > 0 && p >= 0) {
      setEntryAmount(String(Math.round(q * p * 100) / 100));
    }
  };

  const handleSaveEntry = async () => {
    if (!entryCropId) {
      Alert.alert("Select Crop", "Please select a crop for this entry.");
      return;
    }
    if (!entryTitle.trim()) {
      Alert.alert("Missing Title", "Please enter a title (e.g. Urea, Wheat Sale).");
      return;
    }
    const parsedAmount = parseFloat(entryAmount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid amount greater than 0.");
      return;
    }
    if (!isValidISODate(entryDate)) {
      Alert.alert("Invalid Date", "Please select or enter a valid date (YYYY-MM-DD).");
      return;
    }

    setSubmittingEntry(true);
    try {
      const payload = {
        title: entryTitle.trim(),
        type: entryType,
        amount: parsedAmount,
        category: entryCategory,
        date: entryDate || getTodayISO(),
        note: entryNote.trim() || undefined,
      };
      if (entryQty && !Number.isNaN(parseFloat(entryQty))) {
        payload.quantity = parseFloat(entryQty);
      }
      if (entryPrice && !Number.isNaN(parseFloat(entryPrice))) {
        payload.price = parseFloat(entryPrice);
      }
      if (entryType === "expense") {
        payload.shop = entryShopId || "";
      }

      if (editingTx?._id) {
        await api.put(
          `/crops/${entryCropId}/transaction/${editingTx._id}`,
          payload
        );
      } else {
        await api.post(`/crops/${entryCropId}/transaction`, payload);
      }
      setEntryModalVisible(false);
      await loadFinanceData();
      Alert.alert(
        "Saved",
        `${entryType === "income" ? "Income" : "Expense"} ${
          editingTx ? "updated" : "recorded"
        } successfully.`
      );
    } catch (err) {
      Alert.alert(
        "Error",
        err?.response?.data?.message || "Failed to save transaction. Please try again."
      );
    } finally {
      setSubmittingEntry(false);
    }
  };

  const handleCreateShop = async () => {
    if (!shopName.trim()) {
      Alert.alert("Missing Name", "Please enter the Agro Shop name.");
      return;
    }
    setSavingShop(true);
    try {
      await api.post("/finance/shop", {
        name: shopName.trim(),
        phone: shopPhone.trim(),
      });
      setShopModalVisible(false);
      setShopName("");
      setShopPhone("");
      await loadFinanceData();
    } catch (err) {
      Alert.alert(
        "Error",
        err?.response?.data?.message || "Failed to add Agro Shop."
      );
    } finally {
      setSavingShop(false);
    }
  };

  const availableCropsForModal = useMemo(() => {
    if (analytics.byCrop.length > 0) return analytics.byCrop;
    return cropOptions;
  }, [analytics.byCrop, cropOptions]);

  const netProfit = analytics.overall?.netProfit || 0;
  const isProfitPositive = netProfit >= 0;

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.container, { backgroundColor: colors.bgPrimary }]}
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.iconBtn, { backgroundColor: colors.bgSurface }]}
          >
            <ArrowLeft size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          <View>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
              Farm Finance
            </Text>
            <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
              Crop & farm-wise income and expenses
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => openAddEntryModal()}
          style={[styles.addBtn, { backgroundColor: colors.brandLight }]}
        >
          <Plus size={18} color="#101A0B" />
          <Text style={styles.addBtnText}>Add Entry</Text>
        </TouchableOpacity>
      </View>

      {fromCache && (
        <View style={styles.cacheBanner}>
          <WifiOff size={14} color="#fbbf24" />
          <Text style={styles.cacheText}>
            Showing cached data{" "}
            {cacheUpdatedAt ? `(${formatCacheTime(cacheUpdatedAt)})` : ""}
          </Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brandLight}
          />
        }
      >
        {/* Period Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.key;
            let label = opt.label;
            if (opt.key === "current_year") {
              label = `Current Year (${analytics.currentYear})`;
            } else if (opt.key === "past_year") {
              label = `Past Year (${analytics.pastYear})`;
            }
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setPeriod(opt.key)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.brandLight : colors.bgSurface,
                    borderColor: active ? colors.brandLight : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? "#101A0B" : colors.textPrimary },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Farm Filters */}
        {farmOptions.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <TouchableOpacity
              onPress={() => setSelectedFarmId("")}
              style={[
                styles.farmChip,
                {
                  backgroundColor: !selectedFarmId
                    ? colors.bgSurfaceSubtle
                    : colors.bgSurface,
                  borderColor: !selectedFarmId ? colors.brandLight : colors.border,
                },
              ]}
            >
              <Layers
                size={13}
                color={!selectedFarmId ? colors.brandLight : colors.textSecondary}
              />
              <Text
                style={[
                  styles.farmChipText,
                  {
                    color: !selectedFarmId ? colors.brandLight : colors.textSecondary,
                  },
                ]}
              >
                All Farms
              </Text>
            </TouchableOpacity>

            {farmOptions.map((f) => {
              const active = selectedFarmId === String(f.farmId);
              return (
                <TouchableOpacity
                  key={f.farmId}
                  onPress={() =>
                    setSelectedFarmId(active ? "" : String(f.farmId))
                  }
                  style={[
                    styles.farmChip,
                    {
                      backgroundColor: active
                        ? colors.bgSurfaceSubtle
                        : colors.bgSurface,
                      borderColor: active ? colors.brandLight : colors.border,
                    },
                  ]}
                >
                  <Sprout
                    size={13}
                    color={active ? colors.brandLight : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.farmChipText,
                      { color: active ? colors.brandLight : colors.textSecondary },
                    ]}
                  >
                    {f.farmName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Overall Summary */}
        <View
          style={[
            styles.netCard,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <View>
              <Text style={[styles.netLabel, { color: colors.textSecondary }]}>
                NET PROFIT / LOSS
              </Text>
              <Text
                style={[
                  styles.netAmount,
                  { color: isProfitPositive ? "#4ade80" : "#f87171" },
                ]}
              >
                {isProfitPositive ? "+" : "-"}
                {formatINR(netProfit)}
              </Text>
            </View>
            <View
              style={[
                styles.txCountBadge,
                { backgroundColor: colors.bgSurfaceSubtle },
              ]}
            >
              <Text style={[styles.txCountText, { color: colors.textSecondary }]}>
                {analytics.overall?.transactionCount || 0} entries
              </Text>
            </View>
          </View>

          <View style={styles.summarySplit}>
            <View
              style={[
                styles.splitBox,
                { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border },
              ]}
            >
              <View style={styles.splitHeader}>
                <TrendingUp size={15} color="#4ade80" />
                <Text style={[styles.splitLabel, { color: colors.textSecondary }]}>
                  Total Revenue
                </Text>
              </View>
              <Text style={[styles.splitValue, { color: "#4ade80" }]}>
                +{formatINR(analytics.overall?.totalIncome)}
              </Text>
            </View>

            <View
              style={[
                styles.splitBox,
                { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border },
              ]}
            >
              <View style={styles.splitHeader}>
                <TrendingDown size={15} color="#f87171" />
                <Text style={[styles.splitLabel, { color: colors.textSecondary }]}>
                  Total Expenses
                </Text>
              </View>
              <Text style={[styles.splitValue, { color: "#f87171" }]}>
                -{formatINR(analytics.overall?.totalExpense)}
              </Text>
            </View>
          </View>
        </View>

        {/* Sub-Tabs */}
        <View
          style={[
            styles.tabBar,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          {[
            { key: "crops", label: "By Crop" },
            { key: "farms", label: "By Farm" },
            { key: "transactions", label: "History" },
            { key: "shops", label: "Shops" },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[
                  styles.tabItem,
                  active && { backgroundColor: colors.brandLight },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: active ? "#101A0B" : colors.textSecondary },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.brandLight} />
          </View>
        ) : (
          <>
            {/* BY CROP TAB */}
            {activeTab === "crops" && (
              <View style={styles.sectionList}>
                {analytics.byCrop.length === 0 ? (
                  <View
                    style={[
                      styles.emptyCard,
                      { backgroundColor: colors.bgSurface, borderColor: colors.border },
                    ]}
                  >
                    <Sprout
                      size={32}
                      color={colors.textSecondary}
                    />
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                      No crops found for this filter. Add a crop on a farm first, then
                      record expenses or income.
                    </Text>
                  </View>
                ) : (
                  analytics.byCrop.map((crop) => {
                    const cropNet = crop.netProfit || 0;
                    return (
                      <View
                        key={crop.cropId}
                        style={[
                          styles.itemCard,
                          {
                            backgroundColor: colors.bgSurface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <View style={styles.rowBetween}>
                          <TouchableOpacity
                            style={{ flex: 1, paddingRight: 8 }}
                            onPress={() =>
                              navigation.navigate("CropDetails", {
                                cropId: crop.cropId,
                                cropName: crop.cropName,
                              })
                            }
                          >
                            <Text
                              style={[
                                styles.itemTitle,
                                { color: colors.textPrimary },
                              ]}
                            >
                              {crop.cropName}
                              {crop.variety ? ` (${crop.variety})` : ""}
                            </Text>
                            <Text
                              style={[
                                styles.itemSub,
                                { color: colors.textSecondary },
                              ]}
                            >
                              {crop.farmName} • {crop.season || "Season"} •{" "}
                              {crop.status || "active"} • Tap for details
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => openAddEntryModal(crop.cropId, "expense")}
                            style={[
                              styles.quickAddBtn,
                              {
                                backgroundColor: colors.bgSurfaceSubtle,
                                borderColor: colors.brandLight,
                              },
                            ]}
                          >
                            <Plus
                              size={14}
                              color={colors.brandLight}
                            />
                            <Text
                              style={[
                                styles.quickAddText,
                                { color: colors.brandLight },
                              ]}
                            >
                              Entry
                            </Text>
                          </TouchableOpacity>
                        </View>

                        <View style={styles.metricsRow}>
                          <View style={styles.metricCol}>
                            <Text
                              style={[
                                styles.metricLabel,
                                { color: colors.textSecondary },
                              ]}
                            >
                              Revenue
                            </Text>
                            <Text style={[styles.metricVal, { color: "#4ade80" }]}>
                              +{formatINR(crop.totalIncome)}
                            </Text>
                          </View>
                          <View style={styles.metricCol}>
                            <Text
                              style={[
                                styles.metricLabel,
                                { color: colors.textSecondary },
                              ]}
                            >
                              Expenses
                            </Text>
                            <Text style={[styles.metricVal, { color: "#f87171" }]}>
                              -{formatINR(crop.totalExpense)}
                            </Text>
                          </View>
                          <View style={styles.metricCol}>
                            <Text
                              style={[
                                styles.metricLabel,
                                { color: colors.textSecondary },
                              ]}
                            >
                              Net Profit
                            </Text>
                            <Text
                              style={[
                                styles.metricVal,
                                {
                                  color: cropNet >= 0 ? "#4ade80" : "#f87171",
                                },
                              ]}
                            >
                              {cropNet >= 0 ? "+" : "-"}
                              {formatINR(cropNet)}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* BY FARM TAB */}
            {activeTab === "farms" && (
              <View style={styles.sectionList}>
                {analytics.byFarm.length === 0 ? (
                  <View
                    style={[
                      styles.emptyCard,
                      { backgroundColor: colors.bgSurface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                      No farm financial data for this filter.
                    </Text>
                  </View>
                ) : (
                  analytics.byFarm.map((farm) => {
                    const farmNet = farm.netProfit || 0;
                    return (
                      <TouchableOpacity
                        key={farm.farmId}
                        onPress={() => {
                          setSelectedFarmId(String(farm.farmId));
                          setActiveTab("crops");
                        }}
                        style={[
                          styles.itemCard,
                          {
                            backgroundColor: colors.bgSurface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <View style={styles.rowBetween}>
                          <View>
                            <Text
                              style={[
                                styles.itemTitle,
                                { color: colors.textPrimary },
                              ]}
                            >
                              {farm.farmName}
                            </Text>
                            <Text
                              style={[
                                styles.itemSub,
                                { color: colors.textSecondary },
                              ]}
                            >
                              {farm.district || "Farm"} • {farm.cropCount || 0} crops
                            </Text>
                          </View>
                          <ChevronRight
                            size={18}
                            color={colors.textSecondary}
                          />
                        </View>

                        <View style={styles.metricsRow}>
                          <View style={styles.metricCol}>
                            <Text
                              style={[
                                styles.metricLabel,
                                { color: colors.textSecondary },
                              ]}
                            >
                              Revenue
                            </Text>
                            <Text style={[styles.metricVal, { color: "#4ade80" }]}>
                              +{formatINR(farm.totalIncome)}
                            </Text>
                          </View>
                          <View style={styles.metricCol}>
                            <Text
                              style={[
                                styles.metricLabel,
                                { color: colors.textSecondary },
                              ]}
                            >
                              Expenses
                            </Text>
                            <Text style={[styles.metricVal, { color: "#f87171" }]}>
                              -{formatINR(farm.totalExpense)}
                            </Text>
                          </View>
                          <View style={styles.metricCol}>
                            <Text
                              style={[
                                styles.metricLabel,
                                { color: colors.textSecondary },
                              ]}
                            >
                              Net Profit
                            </Text>
                            <Text
                              style={[
                                styles.metricVal,
                                {
                                  color: farmNet >= 0 ? "#4ade80" : "#f87171",
                                },
                              ]}
                            >
                              {farmNet >= 0 ? "+" : "-"}
                              {formatINR(farmNet)}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            )}

            {/* TRANSACTIONS HISTORY TAB */}
            {activeTab === "transactions" && (
              <View style={styles.sectionList}>
                {analytics.recentTransactions.length === 0 ? (
                  <View
                    style={[
                      styles.emptyCard,
                      { backgroundColor: colors.bgSurface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                      No transactions recorded for this filter yet.
                    </Text>
                  </View>
                ) : (
                  analytics.recentTransactions.map((tx, idx) => {
                    const isIncome = tx.type === "income";
                    return (
                      <View
                        key={tx._id || `${tx.cropId}-${idx}`}
                        style={[
                          styles.txRow,
                          {
                            backgroundColor: colors.bgSurface,
                            borderColor: colors.border,
                          },
                        ]}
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
                          <Text
                            style={[
                              styles.txTitle,
                              { color: colors.textPrimary },
                            ]}
                          >
                            {tx.title}
                          </Text>
                          <Text
                            style={[
                              styles.txMeta,
                              { color: colors.textSecondary },
                            ]}
                          >
                            {tx.cropName} ({tx.farmName}) •{" "}
                            {tx.category || "General"}
                          </Text>
                          <Text
                            style={[
                              styles.txMeta,
                              { color: colors.textSecondary },
                            ]}
                          >
                            {tx.date
                              ? new Date(tx.date).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })
                              : "--"}
                            {tx.quantity && tx.price
                              ? ` • ${tx.quantity} × ₹${tx.price}`
                              : ""}
                          </Text>
                        </View>
                        <View style={{ alignItems: "flex-end", gap: 6 }}>
                          <Text
                            style={[
                              styles.txAmount,
                              { color: isIncome ? "#4ade80" : "#f87171" },
                            ]}
                          >
                            {isIncome ? "+" : "-"}
                            {formatINR(tx.amount)}
                          </Text>
                          <View style={{ flexDirection: "row", gap: 6 }}>
                            <TouchableOpacity
                              onPress={() => openEditEntryModal(tx)}
                              style={[
                                styles.txActionIcon,
                                { backgroundColor: colors.bgSurfaceSubtle },
                              ]}
                            >
                              <Pencil size={13} color={colors.brandLight} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleDeleteEntry(tx)}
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
            )}

            {/* AGRO SHOPS TAB */}
            {activeTab === "shops" && (
              <View style={styles.sectionList}>
                <TouchableOpacity
                  onPress={() => setShopModalVisible(true)}
                  style={[
                    styles.addShopBtn,
                    {
                      backgroundColor: colors.bgSurface,
                      borderColor: colors.brandLight,
                    },
                  ]}
                >
                  <Store
                    size={18}
                    color={colors.brandLight}
                  />
                  <Text
                    style={[styles.addShopText, { color: colors.brandLight }]}
                  >
                    + Add Agro Shop
                  </Text>
                </TouchableOpacity>

                {shops.length === 0 ? (
                  <View
                    style={[
                      styles.emptyCard,
                      { backgroundColor: colors.bgSurface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                      No Agro Shops added yet. Add a shop to track credit
                      (Udhar) purchases.
                    </Text>
                  </View>
                ) : (
                  shops.map((item, idx) => {
                    const shopObj = item.shop || item;
                    const name =
                      shopObj?.name || shopObj?.shopName || "Agro Shop";
                    const phone = shopObj?.phone || "";
                    const remaining = item.remaining ?? item.balance ?? 0;
                    return (
                      <View
                        key={shopObj?._id || idx}
                        style={[
                          styles.itemCard,
                          {
                            backgroundColor: colors.bgSurface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <View style={styles.rowBetween}>
                          <View>
                            <Text
                              style={[
                                styles.itemTitle,
                                { color: colors.textPrimary },
                              ]}
                            >
                              {name}
                            </Text>
                            {phone ? (
                              <Text
                                style={[
                                  styles.itemSub,
                                  { color: colors.textSecondary },
                                ]}
                              >
                                {phone}
                              </Text>
                            ) : null}
                          </View>
                          <View style={{ alignItems: "flex-end" }}>
                            <Text
                              style={[
                                styles.metricLabel,
                                { color: colors.textSecondary },
                              ]}
                            >
                              Balance Due
                            </Text>
                            <Text
                              style={[
                                styles.metricVal,
                                {
                                  color: remaining > 0 ? "#fbbf24" : "#4ade80",
                                },
                              ]}
                            >
                              {formatINR(remaining)}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* ADD EXPENSE / INCOME MODAL */}
      <Modal
        visible={entryModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEntryModalVisible(false)}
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
                {editingTx ? "Edit Crop Entry" : "Add Crop Entry"}
              </Text>
              <TouchableOpacity onPress={() => setEntryModalVisible(false)}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Expense vs Income Toggle */}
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
                    setEntryType("expense");
                    setEntryCategory(EXPENSE_CATEGORIES[0]);
                  }}
                  style={[
                    styles.typeOption,
                    entryType === "expense" && { backgroundColor: "#ef4444" },
                  ]}
                >
                  <Text
                    style={[
                      styles.typeOptionText,
                      {
                        color:
                          entryType === "expense" ? "#ffffff" : colors.textSecondary,
                      },
                    ]}
                  >
                    Expense
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={!!editingTx}
                  onPress={() => {
                    setEntryType("income");
                    setEntryCategory(INCOME_CATEGORIES[0]);
                    setEntryShopId("");
                  }}
                  style={[
                    styles.typeOption,
                    entryType === "income" && { backgroundColor: "#22c55e" },
                  ]}
                >
                  <Text
                    style={[
                      styles.typeOptionText,
                      {
                        color:
                          entryType === "income" ? "#ffffff" : colors.textSecondary,
                      },
                    ]}
                  >
                    Income
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Select Crop */}
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Select Crop *
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.modalChips}
              >
                {availableCropsForModal.map((c) => {
                  const selected = entryCropId === String(c.cropId);
                  return (
                    <TouchableOpacity
                      key={c.cropId}
                      onPress={() => setEntryCropId(String(c.cropId))}
                      style={[
                        styles.modalChip,
                        {
                          backgroundColor: selected
                            ? colors.brandLight
                            : colors.bgSurface,
                          borderColor: selected ? colors.brandLight : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: selected ? "#101A0B" : colors.textPrimary,
                          fontSize: 12,
                          fontWeight: "600",
                        }}
                      >
                        {c.cropName} ({c.farmName})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Title */}
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Title *
              </Text>
              <TextInput
                value={entryTitle}
                onChangeText={setEntryTitle}
                placeholder={
                  entryType === "expense"
                    ? "e.g. Urea Bag, Drip Repair"
                    : "e.g. Mandi Wheat Sale"
                }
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

              {/* Category */}
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Category
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.modalChips}
              >
                {(entryType === "expense"
                  ? EXPENSE_CATEGORIES
                  : INCOME_CATEGORIES
                ).map((cat) => {
                  const selected = entryCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setEntryCategory(cat)}
                      style={[
                        styles.modalChip,
                        {
                          backgroundColor: selected
                            ? colors.bgSurfaceSubtle
                            : colors.bgSurface,
                          borderColor: selected ? colors.brandLight : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: selected ? colors.brandLight : colors.textSecondary,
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

              {/* Quantity & Rate */}
              <View style={styles.rowInputs}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.fieldLabel, { color: colors.textSecondary }]}
                  >
                    Qty (optional)
                  </Text>
                  <TextInput
                    value={entryQty}
                    onChangeText={(val) => handleQtyOrPriceChange(val, entryPrice)}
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
                    value={entryPrice}
                    onChangeText={(val) => handleQtyOrPriceChange(entryQty, val)}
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

              {/* Total Amount & Date */}
              <View style={styles.rowInputs}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.fieldLabel, { color: colors.textSecondary }]}
                  >
                    Total Amount (₹) *
                  </Text>
                  <TextInput
                    value={entryAmount}
                    onChangeText={setEntryAmount}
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
                    value={entryDate}
                    onChange={setEntryDate}
                  />
                </View>
              </View>

              {/* Optional Agro Shop for credit expense */}
              {entryType === "expense" && shops.length > 0 && (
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
                      onPress={() => setEntryShopId("")}
                      style={[
                        styles.modalChip,
                        {
                          backgroundColor: !entryShopId
                            ? colors.bgSurfaceSubtle
                            : colors.bgSurface,
                          borderColor: !entryShopId
                            ? colors.brandLight
                            : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: !entryShopId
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
                      const selected = entryShopId === sid;
                      return (
                        <TouchableOpacity
                          key={sid}
                          onPress={() => setEntryShopId(sid)}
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

              {/* Note */}
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Note (optional)
              </Text>
              <TextInput
                value={entryNote}
                onChangeText={setEntryNote}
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
                disabled={submittingEntry}
                onPress={handleSaveEntry}
                style={[
                  styles.submitBtn,
                  {
                    backgroundColor: colors.brandLight,
                    opacity: submittingEntry ? 0.6 : 1,
                  },
                ]}
              >
                {submittingEntry ? (
                  <ActivityIndicator color="#101A0B" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {editingTx ? "Update" : "Save"}{" "}
                    {entryType === "income" ? "Income" : "Expense"}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ADD AGRO SHOP MODAL */}
      <Modal
        visible={shopModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setShopModalVisible(false)}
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
                Add Agro Shop
              </Text>
              <TouchableOpacity onPress={() => setShopModalVisible(false)}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Shop Name *
            </Text>
            <TextInput
              value={shopName}
              onChangeText={setShopName}
              placeholder="e.g. Patel Agro Kendra"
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
              Phone (optional)
            </Text>
            <TextInput
              value={shopPhone}
              onChangeText={setShopPhone}
              keyboardType="phone-pad"
              placeholder="e.g. 9876543210"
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
              disabled={savingShop}
              onPress={handleCreateShop}
              style={[
                styles.submitBtn,
                {
                  backgroundColor: colors.brandLight,
                  opacity: savingShop ? 0.6 : 1,
                },
              ]}
            >
              {savingShop ? (
                <ActivityIndicator color="#101A0B" />
              ) : (
                <Text style={styles.submitBtnText}>Save Shop</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 18, fontWeight: "700" },
  headerSub: { fontSize: 12 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: { color: "#101A0B", fontWeight: "700", fontSize: 13 },
  cacheBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: "rgba(251, 191, 36, 0.12)",
  },
  cacheText: { color: "#fbbf24", fontSize: 12 },
  scrollContent: { padding: 16, paddingBottom: 36, gap: 12 },
  chipRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12, fontWeight: "700" },
  farmChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  farmChipText: { fontSize: 12, fontWeight: "600" },
  netCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  netLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.6 },
  netAmount: { fontSize: 28, fontWeight: "800", marginTop: 2 },
  txCountBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  txCountText: { fontSize: 11, fontWeight: "600" },
  summarySplit: { flexDirection: "row", gap: 10 },
  splitBox: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  splitHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  splitLabel: { fontSize: 12, fontWeight: "600" },
  splitValue: { fontSize: 17, fontWeight: "700" },
  tabBar: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
  },
  tabText: { fontSize: 12, fontWeight: "700" },
  loadingBox: { paddingVertical: 40, alignItems: "center" },
  sectionList: { gap: 10 },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyText: { fontSize: 13, textAlign: "center", lineHeight: 19 },
  itemCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  itemTitle: { fontSize: 15, fontWeight: "700" },
  itemSub: { fontSize: 12, marginTop: 2 },
  quickAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  quickAddText: { fontSize: 12, fontWeight: "700" },
  metricsRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  metricCol: { flex: 1 },
  metricLabel: { fontSize: 11 },
  metricVal: { fontSize: 14, fontWeight: "700", marginTop: 2 },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  txTitle: { fontSize: 14, fontWeight: "700" },
  txMeta: { fontSize: 11, marginTop: 2 },
  txAmount: { fontSize: 15, fontWeight: "700" },
  txActionIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  addShopBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  addShopText: { fontSize: 13, fontWeight: "700" },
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
    marginTop: 10,
    gap: 4,
  },
  typeOption: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: "center",
  },
  typeOptionText: { fontSize: 13, fontWeight: "700" },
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
    marginBottom: 12,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  submitBtnText: { color: "#101A0B", fontSize: 15, fontWeight: "800" },
});
