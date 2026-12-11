import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Modal, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, usePreventRemove } from 'expo-router';
import { ArrowLeft, Headphones, LogOut, Mic, MicOff, MoreHorizontal, Send, Users, X } from '@/components/icons';
import type { Message } from '@cloudflare/realtimekit';
import { useRealtimeKitClient } from '@cloudflare/realtimekit-react-native';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { CommunityMenu, MenuTarget } from '@/components/CommunityMenu';
import { CommunityApi, CommunityError } from '@/services/communityApi';
import { LockService } from '@/services/lock';
import { moderate } from '@/cloudflare-worker/src/moderation';
import { Dialog } from '@/services/dialog';

/** `id` is the one our server knows them by. */
type Guest = { id: string; name: string };

const LOST_ROOM = 'You’re no longer in this space. It may have closed, or you may have been removed.';

export function CommunityRoomNative({ roomId }: { roomId: string }) {
  const { theme } = useResolveTheme();
  const [meeting, initMeeting] = useRealtimeKitClient({
    keepAliveService: { enabled: true, title: 'Community space', text: 'Tap to return to your audio room.' },
  });
  const [title, setTitle] = useState('Community space');
  const [description, setDescription] = useState('');
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [isHost, setIsHost] = useState(false);
  const [closing, setClosing] = useState(false);
  const [menuTarget, setMenuTarget] = useState<MenuTarget | null>(null);
  // Blocked or reported people: their messages are hidden and their voice is off.
  const [hidden, setHidden] = useState<string[]>([]);
  // Every room identity this person has had here. Their messages show on the right.
  const [own, setOwn] = useState<string[]>([]);
  // A navigation held back until the person has left the room.
  const pendingExit = useRef<(() => void) | null>(null);
  const [error, setError] = useState('');
  const [leaveConfirmationOpen, setLeaveConfirmationOpen] = useState(false);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  const sortMessages = (items: Message[]) => items.sort((a, b) =>
    (a.timeMs ?? a.time.getTime()) - (b.timeMs ?? b.time.getTime())
  ).slice(-100);

  // Putting the phone down mid-conversation should not end it. If that happens,
  // the app locks as soon as this screen is left.
  const inRoom = joining || joined;
  useFocusEffect(useCallback(() => (inRoom ? LockService.holdOpen() : undefined), [inRoom]));

  const reset = useCallback((message = '') => {
    setJoined(false);
    setMicEnabled(false);
    setGuests([]);
    setMessages([]);
    setDraft('');
    setMenuTarget(null);
    setLeaveConfirmationOpen(false);
    setError(message);
  }, []);

  useEffect(() => {
    let current = true;
    CommunityApi.getSpace(roomId)
      .then((result) => {
        if (!current) return;
        setTitle(result.space.title);
        setDescription(result.space.description);
        setHidden(result.hidden);
        setOwn(result.own);
      })
      .catch((requestError) => {
        if (current) setError(requestError instanceof Error ? requestError.message : 'This space could not be loaded.');
      })
      .finally(() => { if (current) setLoadingRoom(false); });
    return () => { current = false; };
  }, [roomId]);

  useEffect(() => () => {
    if (meeting) void meeting.leave();
  }, [meeting]);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!joined || !meeting) return;
    let current = true;
    const update = ({ action, message }: { action: 'add' | 'edit' | 'delete'; message: Message }) => {
      if (!current) return;
      setMessages((existing) => {
        if (action === 'delete') return existing.filter((item) => item.id !== message.id);
        const index = existing.findIndex((item) => item.id === message.id);
        if (index < 0) return sortMessages([...existing, message]);
        const next = [...existing];
        next[index] = message;
        return sortMessages(next);
      });
    };
    meeting.chat.on('chatUpdate', update);
    meeting.chat.fetchPublicMessages({ timestamp: Date.now(), limit: 50, direction: 'before' })
      .then((initialMessages) => {
        if (current) setMessages((existing) => sortMessages([...initialMessages, ...existing.filter((item) => !initialMessages.some((loaded) => loaded.id === item.id))]));
      })
      .catch(() => { if (current) setError('Chat history could not be loaded. You can still try sending a message.'); });
    return () => {
      current = false;
      meeting.chat.off('chatUpdate', update);
    };
  }, [joined, meeting]);

  useEffect(() => {
    if (!joined || !meeting) return;
    const { self, participants } = meeting;
    const update = () => setGuests(participants.joined.toArray().map(({ userId, name }) => ({ id: userId, name: name || 'Community guest' })));
    // A block made in an earlier session also covers whoever just arrived.
    const onJoined = () => {
      update();
      CommunityApi.getSpace(roomId)
        .then((result) => setHidden((current) => [...new Set([...current, ...result.hidden])]))
        .catch(() => {});
    };
    const onAudio = ({ audioEnabled }: { audioEnabled: boolean }) => setMicEnabled(audioEnabled);
    const onLeft = ({ state }: { state: string }) => {
      if (state === 'kicked' || state === 'ended') reset(LOST_ROOM);
      else if (state === 'failed') reset('The connection was lost. Join again to continue.');
    };
    onJoined();
    participants.joined.on('participantJoined', onJoined);
    participants.joined.on('participantLeft', update);
    participants.joined.on('participantsUpdate', update);
    self.on('audioUpdate', onAudio);
    self.on('roomLeft', onLeft);
    return () => {
      participants.joined.off('participantJoined', onJoined);
      participants.joined.off('participantLeft', update);
      participants.joined.off('participantsUpdate', update);
      self.off('audioUpdate', onAudio);
      self.off('roomLeft', onLeft);
    };
  }, [joined, meeting, reset, roomId]);

  useEffect(() => {
    if (!joined || !meeting) return;
    const { joined: others } = meeting.participants;
    const silence = () => others.toArray().forEach((participant) => {
      if (participant.audioTrack && hidden.includes(participant.userId)) participant.audioTrack.enabled = false;
    });
    silence();
    others.on('audioUpdate', silence);
    return () => { others.off('audioUpdate', silence); };
  }, [hidden, joined, meeting]);

  const joinRoom = async () => {
    if (joining || !roomId) return;
    setJoining(true);
    setError('');
    try {
      const { token, host, own: ownIds } = await CommunityApi.joinSpace(roomId);
      setIsHost(host);
      setOwn((current) => [...new Set([...current, ...ownIds])]);
      const client = await initMeeting({ authToken: token, defaults: { audio: false, video: false } });
      if (!client) throw new Error('The live room could not be started on this device.');
      // The app may have locked while connecting. Never leave someone in a room they can't see.
      if (!mounted.current) return;
      await client.join();
      if (!mounted.current) {
        void client.leave();
        return;
      }
      setMicEnabled(client.self.audioEnabled);
      setJoined(true);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : 'Could not join this space. Try again.');
      if (meeting) void meeting.leave();
    } finally {
      setJoining(false);
    }
  };

  const leaveRoom = async () => {
    setLeaveConfirmationOpen(false);
    if (meeting) {
      try {
        await meeting.leave();
      } catch {
        // The UI still returns to the join screen; a subsequent join can retry the session.
      }
    }
    reset();
  };

  // Going back while in the room asks first, like the back button does.
  // Locking never waits for an answer: the room is left at once.
  const allowLeaving = usePreventRemove(joined, ({ repeat }) => {
    pendingExit.current = repeat;
    if (LockService.isUnlocked()) setLeaveConfirmationOpen(true);
    else void leaveRoom();
  });
  useEffect(() => {
    if (joined || !pendingExit.current) return;
    const exit = pendingExit.current;
    pendingExit.current = null;
    // The check may not have switched off yet, so switch it off before going.
    allowLeaving();
    exit();
  }, [joined, allowLeaving]);
  const stay = () => {
    pendingExit.current = null;
    setLeaveConfirmationOpen(false);
  };

  const closeRoom = async () => {
    setClosing(true);
    try {
      await CommunityApi.deleteMine({ type: 'space', id: roomId });
      // Go back once the room is left, so leaving is not asked about again.
      pendingExit.current = () => { if (router.canGoBack()) router.back(); };
      await leaveRoom();
    } catch (closeError) {
      Dialog.alert('Could not close the space', closeError instanceof CommunityError ? closeError.message : 'Please try again.');
    } finally {
      setClosing(false);
    }
  };

  const openMenu = (id: string, handle: string, details?: string) =>
    setMenuTarget({ type: 'participant', id, handle, mine: false, details });

  const onMenuDone = (target: MenuTarget, action: 'reported' | 'blocked' | 'deleted') => {
    // A host keeps seeing people they reported, so they can still remove them.
    if (action === 'blocked' || !isHost) setHidden((current) => [...current, target.id]);
    if (action === 'blocked' && isHost) CommunityApi.moderateParticipant(roomId, target.id, 'kick').catch(() => {});
  };

  const toggleMicrophone = async () => {
    if (!meeting) return;
    setError('');
    try {
      if (micEnabled) {
        await meeting.self.disableAudio();
        setMicEnabled(false);
      } else {
        await meeting.self.enableAudio();
        // Turning down the permission does not throw, so check what we really got.
        const { audio } = meeting.self.mediaPermissions;
        const allowed = audio !== 'DENIED' && audio !== 'SYSTEM_DENIED' && (Platform.OS !== 'android'
          || await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO));
        if (allowed && meeting.self.audioEnabled) {
          setMicEnabled(true);
          return;
        }
        await meeting.self.disableAudio().catch(() => {});
        setMicEnabled(false);
        Dialog.alert('Your microphone is off', 'You can still listen and chat. To speak, allow the microphone for this app in your phone’s settings.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open settings', onPress: () => { void Linking.openSettings(); } },
        ]);
      }
    } catch (audioError) {
      setError(audioError instanceof Error ? audioError.message : 'Microphone access could not be changed. Check app permissions.');
    }
  };

  const sendMessage = useCallback(async () => {
    const message = draft.trim();
    if (!message || !meeting || sending) return;
    const verdict = moderate(message);
    if (!verdict.ok) {
      Dialog.alert(verdict.reason === 'crisis' ? 'You’re not alone' : 'Not sent', verdict.message, verdict.reason === 'crisis' ? [
        { text: 'Not now', style: 'cancel' },
        { text: 'Get help', onPress: () => router.push('/support') },
      ] : undefined);
      return;
    }
    setSending(true);
    setError('');
    try {
      await meeting.chat.sendTextMessage(message);
      setDraft('');
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Your message could not be sent. Try again.');
    } finally {
      setSending(false);
    }
  }, [draft, meeting, sending]);

  const isMine = (message: Message) =>
    own.includes(message.userId) || Boolean(meeting?.self.userId && message.userId === meeting.self.userId);
  const returning = own.length > 0;
  // Chat does not pass through our server, so the same filter also runs on arrival.
  const visibleMessages = messages
    .filter((message) => message.type === 'text')
    .filter((message) => isMine(message) || (!hidden.includes(message.userId) && moderate(message.message).ok));
  const visibleGuests = guests.filter(({ id }) => !hidden.includes(id));

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel={joined ? 'Leave room options' : 'Go back'} onPress={() => joined ? setLeaveConfirmationOpen(true) : router.back()} style={[styles.backButton, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <ArrowLeft size={19} color={theme.textPrimary} />
        </Pressable>
        <Text numberOfLines={1} style={[styles.navTitle, { color: theme.textPrimary }]}>{title}</Text>
        {joined ? (
          <Pressable accessibilityRole="button" onPress={() => setLeaveConfirmationOpen(true)} style={[styles.leaveButton, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
            <LogOut size={15} color={theme.textSecondary} />
            <Text style={[styles.leaveButtonText, { color: theme.textSecondary }]}>Leave</Text>
          </Pressable>
        ) : <View style={styles.topSpacer} />}
      </View>

      {joined ? (
        <KeyboardAvoidingView style={styles.roomBody} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.liveBar, { backgroundColor: theme.bgSurface }]}>
            <View style={styles.liveInfo}>
              <View style={styles.liveDot} />
              <View style={styles.liveCopy}>
                <Text style={[styles.liveTitle, { color: theme.textPrimary }]}>You’re in this space</Text>
                <Text style={[styles.liveSubtitle, { color: theme.textMuted }]}>{micEnabled ? 'Your microphone is on' : 'Your microphone is off'}</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={micEnabled ? 'Turn microphone off' : 'Turn microphone on'} onPress={toggleMicrophone} style={[styles.micButton, { backgroundColor: micEnabled ? Palette.primaryPurple : theme.bgSurfaceRaised }]}>
              {micEnabled ? <Mic size={20} color="#FFFFFF" /> : <MicOff size={20} color={theme.textPrimary} />}
            </Pressable>
          </View>

          <View style={[styles.participantPanel, { backgroundColor: theme.bgSurface }]}>
            <View style={styles.participantHeading}>
              <Users size={16} color={Palette.primaryPurple} />
              <Text style={[styles.participantTitle, { color: theme.textPrimary }]}>
                {visibleGuests.length ? `${visibleGuests.length + 1} people here` : 'You’re here'}
              </Text>
            </View>
            {visibleGuests.length ? (
              <View style={styles.participantList}>
                {visibleGuests.map((guest) => (
                  <Pressable
                    key={guest.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Options for ${guest.name}`}
                    hitSlop={6}
                    onPress={() => openMenu(guest.id, guest.name)}
                    style={[styles.participantChip, { backgroundColor: theme.bgCanvas }]}
                  >
                    <View style={styles.participantDot} />
                    <Text style={[styles.participantName, { color: theme.textSecondary }]}>{guest.name}</Text>
                    <MoreHorizontal size={14} color={theme.textMuted} />
                  </Pressable>
                ))}
              </View>
            ) : (
              <Text style={[styles.participantNames, { color: theme.textMuted }]}>Waiting for others to join this space.</Text>
            )}
          </View>

          <View style={styles.chatHeading}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Room chat</Text>
            <Text style={[styles.expiry, { color: theme.textMuted }]}>Closes within 24 hours</Text>
          </View>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.messagesContent}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          >
            {visibleMessages.length === 0 ? (
              <View style={styles.emptyChat}>
                <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>No messages yet</Text>
                <Text style={[styles.emptyBody, { color: theme.textMuted }]}>Start the conversation, or stay quiet and listen.</Text>
              </View>
            ) : visibleMessages.map((message) => {
              const ownMessage = isMine(message);
              return (
                <View key={message.id} style={[styles.messageRow, ownMessage ? styles.ownMessageRow : styles.otherMessageRow]}>
                  <View style={[
                    styles.messageCard,
                    ownMessage ? styles.ownMessageCard : styles.otherMessageCard,
                    { backgroundColor: ownMessage ? Palette.primaryPurple : theme.bgSurface },
                  ]}>
                    {!ownMessage && (
                      <View style={styles.messageHeader}>
                        <Text style={[styles.messageAuthor, { color: Palette.primaryPurple }]}>{message.displayName || 'Community guest'}</Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Options for message by ${message.displayName || 'Community guest'}`}
                          hitSlop={14}
                          onPress={() => openMenu(message.userId, message.displayName || 'this person', message.message)}
                        >
                          <MoreHorizontal size={15} color={theme.textMuted} />
                        </Pressable>
                      </View>
                    )}
                    <Text style={[styles.messageText, { color: ownMessage ? '#FFFFFF' : theme.textPrimary }]}>{message.message}</Text>
                    <Text style={[styles.messageTime, { color: ownMessage ? '#FFFFFFB8' : theme.textMuted }]}>
                      {new Date(message.timeMs ?? message.time.getTime()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>
          {!!error && <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>}
          <View style={[styles.composer, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
            <TextInput
              accessibilityLabel="Write a room message"
              value={draft}
              onChangeText={setDraft}
              placeholder="Write a message…"
              placeholderTextColor={theme.textMuted}
              maxLength={500}
              multiline
              style={[styles.messageInput, { color: theme.textPrimary }]}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Send message" disabled={!draft.trim() || sending} onPress={sendMessage} style={[styles.sendButton, { opacity: !draft.trim() || sending ? 0.45 : 1 }]}>
              {sending ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Send size={18} color="#FFFFFF" />}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.content}>
          <View style={[styles.iconCircle, { backgroundColor: Palette.primaryPurple + '20' }]}><Headphones size={25} color={Palette.primaryPurple} /></View>
          <Text style={[styles.title, { color: theme.textPrimary }]}>{loadingRoom ? 'Opening space…' : title}</Text>
          <Text style={[styles.description, { color: theme.textSecondary }]}>{description || 'A shared place to talk, listen, and support each other.'}</Text>
          <View style={[styles.info, { backgroundColor: theme.bgSurface }]}>
            <View style={styles.infoHeading}><Users size={17} color={Palette.primaryPurple} /><Text style={[styles.infoTitle, { color: theme.textPrimary }]}>Audio and chat</Text></View>
            <Text style={[styles.infoBody, { color: theme.textSecondary }]}>
              {returning
                ? 'You’ve been in this space. Go back in to pick up the conversation. Your microphone stays off until you choose to speak.'
                : 'Join to read or send messages. Your microphone stays off until you choose to speak.'}
            </Text>
          </View>
          {!!error && <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>}
          <Pressable accessibilityRole="button" disabled={loadingRoom || joining || Boolean(error && !roomId)} onPress={joinRoom} style={[styles.joinButton, { opacity: loadingRoom || joining ? 0.65 : 1 }]}>
            {joining ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.joinButtonText}>{returning ? 'Return to this space' : 'Join this space'}</Text>}
          </Pressable>
          <Text style={[styles.privacyNote, { color: theme.textMuted }]}>This space closes within 24 hours, and messages are deleted within 7 days.</Text>
        </View>
      )}

      <Modal visible={leaveConfirmationOpen} transparent animationType="fade" onRequestClose={stay}>
        <View style={styles.confirmBackdrop}>
          <View style={[styles.confirmDialog, { backgroundColor: theme.bgSurface }]}>
            <View style={styles.confirmTitleRow}>
              <Text style={[styles.confirmTitle, { color: theme.textPrimary }]}>Leave this space?</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Cancel leaving" onPress={stay} style={styles.confirmClose}>
                <X size={19} color={theme.textMuted} />
              </Pressable>
            </View>
            <Text style={[styles.confirmBody, { color: theme.textSecondary }]}>You’ll leave the audio room. You can come back until the space closes, and your messages will still be here.</Text>
            <Pressable accessibilityRole="button" onPress={() => void leaveRoom()} style={styles.confirmLeaveButton}>
              <Text style={styles.confirmLeaveLabel}>Leave room</Text>
            </Pressable>
            {isHost && (
              <Pressable accessibilityRole="button" disabled={closing} onPress={() => void closeRoom()} style={styles.confirmCancelButton}>
                <Text style={[styles.confirmCancelLabel, styles.danger]}>{closing ? 'Closing…' : 'Close space for everyone'}</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" onPress={stay} style={styles.confirmCancelButton}>
              <Text style={[styles.confirmCancelLabel, { color: theme.textSecondary }]}>Stay in room</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <CommunityMenu
        target={menuTarget}
        onClose={() => setMenuTarget(null)}
        onDone={onMenuDone}
        extra={isHost && menuTarget ? [
          { label: 'Mute', task: () => CommunityApi.moderateParticipant(roomId, menuTarget.id, 'mute') },
          { label: 'Remove from space', task: () => CommunityApi.moderateParticipant(roomId, menuTarget.id, 'kick') },
        ] : undefined}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  roomBody: { flex: 1, paddingHorizontal: 16, paddingBottom: 8 },
  topBar: { minHeight: 58, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { width: 42, height: 42, borderWidth: StyleSheet.hairlineWidth, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  navTitle: { flex: 1, fontSize: 17, fontWeight: '700' },
  topSpacer: { width: 42 },
  leaveButton: { height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, paddingHorizontal: 11 },
  leaveButtonText: { fontSize: 13, fontWeight: '700' },
  liveBar: { minHeight: 70, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  liveInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#22C55E' },
  liveCopy: { gap: 3 },
  liveTitle: { fontSize: 14, fontWeight: '700' },
  liveSubtitle: { fontSize: 12 },
  micButton: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  participantPanel: { marginTop: 10, borderRadius: 14, padding: 12, gap: 8 },
  participantHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  participantTitle: { fontSize: 13, fontWeight: '700' },
  participantNames: { fontSize: 12, lineHeight: 17 },
  participantList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  participantChip: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, paddingHorizontal: 9 },
  participantDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#22C55E' },
  participantName: { fontSize: 11, fontWeight: '600' },
  chatHeading: { paddingTop: 20, paddingBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  expiry: { fontSize: 11 },
  messagesContent: { flexGrow: 1, gap: 10, paddingBottom: 14 },
  emptyChat: { flex: 1, minHeight: 180, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 7 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyBody: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  messageRow: { width: '100%', flexDirection: 'row' },
  ownMessageRow: { justifyContent: 'flex-end' },
  otherMessageRow: { justifyContent: 'flex-start' },
  messageCard: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 15, gap: 4, maxWidth: '84%', minWidth: 70 },
  ownMessageCard: { borderBottomRightRadius: 5 },
  otherMessageCard: { borderBottomLeftRadius: 5 },
  messageHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  messageAuthor: { fontSize: 11, fontWeight: '700' },
  messageText: { fontSize: 14, lineHeight: 20 },
  messageTime: { fontSize: 10, alignSelf: 'flex-end' },
  composer: { minHeight: 52, maxHeight: 130, flexDirection: 'row', alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, paddingLeft: 14, paddingRight: 6, gap: 8 },
  messageInput: { flex: 1, maxHeight: 112, paddingVertical: 10, fontSize: 14 },
  sendButton: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.primaryPurple },
  content: { flex: 1, paddingHorizontal: 24, justifyContent: 'center', alignItems: 'center', gap: 16 },
  iconCircle: { width: 62, height: 62, alignItems: 'center', justifyContent: 'center', borderRadius: 31 },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center' },
  description: { fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 340 },
  info: { width: '100%', padding: 16, borderRadius: 14, gap: 8, marginTop: 6 },
  infoHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoTitle: { fontSize: 14, fontWeight: '700' },
  infoBody: { fontSize: 13, lineHeight: 19 },
  errorText: { color: Palette.accentDanger, fontSize: 13, textAlign: 'center', paddingHorizontal: 8 },
  joinButton: { width: '100%', height: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: Palette.primaryPurple, marginTop: 4 },
  joinButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  privacyNote: { maxWidth: 330, fontSize: 11.5, lineHeight: 17, textAlign: 'center' },
  confirmBackdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 26, backgroundColor: 'rgba(0, 0, 0, 0.58)' },
  confirmDialog: { padding: 20, borderRadius: 18, gap: 13 },
  confirmTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  confirmTitle: { flex: 1, fontSize: 19, fontWeight: '700' },
  confirmClose: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17 },
  confirmBody: { fontSize: 14, lineHeight: 21 },
  confirmLeaveButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: Palette.primaryPurple },
  confirmLeaveLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  confirmCancelButton: { minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  danger: { color: Palette.accentDanger },
  confirmCancelLabel: { fontSize: 14, fontWeight: '600' },
});
