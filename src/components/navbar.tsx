"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { LayoutPanelLeft, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/components/auth-provider";
import { useIsMac } from "@/hooks/use-keyboard-shortcuts";
import { ChatSessionsContext } from "@/components/chat-sessions-provider";
import { renameSession } from "@/lib/chat";
import { Input } from "@/components/ui/input";
 

export function Navbar({ onToggleSidebar, sidebarOpen }: { onToggleSidebar?: () => void; sidebarOpen?: boolean }) {
  const { isLoggedIn, isLoading } = useAuth();
  const isMac = useIsMac();
  const brandHref = isLoggedIn ? "/chat" : "/";
  const searchParams = useSearchParams();
  const activeChatId = searchParams.get("c");
  
  // Get chat sessions from context (optional - may be undefined if not in provider)
  const chatSessionsContext = React.useContext(ChatSessionsContext);
  const sessions = chatSessionsContext?.sessions || [];
  const upsertSession = chatSessionsContext?.upsertSession || (() => {});
  
  // Editable title state
  const [isEditingTitle, setIsEditingTitle] = React.useState(false);
  const [editingTitle, setEditingTitle] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [isSharing, setIsSharing] = React.useState(false);
  
  // Get active chat title
  const activeChat = React.useMemo(() => {
    if (!activeChatId || !sessions.length) return null;
    return sessions.find((s) => s.id === activeChatId);
  }, [activeChatId, sessions]);
  
  const activeChatTitle = activeChat?.title;
  const hasMessages = activeChat?.messages && activeChat.messages.length > 0;

  // Helper function to capitalize first character
  const capitalizeTitle = (title: string | null | undefined) => {
    if (!title) return "";
    if (title.length === 0) return title;
    return title.charAt(0).toUpperCase() + title.slice(1);
  };
  
  // Initialize editing title when chat changes
  React.useEffect(() => {
    if (activeChatTitle && !isEditingTitle) {
      setEditingTitle(activeChatTitle);
    }
  }, [activeChatTitle, isEditingTitle]);
  
  const handleSaveTitle = React.useCallback(async () => {
    if (!activeChatId || !editingTitle.trim() || editingTitle.trim() === activeChatTitle || isSaving) {
      setIsEditingTitle(false);
      return;
    }
    
    setIsSaving(true);
    try {
      const res = await renameSession(activeChatId, editingTitle.trim());
      upsertSession({
        id: res.id,
        title: res.title,
        created_at: activeChat?.created_at || new Date().toISOString(),
        messages: activeChat?.messages || []
      });
      setIsEditingTitle(false);
    } catch (error) {
      // Reset on error
      setEditingTitle(activeChatTitle || "");
      setIsEditingTitle(false);
    } finally {
      setIsSaving(false);
    }
  }, [activeChatId, editingTitle, activeChatTitle, activeChat, upsertSession, isSaving]);
  
  const handleShareChat = React.useCallback(async () => {
    if (!activeChatId || isSharing) return;
    
    setIsSharing(true);
    try {
      const url = `${window.location.origin}/chat?c=${activeChatId}`;
      
      if (navigator.share) {
        try {
          await navigator.share({
            title: activeChatTitle || "Chat",
            text: `Check out this chat: ${activeChatTitle || "Chat"}`,
            url,
          });
        } catch (err) {
          // User cancelled or error - fallback to copy
          await navigator.clipboard.writeText(url);
        }
      } else {
        // Fallback: copy to clipboard
        await navigator.clipboard.writeText(url);
      }
    } catch (err) {
      console.error("Failed to share chat:", err);
    } finally {
      setIsSharing(false);
    }
  }, [activeChatId, activeChatTitle, isSharing]);
  return (
    <header className="sticky top-0 z-40 w-full nav-polished safe-area-inset-top border-b-0">
      <div className="container-mobile mx-auto flex mobile-header-height items-center mobile-gap">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {/* Sidebar toggle button - only show when sidebar is closed */}
          {isLoggedIn && !sidebarOpen && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={onToggleSidebar} className="interactive-button radius-lg touch-target mobile-focus">
                    <LayoutPanelLeft className="h-5 w-5" />
                    <span className="sr-only">Toggle sidebar</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Toggle sidebar ({isMac ? '⌘' : 'Ctrl'}+B)</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          <Link href={brandHref} className="flex items-center gap-2">
            {/* Show logo only when sidebar is closed or user is not logged in */}
            {(!isLoggedIn || !sidebarOpen) && (
              <>
                <Image
                  src="/logo 1.jpg"
                  alt="Akili"
                  width={28}
                  height={28}
                  className="block dark:hidden rounded"
                  priority
                />
                <Image
                  src="/logo 2.jpg"
                  alt="Akili"
                  width={28}
                  height={28}
                  className="hidden dark:block rounded"
                  priority
                />
              </>
            )}
            {isLoggedIn && sidebarOpen && (
              <span className="sr-only">Akili</span>
            )}
          </Link>
        </div>
        
        {/* Center: Active chat title - editable */}
        {isLoggedIn && activeChatTitle && (
          <div className="absolute left-1/2 -translate-x-1/2 hidden sm:block">
            {isEditingTitle ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await handleSaveTitle();
                }}
                className="flex items-center justify-center"
              >
                <Input
                  value={editingTitle}
                  onChange={(e) => setEditingTitle(e.target.value)}
                  onBlur={handleSaveTitle}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setEditingTitle(activeChatTitle);
                      setIsEditingTitle(false);
                    }
                  }}
                  autoFocus
                  disabled={isSaving}
                  className="text-heading-sm h-7 px-2 py-1 text-center min-w-[200px] max-w-[300px] radius-2xl"
                />
              </form>
            ) : (
              <button
                onClick={() => {
                  setEditingTitle(activeChatTitle);
                  setIsEditingTitle(true);
                }}
                className="text-heading-sm text-foreground truncate max-w-[200px] md:max-w-[300px] hover:text-primary transition-colors cursor-pointer px-2 py-1 rounded hover:bg-accent/50"
                title="Click to edit chat name"
              >
                {capitalizeTitle(activeChatTitle)}
              </button>
            )}
          </div>
        )}
        
        <div className="ml-auto flex items-center gap-2 flex-shrink-0">
          {isLoading ? null : (
            !isLoggedIn ? (
              <>
                <Button variant="ghost" asChild className="bg-primary-subtle button-polished focus-ring touch-target mobile-focus">
                  <Link href="/auth/login">Log in</Link>
                </Button>
                <Button asChild className="bg-gradient-primary text-white elevation-sm interactive-button focus-ring touch-target mobile-focus">
                  <Link href="/auth/signup">Sign up</Link>
                </Button>
              </>
            ) : (
              <>
                {/* Share chat button - only show when there's an active chat with at least one message */}
                {activeChatId && hasMessages && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={handleShareChat}
                          disabled={isSharing}
                          className="interactive-button radius-lg touch-target mobile-focus"
                          aria-label="Share chat"
                        >
                          <Share2 className="h-5 w-5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Share chat</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </>
            )
          )}
        </div>
      </div>
    </header>
  );
}


