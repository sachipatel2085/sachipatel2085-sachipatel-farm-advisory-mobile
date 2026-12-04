import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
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
  CheckCircle2,
  Circle,
  Plus,
  X,
  Calendar,
  WifiOff,
  Trash2,
  Sparkles,
  Sprout,
} from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import { fetchWithCache, formatCacheTime } from "../utils/offlineCache";
import DatePickerInput, { isValidISODate } from "../components/DatePickerInput";

const STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "completed", label: "Completed" },
];

export default function TasksScreen() {
  const { colors } = useTheme();

  const [viewMode, setViewMode] = useState("my_tasks"); // my_tasks | calendar
  const [activities, setActivities] = useState([]);
  const [generalTasks, setGeneralTasks] = useState([]);
  const [crops, setCrops] = useState([]);
  const [stats, setStats] = useState({});
  const [statusFilter, setStatusFilter] = useState("all");
  const [calendarCropFilter, setCalendarCropFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [offlineInfo, setOfflineInfo] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedCropId, setSelectedCropId] = useState("");
  const [title, setTitle] = useState("");
  const [activityType, setActivityType] = useState("irrigation");
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));

  const loadTasks = useCallback(async () => {
    try {
      const [actRes, genRes, cropsRes] = await Promise.allSettled([
        fetchWithCache("tasks_all_v2", async () => {
          const r = await api.get("/activities");
          return r.data || { activities: [], stats: {} };
        }),
        fetchWithCache("general_crop_tasks", async () => {
          const r = await api.get("/activities/general");
          return r.data || { tasks: [] };
        }),
        fetchWithCache("user_crops_list", async () => {
          const r = await api.get("/crops");
          return Array.isArray(r.data) ? r.data : r.data?.crops || [];
        }),
      ]);

      let anyFromCache = false;
      let cacheTime = null;

      if (actRes.status === "fulfilled") {
        setActivities(actRes.value.data?.activities || []);
        setStats(actRes.value.data?.stats || {});
        if (actRes.value.fromCache) {
          anyFromCache = true;
          cacheTime = actRes.value.updatedAt;
        }
      }
      if (genRes.status === "fulfilled") {
        setGeneralTasks(genRes.value.data?.tasks || []);
      }
      if (cropsRes.status === "fulfilled") {
        const list = cropsRes.value.data || [];
        setCrops(list);
        if (!selectedCropId && list.length > 0) {
          setSelectedCropId(list[0]._id);
        }
      }

      setOfflineInfo(anyFromCache ? formatCacheTime(cacheTime) : null);
    } catch (err) {
      console.warn("Load tasks failed:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCropId]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleToggle = async (id) => {
    try {
      await api.patch(`/activities/${id}/toggle`);
      loadTasks();
    } catch (err) {
      Alert.alert("Offline / Error", "Could not update task status right now.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/activities/${id}`);
      loadTasks();
    } catch (err) {
      Alert.alert("Error", "Could not delete task.");
    }
  };

  const handleCreateTask = async () => {
    if (!selectedCropId) {
      Alert.alert("Select Crop", "Please add/select a crop first.");
      return;
    }
    if (title.trim().length < 2) {
      Alert.alert("Required", "Enter a task title.");
      return;
    }
    if (!isValidISODate(dueDate)) {
      Alert.alert("Invalid Date", "Enter a valid date in YYYY-MM-DD format.");
      return;
    }
    setSaving(true);
    try {
      await api.post("/activities", {
        cropId: selectedCropId,
        title: title.trim(),
        activityType,
        dueDate,
      });
      setModalOpen(false);
      setTitle("");
      loadTasks();
    } catch (err) {
      Alert.alert(
        "Create Failed",
        err.response?.data?.message || "Could not create task."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateSchedule = async (cropId) => {
    setGenerating(true);
    try {
      await api.post(`/activities/crop/${cropId}/generate-schedule`);
      await loadTasks();
      Alert.alert("Schedule Generated", "Standard crop care tasks added to My Tasks.");
    } catch (err) {
      Alert.alert(
        "Info",
        err?.response?.data?.message || "Could not generate schedule for this crop."
      );
    } finally {
      setGenerating(false);
    }
  };

  const filteredActivities = useMemo(() => {
    return activities.filter((a) => {
      if (statusFilter === "all") return true;
      return (a.status || "pending").toLowerCase() === statusFilter;
    });
  }, [activities, statusFilter]);

  const calendarCrops = useMemo(() => {
    const names = Array.from(
      new Set(generalTasks.map((t) => t.cropName).filter(Boolean))
    );
    return ["All", ...names];
  }, [generalTasks]);

  const filteredCalendar = useMemo(() => {
    if (calendarCropFilter === "All") return generalTasks;
    return generalTasks.filter((t) => t.cropName === calendarCropFilter);
  }, [generalTasks, calendarCropFilter]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bgPrimary }]}>
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.heading, { color: colors.textPrimary }]}>
            Tasks &amp; Calendar
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            {stats.pendingCount ?? 0} pending • {stats.completedCount ?? 0} done
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setModalOpen(true)}
        >
          <Plus size={16} color="#fff" />
          <Text style={styles.addBtnText}>Add Task</Text>
        </TouchableOpacity>
      </View>

      {offlineInfo && (
        <View style={[styles.offlineBanner, { marginHorizontal: 16 }]}>
          <WifiOff size={14} color="#f59e0b" />
          <Text style={styles.offlineText}>
            Offline Mode • Cached {offlineInfo}
          </Text>
        </View>
      )}

      {/* Mode Switcher: My Tasks vs Crop Calendar */}
      <View
        style={[
          styles.modeTabs,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => setViewMode("my_tasks")}
          style={[
            styles.modeTab,
            viewMode === "my_tasks" && { backgroundColor: colors.brandLight },
          ]}
        >
          <Text
            style={[
              styles.modeTabText,
              {
                color: viewMode === "my_tasks" ? "#13200B" : colors.textSecondary,
              },
            ]}
          >
            My Tasks ({activities.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setViewMode("calendar")}
          style={[
            styles.modeTab,
            viewMode === "calendar" && { backgroundColor: colors.brandLight },
          ]}
        >
          <Text
            style={[
              styles.modeTabText,
              {
                color: viewMode === "calendar" ? "#13200B" : colors.textSecondary,
              },
            ]}
          >
            Crop Calendar ({generalTasks.length})
          </Text>
        </TouchableOpacity>
      </View>

      {viewMode === "my_tasks" ? (
        <>
          <View style={styles.chipRow}>
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.id;
              return (
                <TouchableOpacity
                  key={f.id}
                  onPress={() => setStatusFilter(f.id)}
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

          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#10b981" />
            </View>
          ) : (
            <FlatList
              data={filteredActivities}
              keyExtractor={(item) => item._id}
              contentContainerStyle={styles.list}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    loadTasks();
                  }}
                  tintColor="#10b981"
                />
              }
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <Text
                    style={{
                      color: colors.textSecondary,
                      textAlign: "center",
                      fontSize: 13,
                    }}
                  >
                    No personal tasks yet.
                  </Text>
                  {crops.length > 0 && (
                    <TouchableOpacity
                      disabled={generating}
                      onPress={() => handleGenerateSchedule(crops[0]._id)}
                      style={[
                        styles.genBtn,
                        { backgroundColor: colors.brandLight },
                      ]}
                    >
                      <Sparkles size={15} color="#13200B" />
                      <Text
                        style={{
                          color: "#13200B",
                          fontWeight: "700",
                          fontSize: 13,
                        }}
                      >
                        {generating
                          ? "Generating..."
                          : `Generate Schedule for ${crops[0].cropName}`}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              }
              renderItem={({ item }) => {
                const done = item.status === "completed";
                const rawDate = item.dueDate || item.scheduledDate;
                const dateStr = rawDate
                  ? new Date(rawDate).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })
                  : "";
                return (
                  <View
                    style={[
                      styles.taskCard,
                      {
                        backgroundColor: colors.bgSurface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      onPress={() => handleToggle(item._id)}
                      style={styles.checkBtn}
                    >
                      {done ? (
                        <CheckCircle2 size={22} color="#10b981" />
                      ) : (
                        <Circle size={22} color={colors.textMuted} />
                      )}
                    </TouchableOpacity>

                    <View style={{ flex: 1, gap: 3 }}>
                      <Text
                        style={{
                          color: done ? colors.textMuted : colors.textPrimary,
                          fontSize: 14,
                          fontWeight: "600",
                          textDecorationLine: done ? "line-through" : "none",
                        }}
                      >
                        {item.title}
                      </Text>
                      <View style={styles.metaRow}>
                        <Calendar size={12} color={colors.textMuted} />
                        <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                          {dateStr || "Scheduled"} • {item.activityType || "care"}
                          {item.crop?.cropName ? ` • ${item.crop.cropName}` : ""}
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      onPress={() => handleDelete(item._id)}
                      style={{ padding: 6 }}
                    >
                      <Trash2 size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                );
              }}
            />
          )}
        </>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 44 }}
            contentContainerStyle={styles.chipRow}
          >
            {calendarCrops.map((cName) => {
              const active = calendarCropFilter === cName;
              return (
                <TouchableOpacity
                  key={cName}
                  onPress={() => setCalendarCropFilter(cName)}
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
                      fontSize: 12,
                      fontWeight: active ? "700" : "500",
                    }}
                  >
                    {cName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <FlatList
            data={filteredCalendar}
            keyExtractor={(item, idx) => item._id || `gen_${idx}`}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadTasks();
                }}
                tintColor="#10b981"
              />
            }
            ListEmptyComponent={
              <Text
                style={{
                  color: colors.textSecondary,
                  textAlign: "center",
                  marginTop: 32,
                }}
              >
                No crop calendar templates found.
              </Text>
            }
            renderItem={({ item }) => (
              <View
                style={[
                  styles.calCard,
                  {
                    backgroundColor: colors.bgSurface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.metaRow}>
                    <Sprout size={14} color="#10b981" />
                    <Text
                      style={{
                        color: "#10b981",
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      {item.cropName} • Day {item.dayOffset ?? 0}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: 11,
                      fontWeight: "700",
                      textTransform: "uppercase",
                    }}
                  >
                    {item.activityType || "care"}
                  </Text>
                </View>

                <Text
                  style={{
                    color: colors.textPrimary,
                    fontSize: 14,
                    fontWeight: "700",
                  }}
                >
                  {item.title}
                </Text>

                {item.growthStage ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    Stage: {item.growthStage}
                  </Text>
                ) : null}

                {item.dosage ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    Dosage: {item.dosage}
                  </Text>
                ) : null}

                {item.notes ? (
                  <Text
                    style={{
                      color: colors.textSecondary,
                      fontSize: 12,
                      lineHeight: 17,
                    }}
                  >
                    {item.notes}
                  </Text>
                ) : null}
              </View>
            )}
          />
        </>
      )}

      {/* ADD TASK MODAL */}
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
                New Farm Task
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
              Select Crop *
            </Text>
            {crops.length === 0 ? (
              <Text style={{ color: "#f59e0b", fontSize: 12 }}>
                Add a crop on one of your farms first to create personal tasks.
              </Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {crops.map((c) => {
                  const active = selectedCropId === c._id;
                  return (
                    <TouchableOpacity
                      key={c._id}
                      onPress={() => setSelectedCropId(c._id)}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? "#10b981" : colors.border,
                          backgroundColor: active
                            ? "rgba(16,185,129,0.16)"
                            : colors.bgSurfaceSubtle,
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
                        {c.cropName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurfaceSubtle,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="Task title (e.g. Drip irrigation & neem spray)"
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={setTitle}
            />

            <View style={styles.chipRowNoPad}>
              {["irrigation", "fertilizer", "spray", "weeding", "harvest"].map((type) => {
                const active = activityType === type;
                return (
                  <TouchableOpacity
                    key={type}
                    onPress={() => setActivityType(type)}
                    style={[
                      styles.chip,
                      {
                        borderColor: active ? "#10b981" : colors.border,
                        backgroundColor: active
                          ? "rgba(16,185,129,0.16)"
                          : colors.bgSurfaceSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? "#10b981" : colors.textSecondary,
                        fontSize: 12,
                        textTransform: "capitalize",
                        fontWeight: active ? "700" : "500",
                      }}
                    >
                      {type}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <DatePickerInput
              label="Due Date (YYYY-MM-DD)"
              inputBg={colors.bgSurfaceSubtle}
              value={dueDate}
              onChange={setDueDate}
            />

            <TouchableOpacity
              style={[styles.saveBtn, saving && { opacity: 0.65 }]}
              onPress={handleCreateTask}
              disabled={saving}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
                {saving ? "Saving..." : "Save Task"}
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
    paddingTop: 16,
    paddingBottom: 10,
  },
  heading: { fontSize: 21, fontWeight: "700" },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#059669",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "rgba(245,158,11,0.12)",
    marginBottom: 8,
  },
  offlineText: { color: "#f59e0b", fontSize: 12, fontWeight: "600" },
  modeTabs: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: "center",
  },
  modeTabText: { fontSize: 12, fontWeight: "700" },
  chipRow: { flexDirection: "row", gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  chipRowNoPad: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  emptyWrap: { alignItems: "center", marginTop: 32, gap: 12 },
  genBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  taskCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 13,
  },
  calCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  checkBtn: { padding: 2 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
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
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  saveBtn: {
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 4,
  },
});
