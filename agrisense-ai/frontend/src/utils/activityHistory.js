const SESSION_KEY = 'agrisense_current_user';
const HISTORY_LIMIT = 25;
const HISTORY_UPDATED_EVENT = 'agrisense-activity-history-updated';

export function getCurrentUserId() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    const userId = session?.id;
    return userId == null || userId === '' ? 'guest' : String(userId);
  } catch {
    return 'guest';
  }
}

export function getUserScopedStorageKey(baseKey, userId = getCurrentUserId()) {
  return `${baseKey}_${userId || 'guest'}`;
}

function readHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(getUserScopedStorageKey('agrisense_activity_history')) || '[]');
    return Array.isArray(parsed) ? parsed.slice(0, HISTORY_LIMIT).map((entry) => ({
      ...entry,
      relativeTime: formatRelativeTime(entry.timestamp),
    })) : [];
  } catch {
    return [];
  }
}

function formatRelativeTime(timestamp) {
  const timestampMs = new Date(timestamp).getTime();
  if (!Number.isFinite(timestampMs)) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - timestampMs) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

export function addActivityHistory({ module, query, summary, pageId }) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return null;

  const entry = {
    id: globalThis.crypto?.randomUUID?.() || `activity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    module: String(module || 'Activity'),
    query: cleanQuery,
    summary: String(summary || '').trim(),
    pageId: String(pageId || 'dashboard'),
    timestamp: new Date().toISOString(),
    relativeTime: 'Just now',
  };
  const history = [entry, ...readHistory()].slice(0, HISTORY_LIMIT);
  try {
    localStorage.setItem(getUserScopedStorageKey('agrisense_activity_history'), JSON.stringify(history));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(HISTORY_UPDATED_EVENT));
    return entry;
  } catch {
    return null;
  }
}

export function getActivityHistory() {
  return readHistory();
}

export function clearActivityHistory() {
  try {
    localStorage.removeItem(getUserScopedStorageKey('agrisense_activity_history'));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(HISTORY_UPDATED_EVENT));
    return true;
  } catch {
    return false;
  }
}

export const ACTIVITY_HISTORY_UPDATED_EVENT = HISTORY_UPDATED_EVENT;
