import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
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
import { useFocusEffect, useRouter } from 'expo-router';
import { Heart, Headphones, MessageCircle, MoreHorizontal, Plus, Search, Send, ShieldCheck, Trophy, Users, Zap } from '@/components/icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { BottomDock } from '@/components/BottomDock';
import { VaultService, VaultState } from '@/services/vault';
import { CommunityApi, CommunityComment, CommunityError, CommunitySpace, PeerStory, StoryInteractions } from '@/services/communityApi';
import { CommunityMenu, MenuTarget } from '@/components/CommunityMenu';
import { Dialog } from '@/services/dialog';

type StoryFilter = 'all' | 'week1' | 'milestones';
const FILTERS: { key: StoryFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'week1', label: 'Days 1–13' },
  { key: 'milestones', label: 'Milestones' },
];

function timeAgo(createdAt: number | undefined): string {
  const minutes = Math.floor((Date.now() - (createdAt ?? Date.now())) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / (60 * 24))}d ago`;
}

const commentLabel = (count: number) => `${count} ${count === 1 ? 'Comment' : 'Comments'}`;

const errorText = (error: unknown, fallback: string) => (error instanceof CommunityError ? error.message : fallback);

export default function CommunityScreen() {
  const router = useRouter();
  const { theme } = useResolveTheme();
  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [allStories, setAllStories] = useState<PeerStory[]>([]);
  const [spaces, setSpaces] = useState<CommunitySpace[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<StoryFilter>('all');
  const [checkInText, setCheckInText] = useState('');
  const [postError, setPostError] = useState('');
  const [milestone, setMilestone] = useState(false);
  const [spaceError, setSpaceError] = useState('');
  const [spacesLoading, setSpacesLoading] = useState(true);
  const [visits, setVisits] = useState(0);
  const [spacesAvailable, setSpacesAvailable] = useState(false);
  const [menuTarget, setMenuTarget] = useState<MenuTarget | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [spaceTitle, setSpaceTitle] = useState('');
  const [spaceDescription, setSpaceDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [posting, setPosting] = useState(false);
  const [openCommentStoryIds, setOpenCommentStoryIds] = useState<string[]>([]);
  const [commentsByStory, setCommentsByStory] = useState<Record<string, CommunityComment[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [loadingCommentsFor, setLoadingCommentsFor] = useState<string | null>(null);
  const [postingCommentFor, setPostingCommentFor] = useState<string | null>(null);
  const [reactingToComment, setReactingToComment] = useState<string | null>(null);

  const loadSpaces = useCallback(async () => {
    setSpacesLoading(true);
    setSpaceError('');
    try {
      const result = await CommunityApi.getSpaces(search);
      setSpaces(result.spaces);
      setSpacesAvailable(result.available);
    } catch {
      setSpaceError('Spaces are not available right now. Please try again later.');
    } finally {
      setSpacesLoading(false);
    }
  }, [search]);

  const loadStories = useCallback(async () => {
    try {
      await CommunityApi.getStories(selectedFilter);
      setPostError('');
    } catch {
      setPostError('Community posts could not be loaded. Pull down to try again.');
    }
  }, [selectedFilter]);

  useEffect(() => VaultService.subscribe(setVaultState), []);
  useEffect(() => CommunityApi.subscribeStories(setAllStories), []);
  useEffect(() => {
    const timer = setTimeout(() => void loadSpaces(), search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadSpaces, search, visits]);
  // Also on return: someone may have been unblocked, or a space closed.
  useFocusEffect(useCallback(() => {
    setVisits((count) => count + 1);
    void loadStories();
  }, [loadStories]));

  const stories = allStories.filter((story) =>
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
      setSpaceError(errorText(error, 'Could not create the space right now. Please try again later.'));
    } finally {
      setCreating(false);
    }
  };

  /** Explains why something was not posted, and points to help if it sounded like a crisis. */
  const refused = (error: unknown, fallback: string) => {
    if (error instanceof CommunityError && error.code === 'crisis') {
      Dialog.alert('You’re not alone', error.message, [
        { text: 'Not now', style: 'cancel' },
        { text: 'Get help', onPress: () => router.push('/support') },
      ]);
      return;
    }
    const message = errorText(error, fallback);
    setPostError(message);
    Dialog.alert('Not posted', message);
  };

  const daysClean = vaultState
    ? Math.max(0, Math.floor((Date.now() - vaultState.streakStartTimestamp) / 86400000))
    : 0;

  /** Turns "share my milestone" on or off, starting the note for them. */
  const toggleMilestone = () => {
    void VaultService.triggerLightHaptic();
    const next = !milestone;
    setMilestone(next);
    const start = `I reached day ${daysClean}. `;
    if (next && !checkInText.trim()) setCheckInText(start);
    if (!next && checkInText === start) setCheckInText('');
  };

  const postCheckIn = async () => {
    if (posting || !vaultState) return;
    const body = checkInText.trim();
    if (!body) return;
    setPosting(true);
    setPostError('');
    try {
      void VaultService.triggerMediumHaptic();
      await CommunityApi.postCheckIn(body, daysClean, milestone);
      setCheckInText('');
      setMilestone(false);
      await loadStories();
    } catch (error) {
      refused(error, 'Your check-in could not be shared. Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const reactToStory = async (id: string, type: 'strength' | 'relate') => {
    const story = stories.find((item) => item.id === id);
    if ((type === 'strength' && story?.strengthSent) || (type === 'relate' && story?.related)) return;
    void VaultService.triggerLightHaptic();
    try {
      await CommunityApi.react(id, type);
    } catch (error) {
      setPostError(errorText(error, 'Reactions are unavailable right now.'));
    }
  };

  const applyStoryInteractions = (storyId: string, state: StoryInteractions) => {
    setCommentsByStory((current) => ({ ...current, [storyId]: state.comments }));
    const { comments: _comments, ...counts } = state;
    CommunityApi.patchStory(storyId, counts);
  };

  const toggleComments = async (storyId: string) => {
    if (openCommentStoryIds.includes(storyId)) {
      setOpenCommentStoryIds((ids) => ids.filter((id) => id !== storyId));
      return;
    }
    setOpenCommentStoryIds((ids) => [...ids, storyId]);
    if (commentsByStory[storyId]) return;
    setLoadingCommentsFor(storyId);
    try {
      applyStoryInteractions(storyId, await CommunityApi.getStoryInteractions(storyId));
    } catch {
      setPostError('Comments are unavailable right now. Please try again.');
    } finally {
      setLoadingCommentsFor((current) => current === storyId ? null : current);
    }
  };

  const postComment = async (storyId: string) => {
    const body = (commentDrafts[storyId] ?? '').trim();
    if (body.length < 2 || postingCommentFor) return;
    setPostingCommentFor(storyId);
    setPostError('');
    try {
      const comment = await CommunityApi.postComment(storyId, body);
      setCommentsByStory((current) => ({ ...current, [storyId]: [...(current[storyId] ?? []), comment] }));
      setCommentDrafts((current) => ({ ...current, [storyId]: '' }));
      CommunityApi.patchStory(storyId, (story) => ({ commentsCount: (story.commentsCount ?? 0) + 1 }));
    } catch (error) {
      refused(error, 'Your comment could not be posted. Please try again.');
    } finally {
      setPostingCommentFor(null);
    }
  };

  const onMenuDone = (target: MenuTarget, action: 'reported' | 'blocked' | 'deleted') => {
    if (target.type === 'comment' && action !== 'blocked') {
      setCommentsByStory((current) => ({
        ...current,
        [target.postId]: (current[target.postId] ?? []).filter((comment) => comment.id !== target.id),
      }));
      CommunityApi.patchStory(target.postId, (story) => ({ commentsCount: Math.max(0, (story.commentsCount ?? 1) - 1) }));
      return;
    }
    // A block can affect any post, comment or space, so reload them all.
    setOpenCommentStoryIds([]);
    setCommentsByStory({});
    void loadStories();
    void loadSpaces();
  };

  const reactToComment = async (storyId: string, comment: CommunityComment) => {
    if (comment.reacted || reactingToComment) return;
    setReactingToComment(comment.id);
    try {
      const result = await CommunityApi.reactToComment(storyId, comment.id);
      setCommentsByStory((current) => ({
        ...current,
        [storyId]: (current[storyId] ?? []).map((item) => item.id === comment.id
          ? { ...item, reactionCount: result.reactionCount, reacted: result.reacted }
          : item),
      }));
    } catch {
      setPostError('That comment reaction could not be saved. Please try again.');
    } finally {
      setReactingToComment(null);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <TopNav title="Community inspiration" leftType="brand" rightType="lock" />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Palette.primaryPurple} />}
      >
        <View style={styles.intro}>
          <Text style={[styles.introText, { color: theme.textSecondary }]}>Share a small win, or find someone who gets it.</Text>
        </View>

        {spacesAvailable && (<>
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

        {spacesLoading && !spaces.length ? (
          <View style={styles.loadingRow}><ActivityIndicator color={Palette.primaryPurple} /></View>
        ) : spaces.length ? (
          <View style={styles.spaceList}>
            {spaces.map((space) => (
              <View key={space.id} style={[styles.spaceCard, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
                <View style={styles.spaceTopline}>
                  <Text style={[styles.spaceTitle, { color: theme.textPrimary }]}>{space.title}</Text>
                  <Headphones size={17} color={Palette.primaryPurple} />
                  <MoreButton
                    label={`More options for ${space.title}`}
                    color={theme.textMuted}
                    onPress={() => setMenuTarget({ type: 'space', id: space.id, handle: 'the host', mine: space.mine === true })}
                  />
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
        </>)}
        <View style={styles.sectionHeading}>
          <View>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Community check-ins</Text>
            <Text style={[styles.sectionSubtitle, { color: theme.textMuted }]}>Anonymous posts are removed after 7 days.</Text>
          </View>
        </View>
        <View style={[styles.composer, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <View style={styles.composerLabel}>
            <ShieldCheck size={15} color={Palette.primaryPurple} />
            <Text style={[styles.composerHint, { color: theme.textSecondary }]}>Check in, or share a milestone when you reach one.</Text>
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
          <Text style={[styles.composerHint, { color: theme.textMuted }]}>
            Avoid names and identifying details.{' '}
            <Text accessibilityRole="link" style={styles.link} onPress={() => router.push('/rules')}>
              Community rules
            </Text>
          </Text>
          {daysClean >= 1 && (
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: milestone }}
              accessibilityLabel={`Share day ${daysClean} as a milestone`}
              onPress={toggleMilestone}
              style={[styles.milestoneChip, { borderColor: milestone ? Palette.primaryPurple : theme.borderSubtle, backgroundColor: milestone ? `${Palette.primaryPurple}22` : 'transparent' }]}
            >
              <Trophy size={14} color={milestone ? Palette.primaryPurple : theme.textMuted} />
              <Text style={{ color: milestone ? Palette.primaryPurple : theme.textSecondary, fontSize: 12, fontWeight: '600' }}>
                {milestone ? `Sharing day ${daysClean} as a milestone` : `Share day ${daysClean} as a milestone`}
              </Text>
            </Pressable>
          )}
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
                <Text style={[styles.authorMeta, { color: theme.textMuted }]}>{timeAgo(story.createdAt)}</Text>
              </View>
              <View style={styles.storyHeaderRight}>
                {story.milestone && <Trophy size={13} color={Palette.primaryPurple} />}
                <Text style={[styles.streakText, { color: story.milestone ? Palette.primaryPurple : theme.textSecondary }]}>{story.streakBadge}</Text>
                <MoreButton
                  label={`More options for post by ${story.handle}`}
                  color={theme.textMuted}
                  onPress={() => setMenuTarget({ type: 'post', id: story.id, handle: story.handle, mine: story.mine === true })}
                />
              </View>
            </View>
            <Text style={[styles.storyBody, { color: theme.textSecondary }]}>{story.body}</Text>
            <View style={styles.reactions}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: story.strengthSent, disabled: story.strengthSent }}
                disabled={story.strengthSent}
                onPress={() => void reactToStory(story.id, 'strength')}
                style={[styles.reactionButton, story.strengthSent && styles.reactionSelected]}
              >
                <Zap size={15} color={story.strengthSent ? Palette.primaryPurple : theme.textMuted} />
                <Text style={[styles.reactionText, { color: story.strengthSent ? Palette.primaryPurple : theme.textSecondary }]}>{story.strengthCount} Strength</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: story.related, disabled: story.related }}
                disabled={story.related}
                onPress={() => void reactToStory(story.id, 'relate')}
                style={[styles.reactionButton, story.related && styles.reactionSelected]}
              >
                <Users size={15} color={story.related ? Palette.primaryPurple : theme.textMuted} />
                <Text style={[styles.reactionText, { color: story.related ? Palette.primaryPurple : theme.textSecondary }]}>{story.relateCount} Relate</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: openCommentStoryIds.includes(story.id) }} onPress={() => void toggleComments(story.id)} style={styles.reactionButton}>
                <MessageCircle size={15} color={Palette.primaryPurple} />
                <Text style={[styles.reactionText, { color: theme.textSecondary }]}>{commentLabel(story.commentsCount ?? commentsByStory[story.id]?.length ?? 0)}</Text>
              </Pressable>
            </View>
            {openCommentStoryIds.includes(story.id) && (
              <View style={[styles.commentsPanel, { borderTopColor: theme.borderSubtle }]}>
                <Text style={[styles.commentsTitle, { color: theme.textPrimary }]}>Comments</Text>
                {loadingCommentsFor === story.id ? (
                  <ActivityIndicator size="small" color={Palette.primaryPurple} />
                ) : (commentsByStory[story.id] ?? []).length ? (
                  (commentsByStory[story.id] ?? []).map((comment) => (
                    <View key={comment.id} style={styles.commentRow}>
                      <View style={[styles.commentBubble, { backgroundColor: theme.bgSurfaceRaised }]}>
                        <Text style={[styles.commentAuthor, { color: Palette.primaryPurple }]}>{comment.handle}</Text>
                        <Text style={[styles.commentBody, { color: theme.textSecondary }]}>{comment.body}</Text>
                        <Text style={[styles.commentTime, { color: theme.textMuted }]}>{new Date(comment.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={comment.reacted ? `Already supported by you, ${comment.reactionCount} reactions` : `Support comment, ${comment.reactionCount} reactions`}
                        accessibilityState={{ selected: comment.reacted, disabled: comment.reacted }}
                        disabled={comment.reacted || reactingToComment === comment.id}
                        onPress={() => void reactToComment(story.id, comment)}
                        style={[styles.commentReaction, comment.reacted && styles.reactionSelected]}
                      >
                        <Heart size={14} color={comment.reacted ? Palette.primaryPurple : theme.textMuted} fill={comment.reacted ? Palette.primaryPurple : 'transparent'} />
                        <Text style={[styles.commentReactionCount, { color: comment.reacted ? Palette.primaryPurple : theme.textMuted }]}>{comment.reactionCount}</Text>
                      </Pressable>
                      <MoreButton
                        label={`More options for comment by ${comment.handle}`}
                        color={theme.textMuted}
                        onPress={() => setMenuTarget({ type: 'comment', id: comment.id, postId: story.id, handle: comment.handle, mine: comment.mine === true })}
                      />
                    </View>
                  ))
                ) : (
                  <Text style={[styles.noComments, { color: theme.textMuted }]}>No comments yet. Add a thoughtful reply.</Text>
                )}
                <View style={[styles.commentComposer, { borderColor: theme.borderSubtle, backgroundColor: theme.bgCanvas }]}>
                  <TextInput
                    accessibilityLabel="Write a comment"
                    value={commentDrafts[story.id] ?? ''}
                    onChangeText={(text) => setCommentDrafts((current) => ({ ...current, [story.id]: text }))}
                    placeholder="Write a comment…"
                    placeholderTextColor={theme.textMuted}
                    maxLength={300}
                    multiline
                    style={[styles.commentInput, { color: theme.textPrimary }]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Post comment"
                    disabled={(commentDrafts[story.id] ?? '').trim().length < 2 || postingCommentFor === story.id}
                    onPress={() => void postComment(story.id)}
                    style={[styles.commentSend, { opacity: (commentDrafts[story.id] ?? '').trim().length >= 2 && postingCommentFor !== story.id ? 1 : 0.45 }]}
                  >
                    {postingCommentFor === story.id ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Send size={15} color="#FFFFFF" />}
                  </Pressable>
                </View>
              </View>
            )}
          </Animated.View>
        )) : postError ? null : (
          <View style={[styles.emptyStories, { backgroundColor: theme.bgSurface }]}>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>No community check-ins yet</Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>Posts are removed after 7 days. You can share the first one above.</Text>
          </View>
        )}
      </ScrollView>
      <BottomDock activeTab="community" />
      <CommunityMenu target={menuTarget} onClose={() => setMenuTarget(null)} onDone={onMenuDone} />

      <Modal visible={createOpen} transparent animationType="slide" onRequestClose={() => setCreateOpen(false)}>
        <KeyboardAvoidingView behavior="padding" style={[styles.modalBackdrop, { backgroundColor: Palette.overlayScrim }]}>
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
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function MoreButton({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={10} onPress={onPress} style={styles.more}>
      <MoreHorizontal size={18} color={color} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  more: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  storyHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  link: { color: Palette.primaryPurple, fontWeight: '600' },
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
  milestoneChip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  streakText: { fontSize: 12, fontWeight: '600' },
  storyBody: { fontSize: 14, lineHeight: 21 },
  reactions: { flexDirection: 'row', gap: 18 },
  reactionButton: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 6 },
  reactionText: { fontSize: 12.5, fontWeight: '600' },
  reactionSelected: { opacity: 0.85 },
  commentsPanel: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 11 },
  commentsTitle: { fontSize: 14, fontWeight: '700' },
  commentRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  commentBubble: { flex: 1, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 13, gap: 4 },
  commentAuthor: { fontSize: 11, fontWeight: '700' },
  commentBody: { fontSize: 13, lineHeight: 19 },
  commentTime: { fontSize: 10, alignSelf: 'flex-end' },
  commentReaction: { minWidth: 40, minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 12 },
  commentReactionCount: { fontSize: 11, fontWeight: '600' },
  noComments: { fontSize: 12.5, lineHeight: 18 },
  commentComposer: { minHeight: 46, maxHeight: 112, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, paddingLeft: 11, paddingRight: 5 },
  commentInput: { flex: 1, maxHeight: 94, paddingVertical: 8, fontSize: 13 },
  commentSend: { width: 36, height: 36, borderRadius: 11, backgroundColor: Palette.primaryPurple, justifyContent: 'center', alignItems: 'center' },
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
