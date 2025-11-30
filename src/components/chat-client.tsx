"use client";

import * as React from "react";
import { Suspense } from "react";
 
import { ChatBubble, type ChatMessage } from "@/components/chat-bubble";
import { SuggestionPills } from "@/components/suggestion-pills";
import { Skeleton } from "@/components/ui/skeleton";
import { ChatInput } from "@/components/chat-input";
import { ScrollArea } from "@/components/ui/scroll-area";
 
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { useSessionMessages, useSendChatMessage, useChatSessions, chatKeys, deriveTitleFromReply } from "@/lib/api/chat-queries";
import { useChatStore, useSyncChatWithURL } from "@/stores/chat-store";
import { getStoredUser } from "@/lib/auth";
import { usePullToRefresh } from "@/hooks/use-pull-to-refresh";
import { useChatURLState, useBrowserNavigation } from "@/hooks/use-url-state";
import { useNavigation } from "@/hooks/use-navigation";
import { useI18n } from "@/lib/i18n/context";
import { useQueryClient } from "@tanstack/react-query";

type Chat = { 
  id: string; 
  title: string; 
  messages: ChatMessage[]; 
  sessionId?: string;
  // Genius-mode metadata
  lastWorkflow?: {
    type: string;
    steps: number;
    total_time: string;
  };
  lastSuggestions?: Array<{
    type: string;
    icon: string;
    text: string;
    action: string;
  }>;
};

// Removed useAssistant - now using useSendChatMessage mutation hook
// Guest user handling is preserved in sendChatMessage function (automatically adds guest_uuid)

function parseQuotedMessage(content: string): { content: string; quotedMessage?: { id: string; content: string; role: "user" | "assistant" } } {
  // Check if this is a quoted message format: """[ref:ID]\n...content...\n"""\n\nreply
  const quotedMatch = content.match(/^"""\[ref:([^\]]+)\]\n([\s\S]*?)\n"""\n\n(.+)$/);
  
  if (quotedMatch) {
    const [, refId, quotedContent, replyContent] = quotedMatch;
    return {
      content: replyContent,
      quotedMessage: {
        id: refId,
        content: quotedContent,
        role: "assistant" as const // Assuming we're replying to assistant messages
      }
    };
  }
  
  // Return as regular message if no quoted format detected
  return { content };
}

// Inner component that uses useSearchParams
function ChatClientContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  
  // Get active chat ID from URL (source of truth)
  const activeChatId = searchParams.get("c");
  
  // Sync chat store with URL
  useSyncChatWithURL();
  
  // Get chat state from Zustand
  const { replyTo, setReplyTo } = useChatStore();
  
  // React Query hooks
  const { data: messages = [], isLoading: isLoadingMessages } = useSessionMessages(activeChatId);
  const { data: sessions = [] } = useChatSessions();
  const sendMessageMutation = useSendChatMessage();
  
  // Get cached messages as fallback if query is disabled but we have cache
  const cachedMessagesFallback = React.useMemo(() => {
    if (!activeChatId) return [];
    const cached = queryClient.getQueryData(chatKeys.messages(activeChatId));
    return Array.isArray(cached) ? cached : [];
  }, [activeChatId, queryClient]);
  
  // Use cached messages if query messages are empty but we have cache
  // This prevents empty state when query is temporarily disabled during refetch
  const effectiveMessages = messages.length > 0 ? messages : cachedMessagesFallback;
  
  // Local state
  const [user, setUser] = React.useState<ReturnType<typeof getStoredUser>>(null);
  const chatInputRef = React.useRef<{ focus: () => void }>(null);
  const [lastWorkflow, setLastWorkflow] = React.useState<any>(null);
  const [lastSuggestions, setLastSuggestions] = React.useState<any[]>([]);
  
  // URL state management
  const { state: urlState, updateStateImmediate } = useChatURLState();
  const isBackForward = useBrowserNavigation();
  const { navigate } = useNavigation();
  
  // Convert messages from API format to ChatMessage format
  // Use effectiveMessages which includes cached fallback
  const chatMessages: ChatMessage[] = React.useMemo(() => {
    return effectiveMessages.map((m) => {
      const parsed = parseQuotedMessage(m.content);
      return {
        id: String(m.id),
        role: m.role as ChatMessage["role"],
        content: parsed.content,
        quotedMessage: parsed.quotedMessage,
      };
    });
  }, [effectiveMessages]);
  
  // Get current session info
  const currentSession = React.useMemo(() => {
    return sessions.find((s) => s.id === activeChatId);
  }, [sessions, activeChatId]);
  
  // Pull to refresh functionality
  const { elementRef: pullToRefreshRef } = usePullToRefresh({
    onRefresh: async () => {
      // Refresh chat sessions
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate refresh delay
      // You can add actual refresh logic here if needed
    },
    enabled: true,
  });
  const toTwoLinePreview = React.useCallback((content: string): string => {
    const normalized = content.replace(/```[\s\S]*?```/g, "");
    const lines = normalized.split(/\r?\n/);
    const firstTwo = lines.slice(0, 2).join("\n");
    const needsEllipsis = lines.length > 2 || normalized.length > firstTwo.length;
    return needsEllipsis ? `${firstTwo}\n ...` : firstTwo;
  }, []);


  // Active chat data - derived from React Query cache
  const active = React.useMemo(() => {
    if (!activeChatId) return null;
    return {
      id: activeChatId,
      title: currentSession?.title || "New Chat",
      messages: chatMessages,
      sessionId: activeChatId,
    };
  }, [activeChatId, currentSession, chatMessages]);

  // Get user information
  React.useEffect(() => {
    setUser(getStoredUser());
  }, []);

  // Focus input when reply is set
  React.useEffect(() => {
    if (replyTo) {
      // Small delay to ensure the reply UI is rendered
      setTimeout(() => {
        chatInputRef.current?.focus();
      }, 100);
    }
  }, [replyTo]);

  // Send message handler - uses React Query mutation
  const onSend = async (value: string, attachmentUrl?: string) => {
    // If no active chat ID, create a new one
    if (!activeChatId) {
      const newChatId = crypto.randomUUID();
      try {
        router.replace(`/chat?c=${newChatId}`);
      } catch {}
      return;
    }
    
    // Prepare message content (with quoted content if replying)
    const messageContent = replyTo && replyTo.role === "assistant"
      ? `"""[ref:${replyTo.id}]\n${replyTo.content}\n"""\n\n${value}`
      : value;
    
    // Optimistically add user message to UI
    const userMsg: ChatMessage = replyTo && replyTo.role === "assistant"
      ? {
          id: crypto.randomUUID(),
          role: "user",
          content: value,
          quotedMessage: {
            id: replyTo.id,
            content: replyTo.content,
            role: replyTo.role
          }
        }
      : { id: crypto.randomUUID(), role: "user", content: value };
    
    // Optimistically update messages cache
    queryClient.setQueryData(chatKeys.messages(activeChatId), (old: any[] = []) => [
      ...old,
      {
        id: userMsg.id,
        role: "user",
        content: messageContent, // Send quoted version to backend
        created_at: new Date().toISOString(),
      },
    ]);
    
    const prevSessionId = activeChatId; // Current chat ID (might be temp UUID)
    const isNewChat = !currentSession; // No session means it's a new chat
    
    try {
      // Send message using React Query mutation
      const result = await sendMessageMutation.mutateAsync({
        message: messageContent,
        sessionId: isNewChat ? undefined : prevSessionId,
        attachmentUrl,
      });
      
      // Store genius-mode metadata
      setLastWorkflow(result.workflow);
      setLastSuggestions(result.suggestions || []);
      
      // Clear reply state
      setReplyTo(null);
      
      // If this created a new session, update URL and invalidate queries
      if (result.session_id && isNewChat) {
        const title = deriveTitleFromReply(result.message.content);
        
        // Update URL to use backend session ID (URL is source of truth)
        try {
          router.replace(`/chat?c=${result.session_id}`);
        } catch {}
        
        // Optimistically update sessions cache with new session
        queryClient.setQueryData(chatKeys.sessions(), (old: any[] = []) => {
          const newSession = {
            id: result.session_id,
            title: title || "New Chat",
            created_at: new Date().toISOString(),
            messages: [
              {
                id: userMsg.id,
                role: "user",
                content: value, // Display version (without quoted format)
                created_at: new Date().toISOString(),
              },
              {
                id: crypto.randomUUID(),
                role: "assistant",
                content: result.message.content,
                created_at: new Date().toISOString(),
              },
            ],
          };
          return [newSession, ...(old || [])].slice(0, 10);
        });
        
        // Ensure messages cache has the optimistic updates before invalidating
        // This prevents shimmer from appearing during refetch
        queryClient.setQueryData(chatKeys.messages(result.session_id), [
          {
            id: userMsg.id,
            role: "user",
            content: messageContent, // Send quoted version to backend
            created_at: new Date().toISOString(),
          },
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: result.message.content,
            created_at: new Date().toISOString(),
          },
        ]);
        
        // Refetch queries to get correct data from backend
        // Use refetchQueries instead of invalidateQueries to keep cache visible during refetch
        // This prevents the shimmer from appearing
        setTimeout(() => {
          queryClient.invalidateQueries({ queryKey: chatKeys.sessions() });
          // Refetch messages but keep cache visible (don't clear it)
          queryClient.refetchQueries({ 
            queryKey: chatKeys.messages(result.session_id),
            type: 'active' // Only refetch active queries
          });
        }, 100);
      } else {
        // Existing session - add AI message optimistically
        queryClient.setQueryData(chatKeys.messages(activeChatId), (old: any[] = []) => [
          ...old,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: result.message.content,
            created_at: new Date().toISOString(),
          },
        ]);
        
        // Invalidate to get correct message IDs from backend
        queryClient.invalidateQueries({ queryKey: chatKeys.messages(activeChatId) });
      }
    } catch (err: unknown) {
      // Remove optimistic user message on error
      queryClient.setQueryData(chatKeys.messages(activeChatId), (old: any[] = []) =>
        old.filter((m) => m.id !== userMsg.id)
      );
      
      // Show error message
      let errorMessage = "Failed to get response.";
      if (err instanceof Error) {
        errorMessage = err.message;
        if (errorMessage.includes("CORS")) {
          errorMessage = "Connection error: The server is not allowing requests from this domain. Please contact support.";
        } else if (errorMessage.includes("Network error") || errorMessage.includes("Failed to fetch")) {
          errorMessage = "Network error: Please check your internet connection and try again.";
        } else if (errorMessage.includes("500") || errorMessage.includes("Internal Server Error")) {
          errorMessage = "Server error: The server encountered an error. Please try again later.";
        } else if (errorMessage.includes("401") || errorMessage.includes("Unauthorized")) {
          errorMessage = "Authentication required. Please refresh the page or log in again.";
        } else if (errorMessage.includes("403") || errorMessage.includes("Forbidden")) {
          errorMessage = "You don't have permission to perform this action.";
        }
      }
      
      // Add error message to UI
      queryClient.setQueryData(chatKeys.messages(activeChatId), (old: any[] = []) => [
        ...old,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `⚠️ ${errorMessage}`,
          created_at: new Date().toISOString(),
        },
      ]);
    }
  };
  
  const isThinking = sendMessageMutation.isPending;

  // Handle new chat creation when no chat ID in URL
  React.useEffect(() => {
    if (!activeChatId) {
      // No chat ID in URL - create a new chat
      const newChatId = (typeof crypto !== "undefined" && crypto.randomUUID) 
        ? crypto.randomUUID() 
        : Math.random().toString(36).slice(2);
      try {
        router.replace(`/chat?c=${newChatId}`);
      } catch {}
    }
  }, [activeChatId, router]);

  // React Query automatically handles loading messages when activeChatId changes
  // useSessionMessages hook handles fetching, caching, and error states

  const messagesEndRef = React.useRef<HTMLDivElement | null>(null);
  
  // Auto-scroll to bottom when messages change
  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages.length, isThinking]);

  // Check if we have any messages (from query or cache)
  // This prevents shimmer from showing when we have optimistic updates
  const hasAnyMessages = React.useMemo(() => {
    return effectiveMessages.length > 0 || chatMessages.length > 0;
  }, [effectiveMessages, chatMessages]);

  // Only show shimmer if we're loading AND don't have any messages AND not currently sending
  // This prevents shimmer from appearing when:
  // 1. We have optimistic updates during session creation
  // 2. Backend response triggers query invalidation/refetch
  // 3. We're in the middle of sending a message
  // 4. We have cached messages even if query is disabled
  const shouldShowShimmer = isLoadingMessages && !hasAnyMessages && !isThinking;

  // Chat shimmer component
  const ChatShimmer = () => {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:gap-4 pb-48 sm:pb-56 px-4 sm:px-6">
        {/* AI message shimmer (left side) */}
        <div className="flex w-full items-start gap-2 sm:gap-3 px-2 sm:px-4 py-2 justify-start">
          <div className="group flex flex-col gap-1 w-full items-start">
            <div className="w-[95%] sm:w-[90%] radius-2xl radius-bl-sm px-3 py-2.5 sm:px-4 sm:py-3.5 elevation-sm bg-card border border-border/50">
              <Skeleton className="h-4 w-full mb-2 bg-muted/50" />
              <Skeleton className="h-4 w-full mb-2 bg-muted/50" />
              <Skeleton className="h-4 w-full mb-2 bg-muted/50" />
              <Skeleton className="h-4 w-5/6 bg-muted/50" />
            </div>
          </div>
        </div>

        {/* User message shimmer (right side) */}
        <div className="flex w-full items-start gap-2 sm:gap-3 px-2 sm:px-4 py-2 justify-end">
          <div className="group flex flex-col gap-1 w-full items-end">
            <div className="w-auto max-w-[85%] sm:max-w-[75%] radius-2xl radius-br-sm px-3 py-2 sm:px-4 sm:py-3 elevation-sm bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700">
              <Skeleton className="h-4 w-32 bg-muted/50" />
            </div>
          </div>
        </div>

        {/* AI message shimmer (left side) - second */}
        <div className="flex w-full items-start gap-2 sm:gap-3 px-2 sm:px-4 py-2 justify-start">
          <div className="group flex flex-col gap-1 w-full items-start">
            <div className="w-[95%] sm:w-[90%] radius-2xl radius-bl-sm px-3 py-2.5 sm:px-4 sm:py-3.5 elevation-sm bg-card border border-border/50">
              <Skeleton className="h-4 w-full mb-2 bg-muted/50" />
              <Skeleton className="h-4 w-full mb-2 bg-muted/50" />
              <Skeleton className="h-4 w-full mb-2 bg-muted/50" />
              <Skeleton className="h-4 w-4/5 bg-muted/50" />
            </div>
          </div>
        </div>

        {/* User message shimmer (right side) - second */}
        <div className="flex w-full items-start gap-2 sm:gap-3 px-2 sm:px-4 py-2 justify-end">
          <div className="group flex flex-col gap-1 w-full items-end">
            <div className="w-auto max-w-[85%] sm:max-w-[75%] radius-2xl radius-br-sm px-3 py-2 sm:px-4 sm:py-3 elevation-sm bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700">
              <Skeleton className="h-4 w-40 bg-muted/50" />
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Welcome message component
  const WelcomeMessage = () => {
    if (!user?.name) return null;
    
    return (
      <div className="flex justify-center items-center h-full min-h-[400px] animate-fade-in">
        <div className="text-center max-w-md">
          <div className="text-responsive-2xl bg-gradient-to-r from-primary-600 to-accent-600 bg-clip-text text-transparent mb-3">
            Hey there, {user.name}! 👋
          </div>
          <div className="text-responsive-lg text-muted-foreground mb-6">
            What can I do for you today?
          </div>
          <div className="grid grid-cols-1 gap-3 text-responsive-sm">
            <div className="p-4 sm:p-3 radius-lg border border-border/50 bg-card/50 interactive-scale elevation-xs animate-fade-in touch-target">
              <div className="text-responsive-base font-medium">💡 Ask me anything</div>
              <div className="text-responsive-sm text-muted-foreground mt-1">Get help with coding, writing, or problem-solving</div>
            </div>
            <div className="p-4 sm:p-3 radius-lg border border-border/50 bg-card/50 interactive-scale elevation-xs animate-fade-in touch-target">
              <div className="text-responsive-base font-medium">🔍 Research & Analysis</div>
              <div className="text-responsive-sm text-muted-foreground mt-1">I can help you research topics and analyze information</div>
            </div>
            <div className="p-4 sm:p-3 radius-lg border border-border/50 bg-card/50 interactive-scale elevation-xs animate-fade-in touch-target">
              <div className="text-responsive-base font-medium">✍️ Creative Writing</div>
              <div className="text-responsive-sm text-muted-foreground mt-1">Need help with content creation or editing?</div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Early return after all hooks are called
  if (isLoadingMessages || !activeChatId) {
    return (
      <div className="w-full mx-auto grid min-h-0 flex-1 grid-rows-[1fr_auto] gap-2 sm:gap-4">
        <div className="min-h-0 h-full radius-md p-2 sm:p-4">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-16 w-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="sticky bottom-0 mx-auto w-full max-w-4xl bg-background/95 backdrop-blur-md safe-area-inset-bottom p-3 sm:p-4">
          <Skeleton className="h-12 sm:h-11 w-full" />
          <div className="mt-2 text-center">
            <Skeleton className="h-4 w-48 mx-auto" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full mx-auto flex flex-col h-full min-h-0">
      <div className="flex-1 min-h-0 overflow-hidden relative">
        <ScrollArea ref={pullToRefreshRef} className="h-full w-full radius-md pull-to-refresh ios-scroll-fix">
          {shouldShowShimmer ? (
            <ChatShimmer />
          ) : (
            <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:gap-4 pb-4 px-4 sm:px-6">
              {chatMessages.length === 0 ? (
                <WelcomeMessage />
              ) : (
                <>
                  {chatMessages.map((m) => (
                    <ChatBubble key={m.id} message={m} onReply={(msg) => setReplyTo(msg)} />
                  ))}
                  
                  {/* Display suggestions after the last message if available */}
                  {/* Note: Suggestions would need to be stored in session metadata or fetched separately */}
                  
                  {isThinking && (
                    <div className="flex justify-start animate-slide-in">
                      <div className="flex items-center gap-3 radius-2xl bg-card border border-border/50 px-4 py-3 text-sm elevation-sm">
                        <div className="flex gap-1">
                          <div className="h-2 w-2 animate-bounce rounded-full bg-gradient-to-r from-primary to-accent [animation-delay:-0.3s]"></div>
                          <div className="h-2 w-2 animate-bounce rounded-full bg-gradient-to-r from-primary to-accent [animation-delay:-0.15s]"></div>
                          <div className="h-2 w-2 animate-bounce rounded-full bg-gradient-to-r from-primary to-accent"></div>
                        </div>
                        <span className="text-body-sm text-muted-foreground font-medium">{t.chat.akiliIsThinking}</span>
                      </div>
                    </div>
                  )}
                </>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>
      </div>

      <div className="flex-shrink-0 z-40 w-full bg-background/95 backdrop-blur-md safe-area-inset-bottom border-t border-transparent">
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 pb-2 sm:pb-4 pt-2 border-0">
          <ChatInput
            ref={chatInputRef}
            onSend={onSend}
            disabled={isThinking}
            placeholder={chatMessages.length === 0 ? "What's on your mind today?" : undefined}
            replyTo={replyTo?.role === "assistant" ? { id: replyTo.id, preview: toTwoLinePreview(replyTo.content) } : undefined}
            onCancelReply={() => setReplyTo(null)}
          />
          <p className="mt-2.5 mb-2 text-center text-caption-md text-muted-foreground/70 transition-opacity">
            {t.chat.pressEnterToSend}
          </p>
        </div>
      </div>
    </div>
  );
}

// Export default with Suspense wrapper
export default function ChatClient() {
  return (
    <Suspense fallback={
      <div className="w-full mx-auto grid min-h-0 flex-1 grid-rows-[1fr_auto] gap-2 sm:gap-4">
        <div className="min-h-0 h-full radius-md p-2 sm:p-4">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-16 w-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="sticky bottom-0 mx-auto w-full max-w-4xl bg-background/95 backdrop-blur-md safe-area-inset-bottom p-3 sm:p-4">
          <Skeleton className="h-12 sm:h-11 w-full" />
          <div className="mt-2 text-center">
            <Skeleton className="h-4 w-48 mx-auto" />
          </div>
        </div>
      </div>
    }>
      <ChatClientContent />
    </Suspense>
  );
}


