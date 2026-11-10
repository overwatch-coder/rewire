import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Headphones,
  Zap,
  Users,
  Send,
  ShieldCheck,
  Volume2,
} from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withDelay,
  withSpring,
  Easing,
  FadeInDown,
  FadeOutUp,
  LinearTransition,
} from 'react-native-reanimated';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { BottomDock } from '@/components/BottomDock';
import { GlassCard } from '@/components/GlassCard';
import { VaultService, VaultState } from '@/services/vault';
import { CommunityApi } from '@/services/communityApi';

type StoryFilter = 'all' | 'week1' | 'week2' | 'milestones';

const FILTERS: { key: StoryFilter; label: string }[] = [
  { key: 'all', label: 'All Stories' },
  { key: 'week1', label: 'Day 1–7' },
  { key: 'week2', label: 'Day 14–30' },
  { key: 'milestones', label: 'Milestones' },
];

function AnimatedWaveBar({
  minH,
  maxH,
  delayMs,
  active,
}: {
  minH: number;
  maxH: number;
  delayMs: number;
  active: boolean;
}) {
  const heightVal = useSharedValue(minH);

  useEffect(() => {
    const targetMax = active ? maxH + 6 : maxH;
    const duration = active ? 420 : 780;
    heightVal.value = withDelay(
      delayMs,
      withRepeat(
        withSequence(
          withTiming(targetMax, {
            duration,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(minH, {
            duration,
            easing: Easing.inOut(Easing.sin),
          })
        ),
        -1,
        true
      )
    );
  }, [active]);

  const barStyle = useAnimatedStyle(() => ({
    height: heightVal.value,
  }));

  return (
    <Animated.View
      style={[
        styles.waveBar,
        {
          backgroundColor: active
            ? Palette.primaryPurple
            : 'rgba(124, 92, 252, 0.4)',
        },
        barStyle,
      ]}
    />
  );
}

export default function CommunityScreen() {
  const { theme } = useResolveTheme();

  const [inAudioRoom, setInAudioRoom] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<StoryFilter>('all');
  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [checkInText, setCheckInText] = useState('');
  const [postError, setPostError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [isLiveRelay, setIsLiveRelay] = useState(false);

  const joinScale = useSharedValue(1);

  const fetchLiveFeed = useCallback(async (isPullToRefresh = false) => {
    if (isPullToRefresh) setRefreshing(true);
    try {
      const res = await CommunityApi.getStories(selectedFilter);
      setIsLiveRelay(res.isLive);
    } catch {
      setIsLiveRelay(false);
    } finally {
      if (isPullToRefresh) setRefreshing(false);
    }
  }, [selectedFilter]);

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => setVaultState(s));
    return unsub;
  }, []);

  useEffect(() => {
    fetchLiveFeed(false);
  }, [fetchLiveFeed]);

  const stories = vaultState?.communityStories ?? [];
  const daysClean = vaultState
    ? Math.max(
        1,
        Math.floor((Date.now() - vaultState.streakStartTimestamp) / 86400000)
      )
    : 7;

  const animatedJoinStyle = useAnimatedStyle(() => ({
    transform: [{ scale: joinScale.value }],
  }));

  const handlePostCheckIn = async () => {
    const trimmed = checkInText.trim();
    if (!trimmed || !vaultState) return;
    await VaultService.triggerMediumHaptic();
    
    setPostError('');
    try {
      await CommunityApi.postCheckIn(trimmed, daysClean, `Day ${daysClean}`);
      setCheckInText('');
      await fetchLiveFeed(false);
    } catch {
      setPostError('Your check-in was not shared. Reconnect and try again.');
    }
  };

  const toggleStrength = async (id: string) => {
    await VaultService.triggerLightHaptic();
    await CommunityApi.sendStrength(id);
  };

  const toggleRelate = async (id: string) => {
    await VaultService.triggerLightHaptic();
    await CommunityApi.sendRelate(id);
  };

  const visibleStories = stories.filter((s) => {
    if (selectedFilter === 'all') return true;
    return s.filterCategory === selectedFilter;
  });

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
    >
      <TopNav title="Community" leftType="brand" rightType="lock" />

      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchLiveFeed(true)}
            tintColor={Palette.primaryPurple}
            colors={[Palette.primaryPurple]}
          />
        }
      >
        {/* Live Cloudflare Relay Edge Pill */}
        <Animated.View
          entering={FadeInDown.duration(280)}
          style={[
            styles.relayStatusBar,
            {
              backgroundColor: theme.bgSurface,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          <View style={styles.relayStatusLeft}>
            <View
              style={[
                styles.relayStatusDot,
                {
                  backgroundColor: isLiveRelay
                    ? Palette.accentSuccess
                    : Palette.accentGold,
                },
              ]}
            />
            <Text style={[styles.relayStatusTitle, { color: theme.textPrimary }]}>
              {isLiveRelay
                ? 'Cloudflare Edge Relay'
                : 'Offline Vault Cache'}
            </Text>
            <View style={styles.relayBadge}>
              <Text style={styles.relayBadgeText}>
                {isLiveRelay ? 'LIVE' : 'LOCAL'}
              </Text>
            </View>
          </View>
          <View style={styles.relayStatusRight}>
            <Users size={12} color={theme.textMuted} strokeWidth={2.2} />
            <Text style={[styles.relayPresenceText, { color: theme.textSecondary }]}>
              {isLiveRelay ? 'Shared community feed' : 'Community feed offline'}
            </Text>
          </View>
        </Animated.View>
        {/* 1. Silent Focus & Accountability Room (Liquid Frosted Glass) */}
        <Animated.View
          entering={FadeInDown.duration(300)}
          style={{ marginVertical: 4 }}
        >
          <GlassCard
            borderRadius={22}
            glowColor={inAudioRoom ? Palette.accentSuccess : Palette.primaryPurple}
            glowOpacity={0.16}
            style={styles.audioRoomCard}
          >
            <View style={styles.roomHeaderRow}>
              <View style={styles.roomHeaderLeft}>
                <View
                  style={[
                    styles.headphoneBadge,
                    {
                      backgroundColor: inAudioRoom
                        ? Palette.accentSuccessSoft
                        : Palette.primaryTealSoft,
                    },
                  ]}
                >
                  <Headphones
                    size={18}
                    color={
                      inAudioRoom
                        ? Palette.accentSuccess
                        : Palette.primaryPurple
                    }
                    strokeWidth={2.3}
                  />
                </View>

                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.roomTitle, { color: theme.textPrimary }]}>
                    Silent Accountability Space
                  </Text>
                  <Text style={[styles.roomSub, { color: theme.textSecondary }]}>
                    {inAudioRoom ? '43 peers holding focus' : '42 peers online'} · Muted by default
                  </Text>
                </View>
              </View>

              {/* Sound Wave Animation */}
              <View style={styles.soundWaveRow}>
                <AnimatedWaveBar minH={6} maxH={18} delayMs={0} active={inAudioRoom} />
                <AnimatedWaveBar minH={8} maxH={24} delayMs={120} active={inAudioRoom} />
                <AnimatedWaveBar minH={7} maxH={16} delayMs={240} active={inAudioRoom} />
                <AnimatedWaveBar minH={9} maxH={25} delayMs={80} active={inAudioRoom} />
                <AnimatedWaveBar minH={6} maxH={17} delayMs={160} active={inAudioRoom} />
              </View>
            </View>

            <Animated.View style={animatedJoinStyle}>
              <Pressable
                onPressIn={() => {
                  joinScale.value = withSpring(0.97, { damping: 16, stiffness: 280 });
                }}
                onPressOut={() => {
                  joinScale.value = withSpring(1, { damping: 14, stiffness: 220 });
                }}
                onPress={() => {
                  VaultService.triggerMediumHaptic();
                  setInAudioRoom(!inAudioRoom);
                }}
                style={[
                  styles.joinRoomBtn,
                  {
                    backgroundColor: inAudioRoom
                      ? Palette.accentSuccessSoft
                      : Palette.primaryPurple,
                    borderColor: inAudioRoom
                      ? Palette.accentSuccessBorder
                      : Palette.primaryPurple,
                  },
                ]}
              >
                <Volume2
                  size={16}
                  color={inAudioRoom ? Palette.accentSuccess : '#FFFFFF'}
                  strokeWidth={2.4}
                />
                <Text
                  style={[
                    styles.joinRoomBtnText,
                    {
                      color: inAudioRoom ? Palette.accentSuccess : '#FFFFFF',
                    },
                  ]}
                >
                  {inAudioRoom
                    ? 'Listening quietly · Tap to leave'
                    : 'Join focus room quietly'}
                </Text>
              </Pressable>
            </Animated.View>
          </GlassCard>
        </Animated.View>

        {/* 2. Anonymous Peer Check-In Composer */}
        <Animated.View
          entering={FadeInDown.delay(70).duration(300)}
          style={{ marginVertical: 4 }}
        >
          <GlassCard borderRadius={20} style={styles.composerCard}>
            <View style={styles.composerHeaderRow}>
              <ShieldCheck size={14} color={Palette.primaryPurple} strokeWidth={2.2} />
              <Text style={[styles.composerHeaderTitle, { color: theme.textSecondary }]}>
                Public community check-in · no account required
              </Text>
            </View>

          <View style={styles.composerInputRow}>
            <TextInput
              value={checkInText}
              onChangeText={setCheckInText}
              placeholder="Share a milestone or how you rode out an urge..."
              placeholderTextColor={theme.textMuted}
              style={[styles.composerInput, { color: theme.textPrimary }]}
              onSubmitEditing={handlePostCheckIn}
              returnKeyType="send"
              enterKeyHint="send"
            />
            <Pressable
              onPress={handlePostCheckIn}
              style={[
                styles.postBtn,
                {
                  backgroundColor: checkInText.trim()
                    ? Palette.primaryPurple
                    : theme.bgSurfaceRaised,
                },
              ]}
            >
              <Send
                size={14}
                color={checkInText.trim() ? '#FFFFFF' : theme.textMuted}
                strokeWidth={2.4}
              />
            </Pressable>
          </View>
          <Text style={[styles.composerHeaderTitle, { color: theme.textMuted }]}>Your post is visible to other app users. Do not include names or identifying details.</Text>
          {!!postError && <Text accessibilityRole="alert" style={{ color: Palette.accentDanger, marginTop: 8 }}>{postError}</Text>}
        </GlassCard>
      </Animated.View>

        {/* 3. Filter Segmented Bar */}
        <Animated.View
          entering={FadeInDown.delay(130).duration(300)}
          style={[
            styles.filterBar,
            {
              backgroundColor: theme.bgSurface,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          {FILTERS.map((f) => {
            const active = selectedFilter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => {
                  VaultService.triggerLightHaptic();
                  setSelectedFilter(f.key);
                }}
                style={[
                  styles.filterBtn,
                  active && {
                    backgroundColor: theme.bgSurfaceRaised,
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterBtnText,
                    {
                      color: active ? Palette.primaryPurple : theme.textMuted,
                      fontWeight: active ? '700' : '500',
                    },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </Animated.View>

        {/* 4. Peer Stories Cards List */}
        <View style={styles.storiesList}>
          {visibleStories.map((story) => (
            <Animated.View
              key={story.id}
              entering={FadeInDown.duration(240)}
              exiting={FadeOutUp.duration(160)}
              layout={LinearTransition.springify().damping(18).stiffness(200)}
              style={[
                styles.storyCard,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              {/* Header: Alias + Meta + Streak Badge */}
              <View style={styles.storyCardHeader}>
                <View style={styles.storyAuthorBlock}>
                  <View
                    style={[
                      styles.avatarCircle,
                      { backgroundColor: Palette.primaryTealSoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarInitials,
                        { color: Palette.primaryPurple },
                      ]}
                    >
                      {story.initials}
                    </Text>
                  </View>
                  <View>
                    <Text style={[styles.authorName, { color: theme.textPrimary }]}>
                      {story.handle}
                    </Text>
                    <Text style={[styles.authorMeta, { color: theme.textMuted }]}>
                      {story.meta}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.streakBadge,
                    { backgroundColor: Palette.accentSuccessSoft },
                  ]}
                >
                  <Text
                    style={[
                      styles.streakBadgeText,
                      { color: Palette.accentSuccess },
                    ]}
                  >
                    {story.streakBadge}
                  </Text>
                </View>
              </View>

              {/* Reflection Body */}
              <Text style={[styles.storyBodyText, { color: theme.textSecondary }]}>
                {story.body}
              </Text>

              {/* Reaction Buttons */}
              <View style={styles.reactionsRow}>
                <Pressable
                  onPress={() => toggleStrength(story.id)}
                  style={[
                    styles.reactBtn,
                    {
                      backgroundColor: story.strengthSent
                        ? Palette.primaryTealSoft
                        : theme.bgSurfaceRaised,
                      borderColor: story.strengthSent
                        ? Palette.primaryPurple
                        : 'transparent',
                    },
                  ]}
                >
                  <Zap
                    size={14}
                    color={
                      story.strengthSent
                        ? Palette.primaryPurple
                        : theme.textSecondary
                    }
                    strokeWidth={2.4}
                  />
                  <Text
                    style={[
                      styles.reactBtnText,
                      {
                        color: story.strengthSent
                          ? Palette.primaryPurple
                          : theme.textSecondary,
                        fontWeight: story.strengthSent ? '700' : '600',
                      },
                    ]}
                  >
                    {story.strengthCount} Strength
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => toggleRelate(story.id)}
                  style={[
                    styles.reactBtn,
                    {
                      backgroundColor: story.related
                        ? Palette.primaryTealSoft
                        : theme.bgSurfaceRaised,
                      borderColor: story.related
                        ? Palette.primaryPurple
                        : 'transparent',
                    },
                  ]}
                >
                  <Users
                    size={14}
                    color={
                      story.related
                        ? Palette.primaryPurple
                        : theme.textSecondary
                    }
                    strokeWidth={2.4}
                  />
                  <Text
                    style={[
                      styles.reactBtnText,
                      {
                        color: story.related
                          ? Palette.primaryPurple
                          : theme.textSecondary,
                        fontWeight: story.related ? '700' : '600',
                      },
                    ]}
                  >
                    {story.relateCount} Relate
                  </Text>
                </Pressable>
              </View>
            </Animated.View>
          ))}
        </View>
      </ScrollView>

      {/* Dock for easy tab switching */}
      <BottomDock activeTab="community" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 110,
    gap: 16,
  },
  relayStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  relayStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  relayStatusDot: {
    width: 7.5,
    height: 7.5,
    borderRadius: 4,
  },
  relayStatusTitle: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  relayBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
  },
  relayBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: Palette.accentSuccess,
    letterSpacing: 0.5,
  },
  relayStatusRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  relayPresenceText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  audioRoomCard: {
    borderRadius: 22,
    padding: 18,
    gap: 14,
  },
  roomHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  roomHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headphoneBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  roomSub: {
    fontSize: 12,
  },
  soundWaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 28,
  },
  waveBar: {
    width: 3.5,
    borderRadius: 2,
  },
  joinRoomBtn: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  joinRoomBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  composerCard: {
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  composerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  composerHeaderTitle: {
    fontSize: 12,
    fontWeight: '500',
  },
  composerInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  composerInput: {
    flex: 1,
    height: 42,
    fontSize: 16,
  },
  postBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterBtn: {
    flex: 1,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnText: {
    fontSize: 12.5,
  },
  storiesList: {
    gap: 12,
  },
  storyCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  storyCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  storyAuthorBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 12,
    fontWeight: '700',
  },
  authorName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  authorMeta: {
    fontSize: 11,
  },
  streakBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  streakBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  storyBodyText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  reactionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 2,
  },
  reactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  reactBtnText: {
    fontSize: 12,
  },
});
