import React, { Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { VaultService } from '@/services/vault';

const NODES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** The dot a straight line passes over on its way between two others. */
const JUMP_NODES: Record<string, number> = {
  '1-3': 2, '3-1': 2,
  '4-6': 5, '6-4': 5,
  '7-9': 8, '9-7': 8,
  '1-7': 4, '7-1': 4,
  '2-8': 5, '8-2': 5,
  '3-9': 6, '9-3': 6,
  '1-9': 5, '9-1': 5,
  '3-7': 5, '7-3': 5,
};

interface Point {
  x: number;
  y: number;
}

function nodeCenter(node: number, cell: number): Point {
  return {
    x: ((node - 1) % 3) * cell + cell / 2,
    y: Math.floor((node - 1) / 3) * cell + cell / 2,
  };
}

function nodeAt({ x, y }: Point, cell: number): number | undefined {
  return NODES.find((node) => {
    const center = nodeCenter(node, cell);
    return Math.hypot(x - center.x, y - center.y) <= cell * 0.36;
  });
}

function Dot({ node, cell, selected, color }: { node: number; cell: number; selected: boolean; color: string }) {
  const { theme } = useResolveTheme();
  const on = useSharedValue(0);

  useEffect(() => {
    on.value = withTiming(selected ? 1 : 0, { duration: 140 });
  }, [on, selected]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: on.value * 0.2,
    transform: [{ scale: 0.6 + on.value * 0.4 }],
  }));
  const dotStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + on.value * 0.5 }] }));
  const halo = cell * 0.62;

  return (
    <View style={[styles.cell, { width: cell, height: cell }]}>
      <View style={styles.disc} />
      <Animated.View
        style={[
          styles.halo,
          { width: halo, height: halo, borderRadius: halo / 2, backgroundColor: color },
          haloStyle,
        ]}
      />
      <Animated.View
        style={[styles.dot, { backgroundColor: selected ? color : theme.textSecondary }, dotStyle]}
      />
    </View>
  );
}

export interface PatternPadHandle {
  clear: () => void;
}

interface Props {
  size: number;
  /** Shows the drawn path as wrong. The next touch starts over. */
  failed?: boolean;
  /** Ignores touches. */
  disabled?: boolean;
  /** Also looks switched off. */
  dimmed?: boolean;
  onStart: () => void;
  /** `swiped` is false when the dots are being tapped one at a time. */
  onEnd: (nodes: number[], swiped: boolean) => void;
  onDraggingChange: (dragging: boolean) => void;
  ref?: Ref<PatternPadHandle>;
}

export function PatternPad({ ref, ...props }: Props) {
  const { size, failed = false, disabled = false, dimmed = false } = props;
  const cell = size / 3;
  const [nodes, setNodes] = useState<number[]>([]);
  const [finger, setFinger] = useState<Point | null>(null);

  // Touches arrive faster than renders, so the gesture works from refs.
  const latest = useRef(props);
  const path = useRef<number[]>([]);
  const origin = useRef<Point>({ x: 0, y: 0 });
  const lastPoint = useRef<Point | null>(null);
  const added = useRef(0);
  const startOver = useRef(false);

  useEffect(() => {
    latest.current = props;
  });

  const clear = () => {
    path.current = [];
    startOver.current = false;
    setNodes([]);
  };
  useImperativeHandle(ref, () => ({ clear }), []);

  const addNode = (node: number) => {
    if (path.current.includes(node)) return;
    const jumped = JUMP_NODES[`${path.current.at(-1)}-${node}`];
    if (jumped && !path.current.includes(jumped)) path.current.push(jumped);
    path.current.push(node);
    added.current += 1;
    setNodes([...path.current]);
    VaultService.triggerLightHaptic();
  };

  const begin = () => {
    if (startOver.current || latest.current.failed) clear();
    added.current = 0;
    lastPoint.current = null;
    latest.current.onStart();
  };

  const moveTo = (point: Point) => {
    const step = latest.current.size / 3;
    const from = lastPoint.current ?? point;
    // A fast swipe can skip over a dot between two touch events.
    const samples = Math.max(1, Math.ceil(Math.hypot(point.x - from.x, point.y - from.y) / 8));
    for (let i = 1; i <= samples; i += 1) {
      const node = nodeAt({
        x: from.x + ((point.x - from.x) * i) / samples,
        y: from.y + ((point.y - from.y) * i) / samples,
      }, step);
      if (node) addNode(node);
    }
    lastPoint.current = point;
    setFinger(point);
  };

  const end = () => {
    setFinger(null);
    latest.current.onDraggingChange(false);
    const swiped = added.current > 1;
    startOver.current = swiped;
    latest.current.onEnd([...path.current], swiped);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !latest.current.disabled,
      onStartShouldSetPanResponderCapture: () => !latest.current.disabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: ({ nativeEvent: touch }) => {
        // Children ignore touches, so the location is relative to the whole pad.
        origin.current = { x: touch.pageX - touch.locationX, y: touch.pageY - touch.locationY };
        latest.current.onDraggingChange(true);
        begin();
        moveTo({ x: touch.locationX, y: touch.locationY });
      },
      onPanResponderMove: ({ nativeEvent: touch }) => {
        moveTo({ x: touch.pageX - origin.current.x, y: touch.pageY - origin.current.y });
      },
      onPanResponderRelease: end,
      onPanResponderTerminate: () => {
        setFinger(null);
        latest.current.onDraggingChange(false);
        clear();
        latest.current.onEnd([], false);
      },
    })
  ).current;

  const shake = useSharedValue(0);
  useEffect(() => {
    if (!failed) return;
    shake.value = withSequence(
      withTiming(-9, { duration: 50 }),
      withTiming(8, { duration: 70 }),
      withTiming(-5, { duration: 70 }),
      withTiming(0, { duration: 60 })
    );
  }, [failed, shake]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const color = failed ? Palette.accentDanger : Palette.primaryPurple;
  const lastNode = nodes.at(-1);

  return (
    <Animated.View style={[{ width: size, height: size, opacity: dimmed ? 0.35 : 1 }, shakeStyle]}>
      <View collapsable={false} style={StyleSheet.absoluteFill} {...pan.panHandlers}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            {nodes.slice(1).map((node, i) => {
              const a = nodeCenter(nodes[i], cell);
              const b = nodeCenter(node, cell);
              return (
                <Line
                  key={node}
                  x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  stroke={color} strokeWidth={5} strokeLinecap="round"
                />
              );
            })}
            {finger && lastNode && (
              <Line
                x1={nodeCenter(lastNode, cell).x}
                y1={nodeCenter(lastNode, cell).y}
                x2={Math.max(0, Math.min(size, finger.x))}
                y2={Math.max(0, Math.min(size, finger.y))}
                stroke={color} strokeOpacity={0.45} strokeWidth={5} strokeLinecap="round"
              />
            )}
          </Svg>
          <View style={styles.grid}>
            {NODES.map((node) => (
              <View
                key={node}
                accessible
                accessibilityRole="button"
                accessibilityLabel={`Dot ${node}`}
                accessibilityState={{ selected: nodes.includes(node), disabled }}
                accessibilityActions={[{ name: 'activate' }]}
                onAccessibilityAction={() => {
                  if (disabled) return;
                  begin();
                  addNode(node);
                  end();
                }}
              >
                <Dot node={node} cell={cell} selected={nodes.includes(node)} color={color} />
              </View>
            ))}
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  disc: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Palette.primaryPurpleSoft,
  },
  halo: {
    position: 'absolute',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
