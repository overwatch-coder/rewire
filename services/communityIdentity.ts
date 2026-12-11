import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const INSTALLATION_ID_KEY = 'rewire_community_installation_id_v1';
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let identityPromise: Promise<string> | null = null;

/** Stable pseudonymous identity for this app installation, independent of the selected disguise. */
export function getCommunityInstallationId(): Promise<string> {
  if (!identityPromise) {
    identityPromise = (async () => {
      const stored = await SecureStore.getItemAsync(INSTALLATION_ID_KEY);
      if (stored && ID_PATTERN.test(stored)) return stored;

      const generated = Crypto.randomUUID();
      await SecureStore.setItemAsync(INSTALLATION_ID_KEY, generated);
      return generated;
    })().catch((error) => {
      identityPromise = null;
      throw error;
    });
  }
  return identityPromise;
}

/** Forgets the cached identity after its stored copy has been erased. */
export function resetCommunityIdentity(): void {
  identityPromise = null;
}

export async function getCommunityIdentityHeaders(): Promise<Record<string, string>> {
  return { 'X-Rewire-Installation': await getCommunityInstallationId() };
}
