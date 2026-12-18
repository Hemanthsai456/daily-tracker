export const BACKUP_SERVER_KEY = 'mai_tracker_backup_server_v1';
export const BACKUP_LOCAL_KEY = 'mai_tracker_backup_local_v1';
export const MAX_BACKUPS_PER_KIND = 5;

function makeUniqueBackupKey(prefix) {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}:${Date.now()}:${rand}`;
}

/**
 * Persists a verified JSON backup under a collision-resistant key while
 * retaining up to MAX_BACKUPS_PER_KIND recent backups without overwriting
 * earlier backups. Returns { ok: false, error } if writing or verification fails.
 */
export function saveConflictBackup(storage, prefix, payload, { maxKeep = MAX_BACKUPS_PER_KIND } = {}) {
  try {
    if (
      !storage ||
      typeof storage.setItem !== 'function' ||
      typeof storage.getItem !== 'function'
    ) {
      return { ok: false, error: 'Storage unavailable for backup.' };
    }
    const backupKey = makeUniqueBackupKey(prefix);
    const serialized = JSON.stringify({
      backedUpAt: new Date().toISOString(),
      payload,
    });
    storage.setItem(backupKey, serialized);
    const readBack = storage.getItem(backupKey);
    if (readBack !== serialized) {
      return { ok: false, error: 'Backup verification failed.' };
    }

    const indexKey = `${prefix}:index`;
    let existingKeys = [];
    try {
      const rawIdx = storage.getItem(indexKey);
      if (rawIdx) existingKeys = JSON.parse(rawIdx);
      if (!Array.isArray(existingKeys)) existingKeys = [];
    } catch {
      existingKeys = [];
    }
    existingKeys.push(backupKey);
    if (existingKeys.length > maxKeep && typeof storage.removeItem === 'function') {
      const toRemove = existingKeys.splice(0, existingKeys.length - maxKeep);
      for (const oldKey of toRemove) {
        try {
          storage.removeItem(oldKey);
        } catch {
          // Best-effort cleanup of oldest backup
        }
      }
    }
    storage.setItem(indexKey, JSON.stringify(existingKeys));
    return { ok: true, backupKey };
  } catch (err) {
    return { ok: false, error: err?.message || 'Backup write failed.' };
  }
}

export function listBackupKeys(storage, prefix) {
  try {
    const raw = storage?.getItem?.(`${prefix}:index`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Resolves Option A ("Keep this device's version"):
 * 1. Backs up latest known server state locally (aborts on failure).
 * 2. Submits local state using conflict.serverVersion as expectedVersion.
 * 3. Returns structured outcome without silently discarding either version.
 */
export async function resolveKeepLocalVersion({
  storage,
  localState,
  conflict,
  putStateFn,
  normalizeFn,
}) {
  const sanitizedServerState = conflict.serverState ? normalizeFn(conflict.serverState) : null;
  const sanitizedLocalState = normalizeFn(localState);

  const backup = saveConflictBackup(storage, BACKUP_SERVER_KEY, {
    version: conflict.serverVersion,
    updatedAt: conflict.updatedAt || null,
    state: sanitizedServerState,
  });
  if (!backup.ok) {
    return { status: 'backup_failed', error: backup.error };
  }

  const res = await putStateFn(sanitizedLocalState, conflict.serverVersion);
  if (res.status === 401) {
    return { status: 'unauthorized' };
  }
  if (res.status === 409) {
    const srvVer =
      typeof res.data?.currentVersion === 'number'
        ? res.data.currentVersion
        : conflict.serverVersion;
    const srvState = res.data?.serverState
      ? normalizeFn(res.data.serverState)
      : sanitizedServerState;
    return {
      status: 'conflict',
      conflict: {
        serverState: srvState,
        serverVersion: srvVer,
        updatedAt: res.data?.updatedAt || null,
      },
    };
  }
  if (!res.ok) {
    return {
      status: 'error',
      error: res.data?.error || `Save failed (${res.status})`,
    };
  }

  return {
    status: 'saved',
    version:
      typeof res.data?.version === 'number'
        ? res.data.version
        : conflict.serverVersion + 1,
    updatedAt: res.data?.updatedAt || null,
  };
}

/**
 * Resolves Option B ("Load cloud version"):
 * 1. Fetches the latest server envelope immediately (never trusting a stale snapshot).
 * 2. Backs up current local state locally (aborts on failure).
 * 3. Returns the newly fetched normalized server state and version.
 */
export async function resolveLoadCloudVersion({
  storage,
  localState,
  localVersion,
  conflict,
  fetchLatestStateFn,
  normalizeFn,
}) {
  let latestEnvelope;
  try {
    const res = await fetchLatestStateFn();
    if (res.status === 401) {
      return { status: 'unauthorized' };
    }
    if (!res.ok) {
      return {
        status: 'fetch_failed',
        error: res.data?.error || `Failed to fetch latest cloud state (${res.status})`,
      };
    }
    const raw = res.data;
    const ver = typeof raw?.version === 'number' ? raw.version : conflict?.serverVersion ?? 1;
    const st = raw && raw.state && typeof raw.version === 'number' ? raw.state : raw;
    latestEnvelope = {
      version: ver,
      updatedAt: raw?.updatedAt || null,
      state: normalizeFn(st),
    };
  } catch (err) {
    return {
      status: 'fetch_failed',
      error: err?.message || 'Network error fetching latest cloud state.',
    };
  }

  const backup = saveConflictBackup(storage, BACKUP_LOCAL_KEY, {
    version: localVersion,
    state: normalizeFn(localState),
  });
  if (!backup.ok) {
    return { status: 'backup_failed', error: backup.error };
  }

  return {
    status: 'loaded',
    state: latestEnvelope.state,
    version: latestEnvelope.version,
    updatedAt: latestEnvelope.updatedAt,
  };
}
