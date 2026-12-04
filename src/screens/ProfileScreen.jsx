import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  Switch,
  ActivityIndicator,
  Alert,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import {
  User,
  Camera,
  MapPin,
  Globe,
  Sun,
  Bell,
  Lock,
  LogOut,
  Crosshair,
  CheckCircle2,
} from "lucide-react-native";
import api, { resolveMediaUrl } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";

const LANG_BACKEND_TO_UI = { english: "en", hindi: "hi", gujarati: "gu", marathi: "mr" };
const LANG_UI_TO_BACKEND = { en: "english", hi: "hindi", gu: "gujarati", mr: "marathi" };

export default function ProfileScreen({ navigation }) {
  const { user, logout, refreshUser } = useAuth();
  const { language, setLanguage, languages } = useLanguage();
  const { colors } = useTheme();

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    village: "",
    district: "",
    state: "",
    language: "english",
    weatherAlerts: true,
    diseaseAlerts: true,
    mandiAlerts: true,
  });

  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [saving, setSaving] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || "",
        phone: user.phone || "",
        email: user.email || "",
        village: user.location?.village || "",
        district: user.location?.district || "",
        state: user.location?.state || "",
        language: user.language || LANG_UI_TO_BACKEND[language] || "english",
        weatherAlerts: user.notifications?.weatherAlerts ?? true,
        diseaseAlerts: user.notifications?.diseaseAlerts ?? true,
        mandiAlerts: user.notifications?.mandiAlerts ?? true,
      });
    }
  }, [user]);

  const handleSaveProfile = async () => {
    if (form.name.trim().length < 2) {
      Alert.alert("Validation Error", "Full name must be at least 2 characters.");
      return;
    }
    if (form.phone.trim() && !/^[6-9]\d{9}$/.test(form.phone.trim())) {
      Alert.alert("Validation Error", "Enter a valid 10-digit Indian mobile number.");
      return;
    }

    setSaving(true);
    try {
      await api.put("/auth/profile", {
        name: form.name.trim(),
        phone: form.phone.trim() || "",
        email: form.email.trim() || "",
        language: form.language,
        location: {
          village: form.village.trim(),
          district: form.district.trim(),
          state: form.state.trim(),
        },
        notifications: {
          weatherAlerts: form.weatherAlerts,
          diseaseAlerts: form.diseaseAlerts,
          mandiAlerts: form.mandiAlerts,
        },
      });
      const uiCode = LANG_BACKEND_TO_UI[form.language];
      if (uiCode) await setLanguage(uiCode);
      await refreshUser();
      Alert.alert("Saved", "Your profile and preferences have been updated.");
    } catch (err) {
      const msg =
        err.response?.data?.errors?.[0]?.message ||
        err.response?.data?.message ||
        "Could not update profile.";
      Alert.alert("Update Failed", msg);
    } finally {
      setSaving(false);
    }
  };

  const handlePickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission Needed", "Allow gallery access to update your photo.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (res.canceled || !res.assets?.[0]?.uri) return;

    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append("avatar", {
        uri: res.assets[0].uri,
        name: "avatar.jpg",
        type: "image/jpeg",
      });
      await api.post("/auth/profile/avatar", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await refreshUser();
    } catch (err) {
      Alert.alert("Upload Failed", err.response?.data?.message || "Could not upload photo.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleDetectGps = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return;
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
    } finally {
      setLocating(false);
    }
  };

  const handleUpdatePassword = async () => {
    const requiresCurr = user?.hasPassword ?? user?.authProvider !== "google";
    if (requiresCurr && !pwForm.currentPassword) {
      Alert.alert("Missing Password", "Enter your current password.");
      return;
    }
    if (pwForm.newPassword.length < 8) {
      Alert.alert("Weak Password", "New password must be at least 8 characters.");
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      Alert.alert("Mismatch", "New password and confirmation do not match.");
      return;
    }

    setSavingPw(true);
    try {
      const res = await api.put("/auth/password", pwForm);
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      await refreshUser();
      Alert.alert("Security Updated", res.data?.message || "Password changed successfully.");
    } catch (err) {
      const msg =
        err.response?.data?.errors?.[0]?.message ||
        err.response?.data?.message ||
        "Failed to change password.";
      Alert.alert("Error", msg);
    } finally {
      setSavingPw(false);
    }
  };

  const avatarUri = resolveMediaUrl(user?.profileImage);
  const requiresCurr = user?.hasPassword ?? user?.authProvider !== "google";

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bgPrimary }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Profile Header */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={styles.avatarWrap}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>
                  {user?.name ? user.name[0].toUpperCase() : "F"}
                </Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.cameraBadge}
              onPress={handlePickAvatar}
              disabled={uploadingAvatar}
            >
              {uploadingAvatar ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Camera size={14} color="#fff" />
              )}
            </TouchableOpacity>
          </View>

          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.nameTitle, { color: colors.textPrimary }]}>
              {user?.name || "Farmer"}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              {user?.phone || user?.email || "Active Account"}
            </Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleText}>{(user?.role || "farmer").toUpperCase()}</Text>
            </View>
          </View>
        </View>

        {/* Account Info */}
        <View style={[styles.section, { borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <User size={16} color="#10b981" />
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Personal &amp; Location Details
            </Text>
          </View>

          <FieldInput
            label="Full Name"
            value={form.name}
            onChangeText={(v) => setForm((p) => ({ ...p, name: v }))}
            colors={colors}
          />
          <FieldInput
            label="Mobile Number"
            value={form.phone}
            onChangeText={(v) => setForm((p) => ({ ...p, phone: v }))}
            keyboardType="phone-pad"
            maxLength={10}
            colors={colors}
          />
          <FieldInput
            label="Email Address"
            value={form.email}
            onChangeText={(v) => setForm((p) => ({ ...p, email: v }))}
            keyboardType="email-address"
            autoCapitalize="none"
            colors={colors}
          />

          <TouchableOpacity style={styles.gpsBtn} onPress={handleDetectGps} disabled={locating}>
            <Crosshair size={15} color="#10b981" />
            <Text style={{ color: "#10b981", fontWeight: "600", fontSize: 13 }}>
              {locating ? "Detecting GPS..." : "Auto-fill Location via GPS"}
            </Text>
          </TouchableOpacity>

          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <FieldInput
                label="Village"
                value={form.village}
                onChangeText={(v) => setForm((p) => ({ ...p, village: v }))}
                colors={colors}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FieldInput
                label="District"
                value={form.district}
                onChangeText={(v) => setForm((p) => ({ ...p, district: v }))}
                colors={colors}
              />
            </View>
          </View>

          <FieldInput
            label="State"
            value={form.state}
            onChangeText={(v) => setForm((p) => ({ ...p, state: v }))}
            colors={colors}
          />
        </View>

        {/* Language */}
        <View style={[styles.section, { borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <Globe size={16} color="#10b981" />
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Language
            </Text>
          </View>

          <View style={styles.chipRow}>
            {languages.map((lang) => {
              const backendVal = LANG_UI_TO_BACKEND[lang.code] || "english";
              const active = form.language === backendVal;
              return (
                <TouchableOpacity
                  key={lang.code}
                  onPress={() => setForm((p) => ({ ...p, language: backendVal }))}
                  style={[
                    styles.chip,
                    {
                      borderColor: active ? "#10b981" : colors.border,
                      backgroundColor: active ? "rgba(16,185,129,0.16)" : colors.bgSurfaceSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? "#10b981" : colors.textSecondary,
                      fontWeight: active ? "700" : "500",
                      fontSize: 12,
                    }}
                  >
                    {lang.nativeName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Notifications */}
        <View style={[styles.section, { borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <Bell size={16} color="#10b981" />
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Smart Farm Alerts
            </Text>
          </View>

          {[
            { key: "weatherAlerts", label: "Weather & Frost Alerts" },
            { key: "diseaseAlerts", label: "Regional Disease Warnings" },
            { key: "mandiAlerts", label: "Mandi Price Updates" },
          ].map((item) => (
            <View key={item.key} style={styles.switchRow}>
              <Text style={{ color: colors.textPrimary, fontSize: 14 }}>{item.label}</Text>
              <Switch
                value={Boolean(form[item.key])}
                onValueChange={(v) => setForm((p) => ({ ...p, [item.key]: v }))}
                trackColor={{ true: "#059669", false: "#475569" }}
                thumbColor="#ffffff"
              />
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, saving && { opacity: 0.65 }]}
          onPress={handleSaveProfile}
          disabled={saving}
        >
          <CheckCircle2 size={18} color="#fff" />
          <Text style={styles.primaryBtnText}>
            {saving ? "Saving Changes..." : "Save Account Settings"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Password Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <View style={styles.sectionHeader}>
          <Lock size={16} color="#10b981" />
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            {requiresCurr ? "Change Password" : "Set Account Password"}
          </Text>
        </View>

        {requiresCurr && (
          <FieldInput
            label="Current Password"
            value={pwForm.currentPassword}
            onChangeText={(v) => setPwForm((p) => ({ ...p, currentPassword: v }))}
            secureTextEntry
            colors={colors}
          />
        )}
        <FieldInput
          label="New Password (min 8 chars)"
          value={pwForm.newPassword}
          onChangeText={(v) => setPwForm((p) => ({ ...p, newPassword: v }))}
          secureTextEntry
          colors={colors}
        />
        <FieldInput
          label="Confirm New Password"
          value={pwForm.confirmPassword}
          onChangeText={(v) => setPwForm((p) => ({ ...p, confirmPassword: v }))}
          secureTextEntry
          colors={colors}
        />

        <TouchableOpacity
          style={[
            styles.secondaryBtn,
            { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border },
          ]}
          onPress={handleUpdatePassword}
          disabled={savingPw}
        >
          <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 14 }}>
            {savingPw ? "Updating..." : "Update Password"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Role Panels */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.bgSurface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          Role &amp; Workspace ({user?.role || "farmer"}
          {user?.role === "agronomist"
            ? ` • ${user?.agronomistStatus || "pending"}`
            : ""}
          )
        </Text>

        {(user?.role === "agronomist" ||
          user?.role === "admin" ||
          user?.role === "moderator") && (
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border },
            ]}
            onPress={() => navigation.navigate("AgronomistPanel")}
          >
            <Text style={{ color: colors.brand, fontWeight: "700", fontSize: 14 }}>
              Open Agronomist Panel
            </Text>
          </TouchableOpacity>
        )}

        {(user?.role === "admin" || user?.role === "moderator") && (
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              { backgroundColor: colors.brandLight, borderColor: colors.brandLight },
            ]}
            onPress={() => navigation.navigate("AdminPanel")}
          >
            <Text style={{ color: "#13200B", fontWeight: "800", fontSize: 14 }}>
              Open Admin Control Panel
            </Text>
          </TouchableOpacity>
        )}

        {user?.role === "farmer" && (
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border },
            ]}
            onPress={async () => {
              try {
                await api.post("/auth/apply-agronomist", {});
                await refreshUser();
                Alert.alert(
                  "Application Submitted",
                  "Your Agronomist request is now pending Admin approval."
                );
              } catch (err) {
                Alert.alert(
                  "Error",
                  err?.response?.data?.message || "Could not submit application."
                );
              }
            }}
          >
            <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 13 }}>
              Apply for Agronomist Role
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <LogOut size={18} color="#fb7185" />
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function FieldInput({ label, colors, ...props }) {
  return (
    <View style={{ gap: 5 }}>
      <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "600" }}>
        {label}
      </Text>
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: colors.bgSurfaceSubtle,
            borderColor: colors.border,
            color: colors.textPrimary,
          },
        ]}
        placeholderTextColor={colors.textMuted}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 36 },
  card: { borderRadius: 18, borderWidth: 1, padding: 18, gap: 16 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatarWrap: { position: "relative" },
  avatar: { width: 68, height: 68, borderRadius: 34, borderWidth: 2, borderColor: "#10b981" },
  avatarFallback: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "rgba(16,185,129,0.2)",
    borderWidth: 2,
    borderColor: "rgba(16,185,129,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: { color: "#10b981", fontSize: 26, fontWeight: "700" },
  cameraBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
  },
  nameTitle: { fontSize: 18, fontWeight: "700" },
  roleBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(16,185,129,0.14)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  roleText: { color: "#10b981", fontSize: 10, fontWeight: "700" },
  section: { borderTopWidth: 1, paddingTop: 14, gap: 12 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
  },
  rowGap: { flexDirection: "row", gap: 10 },
  gpsBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 14,
  },
  primaryBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  secondaryBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.3)",
    backgroundColor: "rgba(244,63,94,0.08)",
  },
  logoutText: { color: "#fb7185", fontWeight: "700", fontSize: 14 },
});
