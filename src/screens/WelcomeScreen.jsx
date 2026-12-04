import React, { useRef, useState } from "react";
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowRight,
  ChevronsRight,
  ScanLine,
  Sprout,
  TrendingUp,
  Camera,
  Cpu,
  FlaskConical,
  Wallet,
  CloudSun,
  WifiOff,
  ShieldCheck,
} from "lucide-react-native";

const KISANVAN_LOGO = require("../../assets/kisanvan-logo.png");
const KISANVAN_ICON = require("../../assets/kisanvan-icon.png");

const PAGES = [
  {
    key: "intro",
    badge: "WELCOME TO KISANVAN",
    title: "YOUR FARM,\nSMARTER.",
    subtitle:
      "KisanVan is your all-in-one digital farming companion built to protect crops, guide daily field work, and grow your harvest.",
    type: "intro",
  },
  {
    key: "how_it_works",
    badge: "HOW KISANVAN WORKS",
    title: "SCAN, DIAGNOSE\n& TREAT FAST.",
    subtitle:
      "From leaf photo to exact 15L spray pump dosage in three simple steps—built for real Indian farm conditions.",
    type: "workflow",
  },
  {
    key: "benefits",
    badge: "FARMER BENEFITS",
    title: "GROW MORE,\nSPEND LESS.",
    subtitle:
      "Make confident decisions every season with verified science, hyperlocal alerts, and live market insights.",
    type: "benefits",
  },
];

export default function WelcomeScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const listRef = useRef(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems?.length > 0 && viewableItems[0].index !== null) {
      setCurrentIndex(viewableItems[0].index);
    }
  }).current;

  const viewConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  const handleNext = () => {
    if (currentIndex < PAGES.length - 1) {
      listRef.current?.scrollToIndex({ index: currentIndex + 1, animated: true });
    } else {
      navigation.replace("Login");
    }
  };

  const renderPageContent = (item) => {
    if (item.type === "intro") {
      return (
        <View style={styles.cardsStack}>
          <FeatureRow
            icon={<ScanLine size={20} color="#2E6F24" />}
            title="AI Plant Doctor"
            desc="Detect fungal, bacterial, viral infections & pests from a single photo."
          />
          <FeatureRow
            icon={<Sprout size={20} color="#2E6F24" />}
            title="Smart Field & Crop Tracking"
            desc="Monitor soil, irrigation, crop age, and daily farming tasks in one place."
          />
          <FeatureRow
            icon={<TrendingUp size={20} color="#2E6F24" />}
            title="Live APMC Mandi & Ledger"
            desc="Check daily mandi prices and manage agro-shop credit & farm expenses."
          />
        </View>
      );
    }

    if (item.type === "workflow") {
      return (
        <View style={styles.cardsStack}>
          <StepCard
            step="01"
            icon={<Camera size={19} color="#2E6F24" />}
            title="Snap or Upload Crop Photo"
            desc="Take a clear picture of any leaf, stem, fruit, or potato tuber in natural daylight."
          />
          <StepCard
            step="02"
            icon={<Cpu size={19} color="#2E6F24" />}
            title="10-Stage AI Pathology Check"
            desc="Verifies crop & plant part, checks pests, and estimates affected foliage area %."
          />
          <StepCard
            step="03"
            icon={<FlaskConical size={19} color="#2E6F24" />}
            title="Exact 15L Pump Medicine"
            desc="Receive CIB&RC-approved dosages & organic care in English, Hindi, Gujarati & Marathi."
          />
        </View>
      );
    }

    return (
      <View style={styles.benefitGrid}>
        <BenefitTile
          icon={<Wallet size={20} color="#2E6F24" />}
          metric="Save Costs"
          label="Stop wrong sprays with exact 15L tank doses"
        />
        <BenefitTile
          icon={<CloudSun size={20} color="#2E6F24" />}
          metric="Early Alerts"
          label="Weather-triggered frost & fungal risk warnings"
        />
        <BenefitTile
          icon={<ShieldCheck size={20} color="#2E6F24" />}
          metric="ICAR Verified"
          label="Safe chemical + biological recommendations"
        />
        <BenefitTile
          icon={<WifiOff size={20} color="#2E6F24" />}
          metric="Offline Ready"
          label="View cached farms, tasks & mandi rates anywhere"
        />
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Decorative Ambient Olive Glows */}
      <View style={styles.glowTop} />
      <View style={styles.glowBottom} />

      {/* Top Bar: KisanVan Icon + Skip */}
      <View style={styles.topBar}>
        <View style={styles.brandMini}>
          <Image source={KISANVAN_ICON} style={styles.miniIcon} />
          <Text style={styles.miniBrandText}>KisanVan</Text>
        </View>

        <TouchableOpacity
          onPress={() => navigation.replace("Login")}
          style={styles.skipBtn}
        >
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* 3-Page Horizontal Carousel */}
      <FlatList
        ref={listRef}
        data={PAGES}
        keyExtractor={(item) => item.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewConfig}
        renderItem={({ item }) => (
          <View style={[styles.page, { width }]}>
            {/* White/Cream Logo Pill on Page 1 */}
            {item.type === "intro" && (
              <View style={styles.logoBanner}>
                <Image
                  source={KISANVAN_LOGO}
                  style={styles.logoBannerImg}
                  resizeMode="contain"
                />
              </View>
            )}

            <View style={styles.heroTextBlock}>
              <View style={styles.badgePill}>
                <Text style={styles.badgeText}>{item.badge}</Text>
              </View>
              <Text style={styles.heroTitle}>{item.title}</Text>
              <Text style={styles.heroSubtitle}>{item.subtitle}</Text>
            </View>

            {renderPageContent(item)}
          </View>
        )}
      />

      {/* Bottom Controls: Pagination Dots + Lime Pill CTA */}
      <View style={styles.bottomBar}>
        <View style={styles.dotsRow}>
          {PAGES.map((p, idx) => {
            const active = idx === currentIndex;
            return (
              <View
                key={p.key}
                style={[styles.dot, active ? styles.dotActive : styles.dotInactive]}
              />
            );
          })}
        </View>

        <TouchableOpacity
          style={styles.ctaPill}
          onPress={handleNext}
          activeOpacity={0.9}
        >
          <View style={styles.ctaCircle}>
            <ArrowRight size={18} color="#8AD83A" />
          </View>
          <Text style={styles.ctaLabel}>
            {currentIndex === PAGES.length - 1 ? "Get Started" : "Continue"}
          </Text>
          <ChevronsRight size={20} color="#182611" />
        </TouchableOpacity>

        <View style={styles.authLinksRow}>
          <Text style={styles.authHintText}>New farmer? </Text>
          <TouchableOpacity onPress={() => navigation.replace("Register")}>
            <Text style={styles.authLinkText}>Create Free Account</Text>
          </TouchableOpacity>
          <Text style={styles.authHintText}>  •  </Text>
          <TouchableOpacity onPress={() => navigation.replace("Login")}>
            <Text style={styles.authLinkText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

function FeatureRow({ icon, title, desc }) {
  return (
    <View style={styles.oliveCard}>
      <View style={styles.iconCircle}>{icon}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardDesc}>{desc}</Text>
      </View>
    </View>
  );
}

function StepCard({ step, icon, title, desc }) {
  return (
    <View style={styles.oliveCard}>
      <View style={styles.stepBadge}>
        <Text style={styles.stepNum}>{step}</Text>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {icon}
          <Text style={styles.cardTitle}>{title}</Text>
        </View>
        <Text style={styles.cardDesc}>{desc}</Text>
      </View>
    </View>
  );
}

function BenefitTile({ icon, metric, label }) {
  return (
    <View style={styles.benefitTile}>
      <View style={styles.tileTop}>
        {icon}
        <Text style={styles.tileMetric}>{metric}</Text>
      </View>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F7F0",
  },
  glowTop: {
    position: "absolute",
    top: -110,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(122, 201, 45, 0.14)",
  },
  glowBottom: {
    position: "absolute",
    bottom: 60,
    left: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(46, 111, 36, 0.08)",
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 6,
  },
  brandMini: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  miniIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
  },
  miniBrandText: {
    color: "#182611",
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  skipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: "rgba(24, 38, 17, 0.06)",
  },
  skipText: {
    color: "#3F5732",
    fontSize: 13,
    fontWeight: "600",
  },
  page: {
    paddingHorizontal: 22,
    paddingTop: 10,
    justifyContent: "center",
    gap: 18,
  },
  logoBanner: {
    alignSelf: "flex-start",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(24, 38, 17, 0.08)",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    width: 170,
    height: 76,
    justifyContent: "center",
    alignItems: "center",
  },
  logoBannerImg: {
    width: "100%",
    height: "100%",
  },
  heroTextBlock: {
    gap: 8,
  },
  badgePill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(46, 111, 36, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(46, 111, 36, 0.25)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  badgeText: {
    color: "#2E6F24",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  heroTitle: {
    color: "#182611",
    fontSize: 32,
    fontWeight: "900",
    lineHeight: 36,
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    color: "#3F5732",
    fontSize: 14,
    lineHeight: 20,
  },
  cardsStack: {
    gap: 11,
  },
  oliveCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(24, 38, 17, 0.10)",
    borderRadius: 18,
    padding: 14,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "rgba(122, 201, 45, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  stepBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#7AC92D",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNum: {
    color: "#13200B",
    fontSize: 14,
    fontWeight: "900",
  },
  cardTitle: {
    color: "#182611",
    fontSize: 14,
    fontWeight: "700",
  },
  cardDesc: {
    color: "#3F5732",
    fontSize: 12,
    lineHeight: 17,
  },
  benefitGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 11,
  },
  benefitTile: {
    width: "48.2%",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(24, 38, 17, 0.10)",
    borderRadius: 18,
    padding: 14,
    gap: 8,
  },
  tileTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tileMetric: {
    color: "#182611",
    fontSize: 15,
    fontWeight: "800",
  },
  tileLabel: {
    color: "#3F5732",
    fontSize: 12,
    lineHeight: 17,
  },
  bottomBar: {
    paddingHorizontal: 22,
    paddingBottom: 18,
    paddingTop: 8,
    gap: 14,
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
  dotActive: {
    width: 26,
    backgroundColor: "#2E6F24",
  },
  dotInactive: {
    width: 8,
    backgroundColor: "rgba(24, 38, 17, 0.18)",
  },
  ctaPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#7AC92D",
    borderRadius: 32,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 20,
  },
  ctaCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#182611",
    alignItems: "center",
    justifyContent: "center",
  },
  ctaLabel: {
    color: "#13200B",
    fontSize: 16,
    fontWeight: "800",
  },
  authLinksRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  authHintText: {
    color: "#6B805E",
    fontSize: 12,
  },
  authLinkText: {
    color: "#2E6F24",
    fontSize: 12,
    fontWeight: "700",
  },
});
