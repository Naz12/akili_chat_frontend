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
  
  // Check if session exists in the sessions list
  const sessionExists = React.useMemo(() => {
    if (!sessionId) return false;
    const sessions = queryClient.getQueryData<ChatSessionSummary[]>(chatKeys.sessions());
    return sessions?.some((s) => s.id === sessionId) ?? false;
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
    enabled: !!sessionId && sessionExists, // Only fetch if session exists in sessions list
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
        queryClient.invalidateQueries({ queryKey: chatKeys.sessions() });
        // Also fetch messages for the new session
        queryClient.invalidateQueries({ queryKey: chatKeys.messages(data.session_id) });
      } else if (data.session_id) {
        // Update existing session messages - refetch to get the new message
        queryClient.invalidateQueries({ queryKey: chatKeys.messages(data.session_id) });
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

