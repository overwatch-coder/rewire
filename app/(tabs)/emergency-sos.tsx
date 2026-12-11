import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, G, Circle, Text as SvgText } from 'react-native-svg';
import {
  ShieldCheck,
  Play,
  RotateCcw,
  Sparkles,
  Zap,
  Target,
  Brain,
  Activity,
  Award,
  Check,
  Dices,
  Clock,
  Shuffle,
  LifeBuoy,
  MessageCircle,
} from '@/components/icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  FadeIn,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useAudioPlayer } from 'expo-audio';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { GlassCard } from '@/components/GlassCard';
import { ConfirmationSheet } from '@/components/ConfirmationSheet';
import { needsSetUp } from '@/services/guide/engine';
import { VaultService, VaultState } from '@/services/vault';
import GameContentService, {
  shuffleGameItems,
  SortChallengeItem,
  WORD_BANK,
  WordItem,
} from '@/services/gameContentService';
import { Dialog } from '@/services/dialog';

// ---------------------------------------------------------
// 15 DIVERSE & CHALLENGING COGNITIVE GAMES
// ---------------------------------------------------------
export type GameId =
  | 'simon'       // 1. Simon Pattern Recall (Memory)
  | 'chimp'       // 2. Chimp Test Spatial Memory (Memory)
  | 'tileMatch'   // 3. Tile Memory Pairs (Arcade Memory)
  | 'digits'      // 4. Digit Recall Span (Logic/Memory)
  | 'path'        // 5. Grid Path Tracer (Spatial Memory)
  | 'stroop'      // 6. Stroop Color Clash (Neuro)
  | 'nback'       // 7. Dual N-Back Working Memory (Neuro)
  | 'math'        // 8. Math Speed Sprint (Logic)
  | 'scramble'    // 9. Anagram Word Solver (Logic)
  | 'oddOne'      // 10. Odd One Out Visual Hunt (Visual Logic)
  | 'tapper'      // 11. Target Rush 30s (Somatic Motor)
  | 'reflex'      // 12. Reaction time practice
  | 'goNoGo'      // 13. Go / No-Go Impulse Inhibition (Neuro)
  | 'speedSort'   // 14. Rapid Category Sorter (Executive)
  | 'colorFlow';  // 15. Color Sequence Memory (Arcade)

interface GameMeta {
  id: GameId;
  title: string;
  category: 'Memory' | 'Focus' | 'Logic' | 'Arcade' | 'Somatic';
  desc: string;
  color: string;
}

const FIFTEEN_GAMES: GameMeta[] = [
  { id: 'simon', title: 'Simon Grid', category: 'Memory', desc: 'Progressive light & sound sequence recall', color: '#7C5CFC' },
  { id: 'chimp', title: 'Chimp Test', category: 'Memory', desc: 'Famous spatial working-memory matrix test', color: '#06B6D4' },
  { id: 'tileMatch', title: 'Tile Match', category: 'Memory', desc: '12-card hidden symbol pairing challenge', color: '#22C55E' },
  { id: 'digits', title: 'Digit Span', category: 'Memory', desc: 'Recall vanishing 5 to 8-digit security codes', color: '#F59E0B' },
  { id: 'path', title: 'Path Trace', category: 'Memory', desc: 'Memorize and recreate the winding path', color: '#EC4899' },
  { id: 'stroop', title: 'Stroop Clash', category: 'Focus', desc: 'Tap ink color, not the word (Inhibition test)', color: '#3B82F6' },
  { id: 'nback', title: 'N-Back Flash', category: 'Focus', desc: 'Determine if cell matches position 1 step ago', color: '#8B5CF6' },
  { id: 'goNoGo', title: 'Go / No-Go', category: 'Focus', desc: 'Tap Green instantly, hold back on Red', color: '#10B981' },
  { id: 'math', title: 'Math Sprint', category: 'Logic', desc: 'Ten quick sums in your head', color: '#F43F5E' },
  { id: 'scramble', title: 'Word Solver', category: 'Logic', desc: 'Unscramble jumbled focus & recovery words', color: '#6366F1' },
  { id: 'speedSort', title: 'Speed Sorter', category: 'Logic', desc: 'Sort each item as helpful or not', color: '#14B8A6' },
  { id: 'oddOne', title: 'Odd One Out', category: 'Arcade', desc: 'Spot the one that is different', color: '#EAB308' },
  { id: 'colorFlow', title: 'Color Flow', category: 'Arcade', desc: 'Repeat expanding color rhythm waves', color: '#D946EF' },
  { id: 'tapper', title: 'Target Rush', category: 'Somatic', desc: 'Score maximum hits in 30s jumping arena', color: '#0284C7' },
  { id: 'reflex', title: 'Reflex Check', category: 'Somatic', desc: 'Practice a simple visual reaction task', color: '#84CC16' },
];

const GAME_INSTRUCTIONS: Record<GameId, string> = {
  simon: 'Watch the pads light up, then tap the same sequence in order. Each level adds one light.',
  chimp: 'Memorize where the numbers are. Tap 1, then 2, and continue in order as the numbers hide.',
  tileMatch: 'Tap two tiles to reveal them. Find and remember the matching symbol pairs.',
  digits: 'Memorize the number shown, then enter it after it disappears. The sequence gets longer.',
  path: 'Remember the numbered path, then tap the same squares in the same order.',
  stroop: 'Choose the button that names the text color, ignoring the word written on screen.',
  nback: 'Compare the glowing square with the square from the previous turn. Choose Match if they are in the same place; otherwise choose No Match.',
  math: 'Solve each addition problem and tap its answer. Complete all 10 rounds.',
  scramble: 'Tap the letters in the right order to make the recovery word. Use the clue if you need help.',
  oddOne: 'Find and tap the one shape that is different from the others.',
  tapper: 'Tap the moving target as it jumps around the board. Score as many hits as you can before time runs out.',
  reflex: 'Tap to arm the round, wait for the panel to turn green, then tap as quickly as you can.',
  goNoGo: 'Tap while the panel is green. When it turns red, do nothing until it changes.',
  speedSort: 'Read the item and tap the category it belongs to. Take your time.',
  colorFlow: 'Follow the row of dots and tap the same colors in the same order. Each stage adds a color.',
};

const NUM_SLICES = FIFTEEN_GAMES.length;
const SLICE_ANGLE = 360 / NUM_SLICES; // 24 degrees per slice

// =========================================================
// 1. SPIN THE WHEEL ROULETTE COMPONENT
// Mathematically exact slice centering: NEVER lands on a line.
// Hides upon landing and transitions immediately to the game.
// =========================================================
function SpinWheelView({
  onGameLanded,
  theme,
}: {
  onGameLanded: (id: GameId) => void;
  theme: any;
}) {
  const wheelRotation = useSharedValue(0);
  const wheelSound = useAudioPlayer(require('../../assets/audio/wheel-spin.wav'));
  const [isSpinning, setIsSpinning] = useState(false);
  const [landedGame, setLandedGame] = useState<GameMeta | null>(null);

  const wheelSize = 224;
  const radius = wheelSize / 2;

  const handleSpin = async () => {
    if (isSpinning) return;
    setIsSpinning(true);
    setLandedGame(null);
    void VaultService.triggerMediumHaptic();
    try {
      wheelSound.volume = 0.32;
      void wheelSound.seekTo(0).then(() => wheelSound.play()).catch(() => {});
    } catch {
      // Keep the wheel playable if audio is unavailable.
    }

    // Random target index from 0 to 14
    const targetIdx = Math.floor(Math.random() * NUM_SLICES);
    const selected = FIFTEEN_GAMES[targetIdx];

    // MATHEMATICALLY EXACT CENTER-OF-SLICE FORMULA:
    // Slices are drawn with slice 0 centered at 12 o'clock (-90°).
    // Center of slice `targetIdx` in SVG is: targetIdx * SLICE_ANGLE (clockwise from 12 o'clock).
    // To rotate that center to 12 o'clock (0°), the wheel must be at angle:
    // targetAngle = (360 - ((targetIdx * SLICE_ANGLE) % 360)) % 360.
    const targetAngle = (360 - ((targetIdx * SLICE_ANGLE) % 360)) % 360;

    // Account for current rotation so subsequent spins never drift or land on a line:
    const currentDeg = wheelRotation.value;
    const currentMod = ((currentDeg % 360) + 360) % 360;
    let delta = (targetAngle - currentMod + 360) % 360;
    if (delta < 90) {
      delta += 360;
    }

    // 5 to 7 full revolutions for suspense
    const fullSpins = (5 + Math.floor(Math.random() * 2)) * 360;
    const nextDeg = currentDeg + fullSpins + delta;

    wheelRotation.value = withTiming(
      nextDeg,
      {
        duration: 2800,
        easing: Easing.out(Easing.cubic),
      }
    );

    // Dynamic haptic pulses during deceleration
    const ticks = [300, 650, 1050, 1450, 1850, 2200, 2500];
    ticks.forEach((ms) => {
      setTimeout(() => {
        VaultService.triggerLightHaptic();
      }, ms);
    });

    // Landing completion: celebration banner, then transition to game
    setTimeout(async () => {
      setIsSpinning(false);
      setLandedGame(selected);
      void VaultService.triggerSuccessHaptic();

      // Automatically transition away to the selected game screen
      setTimeout(() => {
        onGameLanded(selected.id);
      }, 950);
    }, 2850);
  };

  const animatedWheelStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${wheelRotation.value}deg` }],
  }));

  // Slices are drawn centered around their index so Slice 0 is centered at 12 o'clock
  const createSlicePath = (index: number) => {
    const midDeg = index * SLICE_ANGLE - 90;
    const startDeg = midDeg - SLICE_ANGLE / 2;
    const endDeg = midDeg + SLICE_ANGLE / 2;
    const startRad = startDeg * (Math.PI / 180);
    const endRad = endDeg * (Math.PI / 180);

    const x1 = radius + radius * Math.cos(startRad);
    const y1 = radius + radius * Math.sin(startRad);
    const x2 = radius + radius * Math.cos(endRad);
    const y2 = radius + radius * Math.sin(endRad);

    return `M ${radius} ${radius} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`;
  };

  return (
    <GlassCard borderRadius={24} style={styles.wheelCard}>
      <View style={styles.wheelCenterHeader}>
        <Text style={[styles.wheelMainTitle, { color: theme.textPrimary }]}>
          Emergency Game Roulette
        </Text>
        <Text style={[styles.wheelSubTitle, { color: theme.textSecondary }]}>
          Spin to randomly pick 1 of 15 short games
        </Text>
      </View>

      {/* Wheel Visual Stage */}
      <View style={styles.wheelStage}>
        {/* Top Stationary Pointer Marker */}
        <View style={styles.pointerWrap}>
          <View style={[styles.pointerArrow, { borderTopColor: Palette.primaryPurple }]} />
        </View>

        {/* Rotating SVG Wheel with slice numbers */}
        <Animated.View style={[styles.wheelCircle, animatedWheelStyle]}>
          <Svg width={wheelSize} height={wheelSize} viewBox={`0 0 ${wheelSize} ${wheelSize}`}>
            <G>
              {FIFTEEN_GAMES.map((game, idx) => {
                const midRad = (idx * SLICE_ANGLE - 90) * (Math.PI / 180);
                const numRadius = radius * 0.74;
                const nx = radius + numRadius * Math.cos(midRad);
                const ny = radius + numRadius * Math.sin(midRad) + 3.5;
                return (
                  <React.Fragment key={game.id}>
                    <Path
                      d={createSlicePath(idx)}
                      fill={game.color}
                      opacity={0.94}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                    <SvgText
                      x={nx}
                      y={ny}
                      fill="#FFFFFF"
                      fontSize={10}
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {idx + 1}
                    </SvgText>
                  </React.Fragment>
                );
              })}
            </G>
            {/* Center Hub */}
            <Circle cx={radius} cy={radius} r={28} fill="#FFFFFF" />
            <Circle cx={radius} cy={radius} r={22} fill={Palette.primaryPurple} />
            <SvgText
              x={radius}
              y={radius + 4}
              fill="#FFFFFF"
              fontSize={10}
              fontWeight="800"
              textAnchor="middle"
            >
              SPIN
            </SvgText>
          </Svg>
        </Animated.View>
      </View>

      {/* Landed Announcement or Spin Action */}
      {landedGame ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.landedBox}>
          <Text style={[styles.landedTag, { color: Palette.accentSuccess }]}>
            ✓ Selected #{FIFTEEN_GAMES.findIndex((g) => g.id === landedGame.id) + 1} · {landedGame.category}
          </Text>
          <Text style={[styles.landedTitle, { color: theme.textPrimary }]}>
            {landedGame.title}
          </Text>
          <View style={styles.launchingRow}>
            <ActivityIndicator size="small" color={Palette.primaryPurple} />
            <Text style={[styles.launchingText, { color: Palette.primaryPurple }]}>
              Launching Challenge...
            </Text>
          </View>
        </Animated.View>
      ) : (
        <Pressable
          onPress={handleSpin}
          disabled={isSpinning}
          style={[
            styles.spinMainActionBtn,
            { backgroundColor: Palette.primaryPurple, opacity: isSpinning ? 0.75 : 1 },
          ]}
        >
          <Dices size={18} color="#FFFFFF" strokeWidth={2.4} />
          <Text style={styles.spinMainActionText}>
            {isSpinning ? 'SPINNING WHEEL...' : 'SPIN THE WHEEL'}
          </Text>
        </Pressable>
      )}

      {/* Quick category banner (NO individual buttons as requested) */}
      <View style={[styles.categoryPillsRow, { borderColor: theme.borderSubtle }]}>
        <Text style={[styles.categoryPillsText, { color: theme.textMuted }]}>
          15 Games across Memory · Focus · Logic · Arcade · Somatic
        </Text>
      </View>
    </GlassCard>
  );
}

// =========================================================
// TANGIBLE GAME RESULTS CARD COMPONENT
// Shows game scores and optional recovery actions
// =========================================================
interface GameProps {
  theme: any;
  onSpinAnother: () => void;
  onLogUrgePassed: () => void;
}

interface ResultStatItem {
  label: string;
  value: string;
  color?: string;
}

interface GameResultProps {
  theme: any;
  gameTitle: string;
  category: string;
  heroStat: string;
  heroLabel: string;
  tier: string;
  tierColor?: string;
  stats: ResultStatItem[];
  insight: string;
  onPlayAgain: () => void;
  onSpinAnother: () => void;
  onLogUrgePassed: () => void;
}

function GameResultCard({
  theme,
  gameTitle,
  category,
  heroStat,
  heroLabel,
  tier,
  tierColor = Palette.primaryPurple,
  stats,
  insight,
  onPlayAgain,
  onSpinAnother,
  onLogUrgePassed,
}: GameResultProps) {
  return (
    <Animated.View entering={FadeIn.duration(280)} style={styles.resultContainer}>
      <View style={styles.resultHeaderRow}>
        <View style={[styles.resultIconCircle, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Award size={24} color={Palette.primaryPurple} strokeWidth={2.4} />
        </View>
        <View style={styles.resultHeaderTexts}>
          <Text style={[styles.resultTopCategory, { color: Palette.primaryPurple }]}>
            {category.toUpperCase()} · RESULTS
          </Text>
          <Text style={[styles.resultGameTitle, { color: theme.textPrimary }]}>
            {gameTitle}
          </Text>
        </View>
      </View>

      {/* Hero Score Badge */}
      <View style={[styles.resultHeroBox, { backgroundColor: theme.bgSurfaceSoft }]}>
        <Text style={[styles.resultHeroNumber, { color: theme.textPrimary }]}>
          {heroStat}
        </Text>
        <Text style={[styles.resultHeroLabel, { color: theme.textSecondary }]}>
          {heroLabel}
        </Text>
        <View style={[styles.resultTierBadge, { backgroundColor: tierColor + '18', borderColor: tierColor }]}>
          <Sparkles size={12} color={tierColor} strokeWidth={2.4} />
          <Text style={[styles.resultTierText, { color: tierColor }]}>{tier}</Text>
        </View>
      </View>

      {/* Tangible Metrics 3-Card Row */}
      <View style={styles.resultStatsRow}>
        {stats.map((s, idx) => (
          <View
            key={idx}
            style={[
              styles.resultStatCard,
              { backgroundColor: theme.bgSurfaceSoft, borderColor: theme.borderSubtle },
            ]}
          >
            <Text style={[styles.resultStatValue, { color: s.color || theme.textPrimary }]}>
              {s.value}
            </Text>
            <Text style={[styles.resultStatLabel, { color: theme.textSecondary }]}>
              {s.label}
            </Text>
          </View>
        ))}
      </View>

      {/* Neuroscience Urge Hijack Insight */}
      <View style={[styles.resultInsightBox, { backgroundColor: Palette.accentPurpleSoft }]}>
        <View style={styles.resultInsightHeader}>
          <Brain size={14} color={Palette.primaryPurple} strokeWidth={2.4} />
          <Text style={[styles.resultInsightTitle, { color: Palette.primaryPurple }]}>
            About this activity
          </Text>
        </View>
        <Text style={[styles.resultInsightBody, { color: theme.textPrimary }]}>
          {insight}
        </Text>
      </View>

      {/* Action 1: Log Urge Victory */}
      <Pressable
        onPress={onLogUrgePassed}
        style={[styles.resultLogUrgeBtn, { backgroundColor: Palette.primaryPurple }]}
      >
        <ShieldCheck size={18} color="#FFFFFF" strokeWidth={2.4} />
        <Text style={styles.resultLogUrgeText}>I Rode Out The Urge · Log +1 Passed</Text>
      </Pressable>

      {/* Actions 2 & 3: Play Again / Spin Another */}
      <View style={styles.resultActionRow}>
        <Pressable
          onPress={onPlayAgain}
          style={[styles.resultHalfBtn, { borderColor: theme.borderMedium, backgroundColor: theme.bgSurfaceSoft }]}
        >
          <RotateCcw size={14} color={theme.textPrimary} strokeWidth={2.2} />
          <Text style={[styles.resultHalfBtnText, { color: theme.textPrimary }]}>Play Again</Text>
        </Pressable>

        <Pressable
          onPress={onSpinAnother}
          style={[styles.resultHalfBtn, { borderColor: Palette.primaryPurple, backgroundColor: Palette.primaryPurpleSoft }]}
        >
          <Shuffle size={14} color={Palette.primaryPurple} strokeWidth={2.2} />
          <Text style={[styles.resultHalfBtnText, { color: Palette.primaryPurple }]}>Spin Another</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

// =========================================================
// GAME 1: SIMON GRID (Memory)
// =========================================================
function createSimonSequence(length = 3): number[] {
  return Array.from({ length }, () => Math.floor(Math.random() * 4));
}

function GameSimon({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [seq, setSeq] = useState<number[]>(() => createSimonSequence());
  const [input, setInput] = useState<number[]>([]);
  const [level, setLevel] = useState(1);
  const [isShowing, setIsShowing] = useState(false);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [userLitPad, setUserLitPad] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isFinished, setIsFinished] = useState(false);

  const playSeq = async (s: number[]) => {
    setIsShowing(true);
    setInput([]);
    for (let i = 0; i < s.length; i++) {
      await new Promise((r) => setTimeout(r, 400));
      setLitPad(s[i]);
      void VaultService.triggerMediumHaptic();
      await new Promise((r) => setTimeout(r, 400));
      setLitPad(null);
    }
    setIsShowing(false);
  };

  const handlePad = async (idx: number) => {
    if (isShowing) return;
    void VaultService.triggerLightHaptic();
    setUserLitPad(idx);
    setTimeout(() => setUserLitPad(null), 220);

    const next = [...input, idx];
    setInput(next);

    const step = next.length - 1;
    if (next[step] !== seq[step]) {
      void VaultService.triggerErrorHaptic();
      if (level >= 3) {
        setIsFinished(true);
      } else {
        setIsShowing(true);
        setFeedback('Pattern mismatch! Replaying...');
        setTimeout(() => {
          setFeedback(null);
          playSeq(seq);
        }, 750);
      }
      return;
    }

    if (next.length === seq.length) {
      void VaultService.triggerSuccessHaptic();
      if (level >= 5) {
        setIsFinished(true);
        return;
      }
      const nextLevel = level + 1;
      setLevel(nextLevel);
      const extended = [...seq, Math.floor(Math.random() * 4)];
      setSeq(extended);
      setIsShowing(true);
      setTimeout(() => playSeq(extended), 700);
    }
  };

  if (isFinished) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Simon Grid"
        category="Memory game"
        heroStat={`Level ${level} Pattern`}
        heroLabel="Highest level reached"
        tier={level >= 4 ? 'Sequence complete' : 'Keep practicing'}
        stats={[
          { label: 'Max Level', value: `Level ${level}` },
          { label: 'Accuracy', value: `${level * 20}%` },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={() => {
          const nextSequence = createSimonSequence();
          setLevel(1);
          setSeq(nextSequence);
          setIsFinished(false);
          setTimeout(() => playSeq(nextSequence), 400);
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: feedback ? '#F43F5E' : theme.textSecondary }]}>
          {feedback || (isShowing ? 'Watch the sequence...' : `Repeat the pattern · Level ${level}/5`)}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            Level {level}
          </Text>
        </View>
      </View>

      <View style={styles.simonGrid}>
        {[0, 1, 2, 3].map((padIdx) => {
          const isLit = litPad === padIdx || userLitPad === padIdx;
          const colors = ['#7C5CFC', '#06B6D4', '#22C55E', '#F59E0B'];
          const color = colors[padIdx];
          return (
            <Pressable
              key={padIdx}
              accessibilityRole="button"
              accessibilityLabel={`${['Purple', 'Blue', 'Green', 'Amber'][padIdx]} pad${isLit ? ', lit' : ''}`}
              onPress={() => handlePad(padIdx)}
              style={({ pressed }) => [
                styles.simonPad,
                {
                  backgroundColor: isLit || pressed ? color : theme.bgSurfaceSoft,
                  borderColor: isLit || pressed ? '#FFFFFF' : theme.borderMedium,
                  borderWidth: isLit || pressed ? 3.5 : 1.5,
                  transform: [{ scale: isLit ? 1.08 : pressed ? 0.93 : 1 }],
                  shadowColor: isLit || pressed ? color : 'transparent',
                  shadowOpacity: isLit || pressed ? 0.6 : 0,
                  shadowRadius: 10,
                  elevation: isLit || pressed ? 6 : 0,
                },
              ]}
            >
              <View style={[styles.simonDot, { backgroundColor: color, opacity: isLit ? 1 : 0.4 }]} />
            </Pressable>
          );
        })}
      </View>

      <View style={styles.gameFootRow}>
        <Pressable
          onPress={() => playSeq(seq)}
          style={[styles.ghostBtn, { borderColor: theme.borderSubtle }]}
        >
          <RotateCcw size={13} color={theme.textMuted} strokeWidth={2.2} />
          <Text style={[styles.ghostBtnText, { color: theme.textMuted }]}>
            Replay Current Pattern
          </Text>
        </Pressable>
        {level >= 2 && (
          <Pressable onPress={() => setIsFinished(true)} style={styles.finishEarlyBtn}>
            <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
              Finish & View Results (Level {level})
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

// =========================================================
// GAME 2: THE CHIMP TEST (Spatial Memory)
// =========================================================
function GameChimpTest({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [levelCount, setLevelCount] = useState(5); // 5 numbers to start
  const [positions, setPositions] = useState<{ [pos: number]: number }>({});
  const [hidden, setHidden] = useState(false);
  const [nextExpected, setNextExpected] = useState(1);
  const [solvedCount, setSolvedCount] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isFinished, setIsFinished] = useState(false);

  const initBoard = (count = levelCount) => {
    const availableCells = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = shuffleGameItems(availableCells);
    const newPositions: { [pos: number]: number } = {};
    for (let i = 1; i <= count; i++) {
      newPositions[shuffled[i - 1]] = i;
    }
    setPositions(newPositions);
    setHidden(false);
    setNextExpected(1);
  };

  useEffect(() => {
    initBoard(5);
  }, []);

  const handleCellPress = async (cellIdx: number) => {
    const num = positions[cellIdx];
    if (!num) return;

    if (num === 1 && !hidden) {
      setHidden(true);
    }

    if (num === nextExpected) {
      void VaultService.triggerLightHaptic();
      const updated = { ...positions };
      delete updated[cellIdx];
      setPositions(updated);

      if (nextExpected === levelCount) {
        void VaultService.triggerSuccessHaptic();
        const nextSolved = solvedCount + 1;
        setSolvedCount(nextSolved);
        if (levelCount >= 7) {
          setIsFinished(true);
          return;
        }
        const nextLevel = Math.min(8, levelCount + 1);
        setLevelCount(nextLevel);
        setTimeout(() => initBoard(nextLevel), 600);
      } else {
        setNextExpected((prev) => prev + 1);
      }
    } else {
      void VaultService.triggerErrorHaptic();
      if (solvedCount >= 1) {
        setIsFinished(true);
      } else {
        setFeedback(`Wrong tile! Expected #${nextExpected}`);
        setTimeout(() => {
          setFeedback(null);
          initBoard(levelCount);
        }, 750);
      }
    }
  };

  if (isFinished) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Chimp Test"
        category="Memory game"
        heroStat={`${levelCount} Numbers`}
        heroLabel="Numbers remembered"
        tier={levelCount >= 6 ? 'Challenge complete' : 'Keep practicing'}
        stats={[
          { label: 'Matrix Depth', value: `${levelCount} tiles` },
          { label: 'Boards Solved', value: `${solvedCount}` },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={() => {
          setLevelCount(5);
          setSolvedCount(0);
          setIsFinished(false);
          initBoard(5);
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: feedback ? '#F43F5E' : theme.textSecondary }]}>
          {feedback || (hidden ? `Tap next in order: #${nextExpected}` : 'Memorize positions, tap 1 to start')}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {levelCount} Numbers · {solvedCount} Solved
          </Text>
        </View>
      </View>

      <View style={styles.grid3x3}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cellIdx) => {
          const num = positions[cellIdx];
          return (
            <Pressable
              key={cellIdx}
              onPress={() => handleCellPress(cellIdx)}
              style={({ pressed }) => [
                styles.gridCell3x3,
                {
                  backgroundColor: num
                    ? hidden
                      ? Palette.primaryPurple
                      : theme.bgSurfaceSoft
                    : theme.bgSurfaceRaised,
                  borderColor: pressed ? '#FFFFFF' : num ? Palette.primaryPurple : theme.borderSubtle,
                  borderWidth: pressed ? 3 : 1.5,
                  transform: [{ scale: pressed ? 0.92 : 1 }],
                },
              ]}
            >
              {num ? (
                <Text
                  style={[
                    styles.chimpCellNumber,
                    { color: hidden ? '#FFFFFF' : theme.textPrimary },
                  ]}
                >
                  {hidden ? '?' : num}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.gameFootRow}>
        <Pressable
          onPress={() => initBoard(levelCount)}
          style={[styles.ghostBtn, { borderColor: theme.borderSubtle }]}
        >
          <RotateCcw size={13} color={theme.textMuted} strokeWidth={2.2} />
          <Text style={[styles.ghostBtnText, { color: theme.textMuted }]}>
            New Board Layout
          </Text>
        </Pressable>
        {solvedCount >= 1 && (
          <Pressable onPress={() => setIsFinished(true)} style={styles.finishEarlyBtn}>
            <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
              Finish & View Results ({solvedCount} Solved)
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

// =========================================================
// GAME 3: TILE MEMORY MATCH (Memory)
// =========================================================
const EMOJIS = ['🧠', '⚡', '🛡️', '💎', '🚀', '🎯'];

function GameTileMatch({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [cards, setCards] = useState<{ id: number; symbol: string; flipped: boolean; matched: boolean }[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [matches, setMatches] = useState(0);
  const [flips, setFlips] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  const initGame = () => {
    const deck = shuffleGameItems([...EMOJIS, ...EMOJIS])
      .map((symbol, idx) => ({ id: idx, symbol, flipped: false, matched: false }));
    setCards(deck);
    setSelected([]);
    setMatches(0);
    setFlips(0);
    setIsFinished(false);
  };

  useEffect(() => {
    initGame();
  }, []);

  const handleFlip = async (idx: number) => {
    if (selected.length >= 2 || cards[idx].flipped || cards[idx].matched) return;
    void VaultService.triggerLightHaptic();

    const updated = [...cards];
    updated[idx].flipped = true;
    setCards(updated);

    const next = [...selected, idx];
    setSelected(next);

    if (next.length === 2) {
      setFlips((f) => f + 1);
      const [first, second] = next;
      if (cards[first].symbol === cards[second].symbol) {
        void VaultService.triggerSuccessHaptic();
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) => (i === first || i === second ? { ...c, matched: true } : c))
          );
          setSelected([]);
          const nextM = matches + 1;
          setMatches(nextM);
          if (nextM === 6) {
            setIsFinished(true);
          }
        }, 300);
      } else {
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) => (i === first || i === second ? { ...c, flipped: false } : c))
          );
          setSelected([]);
        }, 700);
      }
    }
  };

  if (isFinished) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Tile Match"
        category="Memory game"
        heroStat="6/6 Pairs"
        heroLabel={`Cleared in ${flips} Total Moves`}
        tier={flips <= 12 ? 'Pair challenge complete' : 'Keep practicing'}
        stats={[
          { label: 'Pairs Found', value: '6/6' },
          { label: 'Total Flips', value: `${flips}` },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={initGame}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: theme.textSecondary }]}>
          Flip and match all 6 recovery pairs
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.accentSuccessSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.accentSuccess }]}>
            {matches}/6 Pairs
          </Text>
        </View>
      </View>

      <View style={styles.tileMatchGrid}>
        {cards.map((c, idx) => (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            accessibilityLabel={`Tile ${idx + 1}${c.flipped || c.matched ? `, ${c.symbol}` : ''}`}
            onPress={() => handleFlip(idx)}
            style={({ pressed }) => [
              styles.tileCard,
              {
                backgroundColor: c.matched
                  ? Palette.accentSuccessSoft
                  : c.flipped
                  ? theme.bgSurfaceRaised
                  : theme.bgSurfaceSoft,
                borderColor: pressed
                  ? Palette.primaryPurple
                  : c.matched
                  ? Palette.accentSuccess
                  : theme.borderMedium,
                borderWidth: pressed ? 3 : 1.5,
                transform: [{ scale: pressed ? 0.92 : 1 }],
              },
            ]}
          >
            <Text style={styles.tileEmoji}>{c.flipped || c.matched ? c.symbol : '❓'}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.gameFootRow}>
        <Pressable
          onPress={initGame}
          style={[styles.ghostBtn, { borderColor: theme.borderSubtle }]}
        >
          <RotateCcw size={13} color={theme.textMuted} strokeWidth={2.2} />
          <Text style={[styles.ghostBtnText, { color: theme.textMuted }]}>
            Shuffle & Reset
          </Text>
        </Pressable>
        {matches >= 1 && (
          <Pressable onPress={() => setIsFinished(true)} style={styles.finishEarlyBtn}>
            <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
              Finish & View Results ({matches}/6 Pairs)
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

// =========================================================
// GAME 4: DIGIT SPAN (Memory)
// =========================================================
function GameDigits({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [level, setLevel] = useState(5);
  const [target, setTarget] = useState('');
  const [input, setInput] = useState('');
  const [stage, setStage] = useState<'memorize' | 'recall' | 'win'>('memorize');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isFinished, setIsFinished] = useState(false);
  const [isEntryFocused, setIsEntryFocused] = useState(false);
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const startRound = (len = level) => {
    let s = '';
    for (let i = 0; i < len; i++) s += Math.floor(Math.random() * 10).toString();
    setTarget(s);
    setInput('');
    setStage('memorize');
    setIsEntryFocused(false);
    setTimeout(() => setStage('recall'), 2200);
  };

  useEffect(() => {
    startRound(5);
  }, []);

  const handleEntry = async (entry: string) => {
    if (stage !== 'recall' || entry.length !== target.length) return;
    void VaultService.triggerLightHaptic();
    setInput(entry);

    if (entry === target) {
        void VaultService.triggerSuccessHaptic();
        if (level >= 8) {
          setIsFinished(true);
          return;
        }
        setLevel((l) => Math.min(8, l + 1));
        setStage('win');
    } else {
        void VaultService.triggerErrorHaptic();
        setFeedback(`Mismatch! Target code was: ${target}`);
        setTimeout(() => {
          setFeedback(null);
          startRound(level);
        }, 1000);
    }
  };

  useEffect(() => {
    if (stage === 'recall') {
      const focusTimer = setTimeout(() => inputRef.current?.focus(), 160);
      return () => clearTimeout(focusTimer);
    }
    return undefined;
  }, [stage]);

  if (isFinished) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Digit Span"
        category="Memory game"
        heroStat={`${level} Digits`}
        heroLabel="Longest number recalled"
        tier={level >= 7 ? 'Digit challenge complete' : 'Keep practicing'}
        stats={[
          { label: 'Span Length', value: `${level} digits` },
          { label: 'Digits in this task', value: '1–9' },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={() => {
          setLevel(5);
          setIsFinished(false);
          startRound(5);
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: feedback ? '#F43F5E' : theme.textSecondary }]}>
          {feedback || (stage === 'memorize' ? 'Memorize security code!' : 'Type digits from memory')}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {level} Digits
          </Text>
        </View>
      </View>

      <View style={[styles.codeDisplayBox, { backgroundColor: theme.bgSurfaceSoft }]}>
        <Text style={[styles.bigCodeText, { color: stage === 'memorize' ? Palette.primaryPurple : theme.textPrimary }]}>
          {stage === 'memorize'
            ? target.split('').join('  ')
            : input.padEnd(target.length, '•').split('').join('  ')}
        </Text>
      </View>

      {stage === 'recall' && (
        <View style={[styles.numericEntryBox, { backgroundColor: theme.bgSurfaceSoft, borderColor: isEntryFocused ? Palette.primaryPurple : theme.borderSubtle }]}>
          <TextInput
            ref={inputRef}
            value={input}
            onChangeText={(value) => {
              const digits = value.replace(/[^0-9]/g, '').slice(0, target.length);
              setInput(digits);
              if (digits.length === target.length) void handleEntry(digits);
            }}
            onFocus={() => setIsEntryFocused(true)}
            onBlur={() => setIsEntryFocused(false)}
            keyboardType="number-pad"
            returnKeyType="done"
            maxLength={target.length}
            selectTextOnFocus={false}
            accessibilityLabel={`Enter the ${target.length}-digit code from memory`}
            placeholder={`Tap to enter ${target.length} digits`}
            placeholderTextColor={theme.textMuted}
            style={[styles.numericEntryInput, { color: theme.textPrimary }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear entered digits"
            onPress={() => setInput('')}
            style={[styles.clearEntryButton, { backgroundColor: theme.bgSurface }]}
          >
            <Text style={[styles.clearEntryText, { color: Palette.primaryPurple }]}>Clear</Text>
          </Pressable>
        </View>
      )}

      {stage === 'win' ? (
        <View style={styles.gameFootRow}>
          <Pressable
            onPress={() => startRound(level)}
            style={[styles.primaryActionBtn, { backgroundColor: Palette.primaryPurple }]}
          >
            <Text style={styles.primaryActionText}>Next Level ({level} Digits) →</Text>
          </Pressable>
          <Pressable onPress={() => setIsFinished(true)} style={styles.finishEarlyBtn}>
            <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
              Finish & View Results ({level - 1} Digits Mastered)
            </Text>
          </Pressable>
        </View>
      ) : null}

      {level >= 6 && stage !== 'win' && (
        <Pressable onPress={() => setIsFinished(true)} style={styles.finishEarlyBtn}>
          <Text style={[styles.finishEarlyText, { color: theme.textMuted }]}>
            Finish & View Results ({level} Digits)
          </Text>
        </Pressable>
      )}
    </View>
  );
}

// =========================================================
// GAME 5: PATH TRACE (Spatial Memory)
// =========================================================
function GamePathTrace({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [path, setPath] = useState<number[]>([0, 1, 5, 9, 10]);
  const [input, setInput] = useState<number[]>([]);
  const [showing, setShowing] = useState(true);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isFinished, setIsFinished] = useState(false);

  const initPath = () => {
    // Generate valid adjacent 5-step path on 4x4
    const p = [0];
    let curr = 0;
    for (let i = 0; i < 4; i++) {
      const neighbors = [];
      const col = curr % 4;
      const row = Math.floor(curr / 4);
      if (col < 3) neighbors.push(curr + 1);
      if (row < 3) neighbors.push(curr + 4);
      if (col > 0) neighbors.push(curr - 1);
      if (row > 0) neighbors.push(curr - 4);
      const filtered = neighbors.filter((n) => !p.includes(n));
      if (filtered.length > 0) {
        curr = filtered[Math.floor(Math.random() * filtered.length)];
        p.push(curr);
      }
    }
    setPath(p);
    setInput([]);
    setShowing(true);
    setTimeout(() => setShowing(false), 2400);
  };

  useEffect(() => {
    initPath();
  }, []);

  const handleStep = async (idx: number) => {
    if (showing || feedback || input.length >= path.length) return;
    void VaultService.triggerLightHaptic();
    const next = [...input, idx];
    setInput(next);

    const step = next.length - 1;
    if (next[step] !== path[step]) {
      void VaultService.triggerErrorHaptic();
      setFeedback('Wrong path step! Retrying...');
      setTimeout(() => {
        setFeedback(null);
        initPath();
      }, 750);
      return;
    }

    if (next.length === path.length) {
      void VaultService.triggerSuccessHaptic();
      const nextScore = score + 1;
      setScore(nextScore);
      if (nextScore >= 5) {
        setIsFinished(true);
        return;
      }
      setTimeout(initPath, 600);
    }
  };

  if (isFinished) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Path Trace"
        category="Memory game"
        heroStat={`${score}/5 Paths`}
        heroLabel="Paths remembered"
        tier={score >= 4 ? 'Path challenge complete' : 'Keep practicing'}
        stats={[
          { label: 'Paths Traced', value: `${score}/5` },
          { label: 'Accuracy', value: `${Math.round((score / 5) * 100)}%` },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={() => {
          setScore(0);
          setIsFinished(false);
          initPath();
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: feedback ? '#F43F5E' : theme.textSecondary }]}>
          {feedback || (showing ? 'Remember the path' : `Trace path · Path ${score + 1}/5`)}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {score} Solved
          </Text>
        </View>
      </View>

      <View style={styles.pathGrid4x4}>
        {Array.from({ length: 16 }).map((_, idx) => {
          const isPath = path.includes(idx);
          const isTapped = input.includes(idx);
          return (
            <Pressable
              key={idx}
              accessibilityRole="button"
              accessibilityLabel={`Square ${idx + 1}${showing && isPath ? `, step ${path.indexOf(idx) + 1}` : ''}`}
              onPress={() => handleStep(idx)}
              style={({ pressed }) => [
                styles.pathCell,
                {
                  backgroundColor:
                    showing && isPath
                      ? Palette.accentSuccess
                      : isTapped
                      ? Palette.primaryPurple
                      : theme.bgSurfaceSoft,
                  borderColor: pressed ? '#FFFFFF' : isTapped ? Palette.primaryPurple : theme.borderSubtle,
                  borderWidth: pressed ? 3 : 1,
                  transform: [{ scale: pressed ? 0.92 : 1 }],
                },
              ]}
            >
              {showing && isPath ? (
                <Text style={styles.pathStep}>{path.indexOf(idx) + 1}</Text>
              ) : (
                isTapped && <Check size={16} color="#FFFFFF" strokeWidth={3} />
              )}
            </Pressable>
          );
        })}
      </View>

      {score >= 1 && (
        <Pressable onPress={() => setIsFinished(true)} style={styles.finishEarlyBtn}>
          <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
            Finish & View Results ({score} Solved)
          </Text>
        </Pressable>
      )}
    </View>
  );
}

// =========================================================
// GAME 6: STROOP CLASH (Neuro)
// =========================================================
function GameStroop({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [wordIdx, setWordIdx] = useState(0);
  const [colorIdx, setColorIdx] = useState(1);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [isFinished, setIsFinished] = useState(false);
  const TOTAL_ROUNDS = 10;

  const colors = [
    { name: 'Red', color: '#EF4444' },
    { name: 'Blue', color: '#3B82F6' },
    { name: 'Green', color: '#22C55E' },
    { name: 'Purple', color: '#8B5CF6' },
  ];

  const nextQuestion = () => {
    const w = Math.floor(Math.random() * 4);
    let c = Math.floor(Math.random() * 4);
    if (c === w) c = (c + 1) % 4;
    setWordIdx(w);
    setColorIdx(c);
  };

  const handleChoice = async (idx: number) => {
    const isCorrect = idx === colorIdx;
    if (isCorrect) {
      void VaultService.triggerSuccessHaptic();
      setScore((s) => s + 1);
    } else {
      void VaultService.triggerErrorHaptic();
    }

    if (round >= TOTAL_ROUNDS) {
      setIsFinished(true);
    } else {
      setRound((r) => r + 1);
      nextQuestion();
    }
  };

  if (isFinished) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Stroop Clash"
        category="Focus game"
        heroStat={`${score}/${TOTAL_ROUNDS} Correct`}
        heroLabel="Colors named correctly"
        tier={score >= 8 ? 'Round complete' : 'Keep practicing'}
        stats={[
          { label: 'Inhibition Score', value: `${score}/${TOTAL_ROUNDS}` },
          { label: 'Accuracy', value: `${score * 10}%` },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={() => {
          setScore(0);
          setRound(1);
          setIsFinished(false);
          nextQuestion();
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: theme.textSecondary }]}>
          Tap INK COLOR · Round {round}/{TOTAL_ROUNDS}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {score} Correct
          </Text>
        </View>
      </View>

      <View style={[styles.stroopStimulusBox, { backgroundColor: theme.bgSurfaceSoft }]}>
        <Text style={[styles.stroopBigWord, { color: colors[colorIdx].color }]}>
          {colors[wordIdx].name.toUpperCase()}
        </Text>
      </View>

      <View style={styles.stroopBtnGrid}>
        {colors.map((c, i) => (
          <Pressable
            key={c.name}
            onPress={() => handleChoice(i)}
            style={({ pressed }) => [
              styles.stroopBtn,
              {
                backgroundColor: pressed ? c.color + '22' : theme.bgSurfaceSoft,
                borderColor: pressed ? c.color : theme.borderMedium,
                borderWidth: pressed ? 3 : 1.5,
                transform: [{ scale: pressed ? 0.93 : 1 }],
              },
            ]}
          >
            <View style={[styles.colorDot, { backgroundColor: c.color }]} />
            <Text style={[styles.stroopBtnText, { color: theme.textPrimary }]}>{c.name}</Text>
          </Pressable>
        ))}
      </View>

      {round >= 2 && (
        <Pressable onPress={() => setIsFinished(true)} style={styles.finishEarlyBtn}>
          <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
            Finish & View Results ({score} Correct)
          </Text>
        </Pressable>
      )}
    </View>
  );
}

// =========================================================
// GAME 7: N-BACK WORKING MEMORY (Neuro)
// =========================================================
function GameNBack({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [history, setHistory] = useState<number[]>([1, 4]);
  const [currentPos, setCurrentPos] = useState<number>(4);
  const [score, setScore] = useState(0);
  const [trials, setTrials] = useState(1);
  const [isFinished, setIsFinished] = useState(false);
  const TOTAL_TRIALS = 10;

  const nextStep = () => {
    const next = Math.floor(Math.random() * 9);
    setHistory((prev) => [...prev, currentPos]);
    setCurrentPos(next);
  };

  const handleMatch = async (userClaimedMatch: boolean) => {
    const lastPos = history[history.length - 1];
    const isActualMatch = currentPos === lastPos;
    if (userClaimedMatch === isActualMatch) {
      void VaultService.triggerSuccessHaptic();
      setScore((s) => s + 1);
    } else {
      void VaultService.triggerErrorHaptic();
    }

    if (trials >= TOTAL_TRIALS) {
      setIsFinished(true);
    } else {
      setTrials((t) => t + 1);
      nextStep();
    }
  };

  if (isFinished) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="N-Back Flash"
        category="Focus game"
        heroStat={`${score}/${TOTAL_TRIALS} Matches`}
        heroLabel="Positions judged correctly"
        tier={score >= 8 ? 'Round complete' : 'Keep practicing'}
        stats={[
          { label: 'Accuracy', value: `${score * 10}%` },
          { label: 'Trials Tested', value: `${TOTAL_TRIALS}` },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={() => {
          setScore(0);
          setTrials(1);
          setIsFinished(false);
          nextStep();
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: theme.textSecondary }]}>
          Matches 1 step ago? Trial {trials}/{TOTAL_TRIALS}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {score} Score
          </Text>
        </View>
      </View>

      <View style={styles.grid3x3}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <View
            key={i}
            style={[
              styles.gridCell3x3,
              {
                backgroundColor: currentPos === i ? Palette.primaryPurple : theme.bgSurfaceSoft,
                borderColor: currentPos === i ? Palette.primaryPurple : theme.borderSubtle,
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.twoBtnRow}>
        <Pressable
          onPress={() => handleMatch(false)}
          style={[styles.halfActionBtn, { backgroundColor: theme.bgSurfaceSoft, borderColor: theme.borderMedium }]}
        >
          <Text style={[styles.halfActionText, { color: theme.textPrimary }]}>No Match</Text>
        </Pressable>
        <Pressable
          onPress={() => handleMatch(true)}
          style={[styles.halfActionBtn, { backgroundColor: Palette.primaryPurple, borderColor: Palette.primaryPurple }]}
        >
          <Text style={[styles.halfActionText, { color: '#FFFFFF' }]}>Position Matches!</Text>
        </Pressable>
      </View>

      {trials >= 2 && (
        <Pressable onPress={() => setIsFinished(true)} style={styles.finishEarlyBtn}>
          <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
            Finish & View Results ({score} Score)
          </Text>
        </Pressable>
      )}
    </View>
  );
}

// =========================================================
// GAME 8: MATH SPRINT (Logic)
// =========================================================
function GameMath({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [q, setQ] = useState({ text: '18 + 27', ans: 45, options: [45, 35, 55, 43] });
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [startTime] = useState(Date.now());
  const [isFinished, setIsFinished] = useState(false);
  const TOTAL_ROUNDS = 10;

  const nextMath = () => {
    const a = Math.floor(Math.random() * 40) + 10;
    const b = Math.floor(Math.random() * 30) + 5;
    const ans = a + b;
    const options = shuffleGameItems([ans, ans + 10, ans - 2, ans + 3]);
    setQ({ text: `${a} + ${b}`, ans, options });
  };

  const handleAns = async (val: number) => {
    const isCorrect = val === q.ans;
    if (isCorrect) {
      void VaultService.triggerSuccessHaptic();
      setScore((s) => s + 1);
    } else {
      void VaultService.triggerErrorHaptic();
    }

    if (round >= TOTAL_ROUNDS) {
      setIsFinished(true);
    } else {
      setRound((r) => r + 1);
      nextMath();
    }
  };

  if (isFinished) {
    const finalScore = score;
    const pace = ((Date.now() - startTime) / 1000 / Math.max(1, round)).toFixed(1);
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Math Sprint"
        category="Logic Challenge"
        heroStat={`${finalScore}/${round} Solved`}
        heroLabel="Sums solved"
        tier={finalScore >= 8 ? 'Arithmetic challenge complete' : 'Practice round complete'}
        stats={[
          { label: 'Accuracy', value: `${Math.round((finalScore / Math.max(1, round)) * 100)}%` },
          { label: 'Avg Pace', value: `${pace}s/prob` },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={() => {
          setScore(0);
          setRound(1);
          setIsFinished(false);
          nextMath();
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: theme.textSecondary }]}>
          Solve arithmetic rapidly · Round {round}/{TOTAL_ROUNDS}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {score} Solved
          </Text>
        </View>
      </View>

      <View style={[styles.mathEquationBox, { backgroundColor: theme.bgSurfaceSoft }]}>
        <Text style={[styles.mathEquationText, { color: theme.textPrimary }]}>{q.text} = ?</Text>
      </View>

      <View style={styles.stroopBtnGrid}>
        {q.options.map((opt) => (
          <Pressable
            key={opt}
            onPress={() => handleAns(opt)}
            style={({ pressed }) => [
              styles.stroopBtn,
              {
                backgroundColor: pressed ? Palette.primaryPurpleSoft : theme.bgSurfaceSoft,
                borderColor: pressed ? Palette.primaryPurple : theme.borderMedium,
                borderWidth: pressed ? 3 : 1.5,
                transform: [{ scale: pressed ? 0.93 : 1 }],
              },
            ]}
          >
            <Text style={[styles.mathOptText, { color: theme.textPrimary }]}>{opt}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable onPress={() => setIsFinished(true)} style={styles.finishEarlyBtn}>
        <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
          I&apos;m good · Finish &amp; View Results ({score} Solved)
        </Text>
      </Pressable>
    </View>
  );
}

// =========================================================
// GAME 9: LOCAL WORD SOLVER
// =========================================================
function makeScrambledLetters(word: string): string[] {
  const letters = shuffleGameItems(word.split(''));
  if (letters.join('') !== word || word.length < 2) return letters;
  const splitAt = 1 + Math.floor(Math.random() * (word.length - 1));
  return [...word.slice(splitAt), ...word.slice(0, splitAt)];
}

function GameScramble({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [wordItem, setWordItem] = useState<WordItem>(WORD_BANK[0]);
  const [scrambled, setScrambled] = useState<string[]>([]);
  const [input, setInput] = useState<string>('');
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [showClue, setShowClue] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [isContentLoading, setIsContentLoading] = useState(true);
  const TARGET_WORDS = 5;

  const initWord = (item: WordItem) => {
    setWordItem(item);
    setScrambled(makeScrambledLetters(item.word));
    setInput('');
    setShowClue(false);
  };

  const loadWordForRound = async (targetRound: number) => {
    setIsContentLoading(true);
    const targetLength = targetRound <= 2 ? 5 : targetRound <= 4 ? 6 : 7;
    try {
      initWord(await GameContentService.getNextWord(targetLength));
      setRound(targetRound);
    } finally {
      setIsContentLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    GameContentService.getNextWord(5).then((item) => {
      if (!active) return;
      setWordItem(item);
      setScrambled(makeScrambledLetters(item.word));
      setInput('');
      setShowClue(false);
      setIsContentLoading(false);
    }).catch(() => {
      if (!active) return;
      setWordItem(WORD_BANK[0]);
      setScrambled(makeScrambledLetters(WORD_BANK[0].word));
      setIsContentLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleLetter = async (char: string) => {
    if (input.length >= wordItem.word.length) return;
    void VaultService.triggerLightHaptic();
    const nextInput = input + char;
    setInput(nextInput);

    if (nextInput.length === wordItem.word.length) {
      if (nextInput === wordItem.word) {
        void VaultService.triggerSuccessHaptic();
        const nextScore = score + 1;
        setScore(nextScore);
        setFeedback(`✨ "${wordItem.word}" · ${wordItem.meaning}`);

        if (nextScore >= TARGET_WORDS) {
          setTimeout(() => {
            setIsDone(true);
            setFeedback(null);
          }, 1100);
        } else {
          setTimeout(() => {
            setFeedback(null);
            void loadWordForRound(round + 1);
          }, 1100);
        }
      } else {
        void VaultService.triggerErrorHaptic();
        setFeedback('Incorrect arrangement! Try again');
        setTimeout(() => {
          setFeedback(null);
          setInput('');
        }, 750);
      }
    }
  };

  const handleBackspace = async () => {
    if (input.length > 0) {
      void VaultService.triggerLightHaptic();
      setInput((prev) => prev.slice(0, -1));
    }
  };

  if (isDone) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Word Solver"
        category="Word puzzle"
        heroStat={`${score} Words`}
        heroLabel="Words unscrambled"
        tier={score >= TARGET_WORDS ? 'Word challenge complete' : 'Keep practicing'}
        tierColor="#6366F1"
        stats={[
          { label: 'Words solved', value: `${score}`, color: '#6366F1' },
        ]}
        insight="This short game offers a brief change of focus. It is not a clinical test and does not measure changes in an urge."
        onPlayAgain={() => {
          setIsDone(false);
          setScore(0);
          void loadWordForRound(1);
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  if (isContentLoading || scrambled.length === 0) {
    return (
      <View style={styles.gameLoadingState}>
        <ActivityIndicator size="small" color={Palette.primaryPurple} />
        <Text style={[styles.gameSubtitle, { color: theme.textSecondary }]}>Preparing a fresh word…</Text>
      </View>
    );
  }

  const inputCharCounts: Record<string, number> = {};
  for (const c of input) {
    inputCharCounts[c] = (inputCharCounts[c] || 0) + 1;
  }
  const tempInputCounts = { ...inputCharCounts };
  const usedLetterIndices: number[] = [];
  scrambled.forEach((char, idx) => {
    if (tempInputCounts[char] && tempInputCounts[char] > 0) {
      usedLetterIndices.push(idx);
      tempInputCounts[char]--;
    }
  });

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} color="#6366F1" strokeWidth={2.4} />
            <Text style={[styles.gameSubtitle, { color: '#6366F1', fontWeight: '700' }]}>
              {wordItem.category}
            </Text>
          </View>
          <Text
            style={[
              styles.gameSubtitle,
              { color: feedback ? (feedback.startsWith('✨') ? Palette.accentSuccess : '#F43F5E') : theme.textSecondary },
            ]}
          >
            {feedback || `Solve ${wordItem.word.length}-letter word · ${round}/${TARGET_WORDS}`}
          </Text>
        </View>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {score} Solved
          </Text>
        </View>
      </View>

      {/* Local word clue */}
      <Pressable
        onPress={() => setShowClue(!showClue)}
        style={[
          styles.aiClueBox,
          {
            backgroundColor: showClue ? '#6366F112' : theme.bgSurfaceSoft,
            borderColor: showClue ? '#6366F1' : theme.borderSubtle,
          },
        ]}
      >
        <Sparkles size={14} color="#6366F1" strokeWidth={2.2} />
        <Text style={[styles.aiClueText, { color: showClue ? theme.textPrimary : '#6366F1' }]}>
          {showClue ? `Hint: ${wordItem.clue}` : '✨ Tap for a word clue'}
        </Text>
      </Pressable>

      {/* Word Slots Display */}
      <View style={[styles.scrambleDisplayBox, { backgroundColor: theme.bgSurfaceSoft, borderColor: theme.borderSubtle, borderWidth: 1 }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.scrambleInputText, { color: Palette.primaryPurple }]}>
          {input.padEnd(wordItem.word.length, '_').split('').join('  ')}
        </Text>
      </View>

      {/* Letter Tiles */}
      <View style={styles.lettersRow}>
        {scrambled.map((letter, i) => {
          const isUsed = usedLetterIndices.includes(i);
          return (
            <Pressable
              key={i}
              disabled={isUsed}
              onPress={() => handleLetter(letter)}
              style={({ pressed }) => [
                styles.letterTile,
                {
                  backgroundColor: isUsed
                    ? theme.borderSubtle
                    : pressed
                    ? Palette.primaryPurpleSoft
                    : theme.bgSurfaceSoft,
                  borderColor: isUsed
                    ? 'transparent'
                    : pressed
                    ? Palette.primaryPurple
                    : theme.borderMedium,
                  borderWidth: pressed ? 2.5 : 1.5,
                  transform: [{ scale: pressed ? 0.90 : 1 }],
                  opacity: isUsed ? 0.35 : 1,
                },
              ]}
            >
              <Text style={[styles.letterTileText, { color: isUsed ? theme.textSecondary : theme.textPrimary }]}>
                {letter}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Controls row: Undo / Clear */}
      <View style={styles.twoBtnRow}>
        <Pressable
          onPress={handleBackspace}
          disabled={input.length === 0}
          style={[
            styles.halfActionBtn,
            {
              backgroundColor: theme.bgSurfaceSoft,
              borderWidth: 1,
              borderColor: theme.borderMedium,
              opacity: input.length === 0 ? 0.4 : 1,
            },
          ]}
        >
          <RotateCcw size={13} color={theme.textPrimary} strokeWidth={2.2} />
          <Text style={[styles.halfActionText, { color: theme.textPrimary }]}>Undo Letter</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            VaultService.triggerLightHaptic();
            setInput('');
          }}
          disabled={input.length === 0}
          style={[
            styles.halfActionBtn,
            {
              backgroundColor: theme.bgSurfaceSoft,
              borderWidth: 1,
              borderColor: theme.borderMedium,
              opacity: input.length === 0 ? 0.4 : 1,
            },
          ]}
        >
          <Text style={[styles.halfActionText, { color: theme.textSecondary }]}>Clear</Text>
        </Pressable>
      </View>

      <Pressable onPress={() => setIsDone(true)} style={styles.finishEarlyBtn}>
        <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
          I&apos;m good · Finish &amp; View Results ({score} solved)
        </Text>
      </Pressable>
    </View>
  );
}

// =========================================================
// GAME 10: ODD ONE OUT (Arcade / Visual Logic)
// =========================================================
const EMOJI_SETS = [
  { standard: '🛡️', outlier: '🎯' },
  { standard: '⚡', outlier: '💡' },
  { standard: '🧠', outlier: '⭐' },
  { standard: '🌊', outlier: '🔥' },
  { standard: '💎', outlier: '🪙' },
  { standard: '🧘', outlier: '🏃' },
];

function GameOddOne({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [oddIdx, setOddIdx] = useState(5);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [isDone, setIsDone] = useState(false);
  const [setIdx, setSetIdx] = useState(0);
  const TOTAL_ROUNDS = 8;

  const nextRound = (currentScore: number) => {
    if (currentScore >= TOTAL_ROUNDS) {
      setIsDone(true);
      return;
    }
    setRound((r) => r + 1);
    setOddIdx(Math.floor(Math.random() * 12));
    setSetIdx((s) => (s + 1) % EMOJI_SETS.length);
  };

  const handleTap = async (i: number) => {
    if (i === oddIdx) {
      void VaultService.triggerSuccessHaptic();
      const nextScore = score + 1;
      setScore(nextScore);
      nextRound(nextScore);
    } else {
      void VaultService.triggerErrorHaptic();
    }
  };

  if (isDone) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Odd One Out"
        category="Visual game"
        heroStat={`${score}/${TOTAL_ROUNDS} Found`}
        heroLabel="Odd shapes found"
        tier="Visual task complete"
        tierColor="#EC4899"
        stats={[
          { label: 'Rounds played', value: `${Math.min(round, TOTAL_ROUNDS)}`, color: Palette.accentSuccess },
          { label: 'Outliers Spotted', value: `${score}`, color: '#EC4899' },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={() => {
          setIsDone(false);
          setScore(0);
          setRound(1);
          setOddIdx(Math.floor(Math.random() * 12));
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  const currentEmojis = EMOJI_SETS[setIdx];

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: theme.textSecondary }]}>
          Round {round}/{TOTAL_ROUNDS} · Spot the single outlier!
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {score} Found
          </Text>
        </View>
      </View>

      <View style={styles.oddGrid}>
        {Array.from({ length: 12 }).map((_, i) => (
          <Pressable
            key={i}
            onPress={() => handleTap(i)}
            style={({ pressed }) => [
              styles.oddCell,
              {
                backgroundColor: pressed ? Palette.primaryPurpleSoft : theme.bgSurfaceSoft,
                borderColor: pressed ? Palette.primaryPurple : theme.borderSubtle,
                borderWidth: pressed ? 2.5 : 1,
                transform: [{ scale: pressed ? 0.90 : 1 }],
              },
            ]}
          >
            <Text style={styles.oddEmoji}>
              {i === oddIdx ? currentEmojis.outlier : currentEmojis.standard}
            </Text>
          </Pressable>
        ))}
      </View>

      <Pressable onPress={() => setIsDone(true)} style={styles.finishEarlyBtn}>
        <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
          I&apos;m good · Finish &amp; View Results ({score} found)
        </Text>
      </Pressable>
    </View>
  );
}

// =========================================================
// GAME 11: TARGET RUSH 30S (Somatic Motor Agility)
// =========================================================
function GameTargetRush({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [targetPos, setTargetPos] = useState(4);
  const [score, setScore] = useState(0);
  const [timer, setTimer] = useState(30);
  const [isRunning, setIsRunning] = useState(false);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    if (!isRunning || timer <= 0) return;
    const interval = setInterval(() => {
      setTimer((p) => {
        if (p <= 1) {
          setIsRunning(false);
          VaultService.triggerSuccessHaptic();
          setIsDone(true);
          return 0;
        }
        return p - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, timer]);

  const handleStart = async () => {
    void VaultService.triggerMediumHaptic();
    setScore(0);
    setTimer(30);
    setIsRunning(true);
    setIsDone(false);
    setTargetPos(Math.floor(Math.random() * 9));
  };

  const handleHit = async () => {
    if (!isRunning) return;
    void VaultService.triggerLightHaptic();
    setScore((s) => s + 1);
    let n = Math.floor(Math.random() * 9);
    while (n === targetPos) n = Math.floor(Math.random() * 9);
    setTargetPos(n);
  };

  if (isDone) {
    const hitsPerSec = (score / 30).toFixed(1);
    const tier = score >= 25 ? 'Great pace' : 'Round complete';
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Target Rush (30s)"
        category="Reaction activity"
        heroStat={`${score} Hits`}
        heroLabel="Targets tapped in 30 seconds"
        tier={tier}
        tierColor="#06B6D4"
        stats={[
          { label: 'Agility Rate', value: `${hitsPerSec}/sec`, color: '#06B6D4' },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={handleStart}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: theme.textSecondary }]}>
          {isRunning ? `${timer}s left · Tap jumping target!` : 'Tap Start, then chase the target'}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {score} Hits
          </Text>
        </View>
      </View>

      <View style={styles.grid3x3}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
          const isActive = isRunning && targetPos === i;
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={isActive ? 'Target' : 'Empty square'}
              onPress={isActive ? handleHit : undefined}
              style={({ pressed }) => [
                styles.gridCell3x3,
                {
                  backgroundColor: isActive ? Palette.primaryPurple : theme.bgSurfaceSoft,
                  borderColor: pressed ? '#FFFFFF' : isActive ? Palette.primaryPurple : theme.borderSubtle,
                  borderWidth: pressed ? 3.5 : 1.5,
                  transform: [{ scale: isActive ? (pressed ? 0.96 : 1.08) : 1 }],
                },
              ]}
            >
              {isActive && <Target size={30} color="#FFFFFF" strokeWidth={2.6} />}
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={handleStart}
        style={[styles.primaryActionBtn, { backgroundColor: Palette.primaryPurple }]}
      >
        <Play size={16} color="#FFFFFF" strokeWidth={2.4} />
        <Text style={styles.primaryActionText}>
          {isRunning ? 'Restart' : 'Start 30s Target Rush'}
        </Text>
      </Pressable>
    </View>
  );
}

// =========================================================
// GAME 12: REACTION TIME PRACTICE
// =========================================================
function GameReflex({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [state, setState] = useState<'idle' | 'waiting' | 'ready' | 'result'>('idle');
  const [time, setTime] = useState<number | null>(null);
  const [bestTime, setBestTime] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showResults, setShowResults] = useState(false);
  const startRef = useRef<number>(0);
  const timeoutRef = useRef<any>(null);

  const arm = async () => {
    void VaultService.triggerLightHaptic();
    setFeedback(null);
    setState('waiting');
    setTime(null);
    const delay = 1600 + Math.random() * 2600;
    timeoutRef.current = setTimeout(() => {
      startRef.current = Date.now();
      setState('ready');
      VaultService.triggerHeavyHaptic();
    }, delay);
  };

  const tap = async () => {
    if (state === 'waiting') {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      void VaultService.triggerErrorHaptic();
      setState('idle');
      setFeedback('Too early! Wait for GREEN.');
      setTimeout(() => setFeedback(null), 1400);
      return;
    }
    if (state === 'ready') {
      const elapsed = Date.now() - startRef.current;
      void VaultService.triggerSuccessHaptic();
      setTime(elapsed);
      if (!bestTime || elapsed < bestTime) {
        setBestTime(elapsed);
      }
      setState('result');
    }
  };

  const recorded = bestTime ?? time ?? 0;

  if (showResults && (time !== null || bestTime !== null)) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Reflex Rush"
        category="Reaction time practice"
        heroStat={`${recorded} ms`}
        heroLabel="Reaction time"
        tier="Round complete"
        tierColor="#10B981"
        stats={[
          { label: 'Recorded time', value: `${recorded} ms`, color: Palette.primaryPurple },
          { label: 'Task', value: 'Tap on green', color: Palette.accentSuccess },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={() => {
          setShowResults(false);
          arm();
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: feedback ? '#F43F5E' : theme.textSecondary }]}>
          {feedback || 'Tap when the panel turns green'}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.accentSuccessSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.accentSuccess }]}>
            Reaction practice
          </Text>
        </View>
      </View>

      <Pressable
        onPress={state === 'idle' || state === 'result' ? arm : tap}
        style={[
          styles.reflexHeroArea,
          {
            backgroundColor:
              state === 'ready'
                ? Palette.accentSuccess
                : state === 'waiting'
                ? '#E11D48'
                : theme.bgSurfaceSoft,
            borderColor: state === 'ready' ? Palette.accentSuccess : theme.borderMedium,
          },
        ]}
      >
        {state === 'idle' && (
          <View style={styles.centerCol}>
            <Zap size={34} color={Palette.primaryPurple} strokeWidth={2.4} />
            <Text style={[styles.reflexBigPrompt, { color: theme.textPrimary }]}>Tap to start</Text>
            <Text style={[styles.reflexSmallPrompt, { color: theme.textSecondary }]}>
              Then wait for green
            </Text>
          </View>
        )}
        {state === 'waiting' && (
          <View style={styles.centerCol}>
            <Clock size={34} color="#FFFFFF" strokeWidth={2.4} />
            <Text style={[styles.reflexBigPrompt, { color: '#FFFFFF' }]}>WAIT FOR GREEN...</Text>
          </View>
        )}
        {state === 'ready' && (
          <View style={styles.centerCol}>
            <Target size={40} color="#FFFFFF" strokeWidth={2.8} />
            <Text style={[styles.reflexBigPrompt, { color: '#FFFFFF', fontSize: 28 }]}>TAP NOW!</Text>
          </View>
        )}
        {state === 'result' && (
          <View style={styles.centerCol}>
            <Award size={34} color={Palette.primaryPurple} strokeWidth={2.4} />
            <Text style={[styles.reflexBigPrompt, { color: theme.textPrimary }]}>{time} ms</Text>
            <Text style={[styles.reflexDeltaPrompt, { color: Palette.primaryPurple }]}>
              Your best response time
            </Text>
            <Text style={[styles.reflexSmallPrompt, { color: Palette.accentSuccess, fontWeight: '700' }]}>
              Tap again to try another round
            </Text>
          </View>
        )}
      </Pressable>

      {state === 'result' && (
        <Pressable
          onPress={() => setShowResults(true)}
          style={[styles.primaryActionBtn, { backgroundColor: Palette.primaryPurple, marginTop: 4 }]}
        >
          <Award size={16} color="#FFFFFF" strokeWidth={2.4} />
          <Text style={styles.primaryActionText}>View result</Text>
        </Pressable>
      )}
    </View>
  );
}

// =========================================================
// GAME 13: GO / NO-GO INHIBITION (Neuro Impulse Braking)
// =========================================================
function GameGoNoGo({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [isGo, setIsGo] = useState(true);
  const [score, setScore] = useState(0);
  const [trial, setTrial] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);
  const TOTAL_TRIALS = 12;

  const nextSignal = () => {
    setFeedback(null);
    if (trial >= TOTAL_TRIALS) {
      setIsDone(true);
      return;
    }
    setTrial((t) => t + 1);
    setIsGo(Math.random() > 0.35);
  };

  // Each signal runs out: holding through red passes it, missing a green does not.
  // The first one waits, so there is time to read the rules.
  useEffect(() => {
    if (isDone || (isGo && trial === 1 && !feedback)) return;
    const timer = setTimeout(
      () => {
        if (feedback) {
          nextSignal();
        } else if (isGo) {
          setFeedback('Too slow. Tap when it is green.');
        } else {
          setScore((value) => value + 1);
          nextSignal();
        }
      },
      feedback ? 900 : isGo ? 2000 : 1500
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trial, isGo, feedback, isDone]);

  const handleTap = () => {
    if (feedback) return;
    if (isGo) {
      void VaultService.triggerSuccessHaptic();
      setScore((value) => value + 1);
      nextSignal();
    } else {
      void VaultService.triggerErrorHaptic();
      setFeedback('That was red. Hold still on red.');
    }
  };

  if (isDone) {
    const accuracy = Math.round((score / TOTAL_TRIALS) * 100);
    const tier = score >= 11 ? 'Challenge complete' : score >= 8 ? 'Round complete' : 'Keep practicing';
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Go / No-Go Inhibition"
        category="Focus game"
        heroStat={`${score}/${TOTAL_TRIALS} Pass`}
        heroLabel="Signals judged correctly"
        tier={tier}
        tierColor="#EF4444"
        stats={[
          { label: 'Inhibition Rate', value: `${accuracy}%`, color: Palette.accentSuccess },
        ]}
        insight="This short game offers a brief change of focus. It is not a clinical test and does not measure changes in an urge."
        onPlayAgain={() => {
          setIsDone(false);
          setScore(0);
          setTrial(1);
          setFeedback(null);
          setIsGo(true);
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: feedback ? '#F43F5E' : theme.textSecondary }]}>
          {feedback || `Trial ${trial}/${TOTAL_TRIALS} · GREEN = TAP, RED = FREEZE`}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {score} Pass
          </Text>
        </View>
      </View>

      <Pressable
        onPress={handleTap}
        style={({ pressed }) => [
          styles.goNoGoArea,
          {
            backgroundColor: isGo ? Palette.accentSuccess : '#EF4444',
            transform: [{ scale: pressed ? 0.95 : 1 }],
            borderWidth: pressed ? 4 : 0,
            borderColor: '#FFFFFF',
          },
        ]}
      >
        <Text style={styles.goNoGoBigText}>{isGo ? 'TAP (GO!)' : 'HOLD! (NO-GO)'}</Text>
      </Pressable>

      <Pressable onPress={() => setIsDone(true)} style={styles.finishEarlyBtn}>
        <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
          I&apos;m good · Finish &amp; View Results ({score} pass)
        </Text>
      </Pressable>
    </View>
  );
}

// =========================================================
// GAME 14: SPEED CATEGORY SORTER (Sorting game)
// =========================================================
function GameSpeedSort({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [items, setItems] = useState<SortChallengeItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [isDone, setIsDone] = useState(false);
  const [isContentLoading, setIsContentLoading] = useState(true);
  const TOTAL_ITEMS = 10;

  useEffect(() => {
    let active = true;
    GameContentService.getShuffledSortItems(TOTAL_ITEMS).then((nextItems) => {
      if (!active) return;
      setItems(nextItems);
      setIsContentLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSort = async (chosenPositive: boolean) => {
    const current = items[idx % items.length];
    const correct = chosenPositive === current.isPositive;
    if (correct) {
      void VaultService.triggerSuccessHaptic();
      setScore((s) => s + 1);
    } else {
      void VaultService.triggerErrorHaptic();
    }

    if (idx + 1 >= TOTAL_ITEMS) {
      setIsDone(true);
    } else {
      setIdx((i) => i + 1);
    }
  };

  if (isContentLoading || items.length === 0) {
    return (
      <View style={styles.gameLoadingState}>
        <ActivityIndicator size="small" color={Palette.primaryPurple} />
        <Text style={[styles.gameSubtitle, { color: theme.textSecondary }]}>Preparing a fresh set…</Text>
      </View>
    );
  }

  if (isDone) {
    const accuracy = Math.round((score / TOTAL_ITEMS) * 100);
    const tier = score >= 8 ? 'Round complete' : 'Keep practicing';
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Speed Category Sorter"
        category="Sorting game"
        heroStat={`${score}/${TOTAL_ITEMS} Sorted`}
        heroLabel="Items sorted correctly"
        tier={tier}
        tierColor="#10B981"
        stats={[
          { label: 'Classification', value: `${accuracy}%`, color: Palette.accentSuccess },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={async () => {
          setIsContentLoading(true);
          const nextItems = await GameContentService.getShuffledSortItems(TOTAL_ITEMS);
          setItems(nextItems);
          setScore(0);
          setIdx(0);
          setIsDone(false);
          setIsContentLoading(false);
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  const current = items[idx % items.length];

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: theme.textSecondary }]}>
          Item {idx + 1}/{TOTAL_ITEMS} · Healthy Anchor or Trigger?
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {score} Correct
          </Text>
        </View>
      </View>

      <View style={[styles.sortItemBox, { backgroundColor: theme.bgSurfaceSoft }]}>
        <Text style={[styles.sortItemText, { color: theme.textPrimary }]}>{current.item}</Text>
        <Text style={[{ fontSize: 12, marginTop: 4, fontWeight: '600', color: theme.textSecondary }]}>
          {current.category}
        </Text>
      </View>

      <View style={styles.twoBtnRow}>
        <Pressable
          onPress={() => handleSort(true)}
          style={({ pressed }) => [
            styles.halfActionBtn,
            {
              backgroundColor: Palette.accentSuccess,
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.94 : 1 }],
              borderWidth: pressed ? 3 : 0,
              borderColor: '#FFFFFF',
            },
          ]}
        >
          <Text style={[styles.halfActionText, { color: '#FFFFFF' }]}>🌱 Healthy Anchor</Text>
        </Pressable>
        <Pressable
          onPress={() => handleSort(false)}
          style={({ pressed }) => [
            styles.halfActionBtn,
            {
              backgroundColor: '#EF4444',
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.94 : 1 }],
              borderWidth: pressed ? 3 : 0,
              borderColor: '#FFFFFF',
            },
          ]}
        >
          <Text style={[styles.halfActionText, { color: '#FFFFFF' }]}>⚠️ Trigger / Noise</Text>
        </Pressable>
      </View>

      <Pressable onPress={() => setIsDone(true)} style={styles.finishEarlyBtn}>
        <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
          I&apos;m good · Finish &amp; View Results ({score} correct)
        </Text>
      </Pressable>
    </View>
  );
}

// =========================================================
// GAME 15: COLOR FLOW (Sensory Sequence Memory)
// =========================================================
function GameColorFlow({ theme, onSpinAnother, onLogUrgePassed }: GameProps) {
  const [seq, setSeq] = useState<string[]>(['#7C5CFC', '#22C55E', '#06B6D4']);
  const [input, setInput] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeTapCol, setActiveTapCol] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);
  const TARGET_FLOWS = 5;

  const options = [
    { color: '#7C5CFC', name: 'Purple' },
    { color: '#22C55E', name: 'Green' },
    { color: '#06B6D4', name: 'Cyan' },
    { color: '#F59E0B', name: 'Amber' },
  ];

  const handlePick = async (c: string) => {
    void VaultService.triggerLightHaptic();
    setActiveTapCol(c);
    setTimeout(() => setActiveTapCol(null), 240);

    const next = [...input, c];
    setInput(next);

    const step = next.length - 1;
    if (next[step] !== seq[step]) {
      void VaultService.triggerErrorHaptic();
      setFeedback('Flow interrupted! Resetting sequence...');
      setInput([]);
      setTimeout(() => setFeedback(null), 800);
      return;
    }

    if (next.length === seq.length) {
      void VaultService.triggerSuccessHaptic();
      const nextScore = score + 1;
      setScore(nextScore);
      setInput([]);

      if (nextScore >= TARGET_FLOWS) {
        setIsDone(true);
      } else {
        const nextColor = options[Math.floor(Math.random() * options.length)].color;
        setSeq([...seq, nextColor]);
      }
    }
  };

  if (isDone) {
    return (
      <GameResultCard
        theme={theme}
        gameTitle="Color Flow"
        category="Memory game"
        heroStat={`Stage ${score} Cleared`}
        heroLabel="Sequences repeated"
        tier={score >= TARGET_FLOWS ? 'Sequence complete' : 'Keep practicing'}
        tierColor="#06B6D4"
        stats={[
          { label: 'Max Length', value: `${seq.length} Colors`, color: Palette.primaryPurple },
        ]}
        insight="This short game offers a brief change of focus. It does not measure or guarantee a change in an urge."
        onPlayAgain={() => {
          setIsDone(false);
          setScore(0);
          setInput([]);
          setSeq(['#7C5CFC', '#22C55E', '#06B6D4']);
        }}
        onSpinAnother={onSpinAnother}
        onLogUrgePassed={onLogUrgePassed}
      />
    );
  }

  return (
    <View style={styles.innerGameCol}>
      <View style={styles.gameInfoRow}>
        <Text style={[styles.gameSubtitle, { color: feedback ? '#F43F5E' : theme.textSecondary }]}>
          {feedback || `Stage ${score + 1}/${TARGET_FLOWS} · Repeat the color sequence (${input.length}/${seq.length})`}
        </Text>
        <View style={[styles.badgePill, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Text style={[styles.badgePillText, { color: Palette.primaryPurple }]}>
            {score} Flows
          </Text>
        </View>
      </View>

      {/* Sequence Dots: With Live Match Checkmarks & Active Pulse */}
      <View
        accessible
        accessibilityLabel={`Sequence: ${seq.map((c) => options.find((o) => o.color === c)?.name).join(', ')}`}
        style={[styles.flowSeqRow, { backgroundColor: theme.bgSurfaceSoft, borderColor: theme.borderSubtle, borderWidth: 1 }]}
      >
        {seq.map((col, i) => {
          const isMatched = i < input.length;
          const isCurrent = i === input.length;
          return (
            <View
              key={i}
              style={[
                styles.flowSeqDot,
                {
                  backgroundColor: col,
                  borderColor: isCurrent ? '#FFFFFF' : isMatched ? '#FFFFFF' : 'transparent',
                  borderWidth: isCurrent || isMatched ? 2.5 : 0,
                  transform: [{ scale: isCurrent ? 1.25 : 1 }],
                  shadowColor: isCurrent ? col : 'transparent',
                  shadowOpacity: isCurrent ? 0.6 : 0,
                  shadowRadius: 6,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
              ]}
            >
              {isMatched && <Check size={14} color="#FFFFFF" strokeWidth={3.5} />}
            </View>
          );
        })}
      </View>

      {/* 4 Interactive Color Pads with Prominent Borders & Tap Feedback */}
      <View style={styles.stroopBtnGrid}>
        {options.map((opt) => {
          const isTapped = activeTapCol === opt.color;
          return (
            <Pressable
              key={opt.color}
              onPress={() => handlePick(opt.color)}
              style={({ pressed }) => [
                styles.colorPadBtn,
                {
                  backgroundColor: opt.color,
                  borderWidth: pressed || isTapped ? 3.5 : 2,
                  borderColor:
                    pressed || isTapped
                      ? '#FFFFFF'
                      : theme.dark
                      ? 'rgba(255,255,255,0.3)'
                      : 'rgba(0,0,0,0.15)',
                  transform: [{ scale: pressed || isTapped ? 0.92 : 1 }],
                  shadowColor: opt.color,
                  shadowOffset: { width: 0, height: pressed || isTapped ? 1 : 4 },
                  shadowOpacity: pressed || isTapped ? 0.5 : 0.25,
                  shadowRadius: 8,
                  elevation: 4,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 8,
                },
              ]}
            >
              {({ pressed }) => (
                <>
                  {(pressed || isTapped) && (
                    <Sparkles size={18} color="#FFFFFF" strokeWidth={2.6} />
                  )}
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>
                    {opt.name}
                  </Text>
                </>
              )}
            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={() => setIsDone(true)} style={styles.finishEarlyBtn}>
        <Text style={[styles.finishEarlyText, { color: Palette.primaryPurple }]}>
          I&apos;m good · Finish &amp; View Results ({score} flows)
        </Text>
      </Pressable>
    </View>
  );
}

// =========================================================
// Guided 4-7-8 breathing exercise
// =========================================================
function CenteredBreathWave({ theme }: { theme: any }) {
  const [phase, setPhase] = useState<'Inhale' | 'Hold' | 'Exhale'>('Inhale');
  const [secondsLeft, setSecondsLeft] = useState(4);
  const [isRunning, setIsRunning] = useState(false);
  const breathScale = useSharedValue(1);

  useEffect(() => {
    if (!isRunning) return;

    if (phase === 'Inhale') {
      breathScale.value = withTiming(1.3, { duration: 4000, easing: Easing.inOut(Easing.ease) });
    } else if (phase === 'Hold') {
      // hold at peak
    } else if (phase === 'Exhale') {
      breathScale.value = withTiming(1.0, { duration: 8000, easing: Easing.inOut(Easing.ease) });
    }
  }, [phase, isRunning]);

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (phase === 'Inhale') {
            setPhase('Hold');
            VaultService.triggerLightHaptic();
            return 7;
          } else if (phase === 'Hold') {
            setPhase('Exhale');
            VaultService.triggerLightHaptic();
            return 8;
          } else {
            setPhase('Inhale');
            VaultService.triggerMediumHaptic();
            return 4;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [phase, isRunning]);

  const animatedCircleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breathScale.value }],
  }));

  const phaseColor =
    phase === 'Inhale'
      ? Palette.primaryPurple
      : phase === 'Hold'
      ? Palette.primaryPurple
      : Palette.accentSuccess;

  return (
    <GlassCard borderRadius={24} style={styles.breathCenteredCard}>
      <Text style={[styles.activeGameTitle, { color: theme.textPrimary, textAlign: 'center' }]}>
        Guided 4-7-8 breathing
      </Text>
      <Text style={[styles.gameSubtitle, { color: theme.textSecondary, textAlign: 'center' }]}>
        Inhale 4s · Hold 7s · Exhale 8s at a comfortable pace
      </Text>

      <View style={styles.breathStage}>
        <Animated.View
          style={[
            styles.breathCircle,
            animatedCircleStyle,
            {
              backgroundColor: theme.bgSurfaceSoft,
              borderColor: phaseColor,
            },
          ]}
        >
          <Text style={[styles.breathMainText, { color: phaseColor }]}>{phase}</Text>
          <Text style={[styles.breathSecondsText, { color: theme.textPrimary }]}>
            {secondsLeft}s
          </Text>
          <Text style={[styles.breathSubText, { color: theme.textSecondary }]}>
            {phase === 'Inhale'
              ? 'Nose inhale'
              : phase === 'Hold'
              ? 'Retain air'
              : 'Mouth exhale'}
          </Text>
        </Animated.View>
      </View>

      <Pressable
        onPress={() => setIsRunning(!isRunning)}
        style={[styles.primaryActionBtn, { backgroundColor: Palette.primaryPurple }]}
      >
        <Text style={styles.primaryActionText}>
          {isRunning ? 'Pause Breath Wave' : secondsLeft === 4 && phase === 'Inhale' ? 'Start Breath Wave' : 'Resume Breath Wave'}
        </Text>
      </Pressable>
    </GlassCard>
  );
}

// =========================================================
// MAIN EMERGENCY SOS SCREEN
// =========================================================
export default function EmergencySosScreen() {
  const router = useRouter();
  const { theme } = useResolveTheme();

  // Screen State: 'wheel' | 'game' | 'breath'
  const [viewState, setViewState] = useState<'wheel' | 'game' | 'breath'>('wheel');
  const [activeGameId, setActiveGameId] = useState<GameId>('scramble');

  const [loggedUrge, setLoggedUrge] = useState(false);
  const [vaultState, setVaultState] = useState<VaultState | null>(null);

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => setVaultState(s));
    return unsub;
  }, []);

  const handleUrgeDefeated = async () => {
    try {
      void VaultService.triggerSuccessHaptic();
      if (!loggedUrge) {
        await VaultService.saveState((current) => ({
          urgesPassed: current.urgesPassed + 1,
          urgeTimes: [...current.urgeTimes, Date.now()].slice(-200),
        }));
      }
      setLoggedUrge(true);
    } catch {
      Dialog.alert(
        'Urge check-in not saved',
        'Your progress could not be updated. Please try again.'
      );
    }
  };

  const requestLogUrgePassed = () => {
    if (loggedUrge) return;
    Dialog.alert(
      'Log this urge as passed?',
      'This saves a self-reported check-in to your progress. Confirm only if the urge has passed for you.',
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: 'Log as passed',
          onPress: () => { void handleUrgeDefeated(); },
        },
      ]
    );
  };

  const handleGameLanded = (gameId: GameId) => {
    setActiveGameId(gameId);
    setViewState('game');
  };

  const activeMeta = FIFTEEN_GAMES.find((g) => g.id === activeGameId) || FIFTEEN_GAMES[0];

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
    >
      <TopNav leftType="back" title="Urge SOS" rightType="done" />

      {/* Top Mode Segment: Roulette Games vs 4-7-8 Breath */}
      <View style={[styles.topSegmentBar, { backgroundColor: theme.bgSurfaceSoft }]}>
        <Pressable
          onPress={async () => {
            void VaultService.triggerLightHaptic();
            setViewState('wheel');
          }}
          style={[
            styles.topSegmentBtn,
            viewState !== 'breath' && { backgroundColor: Palette.primaryPurple },
          ]}
        >
          <Dices size={14} color={viewState !== 'breath' ? '#FFFFFF' : theme.textSecondary} strokeWidth={2.4} />
          <Text style={[styles.topSegmentText, { color: viewState !== 'breath' ? '#FFFFFF' : theme.textSecondary }]}>
            15 Games
          </Text>
        </Pressable>

        <Pressable
          onPress={async () => {
            void VaultService.triggerLightHaptic();
            setViewState('breath');
          }}
          style={[
            styles.topSegmentBtn,
            viewState === 'breath' && { backgroundColor: Palette.primaryPurple },
          ]}
        >
          <Activity size={14} color={viewState === 'breath' ? '#FFFFFF' : theme.textSecondary} strokeWidth={2.4} />
          <Text style={[styles.topSegmentText, { color: viewState === 'breath' ? '#FFFFFF' : theme.textSecondary }]}>
            4-7-8 Breath Wave
          </Text>
        </Pressable>
      </View>

      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/support')}
          style={[styles.supportLink, { borderColor: theme.borderSubtle, backgroundColor: theme.bgSurface }]}
        >
          <LifeBuoy size={16} color={Palette.accentDanger} strokeWidth={2.2} />
          <Text style={[styles.supportLinkText, { color: theme.textPrimary }]}>In crisis? Get help</Text>
        </Pressable>
        {/* An urge is no time to wait for a download. */}
        {!needsSetUp() && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/(tabs)/ai-coach')}
            style={[styles.supportLink, { borderColor: theme.borderSubtle, backgroundColor: theme.bgSurface }]}
          >
            <MessageCircle size={16} color={Palette.primaryPurple} strokeWidth={2.2} />
            <Text style={[styles.supportLinkText, { color: theme.textPrimary }]}>Talk it through instead</Text>
          </Pressable>
        )}

        {/* 1. WHEEL VIEW */}
        {viewState === 'wheel' && (
          <SpinWheelView onGameLanded={handleGameLanded} theme={theme} />
        )}

        {/* 2. ACTIVE GAME VIEW (Wheel departs, game is shown with "Spin Again" option) */}
        {viewState === 'game' && (
          <GlassCard key={activeGameId} borderRadius={24} style={styles.activeGameCard}>
            {/* Game Screen Header */}
            <View style={styles.activeGameHeader}>
              <View style={styles.activeGameTitles}>
                <View style={styles.activeGameBadgeRow}>
                  <View style={[styles.categoryPill, { backgroundColor: Palette.primaryPurpleSoft }]}>
                    <Text style={[styles.categoryPillText, { color: Palette.primaryPurple }]}>
                      {activeMeta.category} Challenge
                    </Text>
                  </View>
                </View>
                <Text style={[styles.activeGameTitle, { color: theme.textPrimary }]}>
                  {activeMeta.title}
                </Text>
              </View>

              {/* Spin Another Game Button */}
              <Pressable
                onPress={async () => {
                  void VaultService.triggerMediumHaptic();
                  setViewState('wheel');
                }}
                style={[styles.spinAgainBtn, { backgroundColor: Palette.primaryPurple }]}
              >
                <Shuffle size={13} color="#FFFFFF" strokeWidth={2.4} />
                <Text style={styles.spinAgainText}>Spin Wheel</Text>
              </Pressable>
            </View>

            <View style={[styles.gameInstructions, { backgroundColor: theme.bgSurfaceSoft }]}>
              <Text style={[styles.gameInstructionsLabel, { color: Palette.primaryPurple }]}>How to play</Text>
              <Text style={[styles.gameInstructionsText, { color: theme.textSecondary }]}>
                {GAME_INSTRUCTIONS[activeGameId]}
              </Text>
            </View>

            {/* RENDER THE ACTIVE GAME */}
            {activeGameId === 'simon' && (
              <GameSimon
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'chimp' && (
              <GameChimpTest
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'tileMatch' && (
              <GameTileMatch
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'digits' && (
              <GameDigits
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'path' && (
              <GamePathTrace
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'stroop' && (
              <GameStroop
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'nback' && (
              <GameNBack
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'math' && (
              <GameMath
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'scramble' && (
              <GameScramble
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'oddOne' && (
              <GameOddOne
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'tapper' && (
              <GameTargetRush
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'reflex' && (
              <GameReflex
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'goNoGo' && (
              <GameGoNoGo
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'speedSort' && (
              <GameSpeedSort
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
            {activeGameId === 'colorFlow' && (
              <GameColorFlow
                theme={theme}
                onSpinAnother={() => setViewState('wheel')}
                onLogUrgePassed={requestLogUrgePassed}
              />
            )}
          </GlassCard>
        )}

        {/* 3. CENTERED 4-7-8 BREATHING WAVE */}
        {viewState === 'breath' && <CenteredBreathWave theme={theme} />}

        {/* Victory Commit Button */}
        <Pressable
          onPress={requestLogUrgePassed}
          style={[styles.victoryBtn, { backgroundColor: Palette.primaryPurple }]}
        >
          <ShieldCheck size={18} color="#FFFFFF" strokeWidth={2.4} />
          <Text style={styles.victoryBtnText}>
            I Rode Out The Urge · Log +1 Passed
          </Text>
        </Pressable>
      </ScrollView>

      {/* Confirmation Sheet */}
      <ConfirmationSheet
        visible={loggedUrge}
        title="Urge Defeated & Logged"
        subtitle={`You logged this urge as passed. Urge #${
          vaultState?.urgesPassed ?? 1
        } has been logged to your streak.`}
        primaryLabel="View Streak Progress"
        secondaryLabel="Return to Dashboard"
        onPrimaryPress={() => {
          setLoggedUrge(false);
          router.replace('/(tabs)/progress' as any);
        }}
        onSecondaryPress={() => {
          setLoggedUrge(false);
          router.replace('/(tabs)/dashboard' as any);
        }}
      />
    </SafeAreaView>
  );
}

// ---------------------------------------------------------
// STYLES
// ---------------------------------------------------------
const styles = StyleSheet.create({
  supportLink: {
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  supportLinkText: {
    fontSize: 14,
    fontWeight: '600',
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 110,
    gap: 14,
  },
  topSegmentBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 18,
    marginVertical: 6,
    padding: 4,
    borderRadius: 14,
    gap: 6,
  },
  topSegmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  topSegmentText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  wheelCard: {
    padding: 20,
    alignItems: 'center',
    gap: 16,
  },
  wheelCenterHeader: {
    alignItems: 'center',
    gap: 4,
  },
  wheelMainTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  wheelSubTitle: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
    maxWidth: 280,
  },
  wheelStage: {
    width: 230,
    height: 230,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  pointerWrap: {
    position: 'absolute',
    top: 0,
    zIndex: 10,
    alignItems: 'center',
  },
  pointerArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 9,
    borderRightWidth: 9,
    borderTopWidth: 15,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  wheelCircle: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinMainActionBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#7C5CFC',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  spinMainActionText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  categoryPillsRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    width: '100%',
    alignItems: 'center',
  },
  categoryPillsText: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  landedBox: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
  },
  landedTag: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  landedTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  landedSub: {
    fontSize: 12,
  },
  launchingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  launchingText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  activeGameCard: {
    padding: 18,
    gap: 16,
  },
  activeGameHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  activeGameTitles: {
    flex: 1,
    gap: 4,
  },
  activeGameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  activeGameTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  gameInstructions: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 3,
  },
  gameInstructionsLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  gameInstructionsText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  spinAgainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  spinAgainText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  innerGameCol: {
    width: '100%',
    gap: 14,
    alignItems: 'center',
  },
  gameLoadingState: {
    width: '100%',
    minHeight: 150,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  gameInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  gameSubtitle: {
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  badgePillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  simonGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  simonPad: {
    width: '47.5%',
    height: 96,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simonDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  grid3x3: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  gridCell3x3: {
    width: '31%',
    height: 76,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chimpCellNumber: {
    fontSize: 22,
    fontWeight: '800',
  },
  tileMatchGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  tileCard: {
    width: '23%',
    height: 64,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileEmoji: {
    fontSize: 20,
  },
  codeDisplayBox: {
    width: '100%',
    minHeight: 76,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  bigCodeText: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 4,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  keypad3x4: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  keypadKey: {
    width: '31%',
    height: 58,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keypadKeyText: {
    fontSize: 21,
    fontWeight: '700',
  },
  numericEntryBox: {
    width: '100%',
    minHeight: 66,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  numericEntryInput: {
    flex: 1,
    minHeight: 62,
    paddingVertical: 8,
    fontSize: 25,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  clearEntryButton: {
    minWidth: 56,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearEntryText: { fontSize: 14, fontWeight: '700' },
  pathGrid4x4: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  pathStep: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  pathCell: {
    width: '22.5%',
    height: 60,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stroopStimulusBox: {
    width: '100%',
    paddingVertical: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  stroopBigWord: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
  },
  stroopBtnGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  stroopBtn: {
    width: '48%',
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  stroopBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  twoBtnRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  halfActionBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  halfActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  mathEquationBox: {
    width: '100%',
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  mathEquationText: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 1,
  },
  mathOptText: {
    fontSize: 18,
    fontWeight: '800',
  },
  aiClueBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    width: '100%',
  },
  aiClueText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  scrambleDisplayBox: {
    width: '100%',
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  scrambleInputText: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 4,
  },
  lettersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  letterTile: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterTileText: {
    fontSize: 20,
    fontWeight: '800',
  },
  oddGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  oddCell: {
    width: '23%',
    height: 54,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  oddEmoji: {
    fontSize: 22,
  },
  reflexHeroArea: {
    width: '100%',
    height: 180,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  centerCol: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
  },
  reflexBigPrompt: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  reflexDeltaPrompt: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  reflexSmallPrompt: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  goNoGoArea: {
    width: '100%',
    height: 140,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goNoGoBigText: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 1,
  },
  sortItemBox: {
    width: '100%',
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  sortItemText: {
    fontSize: 28,
    fontWeight: '800',
  },
  flowSeqRow: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: 14,
    justifyContent: 'center',
    width: '100%',
  },
  flowSeqDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorPadBtn: {
    width: '48%',
    height: 56,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breathCenteredCard: {
    padding: 20,
    alignItems: 'center',
    gap: 14,
  },
  breathStage: {
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  breathCircle: {
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  breathMainText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  breathSecondsText: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  breathSubText: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  ghostBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 10,
  },
  ghostBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  primaryActionBtn: {
    width: '100%',
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  victoryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  victoryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  // Game Results Card Styles
  resultContainer: {
    paddingVertical: 2,
    gap: 14,
  },
  resultHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resultIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultHeaderTexts: {
    flex: 1,
    gap: 2,
  },
  resultTopCategory: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  resultGameTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  resultHeroBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 18,
    gap: 6,
  },
  resultHeroNumber: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -1,
  },
  resultHeroLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  resultTierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 4,
  },
  resultTierText: {
    fontSize: 12,
    fontWeight: '800',
  },
  resultStatsRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  resultStatCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 14,
    borderWidth: 1,
    gap: 2,
  },
  resultStatValue: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  resultStatLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  resultInsightBox: {
    padding: 14,
    borderRadius: 16,
    gap: 6,
  },
  resultInsightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resultInsightTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  resultInsightBody: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  resultLogUrgeBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  resultLogUrgeText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  resultActionRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  resultHalfBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
  },
  resultHalfBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  finishEarlyBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    marginTop: 4,
  },
  finishEarlyText: {
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  gameFootRow: {
    gap: 4,
    width: '100%',
  },
});
