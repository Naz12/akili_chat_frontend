/**
 * Guest User Management
 * Handles device fingerprinting and guest UUID for unauthenticated users
 */

const GUEST_UUID_KEY = "akili_guest_uuid";
const GUEST_UUID_COOKIE = "guest_uuid";

/**
 * Generate or retrieve guest UUID
 */
export function getOrCreateGuestUUID(): string {
  if (typeof window === "undefined") return "";
  
  // Check localStorage first
  let uuid = window.localStorage.getItem(GUEST_UUID_KEY);
  
  if (!uuid) {
    // Generate new UUID
    uuid = crypto.randomUUID?.() || generateFallbackUUID();
    window.localStorage.setItem(GUEST_UUID_KEY, uuid);
    
    // Also set as cookie for better persistence
    document.cookie = `${GUEST_UUID_COOKIE}=${uuid}; path=/; max-age=31536000; SameSite=Lax`;
  }
  
  return uuid;
}

/**
 * Get guest UUID from cookie (for server-side or initial load)
 */
export function getGuestUUIDFromCookie(): string | null {
  if (typeof document === "undefined") return null;
  
  const cookies = document.cookie.split(";");
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split("=");
    if (name === GUEST_UUID_COOKIE) {
      return decodeURIComponent(value);
    }
  }
  
  return null;
}

/**
 * Get guest UUID (checks both localStorage and cookie)
 */
export function getGuestUUID(): string | null {
  if (typeof window === "undefined") return null;
  
  const fromStorage = window.localStorage.getItem(GUEST_UUID_KEY);
  if (fromStorage) return fromStorage;
  
  const fromCookie = getGuestUUIDFromCookie();
  if (fromCookie) {
    window.localStorage.setItem(GUEST_UUID_KEY, fromCookie);
    return fromCookie;
  }
  
  return null;
}

/**
 * Clear guest UUID (when user signs up/logs in)
 */
export function clearGuestUUID(): void {
  if (typeof window === "undefined") return;
  
  window.localStorage.removeItem(GUEST_UUID_KEY);
  document.cookie = `${GUEST_UUID_COOKIE}=; path=/; max-age=0`;
}

/**
 * Generate fallback UUID if crypto.randomUUID is not available
 */
function generateFallbackUUID(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Get guest UUID header value for API requests
 */
export function getGuestUUIDHeader(): Record<string, string> {
  const uuid = getOrCreateGuestUUID();
  return uuid ? { "X-Guest-UUID": uuid } : {};
}

