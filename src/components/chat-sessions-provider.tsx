"use client";

import * as React from "react";
import { listChatSessions, ChatSessionSummary } from "@/lib/chat";
import { isGuestUser, getCurrentUser } from "@/lib/auth-state";
import { getStoredUser } from "@/lib/auth";

type Session = ChatSessionSummary;

type ChatSessionsContextValue = {
  sessions: Session[];
  loading: boolean;
  refreshSessions: () => Promise<void>;
  upsertSession: (session: Session) => void;
  removeSession: (sessionId: string) => void;
  forceRefresh: () => Promise<void>;
};

export const ChatSessionsContext = React.createContext<ChatSessionsContextValue | undefined>(undefined);

export function ChatSessionsProvider({ children }: { children: React.ReactNode }) {
  const [sessions, setSessions] = React.useState<Session[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  // Track current user ID to detect user changes
  const [currentUserId, setCurrentUserId] = React.useState<string | number | null>(null);
  // Ref to track if we're currently fetching to prevent duplicate requests
  const isFetchingRef = React.useRef(false);
  // Ref to track the last user ID we fetched for
  const lastFetchedUserIdRef = React.useRef<string | number | null>(null);
  // Ref to track pending fetch timeout to debounce rapid changes
  const fetchTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const refreshSessions = React.useCallback(async () => {
    // Prevent duplicate concurrent fetches
    if (isFetchingRef.current) {
      console.log('⏸️ Already fetching sessions, skipping duplicate request');
      return;
    }

    const currentUser = getStoredUser();
    const userId = currentUser?.id ?? null;
    
    // If we already fetched for this user, skip
    if (lastFetchedUserIdRef.current === userId && userId !== null) {
      console.log('⏸️ Already fetched sessions for this user, skipping');
      return;
    }

    // CRITICAL: Verify the user hasn't changed during the fetch
    // Store the user ID at the start of the fetch
    const fetchUserId = userId;
    
    isFetchingRef.current = true;
    setLoading(true);
    try {
      // Verify we're fetching for the correct user
      const isGuest = isGuestUser();
      
      console.log('Fetching chat sessions', { 
        userId: currentUser?.id, 
        email: currentUser?.email,
        isGuest,
        fetchUserId
      });
      
      const data = await listChatSessions({ with_messages: true });
      
      // CRITICAL: Before setting sessions, verify the user hasn't changed
      const currentUserAfterFetch = getStoredUser();
      const currentUserIdAfterFetch = currentUserAfterFetch?.id ?? null;
      
      if (fetchUserId !== currentUserIdAfterFetch) {
        console.warn('⚠️ User changed during fetch - discarding results', {
          fetchUserId,
          currentUserIdAfterFetch
        });
        // Don't set sessions if user changed during fetch
        return;
      }
      
      // Always log for debugging
      console.log('📋 Received chat sessions:', { 
        count: data.length,
        sessionIds: data.map(s => s.id),
        userId: currentUser?.id,
        userEmail: currentUser?.email,
        userRegion: currentUser?.region,
        isGuest,
        sessions: data.map(s => ({ id: s.id, title: s.title, created_at: s.created_at }))
      });
      
      // Update last fetched user ID
      lastFetchedUserIdRef.current = fetchUserId;
      
      // Merge backend data with existing sessions to preserve optimistically added sessions
      // This ensures that sessions added via upsertSession aren't lost when refreshSessions is called
      setSessions((prevSessions) => {
        const backendSessions = data.map((s) => ({ 
          id: s.id, 
          title: s.title || "Untitled",
          created_at: s.created_at,
          messages: s.messages || []
        }));
        
        // Create a map of backend sessions by ID
        const backendMap = new Map(backendSessions.map(s => [s.id, s]));
        
        // Merge: use backend data if available, otherwise keep existing optimistic sessions
        const merged = new Map<string, Session>();
        
        // First, add all backend sessions
        backendSessions.forEach(s => merged.set(s.id, s));
        
        // Then, add any existing sessions that aren't in backend (optimistic/new sessions)
        prevSessions.forEach(s => {
          if (!merged.has(s.id)) {
            merged.set(s.id, s);
          }
        });
        
        // Convert back to array and sort by created_at (newest first)
        const result = Array.from(merged.values()).sort((a, b) => {
          const dateA = new Date(a.created_at).getTime();
          const dateB = new Date(b.created_at).getTime();
          return dateB - dateA;
        }).slice(0, 10);
        
        console.log('🔄 Merged sessions:', {
          backendCount: backendSessions.length,
          previousCount: prevSessions.length,
          mergedCount: result.length,
          sessionIds: result.map(s => s.id)
        });
        
        return result;
      });
    } catch (error) {
      // Log error for debugging
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.warn("Failed to load chat sessions:", errorMessage);
      
      // For guest users, API might fail - that's okay, keep existing sessions
      if (isGuestUser()) {
        // Guest users: keep existing sessions, API failure is expected
        console.log("Guest user - keeping existing local sessions");
        // Don't clear sessions, just keep what we have
      } else {
        // For logged-in users, handle different error types
        const isAuthError = errorMessage.includes("401") || 
                           errorMessage.includes("403") || 
                           errorMessage.includes("Unauthorized") || 
                           errorMessage.includes("Forbidden");
        
        if (isAuthError) {
          // Clear sessions on auth errors (token expired, etc.)
          console.warn("Authentication error - clearing sessions");
          setSessions([]);
        } else {
          // For other errors (network, 500, etc.), keep existing sessions
          // This allows users to still see their local sessions even if API fails
          console.log("Non-auth error - keeping existing sessions");
        }
      }
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  }, []);

  const upsertSession = React.useCallback((session: Session) => {
    console.log('🔄 upsertSession called:', { 
      sessionId: session.id, 
      title: session.title, 
      messageCount: session.messages?.length || 0,
      hasMessages: !!session.messages && session.messages.length > 0
    });
    setSessions((prev) => {
      const existing = prev.find((s) => s.id === session.id);
      if (existing) {
        const updated = prev.map((s) => (s.id === session.id ? { ...s, ...session } : s));
        console.log('✅ Updated existing session. Total sessions:', updated.length);
        return updated;
      }
      const newSessions = [session, ...prev].slice(0, 10);
      console.log('✅ Added new session. Total sessions:', newSessions.length);
      return newSessions;
    });
  }, []);

  const removeSession = React.useCallback((sessionId: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  }, []);

  // Force refresh - resets fetch tracking to ensure a fresh fetch
  const forceRefresh = React.useCallback(async () => {
    lastFetchedUserIdRef.current = null;
    isFetchingRef.current = false;
    await refreshSessions();
  }, [refreshSessions]);

  // Track user changes and clear sessions when user changes
  React.useEffect(() => {
    // Clear any pending timeout first to prevent race conditions
    if (fetchTimeoutRef.current) {
      clearTimeout(fetchTimeoutRef.current);
      fetchTimeoutRef.current = null;
    }
    
    const user = getStoredUser();
    const userId = user?.id ?? null;
    const isGuest = isGuestUser();
    
    // If user ID changed (different user logged in or logged out), clear sessions immediately
    // This handles: User A -> logout (null) -> User B login
    if (currentUserId !== userId) {
      console.log("🔄 User changed - clearing sessions", { 
        from: currentUserId, 
        to: userId,
        toEmail: user?.email
      });
      
      // CRITICAL: Clear sessions IMMEDIATELY and cancel any in-flight fetches
      setSessions([]);
      setLoading(true);
      // Reset fetch tracking when user changes - this will cancel any ongoing fetches
      lastFetchedUserIdRef.current = null;
      isFetchingRef.current = false;
      
      // Update current user ID immediately
      setCurrentUserId(userId);
      
      // Only fetch if user is logged in (not guest and not null)
      if (userId && !isGuest) {
        // Debounce the fetch to prevent rapid-fire requests
        // Use a longer delay to ensure token is saved and state is stable
        fetchTimeoutRef.current = setTimeout(() => {
          // Triple-check: user hasn't changed, we're not fetching, and we haven't already fetched
          const currentUser = getStoredUser();
          const currentUserIdCheck = currentUser?.id ?? null;
          
          if (
            currentUserIdCheck === userId && 
            !isFetchingRef.current && 
            lastFetchedUserIdRef.current !== userId
          ) {
            void refreshSessions();
          }
          fetchTimeoutRef.current = null;
        }, 100); // Increased debounce delay to ensure token is saved
      } else {
        // User logged out or is guest - ensure sessions are cleared
        setSessions([]);
        setLoading(false);
        lastFetchedUserIdRef.current = null;
      }
    } else {
      // User ID hasn't changed, but check if we need to fetch (e.g., on initial mount)
      // Only fetch if we haven't already fetched for this user and we're not currently fetching
      if (userId && !isGuest && lastFetchedUserIdRef.current !== userId && !isFetchingRef.current) {
        // Initial load or sessions not yet fetched for this user
        // Small debounce to prevent rapid-fire requests
        fetchTimeoutRef.current = setTimeout(() => {
          const currentUser = getStoredUser();
          const currentUserIdCheck = currentUser?.id ?? null;
          
          if (
            currentUserIdCheck === userId && 
            !isFetchingRef.current && 
            lastFetchedUserIdRef.current !== userId
          ) {
            void refreshSessions();
          }
          fetchTimeoutRef.current = null;
        }, 100);
      }
    }
    
    // Cleanup timeout on unmount
    return () => {
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
        fetchTimeoutRef.current = null;
      }
    };
  }, [currentUserId, refreshSessions]);

  const value = React.useMemo(() => ({ sessions, loading, refreshSessions, upsertSession, removeSession, forceRefresh }), [sessions, loading, refreshSessions, upsertSession, removeSession, forceRefresh]);

  return <ChatSessionsContext.Provider value={value}>{children}</ChatSessionsContext.Provider>;
}

export function useChatSessions(): ChatSessionsContextValue {
  const ctx = React.useContext(ChatSessionsContext);
  if (!ctx) throw new Error("useChatSessions must be used within ChatSessionsProvider");
  return ctx;
}


