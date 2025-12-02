import axiosInstance from "./axios-client";
import { saveTokens, setStoredUser, clearTokens, type User } from "../api-client";
import { clearGuestUUID } from "../guest";
import { getUserRegion } from "../config";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
  region: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token?: string;
  user?: User;
}

export async function login(payload: LoginPayload): Promise<AuthResponse> {
  const res = await axiosInstance.post<AuthResponse>("/login", payload, { auth: false } as any);
  
  // CRITICAL: Clear guest UUID FIRST before saving tokens
  // This prevents guest UUID from being sent in subsequent requests
  clearGuestUUID();
  
  // Save tokens - this must happen synchronously before any other API calls
  if (!res.data.access_token) {
    throw new Error("Login response missing access_token");
  }
  saveTokens({ access_token: res.data.access_token, refresh_token: res.data.refresh_token });
  
  // Save user data
  if (res.data.user) setStoredUser(res.data.user);
  
  // Verify token was stored correctly and decode it to verify it's valid
  const { getAccessToken } = await import("../api-client");
  const storedToken = getAccessToken();
  if (!storedToken) {
    console.error("❌ Token was not stored after login!");
  } else {
    // Decode token to verify it's valid and extract user info
    let tokenDecoded: any = null;
    let tokenError: string | null = null;
    let tokenUserId: number | string | null = null;
    let tokenExpired = false;
    
    try {
      const parts = storedToken.split('.');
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
    
    const userMatches = tokenUserId && res.data.user?.id 
      ? tokenUserId.toString() === res.data.user.id.toString() 
      : false;
    
    console.log("✅ Token stored successfully after login", { 
      tokenLength: storedToken.length,
      tokenPreview: `${storedToken.substring(0, 20)}...`,
      tokenDecoded: tokenDecoded ? {
        tokenUserId,
        storedUserId: res.data.user?.id,
        userMatches,
        exp: tokenDecoded.exp,
        expDate: tokenDecoded.exp ? new Date(tokenDecoded.exp * 1000).toISOString() : null,
        iat: tokenDecoded.iat,
        iatDate: tokenDecoded.iat ? new Date(tokenDecoded.iat * 1000).toISOString() : null,
        isExpired: tokenExpired
      } : null,
      tokenError,
      warning: tokenExpired ? '⚠️ Token is already expired!' : 
               !userMatches ? '⚠️ Token user ID does not match stored user ID!' : 
               tokenError ? `⚠️ Token decode error: ${tokenError}` : null
    });
    
    if (tokenExpired) {
      console.error("❌ CRITICAL: Token is expired immediately after login!");
    }
    if (!userMatches && tokenUserId && res.data.user?.id) {
      console.error("❌ CRITICAL: Token user ID does not match stored user ID!", {
        tokenUserId,
        storedUserId: res.data.user.id
      });
    }
  }
  
  return res.data;
}

export async function signup(payload: SignupPayload): Promise<AuthResponse> {
  const res = await axiosInstance.post<AuthResponse>("/register", payload, { auth: false } as any);
  saveTokens({ access_token: res.data.access_token, refresh_token: res.data.refresh_token });
  if (res.data.user) setStoredUser(res.data.user);
  clearGuestUUID();
  return res.data;
}

export async function loginWithGoogle(payload: { id_token: string; region: string }): Promise<AuthResponse> {
  const res = await axiosInstance.post<AuthResponse>("/login/google", payload, { auth: false } as any);
  saveTokens({ access_token: res.data.access_token, refresh_token: res.data.refresh_token });
  if (res.data.user) setStoredUser(res.data.user);
  clearGuestUUID();
  return res.data;
}

export async function logout(): Promise<{ message: string } | string> {
  const region = getUserRegion();
  try {
    const res = await axiosInstance.post<{ message: string } | string>(`/${region}/logout`);
    clearTokens();
    clearGuestUUID();
    // Clear visitor session ID so new users get new session IDs
    const { clearSessionId } = await import("../visitor-tracking");
    clearSessionId();
    return res.data;
  } catch (error) {
    // Even if API fails (e.g., 500 error), clear local session to complete client logout
    clearTokens();
    clearGuestUUID();
    // Clear visitor session ID so new users get new session IDs
    const { clearSessionId } = await import("../visitor-tracking");
    clearSessionId();
    
    if (process.env.NODE_ENV === 'development') {
      console.warn('Logout API call failed, but local session cleared:', error);
    }
    
    return { message: "Logged out locally" };
  }
}

export async function sendResetCode(payload: { email: string }): Promise<{ message: string }> {
  const res = await axiosInstance.post<{ message: string }>("/send-reset-code", payload, { auth: false } as any);
  return res.data;
}

export async function resetPasswordWithCode(payload: {
  email: string;
  code: string;
  password: string;
  password_confirmation: string;
}): Promise<{ message: string }> {
  const res = await axiosInstance.post<{ message: string }>("/reset-password-code", payload, { auth: false } as any);
  return res.data;
}

// New endpoints using the notification system
// Use region prefix format: /local/forgot-password (buildApiUrl will add /api/v1 base)
export async function forgotPassword(payload: { email: string }): Promise<{ message: string; success: boolean }> {
  const region = getUserRegion();
  const res = await axiosInstance.post<{ message: string; success: boolean }>(`/${region}/forgot-password`, payload, { auth: false } as any);
  return res.data;
}

export async function resetPassword(payload: {
  email: string;
  code: string;
  password: string;
  password_confirmation: string;
}): Promise<{ message: string; success: boolean }> {
  const region = getUserRegion();
  const res = await axiosInstance.post<{ message: string; success: boolean }>(`/${region}/reset-password`, payload, { auth: false } as any);
  return res.data;
}

