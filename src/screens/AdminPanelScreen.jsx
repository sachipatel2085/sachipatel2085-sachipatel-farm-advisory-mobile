import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Shield,
  Users,
  CheckCircle2,
  XCircle,
  Trash2,
  Sparkles,
  MessageSquare,
} from "lucide-react-native";
import api from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import AgronomistPanelScreen from "./AgronomistPanelScreen";

export default function AdminPanelScreen() {
  const { colors } = useTheme();

  const [section, setSection] = useState("overview"); // overview | users | content | community
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAdminData = useCallback(async () => {
    try {
      const [ovRes, usersRes, commRes] = await Promise.allSettled([
        api.get("/admin/overview"),
        api.get("/admin/users", {
          params: {
            limit: 50,
            role: roleFilter === "pending_agronomist" ? "agronomist" : roleFilter,
            search,
          },
        }),
        api.get("/admin/community"),
      ]);

      if (ovRes.status === "fulfilled") {
        setOverview(ovRes.value.data);
      }
      if (usersRes.status === "fulfilled") {
        let list = usersRes.value.data?.users || [];
        if (roleFilter === "pending_agronomist") {
          list = list.filter((u) => u.agronomistStatus === "pending");
        }
        setUsers(list);
      }
      if (commRes.status === "fulfilled") {
        setPosts(commRes.value.data?.posts || commRes.value.data || []);
      }
    } catch (err) {
      console.warn("Admin load error:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleApproveAgronomist = async (userId, status) => {
    try {
      await api.patch(`/admin/users/${userId}/approve-agronomist`, { status });
      loadAdminData();
      Alert.alert("Updated", `Agronomist ${status}.`);
    } catch (err) {
      Alert.alert("Error", err?.response?.data?.message || "Failed to update status.");
    }
  };

  const handleChangeRole = async (userId, role) => {
    try {
      await api.patch(`/admin/users/${userId}/role`, { role });
      loadAdminData();
    } catch (err) {
      Alert.alert("Error", err?.response?.data?.message || "Failed to update role.");
    }
  };

  const handleDeleteUser = (u) => {
    Alert.alert("Delete User", `Remove ${u.name}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/admin/users/${u._id}`);
            loadAdminData();
          } catch (err) {
            Alert.alert("Error", err?.response?.data?.message || "Cannot delete user.");
          }
        },
      },
    ]);
  };

  const handleDeletePost = (p) => {
    Alert.alert("Delete Post", "Remove this community discussion?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/admin/community/${p._id}`);
            loadAdminData();
          } catch (err) {
            Alert.alert("Error", "Failed to delete post.");
          }
        },
      },
    ]);
  };

  if (section === "content") {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bgPrimary }}>
        <View style={styles.topTabs}>
          {[
            { id: "overview", label: "Overview" },
            { id: "users", label: "Users" },
            { id: "content", label: "Advisories & Tasks" },
            { id: "community", label: "Community" },
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              onPress={() => setSection(t.id)}
              style={[
                styles.topTab,
                section === t.id && { backgroundColor: colors.brandLight },
              ]}
            >
              <Text
                style={{
                  color: section === t.id ? "#13200B" : colors.textSecondary,
                  fontSize: 11,
                  fontWeight: "700",
                }}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <AgronomistPanelScreen />
      </View>
    );
  }

  const kpis = overview?.kpis || {};

  return (
    <View style={[styles.container, { backgroundColor: colors.bgPrimary }]}>
      <View style={styles.header}>
        <Shield size={20} color="#10b981" />
        <View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Admin Control Panel
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            Full platform management &amp; agronomist approvals
          </Text>
        </View>
      </View>

      <View style={styles.topTabs}>
        {[
          { id: "overview", label: "Overview" },
          { id: "users", label: "Users" },
          { id: "content", label: "Advisories & Tasks" },
          { id: "community", label: "Community" },
        ].map((t) => (
          <TouchableOpacity
            key={t.id}
            onPress={() => setSection(t.id)}
            style={[
              styles.topTab,
              {
                backgroundColor:
                  section === t.id ? colors.brandLight : colors.bgSurface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text
              style={{
                color: section === t.id ? "#13200B" : colors.textSecondary,
                fontSize: 11,
                fontWeight: "700",
              }}
            >
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#10b981" style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadAdminData();
              }}
              tintColor="#10b981"
            />
          }
        >
          {/* OVERVIEW */}
          {section === "overview" && (
            <>
              {kpis.pendingAgronomists > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setRoleFilter("pending_agronomist");
                    setSection("users");
                  }}
                  style={styles.alertBanner}
                >
                  <Users size={16} color="#b45309" />
                  <Text style={styles.alertBannerText}>
                    {kpis.pendingAgronomists} Agronomist
                    {kpis.pendingAgronomists === 1 ? "" : "s"} waiting for approval — Tap to review
                  </Text>
                </TouchableOpacity>
              )}

              <View style={styles.kpiGrid}>
                {[
                  { label: "Total Users", val: kpis.totalUsers ?? 0 },
                  { label: "Pending Agronomists", val: kpis.pendingAgronomists ?? 0 },
                  { label: "Total Farms", val: kpis.totalFarms ?? 0 },
                  { label: "Total Crops", val: kpis.totalCrops ?? 0 },
                  { label: "Advisory Rules", val: kpis.totalAdvisories ?? 0 },
                  { label: "General Tasks", val: kpis.totalGeneralTasks ?? 0 },
                  { label: "Community Posts", val: kpis.totalDiscussions ?? 0 },
                  { label: "Total Acreage", val: `${kpis.totalAcreage ?? 0} ac` },
                ].map((k) => (
                  <View
                    key={k.label}
                    style={[
                      styles.kpiCard,
                      { backgroundColor: colors.bgSurface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                      {k.label}
                    </Text>
                    <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: "800" }}>
                      {k.val}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* USERS & APPROVALS */}
          {section === "users" && (
            <>
              <TextInput
                placeholder="Search name, phone, email..."
                placeholderTextColor={colors.textMuted}
                value={search}
                onChangeText={setSearch}
                style={[
                  styles.searchInput,
                  {
                    backgroundColor: colors.bgSurface,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
              />

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {[
                  { id: "all", label: "All" },
                  { id: "pending_agronomist", label: "Pending Agronomists" },
                  { id: "farmer", label: "Farmers" },
                  { id: "agronomist", label: "Agronomists" },
                  { id: "admin", label: "Admins" },
                ].map((f) => (
                  <TouchableOpacity
                    key={f.id}
                    onPress={() => setRoleFilter(f.id)}
                    style={[
                      styles.chip,
                      {
                        borderColor: roleFilter === f.id ? "#10b981" : colors.border,
                        backgroundColor:
                          roleFilter === f.id ? "rgba(16,185,129,0.16)" : colors.bgSurface,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: roleFilter === f.id ? "#10b981" : colors.textSecondary,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {users.map((u) => (
                <View
                  key={u._id}
                  style={[
                    styles.userCard,
                    { backgroundColor: colors.bgSurface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 15 }}>
                        {u.name}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                        {u.phone || u.email || "No contact"} • Role: {u.role}
                        {u.role === "agronomist" ? ` (${u.agronomistStatus || "pending"})` : ""}
                      </Text>
                      {u.agronomistProfile?.qualification ? (
                        <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>
                          Qualification: {u.agronomistProfile.qualification}
                        </Text>
                      ) : null}
                    </View>
                    <TouchableOpacity onPress={() => handleDeleteUser(u)} style={{ padding: 6 }}>
                      <Trash2 size={16} color="#ef4444" />
                    </TouchableOpacity>
                  </View>

                  {u.role === "agronomist" && u.agronomistStatus === "pending" && (
                    <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                      <TouchableOpacity
                        onPress={() => handleApproveAgronomist(u._id, "approved")}
                        style={[styles.approveBtn, { backgroundColor: "#10b981" }]}
                      >
                        <CheckCircle2 size={14} color="#fff" />
                        <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>
                          Approve Agronomist
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleApproveAgronomist(u._id, "rejected")}
                        style={[styles.approveBtn, { backgroundColor: "#ef4444" }]}
                      >
                        <XCircle size={14} color="#fff" />
                        <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>
                          Reject
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={{ flexDirection: "row", gap: 6, marginTop: 6 }}>
                    {["farmer", "agronomist", "admin"].map((r) => (
                      <TouchableOpacity
                        key={r}
                        onPress={() => handleChangeRole(u._id, r)}
                        style={[
                          styles.rolePill,
                          {
                            borderColor: u.role === r ? "#10b981" : colors.border,
                            backgroundColor:
                              u.role === r ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: u.role === r ? "#10b981" : colors.textSecondary,
                            fontSize: 11,
                            fontWeight: "700",
                            textTransform: "capitalize",
                          }}
                        >
                          {r}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ))}
            </>
          )}

          {/* COMMUNITY MODERATION */}
          {section === "community" &&
            posts.map((p) => (
              <View
                key={p._id}
                style={[
                  styles.userCard,
                  { backgroundColor: colors.bgSurface, borderColor: colors.border },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                    <MessageSquare size={14} color="#10b981" />
                    <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 14, flex: 1 }}>
                      {p.title || p.question || "Community Post"}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDeletePost(p)} style={{ padding: 6 }}>
                    <Trash2 size={16} color="#ef4444" />
                  </TouchableOpacity>
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  By {p.author?.name || "Farmer"} • {p.cropName || "General"}
                </Text>
              </View>
            ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  title: { fontSize: 19, fontWeight: "800" },
  topTabs: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 6,
    marginBottom: 10,
  },
  topTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
  },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(245,158,11,0.16)",
    borderRadius: 12,
    padding: 12,
  },
  alertBannerText: { color: "#b45309", fontSize: 12, fontWeight: "700", flex: 1 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpiCard: {
    width: "48.3%",
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  userCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  approveBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  rolePill: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
});
