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
  Image,
} from "react-native";
import { Eye, EyeOff, AlertCircle } from "lucide-react-native";
import api, { formatApiError } from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

const KISANVAN_LOGO = require("../../assets/kisanvan-logo.png");

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const { colors } = useTheme();

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async () => {
    setError("");
    const cleanPhone = phone.trim();
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/auth/login", {
        phone,
        password,
      });
      await login(res.data.token, res.data);
    } catch (err) {
      setError(
        formatApiError(err, "Sign in failed. Please check your phone and password.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bgPrimary }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <View style={styles.logoWrap}>
            <View style={styles.logoCard}>
              <Image source={KISANVAN_LOGO} style={styles.logoImg} resizeMode="contain" />
            </View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Farmer Sign In
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              AI crop doctor, weather alerts &amp; live mandi rates
            </Text>
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <AlertCircle size={16} color="#f43f5e" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Mobile Number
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
              placeholder="e.g. 9876543210"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              maxLength={10}
              value={phone}
              onChangeText={(t) => {
                setPhone(t);
                if (error) setError("");
              }}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Password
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
                placeholder="Enter your password"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  if (error) setError("");
                }}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((p) => !p)}
                style={styles.eyeBtn}
                accessibilityLabel={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                {showPassword ? (
                  <EyeOff size={18} color={colors.textSecondary} />
                ) : (
                  <Eye size={18} color={colors.textSecondary} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.primaryBtnText}>Sign In to Farm</Text>
            )}
          </TouchableOpacity>

          <View style={styles.footerRow}>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              New to KisanVan?{" "}
            </Text>
            <TouchableOpacity onPress={() => navigation.navigate("Register")}>
              <Text
                style={{ color: "#8AD83A", fontWeight: "700", fontSize: 13 }}
              >
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate("Welcome")}
            style={{ alignItems: "center", marginTop: 2 }}
          >
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              ← Back to KisanVan Overview
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", padding: 18 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
    gap: 16,
  },
  logoWrap: { alignItems: "center", gap: 6, marginBottom: 4 },
  logoCard: {
    width: 190,
    height: 92,
    borderRadius: 16,
    backgroundColor: "#FAF9F5",
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  logoImg: { width: "100%", height: "100%" },
  title: { fontSize: 22, fontWeight: "700" },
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
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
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
  disabledBtn: { opacity: 0.65 },
  primaryBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 15 },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
  },
});
