import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Plus, Trash2 } from '@/components/icons';
import { Sheet } from '@/components/Sheet';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { Dialog } from '@/services/dialog';
import type { Contact } from '@/services/help';
import { VaultService } from '@/services/vault';

export const MAX_PEOPLE = 3;

export function usePeople(): Contact[] {
  const [people, setPeople] = useState<Contact[]>([]);
  useEffect(() => VaultService.subscribe((state) => setPeople(state.contacts)), []);
  return people;
}

/** Asks for a name and number, then saves them. */
export function AddPersonSheet({ onClose }: { onClose: () => void }) {
  const { theme } = useResolveTheme();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const digits = phone.replace(/[^\d]/g, '');
    if (!name.trim()) return setProblem('Add their name.');
    if (digits.length < 6 || digits.length > 15 || /[^\d\s()+-]/.test(phone)) return setProblem('Check the number. Use only digits, spaces and +.');
    setSaving(true);
    try {
      await VaultService.saveState((current) => ({
        contacts: [...current.contacts, { id: `${Date.now()}`, name: name.trim(), phone: phone.trim() }].slice(0, MAX_PEOPLE),
      }));
      void VaultService.triggerSuccessHaptic();
      onClose();
    } catch {
      setProblem('That could not be saved on this phone. Try again.');
      setSaving(false);
    }
  };

  const input = [styles.input, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle, color: theme.textPrimary }];
  return (
    <Sheet
      visible
      title="Add someone you trust"
      description="You can call or text them from the help screen in one tap. Rewire never contacts them for you."
      onClose={onClose}
    >
      <TextInput
        value={name}
        onChangeText={(value) => { setName(value); setProblem(''); }}
        placeholder="Their name"
        placeholderTextColor={theme.textMuted}
        accessibilityLabel="Their name"
        autoCapitalize="words"
        maxLength={30}
        returnKeyType="next"
        style={input}
      />
      <TextInput
        value={phone}
        onChangeText={(value) => { setPhone(value); setProblem(''); }}
        placeholder="Their phone number"
        placeholderTextColor={theme.textMuted}
        accessibilityLabel="Their phone number"
        keyboardType="phone-pad"
        autoComplete="off"
        maxLength={22}
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        style={input}
      />
      <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: problem ? theme.dangerText : theme.textSecondary }]}>
        {problem || 'If they live in another country, start with + and their country code. Saved only on this phone.'}
      </Text>
      <Pressable accessibilityRole="button" disabled={saving} onPress={() => void save()} style={[styles.primary, saving && { opacity: 0.6 }]}>
        <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onClose} style={styles.cancel}>
        <Text style={[styles.cancelText, { color: theme.textSecondary }]}>Cancel</Text>
      </Pressable>
    </Sheet>
  );
}

/** The trusted people list in Settings. */
export function TrustedPeople() {
  const { theme } = useResolveTheme();
  const people = usePeople();
  const [adding, setAdding] = useState(false);

  const remove = (person: Contact) =>
    Dialog.alert(`Remove ${person.name}?`, 'They won’t be shown on the help screen any more.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          VaultService.saveState((current) => ({ contacts: current.contacts.filter(({ id }) => id !== person.id) })).catch(() => {});
        },
      },
    ]);

  return (
    <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
      <View style={styles.intro}>
        <Text style={[styles.detail, { color: theme.textSecondary }]}>
          Up to three people you can call or text in one tap from Get help. Kept only on this phone, and never contacted without you.
        </Text>
      </View>
      {people.map((person) => (
        <View key={person.id} style={[styles.row, { borderTopColor: theme.borderSubtle }]}>
          <View style={styles.rowText}>
            <Text style={[styles.name, { color: theme.textPrimary }]}>{person.name}</Text>
            <Text style={[styles.detail, { color: theme.textSecondary }]}>{person.phone}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${person.name}`}
            hitSlop={8}
            onPress={() => remove(person)}
            style={[styles.icon, { backgroundColor: theme.bgSurfaceRaised }]}
          >
            <Trash2 size={16} color={theme.textSecondary} strokeWidth={2.1} />
          </Pressable>
        </View>
      ))}
      {people.length < MAX_PEOPLE && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setAdding(true)}
          style={[styles.row, styles.add, { borderTopColor: theme.borderSubtle }]}
        >
          <Plus size={17} color={Palette.primaryPurple} strokeWidth={2.4} />
          <Text style={[styles.addText, { color: Palette.primaryPurple }]}>Add someone</Text>
        </Pressable>
      )}
      {adding && <AddPersonSheet onClose={() => setAdding(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  intro: { padding: 16, gap: 4 },
  detail: { fontSize: 13, lineHeight: 18 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1 },
  rowText: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: '600' },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  add: { minHeight: 52, gap: 8 },
  addText: { fontSize: 15, fontWeight: '700' },
  input: { minHeight: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 16 },
  hint: { fontSize: 13.5, lineHeight: 19 },
  primary: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.primaryPurple },
  primaryText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  cancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 15, fontWeight: '600' },
});
