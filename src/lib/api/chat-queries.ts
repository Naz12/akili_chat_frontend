"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { listChatSessions, getSessionMessages, deleteSession, renameSession, sendChatMessage, type ChatSessionSummary, type ChatSessionMessage } from "./chat";

// Query keys - centralized for consistency
export const chatKeys = {
  all: ["chats"] as const,
  sessions: () => [...chatKeys.all, "sessions"] as const,
  session: (id: string) => [...chatKeys.sessions(), id] as const,
  messages: (sessionId: string) => [...chatKeys.session(sessionId), "messages"] as const,
};

// Hook to fetch chat sessions
export function useChatSessions(options?: { with_messages?: boolean }) {
  return useQuery({
    queryKey: chatKeys.sessions(),
    queryFn: () => listChatSessions({ with_messages: options?.with_messages ?? true }),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes (formerly cacheTime)
  });
}

// Hook to fetch messages for a specific session
export function useSessionMessages(sessionId: string | null) {
  const queryClient = useQueryClient();
  
  // Check if session exists in the sessions list OR if we have cached messages
  // This prevents the query from being disabled when sessions are refetching
  // Also check if sessions list has been loaded to distinguish temporary IDs from real ones
  const sessionExists = React.useMemo(() => {
    if (!sessionId) return false;
    const sessions = queryClient.getQueryData<ChatSessionSummary[]>(chatKeys.sessions());
    const hasSession = sessions?.some((s) => s.id === sessionId) ?? false;
    
    // If we have cached messages, keep the query enabled even if session doesn't exist in list yet
    // This prevents shimmer when sessions are being refetched after creating a new session
    const cachedMessages = queryClient.getQueryData(chatKeys.messages(sessionId));
    const hasCachedMessages = Array.isArray(cachedMessages) && cachedMessages.length > 0;
    
    // Always enable if session exists in list or we have cached messages
    if (hasSession || hasCachedMessages) {
      return true;
    }
    
    // Check if sessions query has been loaded at least once
    const sessionsQueryState = queryClient.getQueryState(chatKeys.sessions());
    const sessionsListHasLoaded = sessionsQueryState?.status === 'success' || (sessionsQueryState?.dataUpdatedAt ?? 0) > 0;
    
    // If sessions list has been loaded and session is not in it, it's likely a temporary ID
    // Don't fetch messages for temporary IDs (they don't exist on backend yet)
    if (sessionsListHasLoaded && sessions !== undefined) {
      // Sessions list has loaded - if session is not in it, it's a temporary ID
      return false;
    }
    
    // Sessions list hasn't loaded yet - might be a real session on page refresh
    // Allow fetch to check if it's a real session
    return true;
  }, [sessionId, queryClient]);
  
  return useQuery({
    queryKey: chatKeys.messages(sessionId || ""),
    queryFn: async () => {
      try {
        return await getSessionMessages(sessionId!);
      } catch (error: any) {
        // Handle 404 gracefully - session doesn't exist yet (new chat)
        // This happens when a new chat ID is generated but no message has been sent yet
        if (error?.response?.status === 404) {
          return [];
        }
        throw error;
      }
    },
    enabled: !!sessionId && sessionExists, // Fetch if we have sessionId and session exists (or we have cache, or just have sessionId)
    staleTime: 1 * 60 * 1000, // 1 minute
    retry: (failureCount, error: any) => {
      // Don't retry on 404 errors (session doesn't exist yet)
      if (error?.response?.status === 404) return false;
      return failureCount < 3;
    },
  });
}

// Hook to get a single session from cache
export function useSession(sessionId: string | null) {
  const queryClient = useQueryClient();
  
  return useQuery({
    queryKey: chatKeys.session(sessionId || ""),
    queryFn: async () => {
      // Try to get from sessions list cache first
      const sessions = queryClient.getQueryData<ChatSessionSummary[]>(chatKeys.sessions());
      if (sessions) {
        const session = sessions.find((s) => s.id === sessionId);
        if (session) return session;
      }
      
      // If not found, fetch messages and construct session
      if (sessionId) {
        const messages = await getSessionMessages(sessionId);
        // Return a minimal session object
        return {
          id: sessionId,
          title: "Chat",
          created_at: new Date().toISOString(),
          messages,
        } as ChatSessionSummary;
      }
      return null;
    },
    enabled: !!sessionId,
  });
}

// Mutation: Delete session
export function useDeleteSession() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: deleteSession,
    onSuccess: () => {
      // Invalidate sessions list to refetch
      queryClient.invalidateQueries({ queryKey: chatKeys.sessions() });
    },
  });
}

// Mutation: Rename session
export function useRenameSession() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ sessionId, title }: { sessionId: string; title: string }) =>
      renameSession(sessionId, title),
    onSuccess: (data, variables) => {
      // Update the session in cache
      queryClient.setQueryData<ChatSessionSummary[]>(chatKeys.sessions(), (old) => {
        if (!old) return old;
        return old.map((s) => (s.id === variables.sessionId ? { ...s, title: data.title } : s));
      });
      // Also invalidate to ensure consistency
      queryClient.invalidateQueries({ queryKey: chatKeys.sessions() });
    },
  });
}

// Mutation: Send chat message
export function useSendChatMessage() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ message, sessionId, attachmentUrl }: { message: string; sessionId?: string; attachmentUrl?: string }) =>
      sendChatMessage({ message, session_id: sessionId, attachment_url: attachmentUrl }),
    onSuccess: (data, variables) => {
      // If this created a new session, invalidate sessions list
      if (data.session_id && !variables.sessionId) {
        // Delay invalidation to allow optimistic updates to be visible
        setTimeout(() => {
          queryClient.invalidateQueries({ queryKey: chatKeys.sessions() });
          // Use refetchQueries to keep cache visible during refetch
          queryClient.refetchQueries({ 
            queryKey: chatKeys.messages(data.session_id),
            type: 'active'
          });
        }, 100);
      } else if (data.session_id) {
        // Update existing session messages - refetch but keep cache visible
        setTimeout(() => {
          queryClient.refetchQueries({ 
            queryKey: chatKeys.messages(data.session_id),
            type: 'active'
          });
        }, 100);
      }
    },
    // Guest user handling is already done in sendChatMessage function
    // It automatically adds guest_uuid if user is a guest
  });
}

// Helper to derive title from AI response (for new sessions)
export function deriveTitleFromReply(text: string): string {
  const withoutCode = text.replace(/```[\s\S]*?```/g, "");
  const firstLine = withoutCode.split(/\r?\n/).find((l) => l.trim().length > 0) || "";
  const sentence = firstLine.split(/(?<=[.!?])\s+/)[0] || firstLine;
  const cleaned = sentence.replace(/[#*_>`~]/g, "").trim();
  const title = cleaned || "Chat";
  return title.length > 60 ? `${title.slice(0, 57)}...` : title;
}

