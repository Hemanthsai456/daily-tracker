const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'mai_tracker_token_v1';

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

function getTokenTtlSeconds(token, explicitTtlSeconds) {
  if (typeof explicitTtlSeconds === 'number' && explicitTtlSeconds > 0) {
    return Math.floor(explicitTtlSeconds);
  }
  try {
    const [payload] = String(token || '').split('.');
    if (payload) {
      const b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      const json = JSON.parse(atob(b64));
      if (typeof json.exp === 'number') {
        return Math.max(1, Math.floor((json.exp - Date.now()) / 1000));
      }
    }
  } catch {
    // Fallback if payload cannot be decoded
  }
  return null;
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

export function saveStoredToken(token, ttlSeconds) {
  localStorage.setItem(TOKEN_KEY, token);
  const maxAge = getTokenTtlSeconds(token, ttlSeconds);
  const maxAgePart = maxAge ? `; max-age=${maxAge}` : '';
  const secure =
    typeof window !== 'undefined' && window.location?.protocol === 'https:'
      ? '; Secure'
      : '';
  document.cookie = `${TOKEN_KEY}=${encodeURIComponent(token)}${maxAgePart}; path=/; SameSite=Lax${secure}`;
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  const secure =
    typeof window !== 'undefined' && window.location?.protocol === 'https:'
      ? '; Secure'
      : '';
  document.cookie = `${TOKEN_KEY}=; max-age=0; path=/; SameSite=Lax${secure}`;
}
