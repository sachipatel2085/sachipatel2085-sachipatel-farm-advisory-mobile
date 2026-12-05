import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as SecureStore from "expo-secure-store";
import {
  Camera,
  Image as ImageIcon,
  Sprout,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Bug,
  FlaskConical,
  ShieldCheck,
  ArrowLeft,
  RefreshCcw,
} from "lucide-react-native";
import { API_BASE_URL } from "../api/axios";
import { useTheme } from "../context/ThemeContext";
import KisanVanLoader from "../components/KisanVanLoader";

const CROP_OPTIONS = [
  { id: "auto", label: "Auto-Detect" },
  { id: "tomato", label: "Tomato" },
  { id: "potato", label: "Potato (બટાકા)" },
  { id: "watermelon", label: "Watermelon (તરબૂચ)" },
  { id: "chana", label: "Chana" },
  { id: "wheat", label: "Wheat" },
  { id: "cotton", label: "Cotton" },
];

const REGION_OPTIONS = [
  { id: "", label: "General Gujarat" },
  { id: "banaskantha", label: "Deesa - Banaskantha" },
  { id: "sabarkantha", label: "Sabarkantha" },
  { id: "anand", label: "Anand" },
  { id: "saurashtra", label: "Saurashtra" },
];

export default function ScannerScreen() {
  const { colors } = useTheme();

  // Steps: "pick" | "confirm" | "result"
  const [step, setStep] = useState("pick");
  const [imageUri, setImageUri] = useState(null);
  const [selectedCrop, setSelectedCrop] = useState("auto");
  const [selectedRegion, setSelectedRegion] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedCandidate, setSelectedCandidate] = useState(null);

  const prepareImageAndAnalyze = async (rawUri) => {
    setImageUri(rawUri);
    setLoading(true);
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        rawUri,
        [{ resize: { width: 1024 } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
      );

      const formData = new FormData();
      formData.append("image", {
        uri: manipulated.uri,
        name: "crop_scan.jpg",
        type: "image/jpeg",
      });
      if (selectedCrop !== "auto") {
        formData.append("crop", selectedCrop);
      }
      if (selectedRegion) {
        formData.append("district", selectedRegion);
        formData.append("location", selectedRegion);
      }

      const token = await SecureStore.getItemAsync("token");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60000);

      let data;
      try {
        const response = await fetch(`${API_BASE_URL}/ai/detect`, {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: formData,
          signal: controller.signal,
        });
        data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            data.details || data.error || data.message || `Server error (${response.status})`
          );
        }
      } finally {
        clearTimeout(timer);
      }
      setResult(data);

      const rawCands =
        data.probable_diseases?.length > 0
          ? data.probable_diseases
          : data.top_predictions?.length > 0
          ? data.top_predictions
          : [
              {
                disease: data.disease,
                displayName: data.disease,
                confidence: data.confidence || 0,
                symptoms: data.advisory?.symptoms || [],
                advisory: data.advisory,
                solution: data.solution,
              },
            ];

      const sorted = [...rawCands].sort(
        (a, b) => Number(b?.confidence || 0) - Number(a?.confidence || 0)
      );
      const above50 = sorted.filter((c) => Number(c?.confidence || 0) > 50);
      const filtered = above50.length > 0 ? above50.slice(0, 2) : sorted.slice(0, 2);

      setSelectedCandidate(filtered[0]);
      setStep("confirm");
    } catch (err) {
      const msg =
        err.name === "AbortError"
          ? "Request timed out. The AI server may be waking up—please try again."
          : err.response?.data?.details ||
            err.response?.data?.error ||
            err.message ||
            "Could not analyze image. Check your internet connection and try again.";
      Alert.alert("Diagnosis Failed", msg);
    } finally {
      setLoading(false);
    }
  };

  const openCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Camera Permission Needed", "Please enable camera access to scan crops.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.9,
      allowsEditing: false,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      await prepareImageAndAnalyze(res.assets[0].uri);
    }
  };

  const openGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Gallery Permission Needed", "Please allow photo access to pick a crop image.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.9,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      await prepareImageAndAnalyze(res.assets[0].uri);
    }
  };

  const resetScanner = () => {
    setStep("pick");
    setImageUri(null);
    setResult(null);
    setSelectedCandidate(null);
  };

  const candidatesList = (() => {
    const raw =
      result?.probable_diseases?.length > 0
        ? result.probable_diseases
        : result?.top_predictions?.length > 0
        ? result.top_predictions
        : selectedCandidate
        ? [selectedCandidate]
        : [];
    const sorted = [...raw].sort(
      (a, b) => Number(b?.confidence || 0) - Number(a?.confidence || 0)
    );
    const above50 = sorted.filter((c) => Number(c?.confidence || 0) > 50);
    return above50.length > 0 ? above50.slice(0, 2) : sorted.slice(0, 2);
  })();

  if (loading) {
    return (
      <View style={[styles.centerWrap, { backgroundColor: colors.bgPrimary }]}>
        <KisanVanLoader
          title="Running 10-Stage AI Crop Diagnosis..."
          subtitle="Validating clarity, identifying organ, detecting pathogens & calibrating 15L pump dosages."
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bgPrimary }]}
      contentContainerStyle={styles.content}
    >
      {/* STEP 1: TAKE PICTURE */}
      {step === "pick" && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.heading, { color: colors.textPrimary }]}>
            AI Crop Disease Scanner
          </Text>
          <Text style={[styles.subText, { color: colors.textSecondary }]}>
            Take a clear photo of an affected leaf, stem, fruit, or potato tuber in natural daylight.
          </Text>

          {/* Crop Chips */}
          <View style={styles.optionGroup}>
            <View style={styles.optionHeader}>
              <Sprout size={15} color="#10b981" />
              <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>Crop</Text>
            </View>
            <View style={styles.chipRow}>
              {CROP_OPTIONS.map((c) => {
                const active = selectedCrop === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => setSelectedCrop(c.id)}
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
                        fontSize: 12,
                        fontWeight: active ? "700" : "500",
                      }}
                    >
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Region Chips */}
          <View style={styles.optionGroup}>
            <View style={styles.optionHeader}>
              <MapPin size={15} color="#10b981" />
              <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>
                Gujarat Region
              </Text>
            </View>
            <View style={styles.chipRow}>
              {REGION_OPTIONS.map((r) => {
                const active = selectedRegion === r.id;
                return (
                  <TouchableOpacity
                    key={r.id || "default"}
                    onPress={() => setSelectedRegion(r.id)}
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
                        fontSize: 12,
                        fontWeight: active ? "700" : "500",
                      }}
                    >
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.actionStack}>
            <TouchableOpacity style={styles.primaryBtn} onPress={openCamera}>
              <Camera size={20} color="#ffffff" />
              <Text style={styles.primaryBtnText}>Take Photo with Camera</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.secondaryBtn,
                { backgroundColor: colors.bgSurfaceSubtle, borderColor: colors.border },
              ]}
              onPress={openGallery}
            >
              <ImageIcon size={19} color={colors.textPrimary} />
              <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>
                Choose from Gallery
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* STEP 2: CONFIRM SYMPTOMS */}
      {step === "confirm" && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={[styles.heading, { color: colors.textPrimary }]}>
              Confirm Symptoms
            </Text>
            <TouchableOpacity onPress={resetScanner}>
              <Text style={{ color: "#10b981", fontWeight: "600", fontSize: 13 }}>
                Retake
              </Text>
            </TouchableOpacity>
          </View>

          {imageUri && (
            <Image source={{ uri: imageUri }} style={styles.previewImg} />
          )}

          {result?.v2?.pests?.length > 0 && (
            <View style={styles.pestBanner}>
              <Bug size={16} color="#fb7185" />
              <Text style={{ color: "#fda4af", fontSize: 12, flex: 1 }}>
                Pest Detected: {result.v2.pests.map((p) => `${p.pest_name} (${p.confidence}%)`).join(", ")}
              </Text>
            </View>
          )}

          {candidatesList.map((cand, idx) => (
            <View
              key={cand.disease || idx}
              style={[styles.dividerBlock, { borderColor: colors.border }]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.candTitle, { color: colors.textPrimary }]}>
                    {cand.displayName || cand.disease}
                  </Text>
                  {cand.scientificName ? (
                    <Text style={{ color: colors.textMuted, fontSize: 12, fontStyle: "italic" }}>
                      {cand.scientificName}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.matchBadge}>
                  <Text style={styles.matchText}>{cand.confidence}% Match</Text>
                </View>
              </View>

              {(cand.symptoms || cand.advisory?.symptoms || []).slice(0, 3).map((sym, sIdx) => (
                <View key={sIdx} style={styles.symptomRow}>
                  <CheckCircle2 size={14} color="#10b981" style={{ marginTop: 2 }} />
                  <Text style={{ color: colors.textSecondary, fontSize: 13, flex: 1 }}>
                    {sym}
                  </Text>
                </View>
              ))}

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  setSelectedCandidate(cand);
                  setStep("result");
                }}
              >
                <Text style={styles.primaryBtnText}>See Diagnosis &amp; Medicine</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* STEP 3: DIAGNOSIS & CIB&RC 15L SPRAY MEDICINE */}
      {step === "result" && selectedCandidate && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgSurface, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            onPress={() => setStep("confirm")}
            style={styles.backLink}
          >
            <ArrowLeft size={15} color={colors.textSecondary} />
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              Back to Confirm Symptoms
            </Text>
          </TouchableOpacity>

          <Text style={[styles.resultTitle, { color: colors.textPrimary }]}>
            {selectedCandidate.advisory?.name ||
              selectedCandidate.displayName ||
              selectedCandidate.disease}
          </Text>
          {selectedCandidate.scientificName || selectedCandidate.advisory?.scientificName ? (
            <Text style={{ color: colors.textMuted, fontSize: 12, fontStyle: "italic" }}>
              Pathogen: {selectedCandidate.advisory?.scientificName || selectedCandidate.scientificName}
            </Text>
          ) : null}

          <View style={[styles.telemetryRow, { borderColor: colors.border }]}>
            <Text style={{ color: "#10b981", fontWeight: "700", fontSize: 13 }}>
              {selectedCandidate.confidence}% Match
            </Text>
            {result?.v2?.severity?.tier && (
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Severity: {result.v2.severity.tier} ({result.v2.severity.affected_percent}%)
              </Text>
            )}
          </View>

          {/* Chemical Spray (15L Pump) */}
          {(selectedCandidate.advisory?.chemicalTreatment || selectedCandidate.solution) ? (
            <View style={styles.rxBlock}>
              <View style={styles.optionHeader}>
                <FlaskConical size={16} color="#10b981" />
                <Text style={{ color: "#10b981", fontWeight: "700", fontSize: 14 }}>
                  Prescribed Medicine (Per 15L Spray Pump)
                </Text>
              </View>
              <Text style={{ color: colors.textPrimary, fontSize: 13, lineHeight: 20 }}>
                {selectedCandidate.advisory?.chemicalTreatment || selectedCandidate.solution}
              </Text>
            </View>
          ) : null}

          {/* Approved Products */}
          {selectedCandidate.advisory?.recommendedProducts?.length > 0 && (
            <View style={[styles.dividerBlock, { borderColor: colors.border }]}>
              <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
                CIB&amp;RC Approved Products
              </Text>
              {selectedCandidate.advisory.recommendedProducts.map((p, idx) => (
                <View
                  key={idx}
                  style={[styles.productRow, { borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 13 }}>
                    {p.name}
                  </Text>
                  {p.dosage ? (
                    <Text style={{ color: "#10b981", fontWeight: "700", fontSize: 12 }}>
                      Dose: {p.dosage}
                    </Text>
                  ) : null}
                  {p.applicationNotes ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                      {p.applicationNotes}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          )}

          {/* Organic & Biological */}
          {selectedCandidate.advisory?.organicSolution ? (
            <View style={[styles.dividerBlock, { borderColor: colors.border }]}>
              <View style={styles.optionHeader}>
                <Sprout size={16} color="#14b8a6" />
                <Text style={{ color: "#14b8a6", fontWeight: "700", fontSize: 14 }}>
                  Organic &amp; Biological Control
                </Text>
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
                {selectedCandidate.advisory.organicSolution}
              </Text>
            </View>
          ) : null}

          {/* Prevention */}
          {selectedCandidate.advisory?.prevention ? (
            <View style={[styles.dividerBlock, { borderColor: colors.border }]}>
              <View style={styles.optionHeader}>
                <ShieldCheck size={16} color="#38bdf8" />
                <Text style={{ color: "#38bdf8", fontWeight: "700", fontSize: 14 }}>
                  Prevention &amp; Cultural Care
                </Text>
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
                {selectedCandidate.advisory.prevention}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity style={styles.primaryBtn} onPress={resetScanner}>
            <RefreshCcw size={17} color="#ffffff" />
            <Text style={styles.primaryBtnText}>Scan Another Crop</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  centerWrap: { flex: 1, justifyContent: "center", alignItems: "center", padding: 28, gap: 12 },
  loadingTitle: { fontSize: 17, fontWeight: "700", textAlign: "center" },
  loadingSub: { fontSize: 13, textAlign: "center", lineHeight: 19 },
  card: { borderRadius: 18, borderWidth: 1, padding: 18, gap: 16 },
  heading: { fontSize: 20, fontWeight: "700" },
  subText: { fontSize: 13, lineHeight: 19 },
  optionGroup: { gap: 8 },
  optionHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  optionLabel: { fontSize: 13, fontWeight: "600" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7 },
  actionStack: { gap: 10, marginTop: 4 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 13,
  },
  primaryBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 14 },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 13,
  },
  secondaryBtnText: { fontWeight: "600", fontSize: 14 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  previewImg: { width: "100%", height: 190, borderRadius: 12 },
  pestBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "rgba(244,63,94,0.12)",
  },
  dividerBlock: { borderTopWidth: 1, paddingTop: 14, gap: 10 },
  candTitle: { fontSize: 17, fontWeight: "700" },
  matchBadge: {
    backgroundColor: "rgba(16,185,129,0.15)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  matchText: { color: "#10b981", fontWeight: "700", fontSize: 12 },
  symptomRow: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  backLink: { flexDirection: "row", alignItems: "center", gap: 6 },
  resultTitle: { fontSize: 22, fontWeight: "700" },
  telemetryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  rxBlock: { borderLeftWidth: 3, borderLeftColor: "#10b981", paddingLeft: 12, gap: 6 },
  sectionLabel: { fontSize: 14, fontWeight: "700" },
  productRow: { borderTopWidth: 1, paddingTop: 8, gap: 3 },
});
