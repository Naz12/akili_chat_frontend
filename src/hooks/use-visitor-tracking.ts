"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import {
  getOrCreateSessionId,
  trackVisitor,
  updateVisitorActivity,
  extractUTMParams,
  getBrowserInfo,
  regenerateSessionId,
  type TrackVisitorPayload,
} from "@/lib/visitor-tracking";
import { API_BASE_URL } from "@/lib/config";
import { isUserLoggedIn, getCurrentUser } from "@/lib/auth-state";
import { getStoredUser } from "@/lib/api-client";

/**
 * Hook for tracking visitor analytics
 * Tracks page views on route changes and updates activity periodically
 */
export function useVisitorTracking() {
  const pathname = usePathname();
  const sessionIdRef = React.useRef<string | null>(null);
  const activityIntervalRef = React.useRef<NodeJS.Timeout | null>(null);
  const lastTrackedPathRef = React.useRef<string | null>(null);
  const lastUserIdRef = React.useRef<number | string | null>(null);

  // Initialize session ID on mount
  React.useEffect(() => {
    sessionIdRef.current = getOrCreateSessionId();
    const currentUser = getStoredUser();
    lastUserIdRef.current = currentUser?.id ?? null;
  }, []);

  // Monitor user changes and regenerate session ID when user changes
  React.useEffect(() => {
    const checkUserChange = () => {
      const currentUser = getStoredUser();
      const currentUserId = currentUser?.id ?? null;

      // If user changed (different user logged in or logged out), regenerate session ID
      if (lastUserIdRef.current !== null && lastUserIdRef.current !== currentUserId) {
        console.log("User changed - regenerating visitor session ID", {
          from: lastUserIdRef.current,
          to: currentUserId,
        });
        sessionIdRef.current = regenerateSessionId();
        // Reset last tracked path so new user's first page view is tracked
        lastTrackedPathRef.current = null;
      }

      lastUserIdRef.current = currentUserId;
    };

    // Check immediately
    checkUserChange();

    // Check periodically (every 2 seconds) to catch login/logout events
    const interval = setInterval(checkUserChange, 2000);

    return () => clearInterval(interval);
  }, []);

  // Track page view on route change
  React.useEffect(() => {
    if (!sessionIdRef.current || pathname === lastTrackedPathRef.current) {
      return;
    }

    const trackPageView = async () => {
      try {
        const utmParams = extractUTMParams();
        const browserInfo = getBrowserInfo();
        const isLoggedIn = isUserLoggedIn();
        const user = getCurrentUser();

        const payload: TrackVisitorPayload = {
          session_id: sessionIdRef.current || undefined,
          ...browserInfo,
          ...utmParams,
          metadata: {
            page_name: pathname,
            page_title: typeof document !== "undefined" ? document.title : "",
            is_authenticated: isLoggedIn,
            user_id: user?.id || null,
            user_email: user?.email || null,
          },
        };

        // Include auth header if user is logged in so backend can identify authenticated users
        const response = await trackVisitor(payload, isLoggedIn);

        // Update session ID if server generated a new one
        if (response.success && response.session_id && response.session_id !== sessionIdRef.current) {
          sessionIdRef.current = response.session_id;
        }

        lastTrackedPathRef.current = pathname;
      } catch (error) {
        // Silently fail - tracking shouldn't break the app
        console.error("Visitor tracking error:", error);
      }
    };

    trackPageView();
  }, [pathname]);

  // Start activity tracking (update every 30 seconds)
  React.useEffect(() => {
    if (!sessionIdRef.current) {
      return;
    }

    const updateActivity = async () => {
      try {
        if (sessionIdRef.current) {
          await updateVisitorActivity(sessionIdRef.current);
        }
      } catch (error) {
        // Silently fail - activity tracking shouldn't break the app
        console.error("Activity update error:", error);
      }
    };

    // Update immediately
    updateActivity();

    // Then update every 30 seconds
    activityIntervalRef.current = setInterval(updateActivity, 30000);

    // Cleanup on unmount
    return () => {
      if (activityIntervalRef.current) {
        clearInterval(activityIntervalRef.current);
        activityIntervalRef.current = null;
      }
    };
  }, []);

  // Track page unload (optional - for final activity update)
  React.useEffect(() => {
    const handleBeforeUnload = () => {
      // Use sendBeacon for reliable tracking on page unload
      // Note: sendBeacon doesn't support custom headers, so we include session_id in body
      if (sessionIdRef.current && typeof navigator !== "undefined" && navigator.sendBeacon) {
        try {
          const blob = new Blob(
            [JSON.stringify({ session_id: sessionIdRef.current })],
            { type: "application/json" }
          );
          navigator.sendBeacon(`${API_BASE_URL}/visitors/activity`, blob);
        } catch (error) {
          // Silently fail
          console.error("Beacon send error:", error);
        }
      }
    };

    if (typeof window !== "undefined") {
      window.addEventListener("beforeunload", handleBeforeUnload);

      return () => {
        window.removeEventListener("beforeunload", handleBeforeUnload);
      };
    }
  }, []);

  return {
    sessionId: sessionIdRef.current,
  };
}

