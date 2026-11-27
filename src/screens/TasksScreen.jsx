import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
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
} from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import { fetchWithCache, formatCacheTime } from "../utils/offlineCache";

const STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "completed", label: "Completed" },
];

export default function TasksScreen() {
  const { colors } = useTheme();

  const [activities, setActivities] = useState([]);
  const [stats, setStats] = useState({});
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineInfo, setOfflineInfo] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [activityType, setActivityType] = useState("irrigation");
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));

  const loadTasks = useCallback(async () => {
    try {
      const res = await fetchWithCache("tasks_all", async () => {
        const r = await api.get("/activities");
        return r.data || { activities: [], stats: {} };
      });
      setActivities(res.data?.activities || []);
      setStats(res.data?.stats || {});
      setOfflineInfo(res.fromCache ? formatCacheTime(res.updatedAt) : null);
    } catch (err) {
      console.warn("Load tasks failed:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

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
    if (title.trim().length < 2) {
      Alert.alert("Required", "Enter a task title.");
      return;
    }
    setSaving(true);
    try {
      await api.post("/activities", {
        title: title.trim(),
        activityType,
        scheduledDate: dueDate,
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

  const filtered = activities.filter((a) => {
    if (statusFilter === "all") return true;
    return (a.status || "pending").toLowerCase() === statusFilter;
  });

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
        <TouchableOpacity style={styles.addBtn} onPress={() => setModalOpen(true)}>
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
                  backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurface,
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
          data={filtered}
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
            <Text style={{ color: colors.textSecondary, textAlign: "center", marginTop: 32 }}>
              No tasks in this view.
            </Text>
          }
          renderItem={({ item }) => {
            const done = item.status === "completed";
            const dateStr = item.scheduledDate
              ? new Date(item.scheduledDate).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })
              : "";
            return (
              <View
                style={[
                  styles.taskCard,
                  { backgroundColor: colors.bgSurface, borderColor: colors.border },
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
                    </Text>
                  </View>
                </View>

                <TouchableOpacity onPress={() => handleDelete(item._id)} style={{ padding: 6 }}>
                  <Trash2 size={16} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            );
          }}
        />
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

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurfaceSubtle,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.textMuted}
              value={dueDate}
              onChangeText={setDueDate}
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
    paddingTop: 14,
    paddingBottom: 10,
  },
  heading: { fontSize: 20, fontWeight: "700" },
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
  chipRow: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  chipRowNoPad: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  taskCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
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
