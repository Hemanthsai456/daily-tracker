export const SAVE_RETRY_DELAYS_MS = [1000, 2000, 4000, 8000];

/**
 * Coordinates debounced, non-overlapping state saves with bounded backoff
 * retries and sequence-guarded dirty clearing so older in-flight requests
 * cannot mark newer edits as saved.
 */
export function createSaveCoordinator({
  saveFn,
  canSave = () => true,
  onSuccess,
  onUnauthorized,
  onConflict,
  onError,
  scheduleFn = setTimeout,
  cancelScheduleFn = clearTimeout,
  retryDelaysMs = SAVE_RETRY_DELAYS_MS,
}) {
  let seq = 0;
  let dirty = false;
  let inFlight = false;
  let retryCount = 0;
  let latestPayload = null;
  let debounceTimer = null;
  let retryTimer = null;

  function clearTimers() {
    if (debounceTimer !== null) {
      cancelScheduleFn(debounceTimer);
      debounceTimer = null;
    }
    if (retryTimer !== null) {
      cancelScheduleFn(retryTimer);
      retryTimer = null;
    }
  }

  function markDirty(payload) {
    seq += 1;
    dirty = true;
    retryCount = 0;
    if (payload !== undefined) latestPayload = payload;
    if (retryTimer !== null) {
      cancelScheduleFn(retryTimer);
      retryTimer = null;
    }
    return seq;
  }

  function markClean(payload) {
    dirty = false;
    retryCount = 0;
    if (payload !== undefined) latestPayload = payload;
    clearTimers();
  }

  function setPayload(payload) {
    latestPayload = payload;
  }

  function scheduleDebouncedSave(delayMs = 100) {
    if (!dirty || !canSave()) return;
    if (debounceTimer !== null) cancelScheduleFn(debounceTimer);
    debounceTimer = scheduleFn(() => {
      debounceTimer = null;
      flush();
    }, delayMs);
  }

  async function flush({ manual = false } = {}) {
    if (!dirty || !latestPayload) return false;
    if (!canSave()) return false;
    if (inFlight) return false;

    if (manual) {
      retryCount = 0;
      if (retryTimer !== null) {
        cancelScheduleFn(retryTimer);
        retryTimer = null;
      }
    }

    const sentSeq = seq;
    const payload = latestPayload;
    inFlight = true;

    try {
      const result = await saveFn(payload);
      if (result && result.status === 401) {
        clearTimers();
        retryCount = 0;
        if (onUnauthorized) onUnauthorized(result);
        return false;
      }
      if (result && result.status === 409) {
        clearTimers();
        retryCount = 0;
        if (onConflict) onConflict(result);
        return false;
      }
      if (result && result.ok) {
        retryCount = 0;
        if (seq === sentSeq) {
          dirty = false;
          if (onSuccess) onSuccess({ allSaved: true, sentSeq, result });
        } else {
          if (onSuccess) onSuccess({ allSaved: false, sentSeq, result });
          // Newer edits arrived while this request was in flight
          scheduleDebouncedSave(0);
        }
        return true;
      }
      throw new Error((result && result.error) || `Save failed (${result ? result.status : 'unknown'})`);
    } catch (err) {
      const canRetry = retryCount < retryDelaysMs.length;
      const delayMs = canRetry ? retryDelaysMs[retryCount] : null;
      if (canRetry) {
        retryCount += 1;
        if (retryTimer !== null) cancelScheduleFn(retryTimer);
        retryTimer = scheduleFn(() => {
          retryTimer = null;
          flush();
        }, delayMs);
      }
      if (onError) {
        onError({
          error: err,
          willRetry: canRetry,
          retryCount,
          maxRetries: retryDelaysMs.length,
        });
      }
      return false;
    } finally {
      inFlight = false;
    }
  }

  return {
    markDirty,
    markClean,
    setPayload,
    scheduleDebouncedSave,
    flush,
    clearTimers,
    isDirty: () => dirty,
    isInFlight: () => inFlight,
    getSeq: () => seq,
    getRetryCount: () => retryCount,
  };
}
