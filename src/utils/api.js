const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'mai_tracker_token_v1';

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
  document.cookie = `${TOKEN_KEY}=${encodeURIComponent(token)}; max-age=31536000; path=/; SameSite=Lax`;
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  document.cookie = `${TOKEN_KEY}=; max-age=0; path=/; SameSite=Lax`;
}
