import { AccessibilityInfo } from 'react-native';

/** Like a button in React Native's Alert, which this replaces. */
export interface DialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface DialogRequest {
  id: number;
  title: string;
  message?: string;
  buttons: DialogButton[];
  /** Whether tapping outside or the back button closes it, as if Cancel was chosen. */
  cancelable: boolean;
}

type Listener = (dialog: DialogRequest | null) => void;

let next = 1;
const queue: DialogRequest[] = [];
const listeners = new Set<Listener>();

function publish() {
  for (const listener of listeners) listener(queue[0] ?? null);
}

/** Shows Rewire's own dialog. Takes the same arguments as Alert.alert. */
function alert(title: string, message?: string, buttons?: DialogButton[], options?: { cancelable?: boolean }) {
  const list = buttons?.length ? buttons : [{ text: 'OK' }];
  queue.push({
    id: next++,
    title,
    message,
    buttons: list,
    cancelable: options?.cancelable ?? list.some((button) => button.style === 'cancel'),
  });
  if (queue.length === 1) {
    publish();
    AccessibilityInfo.announceForAccessibility(message ? `${title}. ${message}` : title);
  }
}

/** Resolves true for the confirm button and false otherwise. */
function confirm(title: string, message: string, confirmText: string, options?: { destructive?: boolean; cancelText?: string }) {
  return new Promise<boolean>((resolve) => {
    alert(title, message, [
      { text: options?.cancelText ?? 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmText, style: options?.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}

/** Called by DialogHost once a dialog is answered. */
function close(id: number, button?: DialogButton) {
  if (queue[0]?.id !== id) return;
  const dialog = queue.shift()!;
  publish();
  const chosen = button ?? dialog.buttons.find((item) => item.style === 'cancel');
  chosen?.onPress?.();
  const shown = queue[0];
  if (shown) AccessibilityInfo.announceForAccessibility(shown.message ? `${shown.title}. ${shown.message}` : shown.title);
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  listener(queue[0] ?? null);
  return () => { listeners.delete(listener); };
}

export const Dialog = { alert, confirm, close, subscribe };
