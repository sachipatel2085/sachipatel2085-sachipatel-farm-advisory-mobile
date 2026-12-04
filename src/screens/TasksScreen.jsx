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
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  WifiOff,
  Trash2,
  Sparkles,
  Sprout,
  AlertTriangle,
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

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const pad2 = (n) => String(n).padStart(2, "0");

const toLocalISO = (dateInput) => {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return "";
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
};

const getTaskPillColors = (task) => {
  if (task.status === "completed") {
    return { bg: "rgba(16,185,129,0.16)", dot: "#10b981", text: "#047857" };
  }
  const type = (task.activityType || "").toLowerCase();
  if (type === "spray" || task.priority === "high") {
    return { bg: "rgba(244,63,94,0.14)", dot: "#f43f5e", text: "#be123c" };
  }
  if (type === "irrigation" || type === "scouting") {
    return { bg: "rgba(56,189,248,0.16)", dot: "#0284c7", text: "#0369a1" };
  }
  if (type === "fertilizer") {
    return { bg: "rgba(245,158,11,0.16)", dot: "#d97706", text: "#b45309" };
  }
  return { bg: "rgba(122,201,45,0.18)", dot: "#2E6F24", text: "#182611" };
};

export default function TasksScreen() {
  const { colors } = useTheme();
  const todayISO = toLocalISO(new Date());

  const [viewMode, setViewMode] = useState("calendar"); // calendar | my_tasks | guide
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

  // Interactive calendar state
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayISO);

  // Task Details Modal
  const [detailTask, setDetailTask] = useState(null);

  // Add task modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedCropId, setSelectedCropId] = useState("");
  const [title, setTitle] = useState("");
  const [activityType, setActivityType] = useState("irrigation");
  const [dueDate, setDueDate] = useState(todayISO);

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
      const res = await api.patch(`/activities/${id}/toggle`);
      if (detailTask && detailTask._id === id) {
        const updatedStatus =
          res?.data?.activity?.status ||
          (detailTask.status === "completed" ? "pending" : "completed");
        setDetailTask((prev) => (prev ? { ...prev, status: updatedStatus } : null));
      }
      loadTasks();
    } catch (err) {
      Alert.alert("Offline / Error", "Could not update task status right now.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/activities/${id}`);
      if (detailTask && detailTask._id === id) {
        setDetailTask(null);
      }
      loadTasks();
    } catch (err) {
      Alert.alert("Error", "Could not delete task.");
    }
  };

  const openAddModal = () => {
    setDueDate(selectedDate || todayISO);
    setModalOpen(true);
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
      setSelectedDate(dueDate);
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
      Alert.alert("Schedule Generated", "Standard crop care tasks added to your calendar.");
    } catch (err) {
      Alert.alert(
        "Info",
        err?.response?.data?.message || "Could not generate schedule for this crop."
      );
    } finally {
      setGenerating(false);
    }
  };

  // Group tasks by YYYY-MM-DD for calendar pills & per-date list
  const tasksByDate = useMemo(() => {
    const map = {};
    for (const act of activities) {
      const iso = toLocalISO(act.dueDate || act.scheduledDate);
      if (!iso) continue;
      if (!map[iso]) map[iso] = [];
      map[iso].push(act);
    }
    return map;
  }, [activities]);

  const selectedDateTasks = useMemo(
    () => tasksByDate[selectedDate] || [],
    [tasksByDate, selectedDate]
  );

  // Build 35/42-cell grid including leading & trailing month padding days
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const cells = [];

    for (let i = firstDay - 1; i >= 0; i -= 1) {
      const dayNum = prevMonthDays - i;
      const d = new Date(viewYear, viewMonth - 1, dayNum);
      cells.push({
        day: dayNum,
        iso: toLocalISO(d),
        inMonth: false,
      });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        day: d,
        iso: `${viewYear}-${pad2(viewMonth + 1)}-${pad2(d)}`,
        inMonth: true,
      });
    }
    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const needed = 7 - remainder;
      for (let d = 1; d <= needed; d += 1) {
        const dt = new Date(viewYear, viewMonth + 1, d);
        cells.push({
          day: d,
          iso: toLocalISO(dt),
          inMonth: false,
        });
      }
    }
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    const d = new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedDate(todayISO);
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

  const filteredCalendarGuide = useMemo(() => {
    if (calendarCropFilter === "All") return generalTasks;
    return generalTasks.filter((t) => t.cropName === calendarCropFilter);
  }, [generalTasks, calendarCropFilter]);

  const renderTaskRow = (item) => {
    const done = item.status === "completed";
    const rawDate = item.dueDate || item.scheduledDate;
    const dateStr = rawDate
      ? new Date(rawDate).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
        })
      : "";
    return (
      <TouchableOpacity
        key={item._id}
        activeOpacity={0.85}
        onPress={() => setDetailTask(item)}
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
            <CalendarIcon size={12} color={colors.textMuted} />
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
      </TouchableOpacity>
    );
  };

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
        <TouchableOpacity style={styles.addBtn} onPress={openAddModal}>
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

      {/* Mode Switcher: Calendar | All | Guide */}
      <View
        style={[
          styles.modeTabs,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        {[
          { key: "calendar", label: "Calendar" },
          { key: "my_tasks", label: `All (${activities.length})` },
          { key: "guide", label: `Guide (${generalTasks.length})` },
        ].map((tab) => {
          const active = viewMode === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setViewMode(tab.key)}
              style={[
                styles.modeTab,
                active && { backgroundColor: colors.brandLight },
              ]}
            >
              <Text
                style={[
                  styles.modeTabText,
                  { color: active ? "#13200B" : colors.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* INTERACTIVE CALENDAR TAB (Bordered Grid with Task Title Pills) */}
      {viewMode === "calendar" && (
        <ScrollView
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
        >
          <View
            style={[
              styles.calBox,
              { backgroundColor: colors.bgSurface, borderColor: colors.border },
            ]}
          >
            {/* Month Header */}
            <View style={styles.rowBetween}>
              <TouchableOpacity
                onPress={prevMonth}
                style={[
                  styles.navBtn,
                  { backgroundColor: colors.bgSurfaceSubtle },
                ]}
              >
                <ChevronLeft size={18} color={colors.textPrimary} />
              </TouchableOpacity>

              <Text style={[styles.monthTitle, { color: colors.textPrimary }]}>
                {MONTHS[viewMonth]} {viewYear}
              </Text>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <TouchableOpacity
                  onPress={jumpToToday}
                  style={[
                    styles.todayPill,
                    { backgroundColor: colors.bgSurfaceSubtle },
                  ]}
                >
                  <Text
                    style={{
                      color: colors.brand,
                      fontSize: 11,
                      fontWeight: "700",
                    }}
                  >
                    Today
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={nextMonth}
                  style={[
                    styles.navBtn,
                    { backgroundColor: colors.bgSurfaceSubtle },
                  ]}
                >
                  <ChevronRight size={18} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Weekday Headers */}
            <View style={[styles.weekRow, { borderBottomColor: colors.border }]}>
              {WEEKDAYS.map((wd) => (
                <Text
                  key={wd}
                  style={[styles.weekCell, { color: colors.textMuted }]}
                >
                  {wd}
                </Text>
              ))}
            </View>

            {/* Bordered Days Grid with Task Title Pills */}
            <View style={styles.daysGrid}>
              {calendarCells.map((cell) => {
                const dayTasks = tasksByDate[cell.iso] || [];
                const isSelected = selectedDate === cell.iso;
                const isToday = cell.iso === todayISO;

                return (
                  <TouchableOpacity
                    key={cell.iso}
                    activeOpacity={0.8}
                    onPress={() => setSelectedDate(cell.iso)}
                    style={[
                      styles.gridDayCell,
                      {
                        borderColor: isSelected
                          ? "#10b981"
                          : isToday
                          ? "#f59e0b"
                          : colors.border,
                        borderWidth: isSelected || isToday ? 1.5 : 0.75,
                        backgroundColor: !cell.inMonth
                          ? colors.bgPrimary
                          : isSelected
                          ? "rgba(16,185,129,0.08)"
                          : colors.bgSurface,
                      },
                    ]}
                  >
                    <View style={styles.dayCellTop}>
                      <View
                        style={[
                          styles.dayNumCircle,
                          isToday && { backgroundColor: "#f59e0b" },
                          isSelected && !isToday && { backgroundColor: "#10b981" },
                        ]}
                      >
                        <Text
                          style={{
                            color:
                              isToday || isSelected
                                ? "#ffffff"
                                : cell.inMonth
                                ? colors.textPrimary
                                : colors.textMuted,
                            fontSize: 10,
                            fontWeight: "800",
                          }}
                        >
                          {cell.day}
                        </Text>
                      </View>
                      {dayTasks.length > 0 && (
                        <View
                          style={[
                            styles.cellDot,
                            {
                              backgroundColor: dayTasks.some(
                                (t) => t.status !== "completed"
                              )
                                ? "#10b981"
                                : colors.textMuted,
                            },
                          ]}
                        />
                      )}
                    </View>

                    <View style={styles.pillsStack}>
                      {dayTasks.slice(0, 2).map((t) => {
                        const pill = getTaskPillColors(t);
                        return (
                          <TouchableOpacity
                            key={t._id}
                            activeOpacity={0.75}
                            onPress={() => {
                              setSelectedDate(cell.iso);
                              setDetailTask(t);
                            }}
                            style={[styles.cellPill, { backgroundColor: pill.bg }]}
                          >
                            <View
                              style={[
                                styles.cellPillDot,
                                { backgroundColor: pill.dot },
                              ]}
                            />
                            <Text
                              numberOfLines={1}
                              style={[styles.cellPillText, { color: pill.text }]}
                            >
                              {t.title}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                      {dayTasks.length > 2 && (
                        <Text
                          style={{
                            fontSize: 8,
                            fontWeight: "700",
                            color: colors.textMuted,
                          }}
                        >
                          +{dayTasks.length - 2} more
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Tasks for Selected Date */}
          <View style={styles.selectedHeader}>
            <Text style={[styles.selectedTitle, { color: colors.textPrimary }]}>
              Tasks on{" "}
              {new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              Tap a task for full details
            </Text>
          </View>

          {loading ? (
            <ActivityIndicator
              size="large"
              color="#10b981"
              style={{ marginTop: 20 }}
            />
          ) : selectedDateTasks.length === 0 ? (
            <View
              style={[
                styles.emptyDateCard,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                No tasks scheduled on this date.
              </Text>
              <TouchableOpacity
                onPress={openAddModal}
                style={[styles.genBtn, { backgroundColor: colors.bgSurfaceSubtle }]}
              >
                <Plus size={14} color={colors.brand} />
                <Text
                  style={{ color: colors.brand, fontWeight: "700", fontSize: 12 }}
                >
                  Add Task for {selectedDate}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            selectedDateTasks.map((item) => renderTaskRow(item))
          )}
        </ScrollView>
      )}

      {/* ALL TASKS LIST TAB */}
      {viewMode === "my_tasks" && (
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
              renderItem={({ item }) => renderTaskRow(item)}
            />
          )}
        </>
      )}

      {/* CROP GUIDE TAB */}
      {viewMode === "guide" && (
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
            data={filteredCalendarGuide}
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

      {/* TASK DETAILS MODAL */}
      <Modal
        visible={!!detailTask}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailTask(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.bgSurface,
                borderColor: colors.border,
                maxHeight: "86%",
              },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                Task Details
              </Text>
              <TouchableOpacity onPress={() => setDetailTask(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {detailTask && (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
              >
                <View style={styles.detailBadges}>
                  <View
                    style={[
                      styles.detailBadge,
                      {
                        backgroundColor:
                          detailTask.status === "completed"
                            ? "rgba(16,185,129,0.16)"
                            : "rgba(245,158,11,0.16)",
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color:
                          detailTask.status === "completed"
                            ? "#10b981"
                            : "#d97706",
                        fontSize: 11,
                        fontWeight: "800",
                        textTransform: "uppercase",
                      }}
                    >
                      {detailTask.status || "pending"}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.detailBadge,
                      { backgroundColor: colors.bgSurfaceSubtle },
                    ]}
                  >
                    <Text
                      style={{
                        color: colors.textSecondary,
                        fontSize: 11,
                        fontWeight: "700",
                        textTransform: "uppercase",
                      }}
                    >
                      {detailTask.activityType || "care"}
                    </Text>
                  </View>

                  {detailTask.priority ? (
                    <View
                      style={[
                        styles.detailBadge,
                        { backgroundColor: colors.bgSurfaceSubtle },
                      ]}
                    >
                      <Text
                        style={{
                          color: colors.textSecondary,
                          fontSize: 11,
                          fontWeight: "700",
                          textTransform: "uppercase",
                        }}
                      >
                        {detailTask.priority} priority
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Text
                  style={{
                    color: colors.textPrimary,
                    fontSize: 18,
                    fontWeight: "800",
                  }}
                >
                  {detailTask.title}
                </Text>

                <View
                  style={[
                    styles.detailMetaBox,
                    {
                      backgroundColor: colors.bgSurfaceSubtle,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                    <Text style={{ fontWeight: "700", color: colors.textPrimary }}>
                      Scheduled Date:{" "}
                    </Text>
                    {toLocalISO(detailTask.dueDate || detailTask.scheduledDate) ||
                      "--"}
                  </Text>
                  {detailTask.crop?.cropName ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                      <Text style={{ fontWeight: "700", color: colors.textPrimary }}>
                        Crop:{" "}
                      </Text>
                      {detailTask.crop.cropName}
                    </Text>
                  ) : null}
                  {detailTask.farm?.farmName ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                      <Text style={{ fontWeight: "700", color: colors.textPrimary }}>
                        Farm:{" "}
                      </Text>
                      {detailTask.farm.farmName}
                    </Text>
                  ) : null}
                  {detailTask.growthStage ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                      <Text style={{ fontWeight: "700", color: colors.textPrimary }}>
                        Growth Stage:{" "}
                      </Text>
                      {detailTask.growthStage}
                    </Text>
                  ) : null}
                  {detailTask.cost > 0 ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                      <Text style={{ fontWeight: "700", color: colors.textPrimary }}>
                        Est. Cost:{" "}
                      </Text>
                      ₹{Number(detailTask.cost).toLocaleString("en-IN")}
                    </Text>
                  ) : null}
                </View>

                {detailTask.dosage ? (
                  <View
                    style={[
                      styles.detailInfoBlock,
                      {
                        backgroundColor: colors.bgSurfaceSubtle,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: colors.brand,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      Recommended Dosage
                    </Text>
                    <Text style={{ color: colors.textPrimary, fontSize: 13 }}>
                      {detailTask.dosage}
                    </Text>
                  </View>
                ) : null}

                {detailTask.stageWarning ? (
                  <View
                    style={[
                      styles.detailInfoBlock,
                      {
                        backgroundColor: "rgba(245,158,11,0.12)",
                        borderColor: "rgba(245,158,11,0.35)",
                      },
                    ]}
                  >
                    <View style={styles.metaRow}>
                      <AlertTriangle size={14} color="#d97706" />
                      <Text
                        style={{
                          color: "#d97706",
                          fontSize: 12,
                          fontWeight: "700",
                        }}
                      >
                        Stage Warning
                      </Text>
                    </View>
                    <Text style={{ color: colors.textPrimary, fontSize: 13 }}>
                      {detailTask.stageWarning}
                    </Text>
                  </View>
                ) : null}

                {Array.isArray(detailTask.targetPests) &&
                detailTask.targetPests.length > 0 ? (
                  <View style={{ gap: 4 }}>
                    <Text
                      style={{
                        color: colors.textSecondary,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      Target Pests / Diseases
                    </Text>
                    <Text style={{ color: colors.textPrimary, fontSize: 13 }}>
                      {detailTask.targetPests.join(", ")}
                    </Text>
                  </View>
                ) : null}

                {detailTask.notes ? (
                  <View style={{ gap: 4 }}>
                    <Text
                      style={{
                        color: colors.textSecondary,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      Notes &amp; Instructions
                    </Text>
                    <Text
                      style={{
                        color: colors.textPrimary,
                        fontSize: 13,
                        lineHeight: 19,
                      }}
                    >
                      {detailTask.notes}
                    </Text>
                  </View>
                ) : null}

                <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
                  <TouchableOpacity
                    onPress={() => handleToggle(detailTask._id)}
                    style={[
                      styles.saveBtn,
                      { flex: 1, marginTop: 0, backgroundColor: "#10b981" },
                    ]}
                  >
                    <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
                      {detailTask.status === "completed"
                        ? "Mark Pending"
                        : "Mark Completed"}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDelete(detailTask._id)}
                    style={[
                      styles.saveBtn,
                      {
                        paddingHorizontal: 16,
                        marginTop: 0,
                        backgroundColor: "rgba(239,68,68,0.14)",
                        borderWidth: 1,
                        borderColor: "#ef4444",
                      },
                    ]}
                  >
                    <Trash2 size={18} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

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
  calBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
    gap: 8,
  },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  todayPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  monthTitle: { fontSize: 15, fontWeight: "700" },
  weekRow: {
    flexDirection: "row",
    paddingBottom: 6,
    borderBottomWidth: 1,
  },
  weekCell: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
  },
  daysGrid: { flexDirection: "row", flexWrap: "wrap" },
  gridDayCell: {
    width: "14.2857%",
    minHeight: 74,
    padding: 3,
    borderRadius: 6,
    justifyContent: "space-between",
  },
  dayCellTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dayNumCircle: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  cellDot: { width: 5, height: 5, borderRadius: 2.5 },
  pillsStack: { gap: 2, marginTop: 2 },
  cellPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    borderRadius: 4,
    paddingHorizontal: 3,
    paddingVertical: 2,
  },
  cellPillDot: { width: 4, height: 4, borderRadius: 2 },
  cellPillText: { fontSize: 8, fontWeight: "700", flex: 1 },
  selectedHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  selectedTitle: { fontSize: 15, fontWeight: "700" },
  emptyDateCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 18,
    alignItems: "center",
    gap: 10,
  },
  chipRow: { flexDirection: "row", gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  chipRowNoPad: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 12, gap: 10, paddingBottom: 32 },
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
  detailBadges: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  detailBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  detailMetaBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 5,
  },
  detailInfoBlock: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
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
