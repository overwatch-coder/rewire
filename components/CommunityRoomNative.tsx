import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Headphones, Mic, MicOff, Send, Users } from 'lucide-react-native';
import type { Message } from '@cloudflare/realtimekit';
import { useRealtimeKitClient } from '@cloudflare/realtimekit-react-native';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { CommunityApi } from '@/services/communityApi';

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
  const [error, setError] = useState('');
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  const sortMessages = (items: Message[]) => items.sort((a, b) =>
    (a.timeMs ?? a.time.getTime()) - (b.timeMs ?? b.time.getTime())
  ).slice(-100);

  useEffect(() => {
    let current = true;
    CommunityApi.getSpace(roomId)
      .then((space) => {
        if (!current) return;
        setTitle(space.title);
        setDescription(space.description);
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

  const joinRoom = async () => {
    if (joining || !roomId) return;
    setJoining(true);
    setError('');
    try {
      const token = await CommunityApi.joinSpace(roomId);
      const client = await initMeeting({ authToken: token, defaults: { audio: false, video: false } });
      if (!client) throw new Error('The live room could not be started on this device.');
      await client.join();
      setMicEnabled(client.self.audioEnabled);
      setJoined(true);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : 'Could not join this space. Try again.');
      if (meeting) void meeting.leave();
    } finally {
      setJoining(false);
    }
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
        setMicEnabled(true);
      }
    } catch (audioError) {
      setError(audioError instanceof Error ? audioError.message : 'Microphone access could not be changed. Check app permissions.');
    }
  };

  const sendMessage = useCallback(async () => {
    const message = draft.trim();
    if (!message || !meeting || sending) return;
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

  const visibleMessages = messages.filter((message) => message.type === 'text');

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={[styles.backButton, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
          <ArrowLeft size={19} color={theme.textPrimary} />
        </Pressable>
        <Text numberOfLines={1} style={[styles.navTitle, { color: theme.textPrimary }]}>{title}</Text>
        <View style={styles.topSpacer} />
      </View>

      {joined ? (
        <KeyboardAvoidingView style={styles.roomBody} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
          <View style={[styles.liveBar, { backgroundColor: theme.bgSurface }]}>
            <View style={styles.liveInfo}>
              <View style={styles.liveDot} />
              <View style={styles.liveCopy}>
                <Text style={[styles.liveTitle, { color: theme.textPrimary }]}>You’re in this space</Text>
                <Text style={[styles.liveSubtitle, { color: theme.textMuted }]}>{micEnabled ? 'Your microphone is on' : 'Audio is off until you turn it on'}</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={micEnabled ? 'Turn microphone off' : 'Turn microphone on'} onPress={toggleMicrophone} style={[styles.micButton, micEnabled ? styles.micActive : styles.micMuted]}>
              {micEnabled ? <Mic size={20} color="#FFFFFF" /> : <MicOff size={20} color={theme.textPrimary} />}
            </Pressable>
          </View>

          <View style={styles.chatHeading}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Room chat</Text>
            <Text style={[styles.expiry, { color: theme.textMuted }]}>Clears after 7 days</Text>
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
            ) : visibleMessages.map((message) => (
              <View key={message.id} style={[styles.messageCard, { backgroundColor: theme.bgSurface }]}>
                <Text style={[styles.messageAuthor, { color: Palette.primaryPurple }]}>{message.displayName || 'Community member'}</Text>
                <Text style={[styles.messageText, { color: theme.textPrimary }]}>{message.message}</Text>
              </View>
            ))}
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
            <Text style={[styles.infoBody, { color: theme.textSecondary }]}>Join to read or send messages. Your microphone stays off until you choose to speak.</Text>
          </View>
          {!!error && <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>}
          <Pressable accessibilityRole="button" disabled={loadingRoom || joining || Boolean(error && !roomId)} onPress={joinRoom} style={[styles.joinButton, { opacity: loadingRoom || joining ? 0.65 : 1 }]}>
            {joining ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.joinButtonText}>Join this space</Text>}
          </Pressable>
          <Text style={[styles.privacyNote, { color: theme.textMuted }]}>Room messages are removed after 7 days.</Text>
        </View>
      )}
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
  liveBar: { minHeight: 70, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  liveInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#22C55E' },
  liveCopy: { gap: 3 },
  liveTitle: { fontSize: 14, fontWeight: '700' },
  liveSubtitle: { fontSize: 12 },
  micButton: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  micActive: { backgroundColor: Palette.primaryPurple },
  micMuted: { backgroundColor: '#FFFFFF12' },
  chatHeading: { paddingTop: 20, paddingBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  expiry: { fontSize: 11 },
  messagesContent: { flexGrow: 1, gap: 10, paddingBottom: 14 },
  emptyChat: { flex: 1, minHeight: 180, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 7 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyBody: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  messageCard: { padding: 12, borderRadius: 14, gap: 5, alignSelf: 'flex-start', maxWidth: '94%' },
  messageAuthor: { fontSize: 11, fontWeight: '700' },
  messageText: { fontSize: 14, lineHeight: 20 },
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
});
