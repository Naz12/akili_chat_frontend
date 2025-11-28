"use client";

import * as React from "react";
 
import { ChatBubble, type ChatMessage } from "@/components/chat-bubble";
import { SuggestionPills } from "@/components/suggestion-pills";
import { Skeleton } from "@/components/ui/skeleton";
import { ChatInput } from "@/components/chat-input";
import { ScrollArea } from "@/components/ui/scroll-area";
 
import { sendChatMessage, listChatSessions, getSessionMessages } from "@/lib/chat";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { useChatSessions } from "@/components/chat-sessions-provider";
import { getStoredUser } from "@/lib/auth";
import { usePullToRefresh } from "@/hooks/use-pull-to-refresh";
import { useChatURLState, useBrowserNavigation } from "@/hooks/use-url-state";
import { useNavigation } from "@/hooks/use-navigation";
import { useI18n } from "@/lib/i18n/context";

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

function useAssistant() {
  const [isThinking, setIsThinking] = React.useState(false);
  const send = async (text: string, sessionId?: string, attachmentUrl?: string): Promise<{ 
    content: string; 
    sessionId?: string;
    workflow?: any;
    suggestions?: any[];
    trace?: any[];
  }> => {
    setIsThinking(true);
    try {
      const res = await sendChatMessage({ 
        message: text, 
        session_id: sessionId,
        attachment_url: attachmentUrl 
      });
      return { 
        content: res.message.content, 
        sessionId: res.session_id,
        workflow: res.workflow,
        suggestions: res.suggestions,
        trace: res.trace
      };
    } finally {
      setIsThinking(false);
    }
  };
  return { isThinking, send };
}

function deriveTitleFromReply(text: string): string {
  const withoutCode = text.replace(/```[\s\S]*?```/g, "");
  const firstLine = withoutCode.split(/\r?\n/).find((l) => l.trim().length > 0) || "";
  const sentence = firstLine.split(/(?<=[.!?])\s+/)[0] || firstLine;
  const cleaned = sentence.replace(/[#*_>`~]/g, "").trim();
  const title = cleaned || "Chat";
  return title.length > 60 ? `${title.slice(0, 57)}...` : title;
}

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

export default function ChatClient() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [chats, setChats] = React.useState<Chat[]>([]);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [isLoadingMessages, setIsLoadingMessages] = React.useState(false);
  const { isThinking, send } = useAssistant();
  const { upsertSession } = useChatSessions();
  const [replyTo, setReplyTo] = React.useState<ChatMessage | null>(null);
  const [user, setUser] = React.useState<ReturnType<typeof getStoredUser>>(null);
  const chatInputRef = React.useRef<{ focus: () => void }>(null);
  
  // URL state management
  const { state: urlState, updateStateImmediate } = useChatURLState();
  const isBackForward = useBrowserNavigation();
  const { navigate } = useNavigation();
  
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


  const active = chats.find((c) => c.id === activeId);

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

  // new chat is created from sidebar/app shell

  const onSend = async (value: string, attachmentUrl?: string) => {
    // Create user message with quoted content if replying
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
    
    setChats((prev) => prev.map((c) => (c.id === activeId ? { ...c, messages: [...c.messages, userMsg] } : c)));
    const current = chats.find((c) => c.id === activeId);
    const prevSessionId = current?.sessionId;
    try {
      // Send the full quoted content to the API for context
      const quoted = replyTo && replyTo.role === "assistant"
        ? `"""[ref:${replyTo.id}]\n${replyTo.content}\n"""\n\n${value}`
        : value;
      const result = await send(quoted, prevSessionId, attachmentUrl);
      const aiMsg: ChatMessage = { id: crypto.randomUUID(), role: "assistant", content: result.content };
      const maybeTitle = !prevSessionId && result.sessionId ? deriveTitleFromReply(result.content) : undefined;
      
      // Store genius-mode metadata
      const geniusMetadata = {
        lastWorkflow: result.workflow,
        lastSuggestions: result.suggestions
      };
      
      setChats((prev) => prev.map((c) => {
        if (c.id !== activeId) return c;
        const newSessionId = result.sessionId ?? c.sessionId;
        const updated: Chat = {
          ...c,
          sessionId: newSessionId,
          title: maybeTitle ? maybeTitle : c.title,
          messages: [...c.messages, aiMsg],
          ...geniusMetadata
        };
        if (!prevSessionId && result.sessionId) {
          updated.id = result.sessionId;
        }
        return updated;
      }));
      setReplyTo(null);
      if (!prevSessionId && result.sessionId) {
        const title = deriveTitleFromReply(result.content);
        // Include messages so navbar can show share button and title edit
        // We know we have userMsg and aiMsg, so include both
        const sessionData = { 
          id: result.sessionId, 
          title, 
          created_at: new Date().toISOString(),
          messages: [userMsg, aiMsg].map((m) => ({
            id: String(m.id),
            role: m.role,
            content: m.content,
            created_at: new Date().toISOString()
          }))
        };
        
        // Update session in context first
        upsertSession(sessionData);
        
        // Then update URL and active ID
        setActiveId(result.sessionId);
        try { 
          router.replace(`/chat?c=${result.sessionId}`);
        } catch {}
      } else if (result.sessionId) {
        // Update existing session with new messages
        // Get the current chat state (which already has userMsg added)
        const currentChat = chats.find((c) => c.id === activeId);
        if (currentChat) {
          // Include all existing messages plus the new AI message
          const allMessages = [...currentChat.messages, aiMsg];
          upsertSession({
            id: result.sessionId,
            title: currentChat.title,
            created_at: currentChat.created_at || new Date().toISOString(),
            messages: allMessages.map((m) => ({
              id: String(m.id),
              role: m.role,
              content: m.content,
              created_at: new Date().toISOString()
            }))
          });
        }
      }
    } catch (err: unknown) {
      let message = "Failed to get response.";
      if (err instanceof Error) {
        message = err.message;
        // Provide user-friendly messages for common errors
        if (message.includes("CORS")) {
          message = "Connection error: The server is not allowing requests from this domain. Please contact support.";
        } else if (message.includes("Network error") || message.includes("Failed to fetch")) {
          message = "Network error: Please check your internet connection and try again.";
        } else if (message.includes("500")) {
          message = "Server error: The server encountered an error. Please try again later.";
        }
      }
      const aiMsg: ChatMessage = { id: crypto.randomUUID(), role: "assistant", content: `⚠️ ${message}` };
      setChats((prev) => prev.map((c) => (c.id === activeId ? { ...c, messages: [...c.messages, aiMsg] } : c)));
    }
  };

  React.useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const sessions = await listChatSessions({ with_messages: true });
        if (!isMounted) return;
        const mapped: Chat[] = sessions.map((s) => ({
          id: s.id,
          title: s.title || "Untitled",
          sessionId: s.id,
          messages: (s.messages || []).map((m) => {
            const parsed = parseQuotedMessage(m.content);
            return { 
              id: String(m.id), 
              role: m.role as ChatMessage["role"], 
              content: parsed.content,
              quotedMessage: parsed.quotedMessage
            };
          }),
        }));
        if (mapped.length > 0) {
          setChats(mapped);
        } else {
          // No sessions yet: create a fresh local chat so UI is visible
          const id = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2);
          const fresh: Chat = { id, title: "New Chat", messages: [] };
          setChats([fresh]);
          setActiveId(id);
        }
        const params = new URLSearchParams(window.location.search);
        const idParam = params.get("c");
        if (idParam && (mapped.length ? mapped.some((c) => c.id === idParam) : idParam)) {
          setActiveId(idParam);
        } else if (mapped.length > 0) {
          setActiveId(mapped[0]?.id ?? null);
        }
      } catch {
        // ignore; user may have no sessions
        const id = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2);
        const fresh: Chat = { id, title: "New Chat", messages: [] };
        setChats([fresh]);
        setActiveId(id);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  // Load messages when session id in URL changes
  React.useEffect(() => {
    const id = searchParams.get("c");
    if (!id) return;
    
    // Don't reload if we already have this chat loaded and it has messages
    const existingChat = chats.find((c) => c.id === id);
    if (existingChat && existingChat.messages.length > 0) {
      // If it has messages and sessionId matches (or sessionId is not set yet but we have messages locally)
      if (existingChat.sessionId === id || (!existingChat.sessionId && existingChat.messages.length > 0)) {
        setActiveId(id);
        return;
      }
    }
    
    setActiveId(id);
    setIsLoadingMessages(true);
    let cancelled = false;
    (async () => {
      try {
        const msgs = await getSessionMessages(id);
        if (cancelled) return;
        const mapped = msgs.map((m) => {
          const parsed = parseQuotedMessage(m.content);
          return { 
            id: String(m.id), 
            role: m.role as ChatMessage["role"], 
            content: parsed.content,
            quotedMessage: parsed.quotedMessage
          };
        });
        setChats((prev) => {
          const exists = prev.find((c) => c.id === id);
          if (exists) {
            return prev.map((c) => (c.id === id ? { ...c, sessionId: id, messages: mapped } : c));
          }
          return [{ id, title: "Chat", sessionId: id, messages: mapped }, ...prev];
        });
        setIsLoadingMessages(false);
      } catch (error) {
        // If 404 or error, check if we have it in local state (newly created session)
        if (cancelled) return;
        const localChat = chats.find((c) => c.id === id);
        if (localChat && localChat.messages.length > 0) {
          // We have it locally, don't create a new empty chat
          setIsLoadingMessages(false);
          return;
        }
        // Only create empty chat if we really don't have it
        const newChat: Chat = { id, title: "New Chat", messages: [] };
        setChats((prev) => {
          const exists = prev.find((c) => c.id === id);
          if (exists) return prev;
          return [newChat, ...prev];
        });
        setIsLoadingMessages(false);
      }
    })();
    return () => { cancelled = true; };
  }, [searchParams]); // Removed chats from dependencies to prevent re-fetching when chats update

  const messagesEndRef = React.useRef<HTMLDivElement | null>(null);
  const didMountRef = React.useRef(false);
  const [mounted, setMounted] = React.useState(false);
  const activeMessagesLength = active ? active.messages.length : 0;
  React.useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessagesLength, isThinking]);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !activeId || !active) {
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

  return (
    <div className="w-full mx-auto flex flex-col min-h-0 flex-1">
      <div className="flex-1 min-h-0 overflow-hidden relative">
        <ScrollArea ref={pullToRefreshRef} className="h-full w-full radius-md pull-to-refresh ios-scroll-fix">
          {isLoadingMessages ? (
            <ChatShimmer />
          ) : (
            <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:gap-4 pb-48 sm:pb-56 px-4 sm:px-6">
              {active && active.messages.length === 0 ? (
                <WelcomeMessage />
              ) : (
                <>
                  {(active?.messages ?? []).map((m) => (
                    <ChatBubble key={m.id} message={m} onReply={(msg) => setReplyTo(msg)} />
                  ))}
                  
                  {/* Display suggestions after the last message if available */}
                  {active?.lastSuggestions && active.messages.length > 0 && (
                    <SuggestionPills 
                      suggestions={active.lastSuggestions} 
                      onSuggestionClick={(suggestion) => {
                        // Handle suggestion click - could trigger new message or action
                        console.log('Suggestion clicked:', suggestion);
                      }}
                    />
                  )}
                  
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

      <div className="sticky bottom-0 z-40 w-full bg-background/95 backdrop-blur-md safe-area-inset-bottom">
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 pb-2 sm:pb-4">
          <ChatInput
            ref={chatInputRef}
            onSend={onSend}
            disabled={isThinking || !active}
            placeholder={active && active.messages.length === 0 ? "What's on your mind today?" : undefined}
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


