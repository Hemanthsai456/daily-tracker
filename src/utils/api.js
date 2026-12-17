const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'mai_tracker_token_v1';
const COOKIE_MAX_AGE_SEC = 30 * 24 * 60 * 60; // 30 days, matches server SESSION_TTL_DAYS

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

export function getStoredToken() {
  const fromLs = localStorage.getItem(TOKEN_KEY);
  if (fromLs) return fromLs;
  const match = document.cookie.match(new RegExp(`(?:^|; )${TOKEN_KEY}=([^;]*)`));
  if (match && match[1]) {
    const decoded = decodeURIComponent(match[1]);
    localStorage.setItem(TOKEN_KEY, decoded);
    return decoded;
  }
  return '';
}

export function saveStoredToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
  const secure =
    typeof window !== 'undefined' && window.location?.protocol === 'https:'
      ? '; Secure'
      : '';
  document.cookie = `${TOKEN_KEY}=${encodeURIComponent(token)}; max-age=${COOKIE_MAX_AGE_SEC}; path=/; SameSite=Lax${secure}`;
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  const secure =
    typeof window !== 'undefined' && window.location?.protocol === 'https:'
      ? '; Secure'
      : '';
  document.cookie = `${TOKEN_KEY}=; max-age=0; path=/; SameSite=Lax${secure}`;
}
