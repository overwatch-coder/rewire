import { useCallback, useEffect, useState } from 'react';
import { LockService } from './lock';
import { VaultService, VaultState } from './vault';

/**
 * - new: onboarding not finished
 * - needs-setup: onboarded, no lock chosen yet
 * - damaged: the vault says it is locked but its credentials are gone or unreadable
 */
export type AppStatus = 'loading' | 'damaged' | 'new' | 'needs-setup' | 'locked' | 'unlocked';

export function resolveStatus(
  vault: Pick<VaultState, 'userState' | 'lockConfigured'> | null,
  lock: { hasPin: boolean; isUnlocked: boolean },
  loadFailed: boolean
): AppStatus {
  if (!vault) return loadFailed ? 'damaged' : 'loading';
  if (vault.userState === 'new') return 'new';
  // The stored PIN is the source of truth for whether a lock exists.
  if (!lock.hasPin) return vault.lockConfigured ? 'damaged' : 'needs-setup';
  return lock.isUnlocked ? 'unlocked' : 'locked';
}

export function useAppStatus(): { status: AppStatus; retry: () => void } {
  const [vault, setVault] = useState<VaultState | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [, setLockRevision] = useState(0);

  const retry = useCallback(() => {
    VaultService.loadState().then(
      (state) => {
        setLoadFailed(false);
        setVault(state);
      },
      () => setLoadFailed(true)
    );
  }, []);

  useEffect(() => VaultService.subscribe(setVault), []);
  useEffect(() => LockService.subscribe(() => setLockRevision((revision) => revision + 1)), []);
  useEffect(() => {
    retry();
  }, [retry]);

  const status = resolveStatus(
    vault,
    { hasPin: LockService.hasPin(), isUnlocked: LockService.isUnlocked() },
    loadFailed
  );
  return { status, retry };
}
