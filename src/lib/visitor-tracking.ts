/**
 * Visitor Tracking API
 * Public endpoints for tracking visitor analytics
 */

import { API_BASE_URL } from "./config";

// Storage key for session ID
const VISITOR_SESSION_ID_KEY = "visitor_session_id";

/**
 * Get or create visitor session ID
 */
export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") {
    return "";
  }

  let sessionId = localStorage.getItem(VISITOR_SESSION_ID_KEY);

  if (!sessionId) {
    // Generate new session ID: visitor_{random}_{timestamp}
    const random = Math.random().toString(36).substring(2, 15);
    const timestamp = Date.now();
    sessionId = `visitor_${random}_${timestamp}`;
    localStorage.setItem(VISITOR_SESSION_ID_KEY, sessionId);
  }

  return sessionId;
}

/**
 * Update stored session ID
 */
export function setSessionId(sessionId: string): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(VISITOR_SESSION_ID_KEY, sessionId);
  }
}

/**
 * Get current session ID
 */
export function getSessionId(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return localStorage.getItem(VISITOR_SESSION_ID_KEY);
}

/**
 * Clear visitor session ID
 * Should be called on logout to ensure new users get new session IDs
 */
export function clearSessionId(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(VISITOR_SESSION_ID_KEY);
  }
}

/**
 * Force regenerate session ID
 * Useful when user changes (logout/login with different account)
 */
export function regenerateSessionId(): string {
  clearSessionId();
  return getOrCreateSessionId();
}

export interface TrackVisitorPayload {
  session_id?: string;
  country?: string;
  country_name?: string;
  region?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  timezone?: string;
  language?: string;
  screen_resolution?: string;
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  metadata?: Record<string, unknown>;
}

export interface TrackVisitorResponse {
  success: boolean;
  session_id?: string;
  message?: string;
}

export interface UpdateActivityResponse {
  success: boolean;
  message?: string;
}

/**
 * Track visitor/page view
 * This is a public endpoint (no authentication required)
 * But we can optionally include Authorization header if user is logged in
 */
export async function trackVisitor(
  payload: TrackVisitorPayload,
  includeAuth?: boolean
): Promise<TrackVisitorResponse> {
  try {
    const sessionId = payload.session_id || getOrCreateSessionId();

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Session-ID": sessionId,
    };

    // Include Authorization header if user is logged in (optional)
    // This helps backend identify authenticated users vs guests
    if (includeAuth && typeof window !== "undefined") {
      const { getAccessToken } = await import("./api-client");
      const token = getAccessToken();
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
    }

    const response = await fetch(`${API_BASE_URL}/visitors/track`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...payload,
        session_id: sessionId,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    // Update session ID if server generated a new one
    if (data.success && data.session_id && data.session_id !== sessionId) {
      setSessionId(data.session_id);
    }

    return data;
  } catch (error) {
    // Don't throw - tracking failures shouldn't break the app
    console.error("Failed to track visitor:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Update visitor activity
 * This should be called periodically (every 30 seconds) while user is active
 * This is a public endpoint (no authentication required)
 */
export async function updateVisitorActivity(
  sessionId: string
): Promise<UpdateActivityResponse> {
  try {
    if (!sessionId) {
      return {
        success: false,
        message: "Session ID required",
      };
    }

    const response = await fetch(`${API_BASE_URL}/visitors/activity`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Session-ID": sessionId,
      },
      body: JSON.stringify({
        session_id: sessionId,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    // Don't throw - tracking failures shouldn't break the app
    console.error("Failed to update visitor activity:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Extract UTM parameters from URL
 */
export function extractUTMParams(): {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
} {
  if (typeof window === "undefined") {
    return {};
  }

  const urlParams = new URLSearchParams(window.location.search);
  return {
    utm_source: urlParams.get("utm_source") || undefined,
    utm_medium: urlParams.get("utm_medium") || undefined,
    utm_campaign: urlParams.get("utm_campaign") || undefined,
    utm_term: urlParams.get("utm_term") || undefined,
    utm_content: urlParams.get("utm_content") || undefined,
  };
}

/**
 * Get browser information for tracking
 */
export function getBrowserInfo(): {
  screen_resolution: string;
  language: string;
  timezone: string;
  referrer: string | null;
} {
  if (typeof window === "undefined") {
    return {
      screen_resolution: "",
      language: "",
      timezone: "",
      referrer: null,
    };
  }

  return {
    screen_resolution: `${window.screen.width}x${window.screen.height}`,
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    referrer: document.referrer || null,
  };
}

