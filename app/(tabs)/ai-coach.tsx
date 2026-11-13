import React, { useState, useRef, useEffect } from 'react';
import {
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
import { ArrowUp, ShieldCheck, Trash2 } from 'lucide-react-native';
import Animated, {
  FadeInUp,
  LinearTransition,
} from 'react-native-reanimated';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { VaultService, JournalMessage, VaultState } from '@/services/vault';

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

export default function ReflectGuideScreen() {
  const { theme } = useResolveTheme();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [input, setInput] = useState('');

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => {
      setVaultState(s);
    });
    return unsub;
  }, []);

  const messages: JournalMessage[] = vaultState?.journalMessages ?? [];

  const formatNow = () => {
    const d = new Date();
    const h = d.getHours();
    const m = d.getMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hr12 = h % 12 || 12;
    return `${hr12}:${m < 10 ? `0${m}` : m} ${ampm}`;
  };

  const sendExchange = async (userText: string) => {
    const current = await VaultService.loadState();
    const nowLabel = formatNow();
    const userMsg: JournalMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: userText,
      timestamp: nowLabel,
    };
    const withUser = [...current.journalMessages, userMsg];
    await VaultService.saveState({ journalMessages: withUser });

    setTimeout(async () => {
      const latest = await VaultService.loadState();
      const replyText = VaultService.generateLocalReflectionReply(
        userText,
        latest
      );
      const replyMsg: JournalMessage = {
        id: `g-${Date.now()}`,
        role: 'guide',
        text: replyText,
        timestamp: formatNow(),
      };
      await VaultService.saveState({
        journalMessages: [...latest.journalMessages, replyMsg],
      });
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 60);
    }, 260);
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    await VaultService.triggerLightHaptic();
    setInput('');
    await sendExchange(trimmed);
  };

  const handleClearVaultNotes = async () => {
    await VaultService.triggerMediumHaptic();
    await VaultService.saveState({
      journalMessages: [
        {
          id: `m-${Date.now()}`,
          role: 'guide',
          text: 'On-device reflection history cleared from local keychain. Write freely whenever an urge or thought arises.',
          timestamp: formatNow(),
        },
      ],
    });
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
    >
      <TopNav
        leftType="brand"
        title="Reflect"
        subtitle="On-device guided reflection"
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
              100% offline on-device vault · Never leaves your phone
            </Text>
          </View>

          <Pressable
            onPress={handleClearVaultNotes}
            hitSlop={8}
            accessibilityLabel="Clear local reflection history"
          >
            <Trash2 size={14} color={theme.textMuted} strokeWidth={2} />
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.chatContent}
          showsVerticalScrollIndicator={false}
        >
          {messages.map((m, idx) => {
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
                  {isUser ? `Saved locally · ${m.timestamp}` : `Offline Rule Engine · ${m.timestamp}`}
                </Text>
              </Animated.View>
            );
          })}
        </ScrollView>

        <View
          style={[
            styles.composerArea,
            {
              backgroundColor: theme.bgCanvas,
              borderTopColor: theme.borderSubtle,
            },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promptsRow}
          >
            {PROMPTS.map((p) => (
              <Pressable
                key={p.label}
                onPress={() => {
                  VaultService.triggerLightHaptic();
                  sendExchange(p.user);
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
              maxLength={250}
              onChangeText={setInput}
              placeholder="Log a private reflection (stored on device)..."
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
              onPress={handleSend}
              style={[
                styles.sendBtn,
                { backgroundColor: Palette.primaryPurple },
              ]}
            >
              <ArrowUp size={16} color="#FFFFFF" strokeWidth={2.4} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  promptChipText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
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
