import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  AccessibilityInfo,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowUp, Flag, LifeBuoy, ShieldCheck, Trash2 } from '@/components/icons';
import Animated, {
  FadeInUp,
  LinearTransition,
} from 'react-native-reanimated';
import { useFocusEffect, useRouter } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { useModel } from '@/components/GuideDownload';
import { GuideSetUp } from '@/components/GuideSetUp';
import { TopNav } from '@/components/TopNav';
import { crisisKind } from '@/services/crisis';
import { guideReply } from '@/services/guide';
import { currentEngine, needsSetUp, warmUpModel } from '@/services/guide/engine';
import { reportReply } from '@/services/guide/report';
import { VaultService, JournalMessage, VaultState } from '@/services/vault';
import { Dialog } from '@/services/dialog';

const PROMPTS = [
  {
    label: 'Urge in bed',
    user: 'Having a strong urge while lying in bed.',
  },
  {
    label: 'Online trigger',
    user: 'Saw something triggering while scrolling.',
  },
  {
    label: 'Work stress',
    user: 'Exhausted after work and looking for an escape.',
  },
  {
    label: 'Restless & bored',
    user: 'Home alone and feeling restless.',
  },
];

const formatNow = () => {
  const d = new Date();
  const h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hr12 = h % 12 || 12;
  return `${hr12}:${m < 10 ? `0${m}` : m} ${ampm}`;
};

const makeUserMessage = (text: string): JournalMessage => ({
  id: `u-${Date.now()}`,
  role: 'user',
  text,
  timestamp: formatNow(),
});

export default function ReflectGuideScreen() {
  const router = useRouter();
  const { theme } = useResolveTheme();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [input, setInput] = useState('');
  /** Shown immediately on send while encrypted storage finishes writing. */
  const [pendingUser, setPendingUser] = useState<JournalMessage | null>(null);
  /** Null when the guide is quiet, otherwise what it has written so far. */
  const [draft, setDraft] = useState<string | null>(null);
  const sendingRef = useRef(false);
  const [reported, setReported] = useState<string[]>([]);

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => {
      setVaultState(s);
    });
    return unsub;
  }, []);
  useModel();

  const savedMessages: JournalMessage[] = vaultState?.journalMessages ?? [];
  const messages: JournalMessage[] = pendingUser && !savedMessages.some((m) => m.id === pendingUser.id)
    ? [...savedMessages, pendingUser]
    : savedMessages;
  const lastEntry = messages.findLast((message) => message.role === 'user');
  const lastSafety = messages.at(-1)?.source === 'safety' ? messages.at(-1) : undefined;
  const helpKind = lastSafety?.help ?? (lastEntry ? crisisKind(lastEntry.text) : null);
  const showSupport = Boolean(lastSafety || helpKind);
  const openHelp = (kind = helpKind ?? 'general') => router.push({ pathname: '/support', params: { kind } });
  const usesAi = Boolean(vaultState?.aiGuide && currentEngine());
  const locked = needsSetUp();

  useFocusEffect(useCallback(() => {
    if (usesAi && !locked) warmUpModel();
  }, [usesAi, locked]));

  const sendExchange = async (userText: string) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    let active = true;
    const onDraft = (text: string) => {
      if (active) setDraft(text);
    };
    const userMessage = makeUserMessage(userText);
    setPendingUser(userMessage);
    setDraft('');
    try {
      const current = vaultState ?? await VaultService.loadState();
      const nextState: VaultState = {
        ...current,
        journalMessages: [...current.journalMessages, userMessage],
      };
      // Save and think in parallel so the bubble appears immediately and the AI does not wait on storage.
      const saveUser = VaultService.saveState((state) => ({
        journalMessages: [...state.journalMessages, userMessage],
      }));
      // Instant replies feel like nobody read the message.
      const [[reply]] = await Promise.all([
        Promise.all([
          guideReply(userText, nextState, onDraft),
          new Promise((resolve) => setTimeout(resolve, 400)),
        ]),
        saveUser,
      ]);
      setPendingUser(null);
      setDraft(reply.text);
      await VaultService.saveState((state) => ({
        journalMessages: [...state.journalMessages, {
          id: `g-${Date.now()}`,
          role: 'guide',
          ...reply,
          timestamp: formatNow(),
        }],
      }));
      AccessibilityInfo.announceForAccessibility(reply.text);
      // Show the ways to reach a person straight away. Nothing is called.
      if (reply.help) openHelp(reply.help);
    } finally {
      active = false;
      sendingRef.current = false;
      setPendingUser(null);
      setDraft(null);
    }
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || sendingRef.current) return;
    void VaultService.triggerLightHaptic();
    setInput('');
    try {
      await sendExchange(trimmed);
    } catch {
      setInput(trimmed);
      Dialog.alert('Not saved', 'Your reflection could not be saved on this device. Please try again.');
    }
  };

  const confirmClear = () => {
    Dialog.alert('Delete all reflections?', 'This permanently removes every reflection on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void handleClearVaultNotes() },
    ]);
  };

  const handleClearVaultNotes = async () => {
    void VaultService.triggerMediumHaptic();
    await VaultService.saveState({
      journalMessages: [
        {
          id: `m-${Date.now()}`,
          role: 'guide',
          text: 'All cleared. Write whenever you need to.',
          timestamp: formatNow(),
        },
      ],
    });
  };

  const confirmReport = (message: JournalMessage) => {
    const send = async (reason: string) => {
      try {
        await reportReply(message.text, reason);
        setReported((ids) => [...ids, message.id]);
        Dialog.alert('Thank you', 'We’ll use it to make the guide better.');
      } catch {
        Dialog.alert('Not sent', 'Check your connection and try again.');
      }
    };
    Dialog.alert('Report this reply?', 'This sends us the guide’s words, and nothing else. We can’t see who sent it or what you wrote.', [
      { text: 'Harmful or offensive', onPress: () => void send('Harmful or offensive') },
      { text: 'Wrong or unhelpful', onPress: () => void send('Wrong or unhelpful') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
    >
      <TopNav
        leftType="brand"
        title="Reflect"
        rightType="lock"
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Zero-Cloud Hardware Encryption Assurance Banner */}
        <View
          style={[
            styles.privacyBanner,
            {
              backgroundColor: theme.bgSurface,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          <View style={styles.privacyBannerLeft}>
            <ShieldCheck
              size={15}
              color={Palette.primaryPurple}
              strokeWidth={2.2}
            />
            <Text
              style={[styles.privacyBannerText, { color: theme.textSecondary }]}
            >
              {usesAi
                ? 'An AI on your phone, not a therapist. Nothing you write leaves this phone.'
                : 'Nothing you write leaves this phone.'}
            </Text>
          </View>

          <Pressable
            onPress={confirmClear}
            hitSlop={8}
            accessibilityLabel="Clear local reflection history"
          >
            <Trash2 size={14} color={theme.textMuted} strokeWidth={2} />
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={[styles.chatContent, locked && !lastEntry && styles.setUp]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Anything already written can still be read. */}
          {(!locked || lastEntry) && messages.map((m, idx) => {
            const isUser = m.role === 'user';
            return (
              <Animated.View
                key={m.id}
                entering={FadeInUp.delay(idx < 3 ? idx * 50 : 0).duration(220)}
                layout={LinearTransition.springify().damping(18).stiffness(200)}
                style={[
                  styles.bubble,
                  isUser
                    ? [
                        styles.userBubble,
                        { backgroundColor: Palette.primaryPurple },
                      ]
                    : [
                        styles.assistantBubble,
                        {
                          backgroundColor: theme.bgSurface,
                          borderColor: theme.borderSubtle,
                        },
                      ],
                ]}
              >
                <Text
                  style={[
                    styles.bubbleText,
                    {
                      color: isUser ? '#FFFFFF' : theme.textPrimary,
                    },
                  ]}
                >
                  {m.text}
                </Text>
                <View style={styles.bubbleFooter}>
                  <Text
                    style={[
                      styles.timestampText,
                      {
                        color: isUser
                          ? 'rgba(255, 255, 255, 0.72)'
                          : theme.textMuted,
                      },
                    ]}
                  >
                    {m.source === 'ai' ? `AI · ${m.timestamp}` : m.timestamp}
                  </Text>
                  {m.source === 'ai' && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={reported.includes(m.id) ? 'Reported' : 'Report this reply'}
                      disabled={reported.includes(m.id)}
                      hitSlop={14}
                      onPress={() => confirmReport(m)}
                      style={styles.reportBtn}
                    >
                      <Flag size={11} color={theme.textMuted} strokeWidth={2.2} />
                      <Text style={[styles.timestampText, { color: theme.textMuted }]}>
                        {reported.includes(m.id) ? 'Reported' : 'Report'}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </Animated.View>
            );
          })}
          {draft !== null && (
            <View
              accessibilityLabel={draft || 'The guide is writing'}
              style={[
                styles.bubble,
                styles.assistantBubble,
                { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
              ]}
            >
              <Text style={[styles.bubbleText, { color: draft ? theme.textPrimary : theme.textMuted }]}>
                {draft || 'Writing…'}
              </Text>
            </View>
          )}
          {locked && <GuideSetUp />}
        </ScrollView>

        {!locked && <View
          style={[
            styles.composerArea,
            {
              backgroundColor: theme.bgCanvas,
              borderTopColor: theme.borderSubtle,
            },
          ]}
        >
          {showSupport && (
            <Pressable
              accessibilityRole="button"
              onPress={() => openHelp()}
              style={styles.supportBtn}
            >
              <LifeBuoy size={17} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={styles.supportText}>Get help</Text>
            </Pressable>
          )}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promptsRow}
          >
            {!showSupport && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Get help from a person"
                onPress={() => openHelp('general')}
                style={[styles.promptChip, styles.helpChip, { backgroundColor: Palette.accentDangerSoft, borderColor: Palette.accentDangerBorder }]}
              >
                <LifeBuoy size={14} color={theme.dangerText} strokeWidth={2.3} />
                <Text style={[styles.promptChipText, { color: theme.dangerText }]}>Get help</Text>
              </Pressable>
            )}
            {PROMPTS.map((p) => (
              <Pressable
                key={p.label}
                accessibilityRole="button"
                disabled={draft !== null}
                onPress={() => {
                  VaultService.triggerLightHaptic();
                  sendExchange(p.user).catch(() => {});
                }}
                style={[
                  styles.promptChip,
                  {
                    backgroundColor: theme.bgSurface,
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[styles.promptChipText, { color: theme.textSecondary }]}
                >
                  {p.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.inputRow}>
            <TextInput
              value={input}
              maxLength={500}
              multiline
              submitBehavior="submit"
              onChangeText={setInput}
              placeholder="What’s on your mind?"
              placeholderTextColor={theme.textMuted}
              onSubmitEditing={handleSend}
              returnKeyType="send"
              enterKeyHint="send"
              style={[
                styles.input,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                },
              ]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send"
              disabled={draft !== null}
              onPress={handleSend}
              style={[
                styles.sendBtn,
                { backgroundColor: Palette.primaryPurple, opacity: draft === null ? 1 : 0.5 },
              ]}
            >
              <ArrowUp size={16} color="#FFFFFF" strokeWidth={2.4} />
            </Pressable>
          </View>
        </View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  supportBtn: {
    minHeight: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Palette.accentDanger,
  },
  supportText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  safeArea: {
    flex: 1,
  },
  privacyBanner: {
    marginHorizontal: 20,
    marginTop: 4,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  privacyBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  privacyBannerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  chatContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 18,
    gap: 12,
  },
  setUp: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  bubble: {
    maxWidth: '85%',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderRadius: 16,
    gap: 5,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    borderWidth: 1,
  },
  userBubble: {
    alignSelf: 'flex-end',
  },
  bubbleText: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  timestampText: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  bubbleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  reportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  composerArea: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    gap: 10,
  },
  promptsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  promptChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  helpChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  promptChipText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
