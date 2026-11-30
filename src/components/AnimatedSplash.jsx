import React, { useEffect, useRef } from "react";
import { View, Text, Image, Animated, Easing, StyleSheet } from "react-native";

const KISANVAN_ICON = require("../../assets/kisanvan-icon.png");

export default function AnimatedSplash({ onFinish, isReady }) {
  const logoScale = useRef(new Animated.Value(0.65)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textSlide = useRef(new Animated.Value(18)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;

  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;

  const dot1 = useRef(new Animated.Value(0.35)).current;
  const dot2 = useRef(new Animated.Value(0.35)).current;
  const dot3 = useRef(new Animated.Value(0.35)).current;

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const minTimePassed = useRef(false);
  const readyRef = useRef(isReady);
  readyRef.current = isReady;

  const tryExit = () => {
    if (minTimePassed.current && readyRef.current) {
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        if (onFinish) onFinish();
      });
    }
  };

  useEffect(() => {
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 6,
        tension: 65,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(180),
        Animated.parallel([
          Animated.timing(textOpacity, {
            toValue: 1,
            duration: 450,
            useNativeDriver: true,
          }),
          Animated.timing(textSlide, {
            toValue: 0,
            duration: 450,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();

    const pulseLoop = (anim, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 1800,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

    const r1 = pulseLoop(ring1, 0);
    const r2 = pulseLoop(ring2, 700);
    r1.start();
    r2.start();

    const dotLoop = (dot, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, {
            toValue: 1,
            duration: 360,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0.35,
            duration: 360,
            useNativeDriver: true,
          }),
        ])
      );

    const d1 = dotLoop(dot1, 0);
    const d2 = dotLoop(dot2, 180);
    const d3 = dotLoop(dot3, 360);
    d1.start();
    d2.start();
    d3.start();

    const timer = setTimeout(() => {
      minTimePassed.current = true;
      tryExit();
    }, 1500);

    return () => {
      clearTimeout(timer);
      r1.stop();
      r2.stop();
      d1.stop();
      d2.stop();
      d3.stop();
    };
  }, []);

  useEffect(() => {
    if (isReady) {
      tryExit();
    }
  }, [isReady]);

  const ringStyle = (anim) => ({
    transform: [
      {
        scale: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.95, 1.9],
        }),
      },
    ],
    opacity: anim.interpolate({
      inputRange: [0, 0.4, 1],
      outputRange: [0.45, 0.2, 0],
    }),
  });

  return (
    <Animated.View style={[styles.container, { opacity: containerOpacity }]}>
      <View style={styles.centerStage}>
        <Animated.View style={[styles.pulseRing, ringStyle(ring1)]} />
        <Animated.View style={[styles.pulseRing, ringStyle(ring2)]} />

        <Animated.View
          style={[
            styles.iconCard,
            { opacity: logoOpacity, transform: [{ scale: logoScale }] },
          ]}
        >
          <Image source={KISANVAN_ICON} style={styles.iconImg} resizeMode="contain" />
        </Animated.View>

        <Animated.View
          style={[
            styles.brandBlock,
            { opacity: textOpacity, transform: [{ translateY: textSlide }] },
          ]}
        >
          <Text style={styles.brandTitle}>KISANVAN</Text>
          <Text style={styles.brandTagline}>SMARTER FARMING, BETTER TOMORROW</Text>
        </Animated.View>
      </View>

      <View style={styles.bottomLoader}>
        <View style={styles.dotsRow}>
          {[dot1, dot2, dot3].map((d, i) => (
            <Animated.View
              key={i}
              style={[
                styles.dot,
                {
                  opacity: d,
                  transform: [{ scale: d }],
                },
              ]}
            />
          ))}
        </View>
        <Text style={styles.loadingLabel}>Preparing your farm...</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#15220F",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 64,
    zIndex: 99,
  },
  centerStage: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 20,
  },
  pulseRing: {
    position: "absolute",
    width: 144,
    height: 144,
    borderRadius: 72,
    borderWidth: 2,
    borderColor: "#8AD83A",
    backgroundColor: "rgba(138, 216, 58, 0.1)",
  },
  iconCard: {
    width: 126,
    height: 126,
    borderRadius: 32,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
  },
  iconImg: {
    width: "100%",
    height: "100%",
  },
  brandBlock: {
    alignItems: "center",
    gap: 5,
  },
  brandTitle: {
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: 3.5,
    color: "#F7F8F3",
  },
  brandTagline: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1.4,
    color: "#8AD83A",
  },
  bottomLoader: {
    alignItems: "center",
    gap: 10,
  },
  dotsRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: "#8AD83A",
  },
  loadingLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#C8D6BC",
  },
});
