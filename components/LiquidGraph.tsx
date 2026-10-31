import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Svg, {
  Path,
  Defs,
  LinearGradient,
  Stop,
  Circle,
  Line,
} from 'react-native-svg';
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { GlassCard } from '@/components/GlassCard';
import { Activity, TrendingUp, Sparkles } from 'lucide-react-native';

export interface DataPoint {
  dayLabel: string;
  value: number; // 0 to 100
  note?: string;
  isSlip?: boolean;
}

const DEFAULT_7D_DATA: DataPoint[] = [
  { dayLabel: 'M', value: 72, note: 'Stable restart' },
  { dayLabel: 'T', value: 78, note: 'High focus' },
  { dayLabel: 'W', value: 85, note: 'Gym session' },
  { dayLabel: 'T', value: 82, note: 'Mild urge passed' },
  { dayLabel: 'F', value: 89, note: 'Evening walk' },
  { dayLabel: 'S', value: 94, note: 'Deep sleep reset' },
  { dayLabel: 'S', value: 98, note: 'Peak clarity' },
];

const DEFAULT_14D_DATA: DataPoint[] = [
  { dayLabel: '15', value: 65 },
  { dayLabel: '17', value: 72 },
  { dayLabel: '19', value: 76 },
  { dayLabel: '21', value: 84 },
  { dayLabel: '23', value: 81 },
  { dayLabel: '25', value: 90 },
  { dayLabel: '28', value: 98 },
];

const DEFAULT_30D_DATA: DataPoint[] = [
  { dayLabel: 'W1', value: 58 },
  { dayLabel: 'W2', value: 74 },
  { dayLabel: 'W3', value: 86 },
  { dayLabel: 'W4', value: 98 },
];

export function LiquidGraph() {
  const { theme, isDark } = useResolveTheme();
  const [timeframe, setTimeframe] = useState<'7D' | '14D' | '30D'>('7D');
  const [selectedIndex, setSelectedIndex] = useState<number>(6);

  const data =
    timeframe === '7D'
      ? DEFAULT_7D_DATA
      : timeframe === '14D'
      ? DEFAULT_14D_DATA
      : DEFAULT_30D_DATA;

  const activeIndex = Math.min(selectedIndex, data.length - 1);
  const activePoint = data[activeIndex];

  const graphWidth = 320;
  const graphHeight = 140;
  const paddingX = 18;
  const paddingY = 20;

  const usableWidth = graphWidth - paddingX * 2;
  const usableHeight = graphHeight - paddingY * 2;

  // Calculate coordinates for points
  const points = data.map((d, i) => {
    const x = paddingX + (i / (data.length - 1)) * usableWidth;
    const y = paddingY + usableHeight - (d.value / 100) * usableHeight;
    return { x, y, ...d };
  });

  // Generate smooth cubic Bezier path for fluid liquid curvature
  let pathD = '';
  let areaD = '';

  if (points.length > 0) {
    pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx1 = p0.x + (p1.x - p0.x) / 2;
      const cy1 = p0.y;
      const cx2 = p0.x + (p1.x - p0.x) / 2;
      const cy2 = p1.y;
      pathD += ` C ${cx1} ${cy1}, ${cx2} ${cy2}, ${p1.x} ${p1.y}`;
    }

    const last = points[points.length - 1];
    const first = points[0];
    areaD = `${pathD} L ${last.x} ${graphHeight} L ${first.x} ${graphHeight} Z`;
  }

  return (
    <GlassCard
      borderRadius={24}
      glowColor={Palette.primaryPurple}
      glowOpacity={isDark ? 0.2 : 0.08}
      style={styles.cardContainer}
      contentStyle={styles.content}
    >
      <View>
        {/* 1. Header with Liquid Plastic indicator and Timeframe Filter */}
        <View style={styles.headerRow}>
          <View style={styles.titleCol}>
            <View style={styles.badgeRow}>
              <View style={styles.pulsingOrb}>
                <View
                  style={[
                    styles.pulsingCore,
                    { backgroundColor: Palette.accentSuccess },
                  ]}
                />
              </View>
              <Text style={[styles.kicker, { color: Palette.primaryPurple }]}>
                LIQUID RECOVERY GRAPH
              </Text>
            </View>
            <Text style={[styles.mainMetric, { color: theme.textPrimary }]}>
              {activePoint.value}% Stability
            </Text>
          </View>

          {/* Timeframe Selector Pills */}
          <View
            style={[
              styles.segmentWrap,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.06)'
                  : 'rgba(0, 0, 0, 0.04)',
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            {(['7D', '14D', '30D'] as const).map((t) => {
              const active = timeframe === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => {
                    setTimeframe(t);
                    setSelectedIndex(t === '7D' ? 6 : t === '14D' ? 6 : 3);
                  }}
                  style={[
                    styles.segmentBtn,
                    active && {
                      backgroundColor: Palette.primaryPurple,
                      shadowColor: Palette.primaryPurple,
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.35,
                      shadowRadius: 6,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: active ? '#FFFFFF' : theme.textMuted,
                        fontWeight: active ? '700' : '600',
                      },
                    ]}
                  >
                    {t}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 2. Interactive Inspection Capsule */}
        <View
          style={[
            styles.tooltipCapsule,
            {
              backgroundColor: isDark
                ? 'rgba(124, 92, 252, 0.12)'
                : 'rgba(124, 92, 252, 0.08)',
              borderColor: Palette.primaryTealBorder,
            },
          ]}
        >
          <Sparkles size={13} color={Palette.primaryPurple} strokeWidth={2.4} />
          <Text
            style={[styles.tooltipText, { color: theme.textSecondary }]}
            numberOfLines={1}
          >
            {activePoint.dayLabel}: {activePoint.value}% Clarity Index ·{' '}
            {activePoint.note || 'Impulse protected & calm'}
          </Text>
        </View>

        {/* 3. Liquid Graph SVG Canvas */}
        <View style={styles.svgWrapper}>
          <Svg
            width={graphWidth}
            height={graphHeight}
            viewBox={`0 0 ${graphWidth} ${graphHeight}`}
          >
            <Defs>
              {/* Liquid Fluid Area Gradient */}
              <LinearGradient id="liquidAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop
                  offset="0%"
                  stopColor={Palette.primaryPurple}
                  stopOpacity={isDark ? '0.38' : '0.24'}
                />
                <Stop
                  offset="75%"
                  stopColor={Palette.accentSuccess}
                  stopOpacity={isDark ? '0.08' : '0.05'}
                />
                <Stop
                  offset="100%"
                  stopColor={Palette.primaryPurple}
                  stopOpacity="0.00"
                />
              </LinearGradient>

              {/* Liquid Glowing Stroke Gradient */}
              <LinearGradient id="liquidStrokeGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#7C5CFC" />
                <Stop offset="50%" stopColor="#A855F7" />
                <Stop offset="100%" stopColor="#22C55E" />
              </LinearGradient>

              {/* Glowing Aura Gradient for under-line glow */}
              <LinearGradient id="liquidGlowGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#7C5CFC" stopOpacity="0.5" />
                <Stop offset="100%" stopColor="#22C55E" stopOpacity="0.5" />
              </LinearGradient>
            </Defs>

            {/* Frosted Grid Lines */}
            <Line
              x1={paddingX}
              y1={paddingY}
              x2={graphWidth - paddingX}
              y2={paddingY}
              stroke={isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)'}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <Line
              x1={paddingX}
              y1={paddingY + usableHeight / 2}
              x2={graphWidth - paddingX}
              y2={paddingY + usableHeight / 2}
              stroke={isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)'}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <Line
              x1={paddingX}
              y1={paddingY + usableHeight}
              x2={graphWidth - paddingX}
              y2={paddingY + usableHeight}
              stroke={isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)'}
              strokeWidth={1}
            />

            {/* Liquid Fill */}
            {areaD ? <Path d={areaD} fill="url(#liquidAreaGrad)" /> : null}

            {/* Glowing Liquid Glass Understroke */}
            {pathD ? (
              <Path
                d={pathD}
                fill="none"
                stroke="url(#liquidGlowGrad)"
                strokeWidth={7.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.35}
              />
            ) : null}

            {/* Sharp Core Liquid Stream */}
            {pathD ? (
              <Path
                d={pathD}
                fill="none"
                stroke="url(#liquidStrokeGrad)"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {/* Data Point Nodes */}
            {points.map((pt, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <React.Fragment key={idx}>
                  {isSelected && (
                    <Circle
                      cx={pt.x}
                      cy={pt.y}
                      r={9}
                      fill={Palette.primaryPurple}
                      fillOpacity={0.25}
                    />
                  )}
                  <Circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 4.5 : 3}
                    fill={isSelected ? '#FFFFFF' : Palette.primaryPurple}
                    stroke={isSelected ? Palette.primaryPurple : '#FFFFFF'}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                  />
                </React.Fragment>
              );
            })}
          </Svg>

          {/* Interactive Tap Zones over Points */}
          <View style={styles.tapLayer} pointerEvents="box-none">
            {points.map((pt, idx) => (
              <Pressable
                key={idx}
                onPress={() => setSelectedIndex(idx)}
                style={[
                  styles.tapTarget,
                  {
                    left: pt.x - 18,
                    width: 36,
                  },
                ]}
              />
            ))}
          </View>
        </View>

        {/* 4. Horizontal Axis Labels */}
        <View style={styles.axisRow}>
          {points.map((pt, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <Pressable
                key={idx}
                onPress={() => setSelectedIndex(idx)}
                style={styles.axisItem}
              >
                <Text
                  style={[
                    styles.axisLabel,
                    {
                      color: isSelected
                        ? Palette.primaryPurple
                        : theme.textMuted,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {pt.dayLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    marginVertical: 10,
  },
  content: {
    padding: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  titleCol: {
    gap: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulsingOrb: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(34, 197, 94, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulsingCore: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  mainMetric: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  segmentWrap: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 12,
    borderWidth: 1,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  segmentText: {
    fontSize: 11,
  },
  tooltipCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
    marginBottom: 8,
  },
  tooltipText: {
    fontSize: 12,
    fontWeight: '500',
  },
  svgWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
    position: 'relative',
  },
  tapLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  tapTarget: {
    position: 'absolute',
    top: 0,
    bottom: 0,
  },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    marginTop: 6,
  },
  axisItem: {
    alignItems: 'center',
    paddingVertical: 2,
  },
  axisLabel: {
    fontSize: 11.5,
  },
});

export default LiquidGraph;
