import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { UserPlus, AlertCircle, Eye, EyeOff } from "lucide-react-native";
import api, { formatApiError } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

export default function RegisterScreen({ navigation }) {
  const { login } = useAuth();
  const { colors } = useTheme();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [district, setDistrict] = useState("");
  const [stateName, setStateName] = useState("Gujarat");
  const [role, setRole] = useState("farmer");
  const [qualification, setQualification] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRegister = async () => {
    setError("");
    if (name.trim().length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/auth/register", {
        name: name.trim(),
        phone: phone.trim(),
        password,
        language: "english",
        role,
        agronomistProfile:
          role === "agronomist"
            ? { qualification: qualification.trim() }
            : undefined,
        location: {
          district: district.trim(),
          state: stateName.trim(),
        },
      });
      await login(res.data.token, res.data);
    } catch (err) {
      setError(formatApiError(err, "Registration failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bgPrimary }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <View style={styles.logoWrap}>
            <View style={styles.logoBadge}>
              <UserPlus size={26} color="#10b981" />
            </View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Create Farmer Account
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Start scanning crops &amp; managing your farms
            </Text>
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <AlertCircle size={16} color="#f43f5e" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Full Name</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurfaceSubtle,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="e.g. Ramesh Patel"
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={setName}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Mobile Number</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurfaceSubtle,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="10-digit mobile number"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              maxLength={10}
              value={phone}
              onChangeText={setPhone}
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>District</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgSurfaceSubtle,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="e.g. Banaskantha"
                placeholderTextColor={colors.textMuted}
                value={district}
                onChangeText={setDistrict}
              />
            </View>

            <View style={[styles.field, { flex: 1 }]}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>State</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgSurfaceSubtle,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="e.g. Gujarat"
                placeholderTextColor={colors.textMuted}
                value={stateName}
                onChangeText={setStateName}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Password (min 8 chars)
            </Text>
            <View style={styles.pwWrap}>
              <TextInput
                style={[
                  styles.input,
                  styles.pwInput,
                  {
                    backgroundColor: colors.bgSurfaceSubtle,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="Create a password"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPw}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPw((p) => !p)}
                style={styles.eyeBtn}
                accessibilityLabel={showPw ? "Hide password" : "Show password"}
              >
                {showPw ? (
                  <EyeOff size={18} color={colors.textSecondary} />
                ) : (
                  <Eye size={18} color={colors.textSecondary} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Register As
            </Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {[
                { id: "farmer", label: "Farmer" },
                { id: "agronomist", label: "Agronomist" },
              ].map((opt) => {
                const active = role === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => setRole(opt.id)}
                    style={{
                      flex: 1,
                      paddingVertical: 10,
                      borderRadius: 10,
                      borderWidth: 1,
                      alignItems: "center",
                      borderColor: active ? "#10b981" : colors.border,
                      backgroundColor: active
                        ? "rgba(16,185,129,0.14)"
                        : colors.bgSurfaceSubtle,
                    }}
                  >
                    <Text
                      style={{
                        color: active ? "#10b981" : colors.textSecondary,
                        fontWeight: "700",
                        fontSize: 13,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {role === "agronomist" && (
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Qualification / Specialization (Admin approval required)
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
                placeholder="e.g. B.Sc. Agriculture, Plant Pathology"
                placeholderTextColor={colors.textMuted}
                value={qualification}
                onChangeText={setQualification}
              />
            </View>
          )}

          <TouchableOpacity
            style={[styles.primaryBtn, loading && { opacity: 0.65 }]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.primaryBtnText}>Register &amp; Continue</Text>
            )}
          </TouchableOpacity>

          <View style={styles.footerRow}>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              Already have an account?{" "}
            </Text>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={{ color: "#10b981", fontWeight: "700", fontSize: 13 }}>
                Sign In
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", padding: 18 },
  card: { borderRadius: 20, borderWidth: 1, padding: 22, gap: 14 },
  logoWrap: { alignItems: "center", gap: 6, marginBottom: 4 },
  logoBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 21, fontWeight: "700" },
  subtitle: { fontSize: 13, textAlign: "center" },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "rgba(244, 63, 94, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.3)",
  },
  errorText: { color: "#fb7185", fontSize: 13, flex: 1 },
  row: { flexDirection: "row", gap: 10 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  pwWrap: { position: "relative", justifyContent: "center" },
  pwInput: { paddingRight: 44 },
  eyeBtn: { position: "absolute", right: 12, padding: 6 },
  primaryBtn: {
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 15 },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
  },
});
