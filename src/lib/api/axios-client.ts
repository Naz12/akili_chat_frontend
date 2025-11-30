import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig, AxiosResponse } from "axios";
import { buildApiUrl, getUserRegion } from "../config";
import { getAccessToken, getRefreshToken, saveTokens, clearTokens, getStoredUser, verifyTokenState } from "../api-client";
import { getGuestUUIDHeader, getGuestUUID } from "../guest";
import { isGuestUser } from "../auth-state";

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

async function refreshAccessToken(): Promise<boolean> {
  const rt = getRefreshToken();
  if (!rt) return false;
  try {
    const res = await axios.post<{ access_token: string; refresh_token?: string }>(
      buildApiUrl("/refresh-token"),
      { refresh_token: rt }
    );
    saveTokens({ access_token: res.data.access_token, refresh_token: res.data.refresh_token });
    return true;
  } catch (error) {
    // Silently handle refresh token failures - this is expected when tokens expire
    clearTokens();
    return false;
  }
}

// Create axios instance
const axiosInstance: AxiosInstance = axios.create({
  baseURL: "",
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Extend AxiosRequestConfig to include our custom options
declare module 'axios' {
  export interface AxiosRequestConfig {
    // Custom auth flag (boolean) - NOT axios's built-in auth (which is { username, password })
    auth?: boolean | { username: string; password: string };
    rawBody?: boolean;
  }
}

// Request interceptor
axiosInstance.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    // CRITICAL: Delete axios's built-in 'auth' property FIRST, before anything else
    // Axios automatically converts ANY 'auth' property to Basic auth, which overrides our Bearer token
    // We use 'auth' as a boolean flag, but axios interprets it as Basic auth credentials
    // We MUST delete it immediately to prevent Basic auth conversion
    const shouldUseAuth = (config as any).auth !== false;
    if ('auth' in config) {
      // CRITICAL: Delete immediately to prevent axios from converting Authorization header to Basic auth
      delete (config as any).auth;
    }
    
    // Extract region from path if present
    const path = config.url || "";
    const region = path.match(/^\/(local|intl)\//)?.[1] as "local" | "intl" | undefined;
    
    // Build full URL
    config.url = buildApiUrl(path, region);
    
    // Handle authentication
    // CRITICAL: Check token FIRST - if token exists, user is logged in regardless of isGuestUser() check
    // This is because isGuestUser() might have timing issues or state inconsistencies
    // CRITICAL: Always get fresh token from localStorage to avoid stale in-memory cache
    const token = getAccessToken();
    const hasToken = !!token;
    const isGuest = isGuestUser();
    const requiresAuth = shouldUseAuth;
    
    // CRITICAL: If we have a token, verify it's not empty or just whitespace
    const isValidToken = hasToken && token && token.trim().length > 0;
    
    // CRITICAL: According to API docs, if user has a token, we MUST send Authorization header
    // even for "guest-accessible" endpoints. Without the token, backend returns guest sessions instead of user sessions.
    // Priority: Token existence > isGuestUser() check
    
    if (isValidToken) {
      // User has valid token: ALWAYS send Authorization header (even for guest-accessible endpoints)
      // This ensures backend returns user sessions, not guest sessions
      // CRITICAL: Never send guest UUID header when user has a token
      
      // Ensure token doesn't already have "Bearer " prefix (should be just the token)
      const cleanToken = token.startsWith('Bearer ') ? token.substring(7).trim() : token.trim();
      
      // CRITICAL: Verify token is not empty after cleaning
      if (!cleanToken || cleanToken.length === 0) {
        console.error('❌ CRITICAL: Token is empty after cleaning!', {
          originalTokenLength: token?.length || 0,
          originalTokenPreview: token ? `${token.substring(0, 20)}...` : 'none'
        });
        // Don't set Authorization header if token is invalid
        // Will fall through to guest handling below
      } else {
        // CRITICAL: Set Authorization header with full Bearer token
        // Must set it directly on headers object to ensure it's not overridden
        const bearerToken = `Bearer ${cleanToken}`;
        
        // CRITICAL: Set Authorization header in multiple places to prevent axios from overriding it
        // Axios might try to convert it to Basic auth if it sees the 'auth' property
        config.headers.Authorization = bearerToken;
        
        // Also set on common headers (axios uses this for all requests)
        if (config.headers.common) {
          config.headers.common.Authorization = bearerToken;
        }
        
        // Also set on the request-specific headers (axios uses this for this specific request)
        const method = (config.method || 'get').toLowerCase();
        if (!config.headers[method]) {
          config.headers[method] = {};
        }
        (config.headers[method] as any).Authorization = bearerToken;
        
        // Explicitly remove any guest UUID header if it exists
        delete config.headers['X-Guest-UUID'];
        if (config.headers.common) {
          delete config.headers.common['X-Guest-UUID'];
        }
        if (config.headers[method]) {
          delete (config.headers[method] as any)['X-Guest-UUID'];
        }
        
        // CRITICAL: Verify the header was set correctly with full token
        if (!config.headers.Authorization || !config.headers.Authorization.startsWith('Bearer ')) {
          console.error('❌ CRITICAL: Authorization header not set correctly!', {
            tokenLength: cleanToken.length,
            headerValue: config.headers.Authorization ? config.headers.Authorization.substring(0, 30) + '...' : 'none',
            headerLength: config.headers.Authorization?.length || 0,
            expectedLength: bearerToken.length
          });
        } else if (config.headers.Authorization.length !== bearerToken.length) {
          console.error('❌ CRITICAL: Authorization header length mismatch!', {
            expectedLength: bearerToken.length,
            actualLength: config.headers.Authorization.length,
            headerPreview: config.headers.Authorization.substring(0, 50) + '...'
          });
        }
      }
    }
    
    // If no valid token was set above, handle as guest
    if (!config.headers.Authorization) {
      // No token: User is guest - send guest UUID header
      // But only if we're truly a guest (no token AND no user)
      const user = getStoredUser();
      if (!user) {
        const guestHeaders = getGuestUUIDHeader();
        Object.assign(config.headers, guestHeaders);
      } else {
        // User exists but no token - this shouldn't happen, but don't send guest UUID
        console.warn('⚠️ User exists but no token found - not sending guest UUID');
        delete config.headers['X-Guest-UUID'];
      }
    }
    
    // Debug logging for chat sessions requests (always log in dev, conditionally in prod)
    if (config.url?.includes('/chat/sessions')) {
      const user = getStoredUser();
      const guestUUID = getGuestUUID();
      const tokenState = verifyTokenState();
      
      // CRITICAL: Log the actual Authorization header value (first 50 chars for security)
      const authHeader = config.headers.Authorization as string | undefined;
      const authHeaderPreview = authHeader 
        ? (authHeader.startsWith('Bearer ') 
            ? `Bearer ${authHeader.substring(7, 57)}...` 
            : authHeader.substring(0, 50) + '...')
        : 'none';
      
      // Try to decode JWT token to check if it's valid (for debugging)
      let tokenDecoded: any = null;
      let tokenError: string | null = null;
      let tokenExpired = false;
      let tokenUserId: number | string | null = null;
      
      if (token) {
        try {
          // JWT tokens have 3 parts separated by dots
          const parts = token.split('.');
          if (parts.length !== 3) {
            tokenError = `Invalid JWT format: expected 3 parts, got ${parts.length}`;
          } else {
            const base64Url = parts[1];
            if (base64Url) {
              const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
              const jsonPayload = decodeURIComponent(
                atob(base64)
                  .split('')
                  .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                  .join('')
              );
              tokenDecoded = JSON.parse(jsonPayload);
              
              // Extract user ID from token (could be 'sub', 'user_id', 'id', etc.)
              tokenUserId = tokenDecoded.sub || tokenDecoded.user_id || tokenDecoded.id || null;
              
              // Check if token is expired
              if (tokenDecoded.exp) {
                const expTimestamp = tokenDecoded.exp * 1000; // Convert to milliseconds
                const now = Date.now();
                tokenExpired = now >= expTimestamp;
                
                if (tokenExpired) {
                  tokenError = `Token expired at ${new Date(expTimestamp).toISOString()}, current time: ${new Date(now).toISOString()}`;
                }
              }
            }
          }
        } catch (e) {
          tokenError = e instanceof Error ? e.message : 'Failed to decode token';
        }
      }
      
      console.log('🔍 Chat sessions API request:', {
        url: config.url,
        hasToken,
        isValidToken,
        isGuest,
        requiresAuth,
        hasAuthHeader: !!config.headers.Authorization,
        hasGuestHeader: !!config.headers['X-Guest-UUID'],
        tokenPreview: token ? `${token.substring(0, 20)}...` : 'none',
        tokenLength: token?.length || 0,
        tokenStartsWithBearer: token ? token.startsWith('Bearer ') : false,
        tokenDecoded: tokenDecoded ? {
          sub: tokenDecoded.sub, // user ID from token
          exp: tokenDecoded.exp, // expiration timestamp
          expDate: tokenDecoded.exp ? new Date(tokenDecoded.exp * 1000).toISOString() : null,
          iat: tokenDecoded.iat, // issued at timestamp
          iatDate: tokenDecoded.iat ? new Date(tokenDecoded.iat * 1000).toISOString() : null,
          isExpired: tokenExpired,
          tokenUserId, // User ID extracted from token
          matchesStoredUser: tokenUserId && user?.id ? tokenUserId.toString() === user.id.toString() : false
        } : null,
        tokenError,
        tokenExpired,
        tokenState, // Full token state verification
        userId: user?.id,
        userEmail: user?.email,
        region: path.match(/^\/(local|intl)\//)?.[1],
        guestUUIDInStorage: guestUUID || 'none',
        headers: {
          Authorization: authHeaderPreview,
          'X-Guest-UUID': config.headers['X-Guest-UUID'] || 'none'
        },
        // Critical validation
        shouldHaveAuth: hasToken,
        shouldHaveGuest: !hasToken && !user,
        actualHasAuth: !!config.headers.Authorization,
        actualHasGuest: !!config.headers['X-Guest-UUID'],
        // Verify token format
        authHeaderFormat: authHeader ? (authHeader.startsWith('Bearer ') ? 'correct' : 'WRONG - missing Bearer prefix') : 'none',
        authHeaderLength: authHeader?.length || 0,
        // Full header value for debugging (first 100 chars)
        authHeaderFull: authHeader ? authHeader.substring(0, 100) + (authHeader.length > 100 ? '...' : '') : 'none'
      });
      
      // CRITICAL: If we have a token but no Authorization header, this is a bug
      if (hasToken && !config.headers.Authorization) {
        console.error('❌ CRITICAL BUG: Token exists but Authorization header not set!', {
          token: token ? `${token.substring(0, 20)}...` : 'none',
          tokenLength: token?.length || 0,
          isValidToken,
          headers: Object.keys(config.headers)
        });
      }
      
      // CRITICAL: If we have both Authorization and Guest UUID headers, this is wrong
      if (config.headers.Authorization && config.headers['X-Guest-UUID']) {
        console.error('❌ CRITICAL BUG: Both Authorization and X-Guest-UUID headers present!', {
          authHeader: authHeaderPreview,
          guestUUID: config.headers['X-Guest-UUID']
        });
      }
      
      // CRITICAL: If we should have auth but don't, log why
      if (hasToken && !config.headers.Authorization) {
        console.error('❌ CRITICAL: Token exists but Authorization header missing!', {
          hasToken,
          isValidToken,
          tokenLength: token?.length || 0,
          tokenPreview: token ? `${token.substring(0, 30)}...` : 'none',
          reason: !isValidToken ? 'Token is invalid/empty' : 'Unknown error'
        });
      }
    }
    
    // Handle raw body (FormData) - axios automatically sets Content-Type for FormData
    if (config.rawBody && config.data instanceof FormData) {
      // Axios will automatically set the correct Content-Type for FormData with boundary
      // Remove any manually set Content-Type to let axios handle it
      delete config.headers['Content-Type'];
    } else if (config.rawBody) {
      // For other raw body types, don't set Content-Type
      delete config.headers['Content-Type'];
    }
    
    // CRITICAL: Final verification - ensure Authorization header is still correct before sending
    // This catches any axios internal processing that might modify the header
    if (isValidToken && config.headers.Authorization) {
      const finalAuthHeader = config.headers.Authorization as string;
      const token = getAccessToken();
      if (token) {
        const cleanToken = token.startsWith('Bearer ') ? token.substring(7).trim() : token.trim();
        const expectedHeader = `Bearer ${cleanToken}`;
        
        // Check if header was corrupted (e.g., converted to Basic auth)
        if (!finalAuthHeader.startsWith('Bearer ') || finalAuthHeader.length < 50) {
          console.error('❌ CRITICAL: Authorization header corrupted before send!', {
            headerLength: finalAuthHeader.length,
            headerPreview: finalAuthHeader.substring(0, 50),
            expectedLength: expectedHeader.length,
            expectedPreview: expectedHeader.substring(0, 50),
            isBasicAuth: finalAuthHeader.startsWith('Basic '),
            issue: finalAuthHeader.startsWith('Basic ') 
              ? 'Axios converted Bearer to Basic auth (WRONG!)' 
              : 'Header format invalid'
          });
          // Fix it immediately - set in all places to prevent axios from overriding
          config.headers.Authorization = expectedHeader;
          if (config.headers.common) {
            config.headers.common.Authorization = expectedHeader;
          }
          const method = (config.method || 'get').toLowerCase();
          if (config.headers[method]) {
            (config.headers[method] as any).Authorization = expectedHeader;
          }
          console.log('✅ Fixed Authorization header - restored full Bearer token');
        } else if (finalAuthHeader.length !== expectedHeader.length) {
          console.error('❌ CRITICAL: Authorization header length mismatch!', {
            expectedLength: expectedHeader.length,
            actualLength: finalAuthHeader.length,
            headerPreview: finalAuthHeader.substring(0, 50) + '...',
            expectedPreview: expectedHeader.substring(0, 50) + '...'
          });
          // Fix it
          config.headers.Authorization = expectedHeader;
          if (config.headers.common) {
            config.headers.common.Authorization = expectedHeader;
          }
          console.log('✅ Fixed Authorization header - restored correct length');
        }
      }
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
axiosInstance.interceptors.response.use(
  (response: AxiosResponse) => {
    // Debug logging for successful chat sessions responses
    if (response.config.url?.includes('/chat/sessions')) {
      const user = getStoredUser();
      const sessions = Array.isArray(response.data) ? response.data : [];
      const isGuestSessions = sessions.some(s => s.is_guest === true);
      const hasUserSessions = sessions.some(s => s.is_guest === false || s.user_id);
      const requestHadAuth = !!response.config.headers?.Authorization;
      const requestHadGuest = !!response.config.headers?.['X-Guest-UUID'];
      
      console.log('✅ Chat sessions API response:', {
        status: response.status,
        url: response.config.url,
        sessionCount: sessions.length,
        userId: user?.id,
        userEmail: user?.email,
        isGuestSessions,
        hasUserSessions,
        requestHadAuth,
        requestHadGuest,
        authHeaderSent: requestHadAuth ? 'yes' : 'no',
        guestHeaderSent: requestHadGuest ? 'yes' : 'no',
        data: sessions.map(s => ({ 
          id: s.id, 
          title: s.title,
          is_guest: s.is_guest,
          user_id: s.user_id 
        }))
      });
      
      // CRITICAL: Warn if we got guest sessions when we should have user sessions
      if (user && isGuestSessions && !hasUserSessions) {
        // Try to decode token from request to check if it's valid
        const requestAuthHeader = response.config.headers?.Authorization as string | undefined;
        let tokenFromRequest: string | null = null;
        let tokenDecoded: any = null;
        let tokenExpired = false;
        let tokenUserId: number | string | null = null;
        let tokenError: string | null = null;
        
        if (requestAuthHeader && requestAuthHeader.startsWith('Bearer ')) {
          tokenFromRequest = requestAuthHeader.substring(7);
          try {
            const parts = tokenFromRequest.split('.');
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
        } else if (requestAuthHeader) {
          tokenError = 'Authorization header does not start with "Bearer "';
        } else {
          tokenError = 'No Authorization header found in request';
        }
        
        // Get current token state for comparison
        const currentTokenState = verifyTokenState();
        
        console.error('❌ CRITICAL: Got guest sessions but user is logged in!', {
          userId: user.id,
          userEmail: user.email,
          sessionCount: sessions.length,
          hadAuthHeader: requestHadAuth,
          hadGuestHeader: requestHadGuest,
          authHeaderPreview: requestAuthHeader 
            ? requestAuthHeader.substring(0, 50) + '...' 
            : 'none',
          authHeaderLength: requestAuthHeader?.length || 0,
          tokenFromRequest: tokenFromRequest ? {
            length: tokenFromRequest.length,
            preview: tokenFromRequest.substring(0, 30) + '...',
            firstChar: tokenFromRequest[0],
            lastChar: tokenFromRequest[tokenFromRequest.length - 1]
          } : null,
          tokenInfo: tokenDecoded ? {
            tokenUserId,
            tokenExpired,
            tokenExpDate: tokenDecoded.exp ? new Date(tokenDecoded.exp * 1000).toISOString() : null,
            tokenIatDate: tokenDecoded.iat ? new Date(tokenDecoded.iat * 1000).toISOString() : null,
            tokenExpTimestamp: tokenDecoded.exp,
            currentTimestamp: Math.floor(Date.now() / 1000),
            userIdMatches: tokenUserId && user.id ? tokenUserId.toString() === user.id.toString() : false,
            tokenLength: tokenFromRequest?.length || 0,
            tokenFormat: 'valid JWT'
          } : {
            error: tokenError || 'Could not decode token',
            tokenLength: tokenFromRequest?.length || 0
          },
          currentTokenState: {
            hasToken: currentTokenState.hasToken,
            tokenLength: currentTokenState.tokenLength,
            tokenExpired: currentTokenState.tokenExpired,
            tokenUserId: currentTokenState.tokenUserId,
            userMatches: currentTokenState.userMatches,
            tokenError: currentTokenState.tokenError
          },
          diagnosis: tokenExpired 
            ? '🔴 Token is EXPIRED - backend should return 401 Unauthorized, not guest sessions'
            : tokenError
            ? `🔴 Token decode error: ${tokenError} - backend cannot validate invalid token`
            : tokenUserId && user.id && tokenUserId.toString() !== user.id.toString()
            ? `🔴 Token user ID (${tokenUserId}) does not match stored user ID (${user.id}) - wrong user's token`
            : !tokenFromRequest || tokenFromRequest.length < 50
            ? '🔴 Token is too short or missing - invalid token format'
            : '🔴 Backend is ignoring Authorization header and returning guest sessions. Backend issue: token validation not working.'
        });
        
        // Additional check: verify the token in the request matches the stored token
        const storedToken = getAccessToken();
        if (storedToken && tokenFromRequest) {
          const tokensMatch = storedToken === tokenFromRequest;
          if (!tokensMatch) {
            console.error('❌ CRITICAL: Token in request does not match stored token!', {
              storedTokenLength: storedToken.length,
              requestTokenLength: tokenFromRequest.length,
              storedTokenPreview: storedToken.substring(0, 30) + '...',
              requestTokenPreview: tokenFromRequest.substring(0, 30) + '...',
              issue: 'Token mismatch - request is using a different token than what is stored'
            });
          }
        }
      }
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    
    // Handle 401 errors with token refresh
    if (error.response?.status === 401 && !originalRequest._retry && originalRequest.auth !== false) {
      originalRequest._retry = true;
      
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        const token = getAccessToken();
        if (token && originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${token}`;
        }
        return axiosInstance(originalRequest);
      }
    }
    
    // Handle network errors
    if (!error.response) {
      if (error.message.includes("CORS") || error.message.includes("Network Error")) {
        const url = originalRequest?.url || "unknown";
        throw new Error(
          `CORS error: The API server is not allowing requests from this origin. Please contact the administrator to configure CORS headers.`
        );
      }
      throw new Error(
        `Network error: Unable to connect to the server. Please check your internet connection and try again.`
      );
    }
    
    // Handle error responses
    const status = error.response.status;
    const errorDetail = error.response.data;
    const message = extractErrorMessage(errorDetail, error.response.statusText);
    
    // Debug logging for chat sessions errors
    if (originalRequest?.url?.includes('/chat/sessions')) {
      const user = getStoredUser();
      console.error('❌ Chat sessions API error:', {
        status,
        message,
        url: originalRequest.url,
        userId: user?.id,
        userEmail: user?.email,
        hadAuthHeader: !!originalRequest.headers?.Authorization,
        errorDetail
      });
    }
    
    // Special handling for login endpoint
    if (status === 401 && originalRequest?.url?.includes("/login") && originalRequest.auth === false) {
      throw new Error(message || "Invalid email or password");
    }
    
    throw new Error(message || `Request failed with status ${status}`);
  }
);

export default axiosInstance;

