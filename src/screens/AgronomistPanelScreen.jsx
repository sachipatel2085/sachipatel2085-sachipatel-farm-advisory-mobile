import React, { useCallback, useEffect, useState } from "react";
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
  Sparkles,
  Calendar,
  Plus,
  Pencil,
  Trash2,
  X,
  Clock,
  ShieldCheck,
  RefreshCw,
} from "lucide-react-native";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

const PRIORITIES_RULE = ["green", "yellow", "red"];
const PRIORITIES_TASK = ["low", "medium", "high"];
const ACTIVITY_TYPES = [
  "irrigation",
  "fertilizer",
  "spray",
  "weeding",
  "scouting",
  "harvest",
  "general",
];

export default function AgronomistPanelScreen() {
  const { user, refreshUser } = useAuth();
  const { colors } = useTheme();

  const isAdmin = user?.role === "admin" || user?.role === "moderator";
  const isApproved =
    isAdmin ||
    (user?.role === "agronomist" && user?.agronomistStatus === "approved");

  const [tab, setTab] = useState("advisories"); // advisories | tasks
  const [rules, setRules] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Advisory Rule Modal
  const [ruleModal, setRuleModal] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [ruleForm, setRuleForm] = useState({
    cropName: "",
    minDay: "0",
    maxDay: "30",
    category: "nutrition",
    priority: "green",
    message: "",
  });

  // General Task Modal
  const [taskModal, setTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm, setTaskForm] = useState({
    cropName: "",
    title: "",
    dayOffset: "1",
    activityType: "irrigation",
    priority: "medium",
    growthStage: "",
    dosage: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!isApproved) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [rulesRes, tasksRes] = await Promise.all([
        api.get("/admin/advisory-rules"),
        api.get("/admin/general-tasks"),
      ]);
      setRules(rulesRes.data?.rules || rulesRes.data || []);
      setTasks(tasksRes.data?.tasks || tasksRes.data || []);
    } catch (err) {
      console.warn("Agronomist load error:", err?.response?.data?.message || err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isApproved]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openRuleModal = (rule = null) => {
    if (rule) {
      setEditingRule(rule);
      setRuleForm({
        cropName: rule.cropName || "",
        minDay: String(rule.minDay ?? 0),
        maxDay: String(rule.maxDay ?? 30),
        category: rule.category || "nutrition",
        priority: rule.priority || "green",
        message: rule.message || "",
      });
    } else {
      setEditingRule(null);
      setRuleForm({
        cropName: "",
        minDay: "0",
        maxDay: "30",
        category: "nutrition",
        priority: "green",
        message: "",
      });
    }
    setRuleModal(true);
  };

  const saveRule = async () => {
    if (!ruleForm.cropName.trim() || !ruleForm.message.trim()) {
      Alert.alert("Required", "Crop name and advisory message are required.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        cropName: ruleForm.cropName.trim(),
        minDay: Number(ruleForm.minDay) || 0,
        maxDay: Number(ruleForm.maxDay) || 30,
        category: ruleForm.category.trim() || "general",
        priority: ruleForm.priority,
        message: ruleForm.message.trim(),
      };
      if (editingRule?._id) {
        await api.put(`/admin/advisory-rules/${editingRule._id}`, payload);
      } else {
        await api.post("/admin/advisory-rules", payload);
      }
      setRuleModal(false);
      loadData();
    } catch (err) {
      Alert.alert("Error", err?.response?.data?.message || "Failed to save rule.");
    } finally {
      setSaving(false);
    }
  };

  const deleteRule = (rule) => {
    Alert.alert("Delete Advisory", `Delete ${rule.cropName} advisory?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await api.delete(`/admin/advisory-rules/${rule._id}`);
          loadData();
        },
      },
    ]);
  };

  const openTaskModal = (task = null) => {
    if (task) {
      setEditingTask(task);
      setTaskForm({
        cropName: task.cropName || "",
        title: task.title || "",
        dayOffset: String(task.dayOffset ?? 1),
        activityType: task.activityType || "irrigation",
        priority: task.priority || "medium",
        growthStage: task.growthStage || "",
        dosage: task.dosage || "",
        notes: task.notes || "",
      });
    } else {
      setEditingTask(null);
      setTaskForm({
        cropName: "",
        title: "",
        dayOffset: "1",
        activityType: "irrigation",
        priority: "medium",
        growthStage: "",
        dosage: "",
        notes: "",
      });
    }
    setTaskModal(true);
  };

  const saveTask = async () => {
    if (!taskForm.cropName.trim() || !taskForm.title.trim()) {
      Alert.alert("Required", "Crop name and task title are required.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        cropName: taskForm.cropName.trim(),
        title: taskForm.title.trim(),
        dayOffset: Number(taskForm.dayOffset) || 0,
        activityType: taskForm.activityType,
        priority: taskForm.priority,
        growthStage: taskForm.growthStage.trim(),
        dosage: taskForm.dosage.trim(),
        notes: taskForm.notes.trim(),
      };
      if (editingTask?._id) {
        await api.put(`/admin/general-tasks/${editingTask._id}`, payload);
      } else {
        await api.post("/admin/general-tasks", payload);
      }
      setTaskModal(false);
      loadData();
    } catch (err) {
      Alert.alert("Error", err?.response?.data?.message || "Failed to save task.");
    } finally {
      setSaving(false);
    }
  };

  const deleteTask = (task) => {
    Alert.alert("Delete Task", `Delete "${task.title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await api.delete(`/admin/general-tasks/${task._id}`);
          loadData();
        },
      },
    ]);
  };

  if (!isApproved) {
    const isRejected = user?.agronomistStatus === "rejected";
    return (
      <View style={[styles.centerBox, { backgroundColor: colors.bgPrimary }]}>
        <View
          style={[
            styles.pendingCard,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <Clock size={36} color={isRejected ? "#ef4444" : "#d97706"} />
          <Text style={[styles.pendingTitle, { color: colors.textPrimary }]}>
            {isRejected
              ? "Agronomist Application Rejected"
              : "Pending Admin Approval"}
          </Text>
          <Text style={[styles.pendingDesc, { color: colors.textSecondary }]}>
            {isRejected
              ? "Your agronomist application was not approved. Please contact the platform administrator."
              : "Your Agronomist account is awaiting administrator approval. Once approved, you can publish crop advisories and general crop calendar tasks for all farmers."}
          </Text>
          <TouchableOpacity
            onPress={() => refreshUser?.()}
            style={[styles.refreshBtn, { backgroundColor: colors.brandLight }]}
          >
            <RefreshCw size={15} color="#13200B" />
            <Text style={{ color: "#13200B", fontWeight: "700", fontSize: 13 }}>
              Refresh Approval Status
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bgPrimary }]}>
      <View style={styles.header}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <View style={styles.rowInline}>
            <ShieldCheck size={18} color="#10b981" />
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Agronomist Panel
            </Text>
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            Manage crop advisories &amp; standard crop calendar tasks
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => (tab === "advisories" ? openRuleModal() : openTaskModal())}
          style={[styles.addBtn, { backgroundColor: colors.brandLight }]}
        >
          <Plus size={16} color="#13200B" />
          <Text style={{ color: "#13200B", fontWeight: "700", fontSize: 12 }}>
            Add {tab === "advisories" ? "Rule" : "Task"}
          </Text>
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.tabBar,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => setTab("advisories")}
          style={[
            styles.tabItem,
            tab === "advisories" && { backgroundColor: colors.brandLight },
          ]}
        >
          <Text
            style={[
              styles.tabText,
              { color: tab === "advisories" ? "#13200B" : colors.textSecondary },
            ]}
          >
            Advisories ({rules.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab("tasks")}
          style={[
            styles.tabItem,
            tab === "tasks" && { backgroundColor: colors.brandLight },
          ]}
        >
          <Text
            style={[
              styles.tabText,
              { color: tab === "tasks" ? "#13200B" : colors.textSecondary },
            ]}
          >
            General Tasks ({tasks.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#10b981" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
              tintColor="#10b981"
            />
          }
        >
          {tab === "advisories"
            ? rules.map((r) => (
                <View
                  key={r._id}
                  style={[
                    styles.card,
                    { backgroundColor: colors.bgSurface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <View style={styles.rowInline}>
                      <Sparkles size={14} color="#10b981" />
                      <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 14 }}>
                        {r.cropName} (Day {r.minDay}–{r.maxDay})
                      </Text>
                    </View>
                    <View style={styles.rowInline}>
                      <TouchableOpacity onPress={() => openRuleModal(r)} style={styles.iconBtn}>
                        <Pencil size={14} color={colors.brand} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteRule(r)} style={styles.iconBtn}>
                        <Trash2 size={14} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {r.category || "general"} • Priority: {r.priority}
                  </Text>
                  <Text style={{ color: colors.textPrimary, fontSize: 13, lineHeight: 18 }}>
                    {r.message}
                  </Text>
                </View>
              ))
            : tasks.map((t) => (
                <View
                  key={t._id}
                  style={[
                    styles.card,
                    { backgroundColor: colors.bgSurface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <View style={styles.rowInline}>
                      <Calendar size={14} color="#10b981" />
                      <Text style={{ color: "#10b981", fontWeight: "700", fontSize: 12 }}>
                        {t.cropName} • Day {t.dayOffset}
                      </Text>
                    </View>
                    <View style={styles.rowInline}>
                      <TouchableOpacity onPress={() => openTaskModal(t)} style={styles.iconBtn}>
                        <Pencil size={14} color={colors.brand} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteTask(t)} style={styles.iconBtn}>
                        <Trash2 size={14} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 14 }}>
                    {t.title}
                  </Text>
                  {t.dosage ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                      Dosage: {t.dosage}
                    </Text>
                  ) : null}
                  {t.notes ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                      {t.notes}
                    </Text>
                  ) : null}
                </View>
              ))}
        </ScrollView>
      )}

      {/* RULE MODAL */}
      <Modal visible={ruleModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                {editingRule ? "Edit Advisory Rule" : "New Advisory Rule"}
              </Text>
              <TouchableOpacity onPress={() => setRuleModal(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              <TextInput
                placeholder="Crop Name (e.g. Tomato)"
                placeholderTextColor={colors.textMuted}
                value={ruleForm.cropName}
                onChangeText={(v) => setRuleForm((p) => ({ ...p, cropName: v }))}
                style={[styles.input, { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TextInput
                  placeholder="Min Day"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  value={ruleForm.minDay}
                  onChangeText={(v) => setRuleForm((p) => ({ ...p, minDay: v }))}
                  style={[styles.input, { flex: 1, backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
                />
                <TextInput
                  placeholder="Max Day"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  value={ruleForm.maxDay}
                  onChangeText={(v) => setRuleForm((p) => ({ ...p, maxDay: v }))}
                  style={[styles.input, { flex: 1, backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
                />
              </View>
              <TextInput
                placeholder="Category (nutrition, pest, disease, irrigation, harvest)"
                placeholderTextColor={colors.textMuted}
                value={ruleForm.category}
                onChangeText={(v) => setRuleForm((p) => ({ ...p, category: v }))}
                style={[styles.input, { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
              />
              <View style={{ flexDirection: "row", gap: 8 }}>
                {PRIORITIES_RULE.map((p) => (
                  <TouchableOpacity
                    key={p}
                    onPress={() => setRuleForm((prev) => ({ ...prev, priority: p }))}
                    style={[
                      styles.chip,
                      {
                        borderColor: ruleForm.priority === p ? "#10b981" : colors.border,
                        backgroundColor: ruleForm.priority === p ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                      },
                    ]}
                  >
                    <Text style={{ color: ruleForm.priority === p ? "#10b981" : colors.textSecondary, fontSize: 12, textTransform: "capitalize" }}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                placeholder="Advisory message..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                value={ruleForm.message}
                onChangeText={(v) => setRuleForm((p) => ({ ...p, message: v }))}
                style={[styles.input, { minHeight: 80, textAlignVertical: "top", backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
              />
              <TouchableOpacity
                disabled={saving}
                onPress={saveRule}
                style={[styles.saveBtn, { backgroundColor: colors.brandLight }]}
              >
                <Text style={{ color: "#13200B", fontWeight: "800" }}>
                  {saving ? "Saving..." : "Save Advisory Rule"}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* GENERAL TASK MODAL */}
      <Modal visible={taskModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                {editingTask ? "Edit General Task" : "New General Task"}
              </Text>
              <TouchableOpacity onPress={() => setTaskModal(false)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              <TextInput
                placeholder="Crop Name (e.g. Tomato)"
                placeholderTextColor={colors.textMuted}
                value={taskForm.cropName}
                onChangeText={(v) => setTaskForm((p) => ({ ...p, cropName: v }))}
                style={[styles.input, { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
              />
              <TextInput
                placeholder="Task Title"
                placeholderTextColor={colors.textMuted}
                value={taskForm.title}
                onChangeText={(v) => setTaskForm((p) => ({ ...p, title: v }))}
                style={[styles.input, { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TextInput
                  placeholder="Day Offset (e.g. 20)"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  value={taskForm.dayOffset}
                  onChangeText={(v) => setTaskForm((p) => ({ ...p, dayOffset: v }))}
                  style={[styles.input, { flex: 1, backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
                />
                <TextInput
                  placeholder="Growth Stage"
                  placeholderTextColor={colors.textMuted}
                  value={taskForm.growthStage}
                  onChangeText={(v) => setTaskForm((p) => ({ ...p, growthStage: v }))}
                  style={[styles.input, { flex: 1, backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
                />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {ACTIVITY_TYPES.map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setTaskForm((p) => ({ ...p, activityType: t }))}
                    style={[
                      styles.chip,
                      {
                        borderColor: taskForm.activityType === t ? "#10b981" : colors.border,
                        backgroundColor: taskForm.activityType === t ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                      },
                    ]}
                  >
                    <Text style={{ color: taskForm.activityType === t ? "#10b981" : colors.textSecondary, fontSize: 12, textTransform: "capitalize" }}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {PRIORITIES_TASK.map((p) => (
                  <TouchableOpacity
                    key={p}
                    onPress={() => setTaskForm((prev) => ({ ...prev, priority: p }))}
                    style={[
                      styles.chip,
                      {
                        borderColor: taskForm.priority === p ? "#10b981" : colors.border,
                        backgroundColor: taskForm.priority === p ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                      },
                    ]}
                  >
                    <Text style={{ color: taskForm.priority === p ? "#10b981" : colors.textSecondary, fontSize: 12, textTransform: "capitalize" }}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                placeholder="Dosage (optional)"
                placeholderTextColor={colors.textMuted}
                value={taskForm.dosage}
                onChangeText={(v) => setTaskForm((p) => ({ ...p, dosage: v }))}
                style={[styles.input, { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
              />
              <TextInput
                placeholder="Notes (optional)"
                placeholderTextColor={colors.textMuted}
                multiline
                value={taskForm.notes}
                onChangeText={(v) => setTaskForm((p) => ({ ...p, notes: v }))}
                style={[styles.input, { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border, color: colors.textPrimary }]}
              />
              <TouchableOpacity
                disabled={saving}
                onPress={saveTask}
                style={[styles.saveBtn, { backgroundColor: colors.brandLight }]}
              >
                <Text style={{ color: "#13200B", fontWeight: "800" }}>
                  {saving ? "Saving..." : "Save General Task"}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerBox: { flex: 1, justifyContent: "center", padding: 20 },
  pendingCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  pendingTitle: { fontSize: 18, fontWeight: "800", textAlign: "center" },
  pendingDesc: { fontSize: 13, lineHeight: 20, textAlign: "center" },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 6,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  title: { fontSize: 19, fontWeight: "800" },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    flexShrink: 0,
  },
  tabBar: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabItem: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: "center" },
  tabText: { fontSize: 12, fontWeight: "700" },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowInline: { flexDirection: "row", alignItems: "center", gap: 6 },
  iconBtn: { padding: 6 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 18,
    maxHeight: "86%",
    gap: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: "800" },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  saveBtn: { paddingVertical: 13, borderRadius: 12, alignItems: "center", marginTop: 6 },
});
