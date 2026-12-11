import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Check, ExternalLink, Globe, MessageCircle, Phone, Plus } from '@/components/icons';
import { Sheet } from '@/components/Sheet';
import { AddPersonSheet } from '@/components/TrustedPeople';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { Dialog } from '@/services/dialog';
import {
  COUNTRIES,
  countryByCode,
  ELSEWHERE,
  HELP_KINDS,
  helpFor,
  phoneCountry,
  TEXT_TO_CONTACT,
  type Action,
  type Contact,
  type Country,
  type HelpKind,
} from '@/services/help';
import { LockService } from '@/services/lock';
import { call, text } from '@/services/reach';
import { VaultService } from '@/services/vault';

const LEADS: Record<HelpKind, { title: string; body: string }> = {
  suicide: {
    title: 'You don’t have to get through this alone',
    body: 'Talking to someone now can help, even if it feels hard. These people are ready to listen.',
  },
  hurt: {
    title: 'Get medical help now',
    body: 'If you have taken something or hurt yourself, call now, even if you feel fine. Some harm only shows later.',
  },
  abuse: {
    title: 'What’s happening to you is not your fault',
    body: 'You deserve to be safe. These people can help you plan what to do next, at your own pace.',
  },
  violence: {
    title: 'Step away first',
    body: 'If you might hurt someone, put distance between you now. Then talk to someone who can help you calm down.',
  },
  child: {
    title: 'You can get help before anyone is harmed',
    body: 'Reaching out is the right step. These services are confidential, and you can stay anonymous.',
  },
  general: {
    title: 'You don’t have to handle this alone',
    body: 'Pick whoever feels easiest to reach. Nothing here calls anyone until you tap.',
  },
};

async function open(url: string, fallback: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Dialog.alert('Could not open that', fallback);
  }
}

function useHelpState() {
  const [state, setState] = useState<{ contacts: Contact[]; helpCountry?: string }>({ contacts: [] });
  const [unlocked, setUnlocked] = useState(() => LockService.isUnlocked());
  useEffect(() => VaultService.subscribe(({ contacts, helpCountry }) => setState({ contacts, helpCountry })), []);
  useEffect(() => LockService.subscribe(() => setUnlocked(LockService.isUnlocked())), []);
  // Names stay hidden from anyone who picks up a locked phone.
  return { ...state, contacts: unlocked ? state.contacts : [], unlocked };
}

/** Always reachable, including while the vault is locked. Calls no one by itself. */
export default function SupportScreen() {
  const router = useRouter();
  const { theme } = useResolveTheme();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind: HelpKind = HELP_KINDS.find((item) => item === params.kind) ?? 'general';
  const { contacts, helpCountry, unlocked } = useHelpState();
  const [picking, setPicking] = useState(false);
  const [adding, setAdding] = useState(false);

  const country: Country = useMemo(
    () => (helpCountry === 'other' ? ELSEWHERE : countryByCode(helpCountry) ?? phoneCountry() ?? ELSEWHERE),
    [helpCountry],
  );
  const actions = helpFor(kind, country, contacts);
  const lead = LEADS[kind];
  const card = { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle };
  const canAddPeople = unlocked && contacts.length === 0 && kind !== 'child';
  const noLines = !country.crisis && !country.abuse;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={[styles.back, card]}
        >
          <ArrowLeft size={18} color={theme.textPrimary} strokeWidth={2} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.headerTitle, { color: theme.textPrimary }]}>Get help</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.lead}>
          <Text style={[styles.leadTitle, { color: theme.textPrimary }]}>{lead.title}</Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>{lead.body}</Text>
        </View>

        {actions.map((action, index) => (
          <ActionCard key={keyOf(action, index)} action={action} first={index === 0} />
        ))}

        {canAddPeople && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setAdding(true)}
            style={[styles.addPerson, { borderColor: theme.borderSubtle }]}
          >
            <View style={[styles.iconBubble, { backgroundColor: theme.bgSurfaceRaised }]}>
              <Plus size={17} color={Palette.primaryPurple} strokeWidth={2.4} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>Add someone you trust</Text>
              <Text style={[styles.rowSub, { color: theme.textSecondary }]}>A friend or family member you can call in one tap.</Text>
            </View>
          </Pressable>
        )}

        {kind === 'abuse' && (
          <Text style={[styles.tip, { color: theme.textSecondary }]}>
            If someone checks your phone, you can delete the call from your call history afterwards.
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Numbers for ${country.name}. Change country`}
          onPress={() => setPicking(true)}
          style={[styles.countryRow, card]}
        >
          <Globe size={17} color={theme.textSecondary} strokeWidth={2} />
          <Text style={[styles.countryText, { color: theme.textSecondary }]} numberOfLines={1}>
            Numbers for <Text style={{ color: theme.textPrimary, fontWeight: '600' }}>{country.name}</Text>
          </Text>
          <Text style={styles.change}>Change</Text>
        </Pressable>

        <View style={[styles.card, card]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            {noLines ? 'Find a helpline near you' : 'More helplines'}
          </Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            Find A Helpline lists free, confidential helplines in most countries. You can call, text or chat.
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => open('https://findahelpline.com', 'Visit findahelpline.com in your browser.')}
            style={[styles.button, noLines ? styles.filled : { backgroundColor: theme.bgSurfaceRaised }]}
          >
            <ExternalLink size={16} color={noLines ? '#FFFFFF' : theme.textPrimary} strokeWidth={2.2} />
            <Text style={[styles.buttonText, { color: noLines ? '#FFFFFF' : theme.textPrimary }]}>Find a helpline</Text>
          </Pressable>
        </View>

        {kind !== 'child' && (
          <View style={[styles.card, card]}>
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Worried about sexual thoughts about children?</Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>
              Stop It Now is confidential, and you can stay anonymous. It helps people before anyone is harmed.
            </Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => open('https://www.stopitnow.org', 'Visit stopitnow.org in your browser.')}
              style={[styles.button, { backgroundColor: theme.bgSurfaceRaised }]}
            >
              <ExternalLink size={16} color={theme.textPrimary} strokeWidth={2.2} />
              <Text style={[styles.buttonText, { color: theme.textPrimary }]}>Visit Stop It Now</Text>
            </Pressable>
          </View>
        )}

        <Text style={[styles.note, { color: theme.textMuted }]}>
          Rewire never calls or texts anyone by itself. Tapping a button opens your phone app with the number ready.
          Rewire is a self-help tool, not medical care or an emergency service.
        </Text>
      </ScrollView>

      {picking && (
        <CountryPicker
          current={helpCountry === 'other' ? 'other' : country.code}
          onClose={() => setPicking(false)}
        />
      )}
      {adding && <AddPersonSheet onClose={() => setAdding(false)} />}
    </SafeAreaView>
  );
}

const keyOf = (action: Action, index: number) =>
  action.type === 'contact' ? action.contact.id : `${action.type}-${index}`;

function ActionCard({ action, first }: { action: Action; first: boolean }) {
  if (action.type === 'stop-it-now') {
    return (
      <Card first={first} title="Stop It Now" sub="Confidential. You can stay anonymous." reason="Help for people worried about their sexual thoughts about children, before anyone is harmed.">
        <Button label="Visit Stop It Now" icon="link" onPress={() => open('https://www.stopitnow.org', 'Visit stopitnow.org in your browser.')} strong />
      </Card>
    );
  }

  if (action.type === 'contact') {
    const { name, phone } = action.contact;
    return (
      <Card first={first} title={name} sub={phone} reason="Someone you trust.">
        <Button label={`Call ${name}`} short="Call" icon="phone" onPress={() => void call(phone)} strong={first} />
        <Button label={`Text ${name}`} short="Text" icon="text" onPress={() => void text(phone, TEXT_TO_CONTACT)} />
      </Card>
    );
  }

  if (action.type === 'emergency') {
    return (
      <Card first={first} title={action.title} sub={action.number} reason={action.reason} danger>
        <Button label={`Call ${action.number}`} icon="phone" onPress={() => void call(action.number)} danger />
      </Card>
    );
  }

  const { line } = action;
  return (
    <Card first={first} title={action.title} sub={line.hours ? `${line.phone} · ${line.hours}` : line.phone} reason={action.reason}>
      <Button label={`Call ${line.phone}`} short="Call" icon="phone" onPress={() => void call(line.phone)} strong={first} />
      {line.texts && <Button label={`Text ${line.phone}`} short="Text" icon="text" onPress={() => void text(line.phone)} />}
    </Card>
  );
}

function Card({
  first: isFirst,
  title,
  sub,
  reason,
  danger,
  children,
}: {
  first: boolean;
  title: string;
  sub: string;
  reason: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  const { theme } = useResolveTheme();
  const border = danger ? Palette.accentDangerBorder : isFirst ? Palette.primaryPurple : theme.borderSubtle;
  const background = danger ? Palette.accentDangerSoft : theme.bgSurface;
  return (
    <View style={[styles.card, { backgroundColor: background, borderColor: border }, isFirst && styles.firstCard]}>
      <View style={styles.cardHead}>
        <Text style={[isFirst ? styles.firstTitle : styles.cardTitle, { color: theme.textPrimary }]}>{title}</Text>
        <Text style={[styles.number, { color: theme.textSecondary }]}>{sub}</Text>
      </View>
      <Text style={[styles.body, { color: theme.textSecondary }]}>{reason}</Text>
      <View style={styles.buttons}>{children}</View>
    </View>
  );
}

function Button({
  label,
  short,
  icon,
  onPress,
  strong,
  danger,
}: {
  label: string;
  short?: string;
  icon: 'phone' | 'text' | 'link';
  onPress: () => void;
  strong?: boolean;
  danger?: boolean;
}) {
  const { theme } = useResolveTheme();
  const filled = strong || danger;
  const color = filled ? '#FFFFFF' : theme.textPrimary;
  const Icon = icon === 'phone' ? Phone : icon === 'text' ? MessageCircle : ExternalLink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles.flex,
        danger ? styles.dangerButton : strong ? styles.filled : { backgroundColor: theme.bgSurfaceRaised },
        pressed && { opacity: 0.8 },
      ]}
    >
      <Icon size={17} color={color} strokeWidth={2.3} />
      <Text style={[styles.buttonText, { color }]} numberOfLines={1}>{short ?? label}</Text>
    </Pressable>
  );
}

function CountryPicker({ current, onClose }: { current: string; onClose: () => void }) {
  const { theme } = useResolveTheme();
  const choose = (code: string) => {
    VaultService.saveState({ helpCountry: code }).catch(() => {});
    onClose();
  };
  const options = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Sheet
      visible
      title="Where are you?"
      description="Rewire guessed from your phone’s time zone. It never uses your location."
      onClose={onClose}
    >
      <View style={[styles.list, { borderColor: theme.borderSubtle, backgroundColor: theme.bgSurface }]}>
        {[...options.map(({ code, name }) => ({ code, name })), { code: 'other', name: 'Somewhere else' }].map((option, index) => {
          const selected = option.code === current || (option.code === 'other' && current === '');
          return (
            <Pressable
              key={option.code}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => choose(option.code)}
              style={[styles.option, index > 0 && { borderTopWidth: 1, borderTopColor: theme.borderSubtle }]}
            >
              <Text style={[styles.optionText, { color: theme.textPrimary }, selected && { fontWeight: '700' }]}>{option.name}</Text>
              {selected && <Check size={18} color={Palette.primaryPurple} strokeWidth={2.6} />}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22, paddingVertical: 10 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4 },
  content: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 36, gap: 12 },
  lead: { gap: 6, paddingBottom: 6 },
  leadTitle: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5, lineHeight: 30 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 8 },
  firstCard: { borderWidth: 1.5, padding: 18 },
  cardHead: { gap: 2 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  firstTitle: { fontSize: 18, fontWeight: '700' },
  number: { fontSize: 14, fontVariant: ['tabular-nums'] },
  body: { fontSize: 14, lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 4 },
  button: { minHeight: 50, borderRadius: 13, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  filled: { backgroundColor: Palette.primaryPurple },
  dangerButton: { backgroundColor: '#DC2626' },
  buttonText: { fontSize: 15.5, fontWeight: '700' },
  addPerson: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', padding: 14 },
  iconBubble: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 13, lineHeight: 18 },
  tip: { fontSize: 13.5, lineHeight: 19, paddingHorizontal: 4 },
  countryRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14 },
  countryText: { flex: 1, fontSize: 14 },
  change: { color: Palette.primaryPurple, fontSize: 14, fontWeight: '700' },
  list: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  option: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  optionText: { fontSize: 15.5 },
  note: { fontSize: 12.5, lineHeight: 18, marginTop: 4 },
});
