import { buildApiUrl, getUserRegion } from "./config";
import { getGuestUUIDHeader, getOrCreateGuestUUID } from "./guest";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiRequestOptions<TBody = unknown> {
  method?: HttpMethod;
  body?: TBody;
  headers?: Record<string, string>;
  rawBody?: boolean;
  auth?: boolean;
  _isRetry?: boolean;
  credentials?: RequestCredentials;
}

function extractErrorMessage(detail: unknown, fallback: string): string {
  if (typeof detail === "string") return detail;
  if (detail && typeof detail === "object") {
    // Handle Laravel validation errors (422)
    if ("errors" in detail && typeof (detail as { errors?: unknown }).errors === "object") {
      const errors = (detail as { errors?: Record<string, string[]> }).errors;
      if (errors) {
        // Extract first error from each field and combine them
        const errorMessages = Object.entries(errors)
          .map(([field, messages]) => {
            const fieldName = field.replace(/_/g, " ");
            return `${fieldName}: ${Array.isArray(messages) ? messages[0] : messages}`;
          });
        if (errorMessages.length > 0) {
          return errorMessages.join(". ");
        }
      }
    }
    // Handle standard error message
    if ("message" in detail) {
      const m = (detail as { message?: string }).message;
      if (m) return m;
    }
  }
  return fallback;
}

// Storage keys
const ACCESS_TOKEN_KEY = "akili_access_token";
const REFRESH_TOKEN_KEY = "akili_refresh_token";
const USER_KEY = "akili_user";

function isBrowser() {
  return typeof window !== "undefined";
}

// User model
export type User = {
  id: number | string;
  name: string;
  email: string;
  region?: string;
  email_verified_at?: string | null;
  created_at?: string;
  updated_at?: string;
  role?: string;
  fcm_token?: string | null;
  country_id?: number | null;
  is_suspended?: string | number | boolean;
  password_reset_code?: string | null;
};

let inMemoryAccessToken: string | null = null;
let inMemoryRefreshToken: string | null = null;
let inMemoryUser: User | null = null;

export function getAccessToken(): string | null {
  // CRITICAL: Always check localStorage FIRST to ensure we have the latest token
  // This prevents race conditions where in-memory cache might be stale
  if (isBrowser()) {
    const v = window.localStorage.getItem(ACCESS_TOKEN_KEY);
    if (v) {
      // Update in-memory cache for faster subsequent access
      inMemoryAccessToken = v;
      return v;
    }
  }
  
  // Fallback to in-memory if localStorage is not available (SSR)
  if (inMemoryAccessToken) return inMemoryAccessToken;
  
  return null;
}

export function getRefreshToken(): string | null {
  if (inMemoryRefreshToken) return inMemoryRefreshToken;
  if (isBrowser()) {
    const v = window.localStorage.getItem(REFRESH_TOKEN_KEY);
    inMemoryRefreshToken = v;
    return v;
  }
  return null;
}

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
  if (isBrowser()) {
    if (token) window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
    else window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  }
}

export function setRefreshToken(token: string | null) {
  inMemoryRefreshToken = token;
  if (isBrowser()) {
    if (token) window.localStorage.setItem(REFRESH_TOKEN_KEY, token);
    else window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  }
}

export function saveTokens(tokens: { access_token?: string | null; refresh_token?: string | null }) {
  if (tokens.access_token !== undefined) setAccessToken(tokens.access_token || null);
  if (tokens.refresh_token !== undefined) setRefreshToken(tokens.refresh_token || null);
}

export function getStoredUser(): User | null {
  if (inMemoryUser) return inMemoryUser;
  if (isBrowser()) {
    const raw = window.localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      inMemoryUser = JSON.parse(raw) as User;
      return inMemoryUser;
    } catch {
      window.localStorage.removeItem(USER_KEY);
    }
  }
  return null;
}

export function setStoredUser(user: User | null) {
  inMemoryUser = user;
  if (isBrowser()) {
    if (user) window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    else window.localStorage.removeItem(USER_KEY);
  }
}

export function clearTokens() {
  setAccessToken(null);
  setRefreshToken(null);
  setStoredUser(null);
}

/**
 * Verify token state and return detailed information
 * Useful for debugging token issues
 */
export function verifyTokenState(): {
  hasToken: boolean;
  tokenLength: number;
  tokenPreview: string;
  tokenDecoded: any;
  tokenError: string | null;
  tokenExpired: boolean;
  tokenUserId: number | string | null;
  storedUser: User | null;
  userMatches: boolean;
} {
  const token = getAccessToken();
  const user = getStoredUser();
  let tokenDecoded: any = null;
  let tokenError: string | null = null;
  let tokenExpired = false;
  let tokenUserId: number | string | null = null;
  
  if (token) {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        tokenError = `Invalid JWT format: expected 3 parts, got ${parts.length}`;
      } else {
        const base64Url = parts[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
          atob(base64)
            .split('')
            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join('')
        );
        tokenDecoded = JSON.parse(jsonPayload);
        tokenUserId = tokenDecoded.sub || tokenDecoded.user_id || tokenDecoded.id || null;
        
        if (tokenDecoded.exp) {
          tokenExpired = Date.now() >= tokenDecoded.exp * 1000;
        }
      }
    } catch (e) {
      tokenError = e instanceof Error ? e.message : 'Failed to decode token';
    }
  }
  
  const userMatches = tokenUserId && user?.id 
    ? tokenUserId.toString() === user.id.toString() 
    : false;
  
  return {
    hasToken: !!token,
    tokenLength: token?.length || 0,
    tokenPreview: token ? `${token.substring(0, 20)}...` : 'none',
    tokenDecoded,
    tokenError,
    tokenExpired,
    tokenUserId,
    storedUser: user,
    userMatches
  };
}

async function refreshAccessToken(): Promise<boolean> {
  const rt = getRefreshToken();
  if (!rt) return false;
  try {
    const res = await apiFetch<{ access_token: string; refresh_token?: string }>(
      "/refresh-token",
      { method: "POST", body: { refresh_token: rt }, auth: false }
    );
    saveTokens({ access_token: res.access_token, refresh_token: res.refresh_token });
    return true;
  } catch (error) {
    // Silently handle refresh token failures - this is expected when tokens expire
    clearTokens();
    return false;
  }
}

export async function apiFetch<TResponse = unknown, TBody = unknown>(
  path: string,
  options: ApiRequestOptions<TBody> = {}
): Promise<TResponse> {
  const { method = "GET", body, headers = {}, rawBody = false, auth = true, _isRetry = false } = options;

  const finalHeaders: Record<string, string> = {
    ...(rawBody ? {} : { "Content-Type": "application/json" }),
    ...headers,
  };

  if (auth) {
    const token = getAccessToken();
    if (token) {
      finalHeaders["Authorization"] = `Bearer ${token}`;
    } else {
      // If auth is required but no token, this will cause 401
      // This is expected behavior - the caller should handle it
    }
  } else {
    // For guest users, include guest UUID header
    const guestHeaders = getGuestUUIDHeader();
    Object.assign(finalHeaders, guestHeaders);
  }

  const fetchOptions: RequestInit = {
    method,
    headers: finalHeaders,
    credentials: options.credentials ?? "omit",
  };

  if (body !== undefined) {
    const bodyInit: BodyInit = rawBody ? (body as unknown as BodyInit) : JSON.stringify(body);
    (fetchOptions as RequestInit).body = bodyInit;
  }

  // Extract region from path if present, otherwise use user's region
  const region = path.match(/^\/(local|intl)\//)?.[1] as "local" | "intl" | undefined;
  const apiUrl = buildApiUrl(path, region);
  
  let res: Response;
  try {
    res = await fetch(apiUrl, fetchOptions);
  } catch (error) {
    // Handle network errors (CORS, connection failures, etc.)
    if (error instanceof TypeError && error.message.includes("fetch")) {
      const isCorsError = error.message.includes("CORS") || 
                         error.message.includes("Failed to fetch") ||
                         error.message.includes("NetworkError");
      
      if (isCorsError) {
        throw new Error(
          `CORS error: The API server at ${new URL(apiUrl).origin} is not allowing requests from ${isBrowser() ? window.location.origin : "this origin"}. Please contact the administrator to configure CORS headers.`
        );
      }
      
      throw new Error(
        `Network error: Unable to connect to ${new URL(apiUrl).origin}. Please check your internet connection and try again.`
      );
    }
    throw error;
  }

  const contentType = res.headers.get("content-type") || "";

  if (!res.ok) {
    if (auth && res.status === 401 && !_isRetry) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return apiFetch<TResponse, TBody>(path, { ...options, _isRetry: true });
      }
      // If refresh failed, clear tokens but keep user data
      // The caller should handle the 401 error appropriately
      // For chat endpoints, they can fall back to guest mode
    }

    let errorDetail: unknown = undefined;
    try {
      errorDetail = contentType.includes("application/json") ? await res.json() : await res.text();
    } catch {
      // ignore
    }
    const message = extractErrorMessage(errorDetail, res.statusText);
    
    // Don't throw errors for 401 on login endpoint - let the login function handle it
    if (res.status === 401 && path.includes("/login") && !auth) {
      throw new Error(message || "Invalid email or password");
    }
    
    throw new Error(message || `Request failed with status ${res.status}`);
  }

  if (contentType.includes("application/json")) {
    return (await res.json()) as TResponse;
  }
  return (await res.text()) as unknown as TResponse;
}


