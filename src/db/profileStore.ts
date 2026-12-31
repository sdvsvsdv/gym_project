import { liveQuery } from 'dexie';
import { create } from 'zustand';
import { db } from './database.ts';
import type { UserProfile } from './types.ts';

interface ProfileState {
  /** `unavailable` means the browser is blocking storage, or it has not answered in time. */
  status: 'loading' | 'ready' | 'unavailable';
  profile?: UserProfile;
}

/** Live copy of the `profile` row. Dexie stays the source of truth: write with `saveProfile`. */
export const useProfile = create<ProfileState>(() => ({ status: 'loading' }));

const OPEN_TIMEOUT_MS = 3000;

/** Follows the profile once `databaseReady` settles. Never leaves the app waiting on storage. */
export function watchProfile(databaseReady: Promise<void>): void {
  const giveUp = () => useProfile.setState({ status: 'unavailable' });
  const timer = setTimeout(giveUp, OPEN_TIMEOUT_MS);
  databaseReady.then(
    () => {
      liveQuery(() => db.profile.get('me')).subscribe({
        next: (profile) => {
          clearTimeout(timer);
          useProfile.setState({ status: 'ready', profile });
        },
        error: giveUp,
      });
    },
    () => {
      clearTimeout(timer);
      giveUp();
    },
  );
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await db.profile.put(profile);
}
