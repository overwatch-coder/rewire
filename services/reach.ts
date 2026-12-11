import { Linking, Platform } from 'react-native';
import { Dialog } from './dialog';
import { dialable } from './help';

/** Opens the phone app with the number ready. The person still taps to call. */
export async function call(number: string) {
  try {
    await Linking.openURL(`tel:${dialable(number)}`);
  } catch {
    Dialog.alert('Call from your phone app', `This phone could not open the number. Dial ${number} yourself.`);
  }
}

/** Opens the messages app with the text written. The person still taps to send. */
export async function text(number: string, body = '') {
  const separator = Platform.OS === 'ios' ? '&' : '?';
  try {
    await Linking.openURL(`sms:${dialable(number)}${body ? `${separator}body=${encodeURIComponent(body)}` : ''}`);
  } catch {
    Dialog.alert('Text from your messages app', `This phone could not open messages. Send a text to ${number} yourself.`);
  }
}
