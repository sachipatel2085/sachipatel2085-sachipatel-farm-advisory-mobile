import React, { useEffect, useRef } from "react";
import { View, Text, Image, Animated, Easing, StyleSheet } from "react-native";
import { useTheme } from "../context/ThemeContext";

const KISANVAN_ICON = require("../../assets/kisanvan-icon.png");

export default function KisanVanLoader({
  title = "Loading...",
  subtitle = "",
}) {
  const { colors } = useTheme();
  const pulse = useRef(new Animated.Value(0.92)).current;
  const ringOpacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1.06,
            duration: 750,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 0.92,
            duration: 750,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(ringOpacity, {
            toValue: 0.15,
            duration: 750,
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0.45,
            duration: 750,
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, []);

  return (
    <View style={styles.wrap}>
      <View style={styles.emblemWrap}>
        <Animated.View
          style={[
            styles.halo,
            {
              opacity: ringOpacity,
              transform: [{ scale: pulse }],
            },
          ]}
        />
        <Animated.View style={[styles.badge, { transform: [{ scale: pulse }] }]}>
          <Image source={KISANVAN_ICON} style={styles.img} resizeMode="contain" />
        </Animated.View>
      </View>

      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
    paddingHorizontal: 24,
    gap: 10,
  },
  emblemWrap: {
    width: 84,
    height: 84,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  halo: {
    position: "absolute",
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "rgba(16, 185, 129, 0.22)",
  },
  badge: {
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: "#FAF9F5",
    padding: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  img: {
    width: "100%",
    height: "100%",
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
});
