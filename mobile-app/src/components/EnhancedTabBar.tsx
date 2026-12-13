/**
 * EnhancedTabBar — Sculpted Floating Wing-Arch Glass Dock
 *
 * Floating (`position: 'absolute', bottom: 0`) dark-glass bottom navigation bar
 * shaped as a continuous sweeping arch across its entire width, with rounded
 * capsule ends and 5 circular tabs that step smoothly upward along the contour
 * toward the elevated center Home Heart jewel.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  Keyboard,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Path,
  Defs,
  LinearGradient as SvgLinearGradient,
  RadialGradient as SvgRadialGradient,
  Stop,
  Ellipse,
} from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
  interpolate,
  interpolateColor,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  MessageSquare,
  Clock,
  Image as ImageIcon,
  Settings,
  Heart,
} from 'lucide-react-native';

// ─── Layout Constants ─────────────────────────────────────────────────────────
export const TAB_BAR_HEIGHT = 72;
export const NOTCH_H = 30;
const SVG_H = TAB_BAR_HEIGHT + NOTCH_H; // 102px

const DOCK_MARGIN_X = 10;
const DOCK_BOTTOM = SVG_H - 4; // 98px (4px floating clearance above safe area)
const SHOULDER_Y = 36;         // Top contour Y at the outer shoulders
const PEAK_Y = 2;              // Top contour Y at center peak
const TOP_CAP_R = 26;          // Top-left / top-right corner radius
const BOT_CAP_R = 24;          // Bottom-left / bottom-right corner radius
const ARCH_POWER = 1.35;       // Gently tapered dome profile matching sketch

const CIRCLE_SIZE = 36;        // Side circular medallion diameter
const FAB_SIZE = 50;           // Center Home Heart jewel diameter
const FAB_TOP = PEAK_Y + 6;    // 8px from top peak

const ACTIVE_COLOR = '#FF5C97';
const INACTIVE_COLOR = 'rgba(255, 255, 255, 0.58)';

// ─── Arch Curve Mathematics ───────────────────────────────────────────────────
function getArchMetrics(width: number) {
  const left = DOCK_MARGIN_X;
  const right = Math.max(width - DOCK_MARGIN_X, left + 120);
  const cx = width / 2;
  const slopeStart = left + TOP_CAP_R;
  const slopeEnd = right - TOP_CAP_R;
  const halfSpan = Math.max(cx - slopeStart, 1);
  const innerPad = 10;
  const rowLeft = left + innerPad;
  const rowWidth = Math.max(right - left - innerPad * 2, 100);

  return { left, right, cx, slopeStart, slopeEnd, halfSpan, rowLeft, rowWidth };
}

/** Exact top-rim Y at horizontal coordinate `x` along the sweeping arch. */
function evalArchY(x: number, cx: number, halfSpan: number): number {
  const t = Math.min(Math.max(Math.abs(x - cx) / halfSpan, 0), 1);
  const base = 0.5 * (1 + Math.cos(Math.PI * t));
  const lift = Math.pow(base, ARCH_POWER);
  return SHOULDER_Y - (SHOULDER_Y - PEAK_Y) * lift;
}

/** Derivative dy/dx of evalArchY for smooth Hermite-to-Bezier segments. */
function evalArchSlope(x: number, cx: number, halfSpan: number): number {
  const raw = (x - cx) / halfSpan;
  const t = Math.min(Math.max(Math.abs(raw), 0), 1);
  if (t <= 0 || t >= 1) return 0;

  const base = 0.5 * (1 + Math.cos(Math.PI * t));
  if (base <= 1e-6) return 0;

  const dLiftDt =
    ARCH_POWER *
    Math.pow(base, ARCH_POWER - 1) *
    (-0.5 * Math.PI * Math.sin(Math.PI * t));
  const dyDt = -(SHOULDER_Y - PEAK_Y) * dLiftDt;
  const sign = raw >= 0 ? 1 : -1;
  return (dyDt * sign) / halfSpan;
}

/** Builds closed dock path + open top-arch highlight path with exact tangents. */
function buildBarPaths(width: number) {
  const { left, right, cx, slopeStart, slopeEnd, halfSpan } = getArchMetrics(width);

  // Sample 8 equal intervals across the sweeping arch using Hermite cubic Beziers
  const segments = 8;
  const knots: { x: number; y: number; m: number }[] = [];
  for (let i = 0; i <= segments; i++) {
    const x = slopeStart + ((slopeEnd - slopeStart) * i) / segments;
    knots.push({
      x,
      y: evalArchY(x, cx, halfSpan),
      m: evalArchSlope(x, cx, halfSpan),
    });
  }

  const archCommands: string[] = [];
  for (let i = 0; i < segments; i++) {
    const p0 = knots[i];
    const p1 = knots[i + 1];
    const dx = (p1.x - p0.x) / 3;
    const c1x = p0.x + dx;
    const c1y = p0.y + p0.m * dx;
    const c2x = p1.x - dx;
    const c2y = p1.y - p1.m * dx;
    archCommands.push(
      `C ${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    );
  }

  const topArchPath = [
    `M ${left} ${SHOULDER_Y + TOP_CAP_R}`,
    `Q ${left} ${SHOULDER_Y} ${slopeStart} ${SHOULDER_Y}`,
    ...archCommands,
    `Q ${right} ${SHOULDER_Y} ${right} ${SHOULDER_Y + TOP_CAP_R}`,
  ].join(' ');

  const dockOutlinePath = [
    topArchPath,
    `L ${right} ${DOCK_BOTTOM - BOT_CAP_R}`,
    `Q ${right} ${DOCK_BOTTOM} ${right - BOT_CAP_R} ${DOCK_BOTTOM}`,
    `L ${left + BOT_CAP_R} ${DOCK_BOTTOM}`,
    `Q ${left} ${DOCK_BOTTOM} ${left} ${DOCK_BOTTOM - BOT_CAP_R}`,
    'Z',
  ].join(' ');

  return { topArchPath, dockOutlinePath };
}

// ─── Icon Helper ──────────────────────────────────────────────────────────────
function TabIcon({
  name,
  color,
  size,
  isFocused,
}: {
  name: string;
  color: string;
  size: number;
  isFocused: boolean;
}) {
  const strokeWidth = isFocused ? 2.25 : 1.8;
  switch (name) {
    case 'Gallery':
      return <ImageIcon color={color} size={size} strokeWidth={strokeWidth} />;
    case 'Chat':
      return <MessageSquare color={color} size={size} strokeWidth={strokeWidth} />;
    case 'Timeline':
      return <Clock color={color} size={size} strokeWidth={strokeWidth} />;
    case 'Settings':
      return <Settings color={color} size={size} strokeWidth={strokeWidth} />;
    default:
      return (
        <Heart
          color={color}
          size={size}
          strokeWidth={strokeWidth}
          fill={isFocused ? color : 'transparent'}
        />
      );
  }
}

// ─── Circular Side Tab Button (Stepped Along Arch) ────────────────────────────
function TabButton({
  route,
  isFocused,
  navigation,
  label,
  tabWidth,
  orbTop,
}: {
  route: any;
  isFocused: boolean;
  navigation: any;
  label: string;
  tabWidth: number;
  orbTop: number;
}) {
  const focusAnim = useSharedValue(isFocused ? 1 : 0);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    focusAnim.value = withSpring(isFocused ? 1 : 0, {
      damping: 15,
      stiffness: 170,
    });
  }, [isFocused, focusAnim]);

  const circleStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(focusAnim.value, [0, 1], [0.96, 1.07]) * pressScale.value },
      { translateY: interpolate(focusAnim.value, [0, 1], [0, -2.5]) },
    ],
    backgroundColor: interpolateColor(
      focusAnim.value,
      [0, 1],
      ['rgba(255, 255, 255, 0.055)', 'rgba(255, 92, 151, 0.2)'],
    ),
    borderColor: interpolateColor(
      focusAnim.value,
      [0, 1],
      ['rgba(255, 255, 255, 0.19)', 'rgba(255, 118, 170, 0.8)'],
    ),
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: focusAnim.value,
    transform: [{ scale: interpolate(focusAnim.value, [0, 1], [0.65, 1.15]) }],
  }));

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: focusAnim.value,
    transform: [{ scaleX: interpolate(focusAnim.value, [0, 1], [0.2, 1]) }],
  }));

  const handlePress = () => {
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  const color = isFocused ? ACTIVE_COLOR : INACTIVE_COLOR;

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => {
        pressScale.value = withSpring(0.91, { damping: 14, stiffness: 280 });
      }}
      onPressOut={() => {
        pressScale.value = withSpring(1, { damping: 14, stiffness: 240 });
      }}
      style={[styles.tabButton, { width: tabWidth, paddingTop: orbTop }]}
      android_ripple={{ color: 'rgba(255, 92, 151, 0.14)', borderless: true, radius: 30 }}
    >
      <View style={styles.circleSlot}>
        <Animated.View style={[styles.activeCircleGlow, glowStyle]} pointerEvents="none" />
        <Animated.View style={[styles.circleRing, circleStyle]}>
          {/* Subtle top inner glass specular arc */}
          <View style={styles.circleInnerSheen} pointerEvents="none" />
          <TabIcon name={route.name} color={color} size={18} isFocused={isFocused} />
        </Animated.View>
      </View>

      <Text
        numberOfLines={1}
        style={[
          styles.tabLabel,
          {
            color,
            fontWeight: isFocused ? '700' : '600',
          },
        ]}
      >
        {label}
      </Text>

      <Animated.View style={[styles.activePill, indicatorStyle]} pointerEvents="none" />
    </Pressable>
  );
}

// ─── Center Home FAB (Elevated 3D Heart Medallion at Peak of Arch) ─────────────
function HomeFAB({
  route,
  isFocused,
  navigation,
  label,
  tabWidth,
}: {
  route: any;
  isFocused: boolean;
  navigation: any;
  label: string;
  tabWidth: number;
}) {
  const beatScale = useSharedValue(1);
  const focusScale = useSharedValue(isFocused ? 1 : 0.94);
  const pressScale = useSharedValue(1);
  const ringScale = useSharedValue(1);
  const ringAlpha = useSharedValue(0);
  const activeAnim = useSharedValue(isFocused ? 1 : 0);

  useEffect(() => {
    focusScale.value = withSpring(isFocused ? 1 : 0.94, { damping: 14, stiffness: 150 });
    activeAnim.value = withTiming(isFocused ? 1 : 0, { duration: 220 });
  }, [isFocused, focusScale, activeAnim]);

  useEffect(() => {
    const beat = () => {
      beatScale.value = withSequence(
        withSpring(1.08, { damping: 6, stiffness: 220 }),
        withSpring(1.0, { damping: 7, stiffness: 200 }),
        withSpring(1.045, { damping: 6, stiffness: 220 }),
        withSpring(1.0, { damping: 8, stiffness: 180 }),
      );
      ringScale.value = withSequence(
        withTiming(0.92, { duration: 0 }),
        withTiming(1.24, { duration: 750 }),
      );
      ringAlpha.value = withSequence(
        withTiming(isFocused ? 0.52 : 0.22, { duration: 90 }),
        withTiming(0, { duration: 660 }),
      );
    };

    beat();
    const id = setInterval(beat, 2600);
    return () => clearInterval(id);
  }, [isFocused, beatScale, ringScale, ringAlpha]);

  const fabStyle = useAnimatedStyle(() => ({
    transform: [{ scale: beatScale.value * focusScale.value * pressScale.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity: ringAlpha.value,
  }));

  const ambientHaloStyle = useAnimatedStyle(() => ({
    opacity: interpolate(activeAnim.value, [0, 1], [0.22, 0.56]),
    transform: [{ scale: interpolate(activeAnim.value, [0, 1], [0.92, 1.06]) }],
  }));

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: activeAnim.value,
    transform: [{ scaleX: interpolate(activeAnim.value, [0, 1], [0.2, 1]) }],
  }));

  const handlePress = () => {
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  const labelColor = isFocused ? ACTIVE_COLOR : INACTIVE_COLOR;

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => {
        pressScale.value = withSpring(0.9, { damping: 14, stiffness: 280 });
      }}
      onPressOut={() => {
        pressScale.value = withSpring(1, { damping: 14, stiffness: 240 });
      }}
      style={[styles.fabWrapper, { width: tabWidth }]}
    >
      <View style={styles.fabAnchor}>
        <Animated.View style={[styles.fabAmbientHalo, ambientHaloStyle]} pointerEvents="none" />
        <Animated.View style={[styles.fabRing, ringStyle]} pointerEvents="none" />

        {/* Outer circular framing ring inspired by the sketch */}
        <Animated.View style={[styles.fabOuterFrame, fabStyle]}>
          <LinearGradient
            colors={
              isFocused
                ? ['#FF74AC', '#FF2668', '#C60E4D']
                : ['#EC5B93', '#D9225B', '#A31042']
            }
            start={{ x: 0.15, y: 0 }}
            end={{ x: 0.85, y: 1 }}
            style={styles.fabBody}
          >
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.36)', 'rgba(255, 255, 255, 0.0)']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 0.55 }}
              style={styles.fabSheen}
              pointerEvents="none"
            />
            <View style={styles.fabRim} pointerEvents="none" />
            <Heart
              color="#FFFFFF"
              size={22}
              fill="#FFFFFF"
              strokeWidth={1.5}
              style={styles.fabHeartIcon}
            />
          </LinearGradient>
        </Animated.View>
      </View>

      <Text
        numberOfLines={1}
        style={[
          styles.tabLabel,
          {
            color: labelColor,
            fontWeight: isFocused ? '700' : '600',
            marginTop: 4,
          },
        ]}
      >
        {label}
      </Text>

      <Animated.View style={[styles.activePill, indicatorStyle]} pointerEvents="none" />
    </Pressable>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function EnhancedTabBar({ state, descriptors, navigation }: any) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const bottomPad = insets.bottom > 0 ? insets.bottom : Platform.OS === 'ios' ? 20 : 10;
  const totalHeight = SVG_H + bottomPad;

  const metrics = useMemo(() => getArchMetrics(width), [width]);
  const routeCount = Math.max(state.routes.length, 1);
  const tabWidth = metrics.rowWidth / routeCount;

  const { topArchPath, dockOutlinePath } = useMemo(() => buildBarPaths(width), [width]);

  if (keyboardVisible) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outerWrap, { width, height: totalHeight }]}
    >
      {/* Floating Sculpted Wing-Arch Glass Dock */}
      <View style={[styles.svgWrap, { width, height: SVG_H }]} pointerEvents="none">
        <Svg width={width} height={SVG_H}>
          <Defs>
            {/* Deep sculpted obsidian-plum glass gradient */}
            <SvgLinearGradient id="dockFillGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#1B1726" stopOpacity="0.95" />
              <Stop offset="0.45" stopColor="#100E18" stopOpacity="0.97" />
              <Stop offset="1" stopColor="#09080F" stopOpacity="0.99" />
            </SvgLinearGradient>

            {/* Full-perimeter subtle glass border (brightest across upper arch, soft at bottom) */}
            <SvgLinearGradient id="perimeterGlassGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFD2E4" stopOpacity="0.32" />
              <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0.16" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.08" />
            </SvgLinearGradient>

            {/* Top-arch specular highlight */}
            <SvgLinearGradient id="topHighlightGrad" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.08" />
              <Stop offset="0.22" stopColor="#FFFFFF" stopOpacity="0.22" />
              <Stop offset="0.5" stopColor="#FFD8E8" stopOpacity="0.55" />
              <Stop offset="0.78" stopColor="#FFFFFF" stopOpacity="0.22" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.08" />
            </SvgLinearGradient>

            {/* Rose-pink rim glow concentrated smoothly over the sweeping arch */}
            <SvgLinearGradient id="pinkArchRimGrad" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FF5C97" stopOpacity="0.08" />
              <Stop offset="0.2" stopColor="#FF5C97" stopOpacity="0.25" />
              <Stop offset="0.38" stopColor="#FF5C97" stopOpacity="0.62" />
              <Stop offset="0.5" stopColor="#FF96BE" stopOpacity="0.95" />
              <Stop offset="0.62" stopColor="#FF5C97" stopOpacity="0.62" />
              <Stop offset="0.8" stopColor="#FF5C97" stopOpacity="0.25" />
              <Stop offset="1" stopColor="#FF5C97" stopOpacity="0.08" />
            </SvgLinearGradient>

            {/* Soft pink ambient bloom inside the upper arch */}
            <SvgRadialGradient id="centerBloom" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FF2E7A" stopOpacity="0.24" />
              <Stop offset="0.55" stopColor="#FF2E7A" stopOpacity="0.08" />
              <Stop offset="1" stopColor="#FF2E7A" stopOpacity="0" />
            </SvgRadialGradient>
          </Defs>

          {/* Soft drop shadow underneath the floating dock */}
          <Path
            d={dockOutlinePath}
            fill="rgba(0, 0, 0, 0.55)"
            transform="translate(0, 3)"
          />

          {/* Main sculpted dock glass fill */}
          <Path d={dockOutlinePath} fill="url(#dockFillGrad)" />

          {/* Ambient rose bloom under center peak */}
          <Ellipse
            cx={metrics.cx}
            cy={PEAK_Y + 34}
            rx={106}
            ry={40}
            fill="url(#centerBloom)"
          />

          {/* Continuous full-perimeter glass border */}
          <Path
            d={dockOutlinePath}
            fill="none"
            stroke="url(#perimeterGlassGrad)"
            strokeWidth={1.1}
          />

          {/* Top-arch crisp white-glass rim */}
          <Path
            d={topArchPath}
            fill="none"
            stroke="url(#topHighlightGrad)"
            strokeWidth={1.1}
          />

          {/* Top-arch rose accent glow */}
          <Path
            d={topArchPath}
            fill="none"
            stroke="url(#pinkArchRimGrad)"
            strokeWidth={1.5}
          />
        </Svg>
      </View>

      {/* Stepped Circular Tabs Following the Arch Contour */}
      <View
        pointerEvents="box-none"
        style={[
          styles.tabRow,
          {
            left: metrics.rowLeft,
            width: metrics.rowWidth,
          },
        ]}
      >
        {state.routes.map((route: any, index: number) => {
          const { options } = descriptors[route.key];
          const label: string = options.tabBarLabel ?? options.title ?? route.name;
          const isFocused = state.index === index;

          if (route.name === 'Home') {
            return (
              <HomeFAB
                key={route.key}
                route={route}
                isFocused={isFocused}
                navigation={navigation}
                label={label}
                tabWidth={tabWidth}
              />
            );
          }

          // Align each side circle vertically to track the sweeping top arch
          const tabCenterX = metrics.rowLeft + (index + 0.5) * tabWidth;
          const rimY = evalArchY(tabCenterX, metrics.cx, metrics.halfSpan);
          const t = Math.min(Math.abs(tabCenterX - metrics.cx) / metrics.halfSpan, 1);
          const orbTop = Math.round(rimY + 4 + 3 * (1 - t));

          return (
            <TabButton
              key={route.key}
              route={route}
              isFocused={isFocused}
              navigation={navigation}
              label={label}
              tabWidth={tabWidth}
              orbTop={orbTop}
            />
          );
        })}
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
    zIndex: 100,
  },
  svgWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  tabRow: {
    position: 'absolute',
    top: 0,
    height: SVG_H,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  // ── Regular Stepped Circular Tabs ──
  tabButton: {
    height: SVG_H,
    alignItems: 'center',
    justifyContent: 'flex-start',
    position: 'relative',
  },
  circleSlot: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  circleRing: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.3,
    overflow: 'hidden',
  },
  circleInnerSheen: {
    position: 'absolute',
    top: 0,
    left: 4,
    right: 4,
    height: 12,
    borderTopLeftRadius: CIRCLE_SIZE / 2,
    borderTopRightRadius: CIRCLE_SIZE / 2,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  activeCircleGlow: {
    position: 'absolute',
    width: CIRCLE_SIZE + 10,
    height: CIRCLE_SIZE + 10,
    borderRadius: (CIRCLE_SIZE + 10) / 2,
    backgroundColor: 'rgba(255, 92, 151, 0.2)',
  },
  tabLabel: {
    fontSize: 9.5,
    lineHeight: 11,
    letterSpacing: 0.2,
    marginTop: 3,
    textAlign: 'center',
  },
  activePill: {
    marginTop: 3,
    width: 12,
    height: 2.5,
    borderRadius: 1.5,
    backgroundColor: ACTIVE_COLOR,
    shadowColor: ACTIVE_COLOR,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
    elevation: 4,
  },

  // ── Center Home Heart Medallion ──
  fabWrapper: {
    height: SVG_H,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: FAB_TOP,
    position: 'relative',
  },
  fabAnchor: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  fabAmbientHalo: {
    position: 'absolute',
    width: FAB_SIZE + 16,
    height: FAB_SIZE + 16,
    borderRadius: (FAB_SIZE + 16) / 2,
    top: -8,
    left: -8,
    backgroundColor: 'rgba(255, 40, 107, 0.26)',
  },
  fabRing: {
    position: 'absolute',
    width: FAB_SIZE + 14,
    height: FAB_SIZE + 14,
    borderRadius: (FAB_SIZE + 14) / 2,
    top: -7,
    left: -7,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 118, 173, 0.55)',
  },
  fabOuterFrame: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    padding: 2.5,
    borderWidth: 1.25,
    borderColor: 'rgba(255, 210, 230, 0.42)',
    backgroundColor: 'rgba(255, 92, 151, 0.14)',
    shadowColor: '#FF1E66',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.72,
    shadowRadius: 14,
    elevation: 14,
  },
  fabBody: {
    flex: 1,
    borderRadius: FAB_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  fabSheen: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: FAB_SIZE / 2,
  },
  fabRim: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: FAB_SIZE / 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 230, 240, 0.42)',
  },
  fabHeartIcon: {
    transform: [{ translateY: 0.5 }],
  },
});
