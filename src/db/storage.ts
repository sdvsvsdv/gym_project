export interface StorageStatus {
  usageBytes?: number;
  /** `undefined` when the browser has no persistent storage support. */
  persisted?: boolean;
}

/** Never throws: missing support only leaves fields out. */
export async function readStorageStatus(): Promise<StorageStatus> {
  const storage = navigator.storage as StorageManager | undefined;
  const [estimate, persisted] = await Promise.all([
    storage?.estimate?.().catch(() => undefined),
    storage?.persist ? storage.persisted().catch(() => undefined) : undefined,
  ]);
  return { usageBytes: estimate?.usage, persisted };
}

/** Asks the browser not to evict our data when space runs low. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
