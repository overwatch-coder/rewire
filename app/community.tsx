import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Headphones, Plus, Search, Send, ShieldCheck, Users, Zap } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { BottomDock } from '@/components/BottomDock';
import { VaultService, VaultState } from '@/services/vault';
import { CommunityApi, CommunitySpace } from '@/services/communityApi';

type StoryFilter = 'all' | 'week1' | 'milestones';
const FILTERS: { key: StoryFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'week1', label: 'Days 1–13' },
  { key: 'milestones', label: 'Milestones' },
];

export default function CommunityScreen() {
  const router = useRouter();
  const { theme } = useResolveTheme();
  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [spaces, setSpaces] = useState<CommunitySpace[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<StoryFilter>('all');
  const [checkInText, setCheckInText] = useState('');
  const [postError, setPostError] = useState('');
  const [spaceError, setSpaceError] = useState('');
  const [spacesLoading, setSpacesLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [spaceTitle, setSpaceTitle] = useState('');
  const [spaceDescription, setSpaceDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [posting, setPosting] = useState(false);

  const loadSpaces = useCallback(async () => {
    setSpacesLoading(true);
    setSpaceError('');
    try {
      setSpaces(await CommunityApi.getSpaces(search));
    } catch {
      setSpaceError('Spaces are not available right now. Please try again later.');
    } finally {
      setSpacesLoading(false);
    }
  }, [search]);

  const loadStories = useCallback(async () => {
    try {
      await CommunityApi.getStories(selectedFilter);
    } catch {
      // getStories falls back to the on-device list when the Worker is offline.
    }
  }, [selectedFilter]);

  useEffect(() => VaultService.subscribe(setVaultState), []);
  useEffect(() => {
    const timer = setTimeout(() => void loadSpaces(), search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadSpaces, search]);
  useEffect(() => { void loadStories(); }, [loadStories]);

  const stories = (vaultState?.communityStories ?? []).filter((story) =>
    selectedFilter === 'all' || story.filterCategory === selectedFilter
  );
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([loadSpaces(), loadStories()]);
    setRefreshing(false);
  };

  const createSpace = async () => {
    if (creating) return;
    setCreating(true);
    setSpaceError('');
    try {
      const space = await CommunityApi.createSpace(spaceTitle.trim(), spaceDescription.trim());
      setCreateOpen(false);
      setSpaceTitle('');
      setSpaceDescription('');
      router.push({ pathname: '/community/[roomId]', params: { roomId: space.id } } as any);
    } catch (error) {
      setSpaceError(error instanceof Error && error.message.includes('3 and 48')
        ? error.message
        : 'Could not create the space right now. Please try again later.');
    } finally {
      setCreating(false);
    }
  };

  const postCheckIn = async () => {
    if (posting || !vaultState) return;
    const body = checkInText.trim();
    if (!body) return;
    setPosting(true);
    setPostError('');
    try {
      await VaultService.triggerMediumHaptic();
      const daysClean = vaultState
        ? Math.max(1, Math.floor((Date.now() - vaultState.streakStartTimestamp) / 86400000))
        : 7;
      await CommunityApi.postCheckIn(body, daysClean, `Day ${daysClean}`);
      setCheckInText('');
      await loadStories();
    } catch {
      setPostError('Your check-in could not be shared. Please reconnect and try again.');
    } finally {
      setPosting(false);
    }
  };

  const reactToStory = async (id: string, type: 'strength' | 'relate') => {
    await VaultService.triggerLightHaptic();
    try {
      if (type === 'strength') await CommunityApi.sendStrength(id);
      else await CommunityApi.sendRelate(id);
    } catch {
      setPostError('Reactions are unavailable right now.');
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <TopNav title="Community inspiration" leftType="brand" rightType="lock" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Palette.primaryPurple} />}
      >
        <View style={styles.intro}>
          <Text style={[styles.introText, { color: theme.textSecondary }]}>Find a quiet space or share a small win.</Text>
        </View>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Spaces</Text>
            <Text style={[styles.sectionSubtitle, { color: theme.textMuted }]}>Join a conversation by shared goal.</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => { setSpaceError(''); setCreateOpen(true); }} style={styles.createButton}>
            <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={styles.createButtonText}>Create</Text>
          </Pressable>
        </View>

        <View style={[styles.searchField, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <Search size={17} color={theme.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            maxLength={80}
            placeholder="Search spaces"
            placeholderTextColor={theme.textMuted}
            style={[styles.searchInput, { color: theme.textPrimary }]}
            returnKeyType="search"
          />
        </View>

        {spacesLoading ? (
          <View style={styles.loadingRow}><ActivityIndicator color={Palette.primaryPurple} /></View>
        ) : spaces.length ? (
          <View style={styles.spaceList}>
            {spaces.map((space) => (
              <View key={space.id} style={[styles.spaceCard, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
                <View style={styles.spaceTopline}>
                  <Text style={[styles.spaceTitle, { color: theme.textPrimary }]}>{space.title}</Text>
                  <Headphones size={17} color={Palette.primaryPurple} />
                </View>
                <Text style={[styles.spaceDescription, { color: theme.textSecondary }]}>{space.description}</Text>
                <Pressable onPress={() => router.push({ pathname: '/community/[roomId]', params: { roomId: space.id } } as any)} style={styles.joinButton}>
                  <Text style={styles.joinButtonText}>Open space</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : (
          <View style={[styles.emptySpaces, { borderColor: theme.borderSubtle }]}>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              {spaceError ? 'Spaces are unavailable' : search ? 'No matching spaces' : 'No spaces yet'}
            </Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {spaceError || (search ? 'Try another search, or create a space around your goal.' : 'Start one around a goal or challenge, then others can find and join it.')}
            </Text>
          </View>
        )}

        <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />
        <View style={styles.sectionHeading}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Community check-ins</Text>
            <Text style={[styles.sectionSubtitle, { color: theme.textMuted }]}>Anonymous posts are removed after 7 days.</Text>
          </View>
        </View>
        <View style={[styles.composer, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <View style={styles.composerLabel}>
            <ShieldCheck size={15} color={Palette.primaryPurple} />
            <Text style={[styles.composerHint, { color: theme.textSecondary }]}>Share a milestone or how you got through a difficult moment.</Text>
          </View>
          <View style={styles.composerInputRow}>
            <TextInput
              value={checkInText}
              onChangeText={setCheckInText}
              placeholder="Write a short check-in"
              placeholderTextColor={theme.textMuted}
              style={[styles.composerInput, { color: theme.textPrimary }]}
              maxLength={300}
              multiline
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Post check-in" disabled={!checkInText.trim() || posting} onPress={postCheckIn} style={[styles.postButton, { opacity: checkInText.trim() && !posting ? 1 : 0.5 }]}>
              {posting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Send size={16} color="#FFFFFF" />}
            </Pressable>
          </View>
          <Text style={[styles.composerHint, { color: theme.textMuted }]}>Avoid names and identifying details.</Text>
          {!!postError && <Text accessibilityRole="alert" style={styles.errorText}>{postError}</Text>}
        </View>

        <View style={[styles.filters, { backgroundColor: theme.bgSurface }]}>
          {FILTERS.map((filter) => {
            const active = selectedFilter === filter.key;
            return (
              <Pressable key={filter.key} onPress={() => setSelectedFilter(filter.key)} style={[styles.filterButton, active && { backgroundColor: theme.bgSurfaceRaised }]}>
                <Text style={{ color: active ? Palette.primaryPurple : theme.textMuted, fontWeight: active ? '700' : '500' }}>{filter.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {vaultState === null ? (
          <View style={styles.loadingRow}><ActivityIndicator color={Palette.primaryPurple} /></View>
        ) : stories.length ? stories.map((story) => (
          <Animated.View key={story.id} entering={FadeInDown.duration(240)} style={[styles.storyCard, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
            <View style={styles.storyHeader}>
              <View>
                <Text style={[styles.authorName, { color: theme.textPrimary }]}>{story.handle}</Text>
                <Text style={[styles.authorMeta, { color: theme.textMuted }]}>{story.meta}</Text>
              </View>
              <Text style={[styles.streakText, { color: theme.textSecondary }]}>{story.streakBadge}</Text>
            </View>
            <Text style={[styles.storyBody, { color: theme.textSecondary }]}>{story.body}</Text>
            <View style={styles.reactions}>
              <Pressable accessibilityRole="button" onPress={() => void reactToStory(story.id, 'strength')} style={styles.reactionButton}>
                <Zap size={15} color={Palette.primaryPurple} />
                <Text style={[styles.reactionText, { color: theme.textSecondary }]}>{story.strengthCount} Strength</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void reactToStory(story.id, 'relate')} style={styles.reactionButton}>
                <Users size={15} color={Palette.primaryPurple} />
                <Text style={[styles.reactionText, { color: theme.textSecondary }]}>{story.relateCount} Relate</Text>
              </Pressable>
            </View>
          </Animated.View>
        )) : (
          <View style={[styles.emptyStories, { backgroundColor: theme.bgSurface }]}>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>No community check-ins yet</Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>Posts are removed after 7 days. You can share the first one above.</Text>
          </View>
        )}
      </ScrollView>
      <BottomDock activeTab="community" />

      <Modal visible={createOpen} transparent animationType="slide" onRequestClose={() => setCreateOpen(false)}>
        <View style={[styles.modalBackdrop, { backgroundColor: Palette.overlayScrim }]}>
          <View style={[styles.modalSheet, { backgroundColor: theme.bgCanvas }]}>
            <View style={[styles.modalHandle, { backgroundColor: theme.textMuted }]} />
            <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>Create a space</Text>
            <Text style={[styles.modalDescription, { color: theme.textSecondary }]}>Give it a clear name and describe who it is for. Anyone can find and join it.</Text>
            <TextInput value={spaceTitle} onChangeText={setSpaceTitle} placeholder="Space name" placeholderTextColor={theme.textMuted} maxLength={48} style={[styles.modalInput, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle, color: theme.textPrimary }]} />
            <TextInput value={spaceDescription} onChangeText={setSpaceDescription} placeholder="What can people talk about here?" placeholderTextColor={theme.textMuted} maxLength={220} multiline textAlignVertical="top" style={[styles.modalInput, styles.descriptionInput, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle, color: theme.textPrimary }]} />
            <Text style={[styles.modalDescription, { color: theme.textMuted }]}>Keep personal or identifying information out of the description.</Text>
            {!!spaceError && <Text accessibilityRole="alert" style={styles.errorText}>{spaceError}</Text>}
            <Pressable accessibilityRole="button" disabled={creating || spaceTitle.trim().length < 3 || spaceDescription.trim().length < 10} onPress={createSpace} style={[styles.createSubmit, { opacity: !creating && spaceTitle.trim().length >= 3 && spaceDescription.trim().length >= 10 ? 1 : 0.5 }]}>
              {creating ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.createButtonText}>Create and enter</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setCreateOpen(false)} style={styles.cancelButton}><Text style={{ color: theme.textSecondary }}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 116, gap: 16 },
  intro: { gap: 4, marginBottom: 2 },
  introText: { fontSize: 14 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  sectionSubtitle: { fontSize: 12.5, marginTop: 3 },
  createButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 38, paddingHorizontal: 13, borderRadius: 12, backgroundColor: Palette.primaryPurple },
  createButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  searchField: { height: 44, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  searchInput: { flex: 1, height: '100%', fontSize: 14 },
  loadingRow: { minHeight: 70, justifyContent: 'center', alignItems: 'center' },
  spaceList: { gap: 10 },
  spaceCard: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 9 },
  spaceTopline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  spaceTitle: { flex: 1, fontSize: 16, fontWeight: '700' },
  spaceDescription: { fontSize: 13.5, lineHeight: 19 },
  joinButton: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center', paddingHorizontal: 14, marginTop: 2, borderRadius: 10, backgroundColor: Palette.primaryPurple },
  joinButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  emptySpaces: { padding: 16, gap: 5, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  emptyTitle: { fontSize: 15, fontWeight: '700' },
  emptyText: { fontSize: 13, lineHeight: 19 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 2 },
  composer: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, padding: 13, gap: 10 },
  composerLabel: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  composerHint: { flex: 1, fontSize: 12, lineHeight: 17 },
  composerInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  composerInput: { flex: 1, minHeight: 42, maxHeight: 110, paddingVertical: 8, fontSize: 15 },
  postButton: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.primaryPurple },
  errorText: { color: Palette.accentDanger, fontSize: 12.5 },
  filters: { flexDirection: 'row', padding: 4, borderRadius: 12, gap: 3 },
  filterButton: { flex: 1, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  storyCard: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 11 },
  storyHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  authorName: { fontSize: 14, fontWeight: '700' },
  authorMeta: { marginTop: 2, fontSize: 11.5 },
  streakText: { fontSize: 12, fontWeight: '600' },
  storyBody: { fontSize: 14, lineHeight: 21 },
  reactions: { flexDirection: 'row', gap: 18 },
  reactionButton: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 6 },
  reactionText: { fontSize: 12.5, fontWeight: '600' },
  emptyStories: { borderRadius: 14, padding: 16, gap: 5 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28, gap: 13 },
  modalHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 3 },
  modalTitle: { fontSize: 21, fontWeight: '700' },
  modalDescription: { fontSize: 13, lineHeight: 19 },
  modalInput: { minHeight: 46, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  descriptionInput: { minHeight: 100 },
  createSubmit: { height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: Palette.primaryPurple },
  cancelButton: { height: 38, alignItems: 'center', justifyContent: 'center' },
});
