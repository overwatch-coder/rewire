import { Alert, Platform } from 'react-native';
import { CommunityApi } from './communityApi';
import { resetCommunityIdentity } from './communityIdentity';
import { unloadModel } from './guide/engine';
import { deleteModel } from './guide/model';
import { VaultService } from './vault';

async function resetHomeIcon() {
  if (Platform.OS !== 'ios') return;
  try {
    // iOS announces every icon change, so leave an undisguised icon alone.
    if ((await VaultService.loadState()).decoyIcon === 'Rewire') return;
    const { default: LauncherDisguise } = await import('@/modules/launcher-disguise');
    await LauncherDisguise.setAppIcon('Rewire');
  } catch {
    // Nothing to reset: unreadable state, Expo Go, or a build without icons.
  }
}

async function eraseDevice() {
  await resetHomeIcon();
  await VaultService.eraseAll();
  // Not private, but it should not outlive everything else.
  await unloadModel().then(deleteModel).catch(() => {});
  resetCommunityIdentity();
}

function ask(title: string, message: string, confirm: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirm, style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

/**
 * Asks, then deletes this person's community posts and everything on the
 * device. The anonymous ID is the only proof of who wrote a post, so the server
 * is cleared first. Returns whether the device was erased.
 */
export async function confirmAndEraseEverything(): Promise<boolean> {
  if (!(await ask(
    'Erase everything?',
    'This permanently deletes your streak, reflections, settings and lock from this device, and your community posts. It cannot be undone.',
    'Erase everything'
  ))) return false;

  try {
    await CommunityApi.deleteMyData();
  } catch {
    if (!(await ask(
      'Community posts not deleted',
      'We could not reach the community, so your posts there would stay until they expire after 7 days. Erase this device anyway?',
      'Erase device'
    ))) return false;
  }

  try {
    await eraseDevice();
    return true;
  } catch {
    Alert.alert('Could not erase everything', 'Restart your phone and try again.');
    return false;
  }
}
