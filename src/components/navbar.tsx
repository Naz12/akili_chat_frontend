"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LayoutPanelLeft, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/components/auth-provider";
import { useIsMac } from "@/hooks/use-keyboard-shortcuts";
import { useChatSessions, useRenameSession } from "@/lib/api/chat-queries";
import { useUIStore } from "@/stores/ui-store";
import { Input } from "@/components/ui/input";
import { ShareSessionModal } from "@/components/share-session-modal";
import { NotificationsDropdown } from "@/components/notifications-dropdown";

// Inner component that uses useSearchParams
function NavbarContent({ onToggleSidebar, sidebarOpen }: { onToggleSidebar?: () => void; sidebarOpen?: boolean }) {
  const { isLoggedIn, isLoading } = useAuth();
  const isMac = useIsMac();
  const brandHref = isLoggedIn ? "/chat" : "/";
  const searchParams = useSearchParams();
  const activeChatId = searchParams.get("c");
  
  // Get chat sessions from React Query
  const { data: sessions = [] } = useChatSessions();
  const renameSessionMutation = useRenameSession();
  const { shareModalOpen, setShareModalOpen } = useUIStore();
  
  // Editable title state
  const [isEditingTitle, setIsEditingTitle] = React.useState(false);
  const [editingTitle, setEditingTitle] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  
  // Get active chat title
  const activeChat = React.useMemo(() => {
    if (!activeChatId || !sessions.length) {
      return null;
    }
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
      await renameSessionMutation.mutateAsync({ 
        sessionId: activeChatId, 
        title: editingTitle.trim() 
      });
      setIsEditingTitle(false);
    } catch (error) {
      // Reset on error
      setEditingTitle(activeChatTitle || "");
      setIsEditingTitle(false);
    } finally {
      setIsSaving(false);
    }
  }, [activeChatId, editingTitle, activeChatTitle, renameSessionMutation, isSaving]);
  
  const handleShareChat = React.useCallback(() => {
    if (!activeChatId) return;
    setShareModalOpen(true);
  }, [activeChatId, setShareModalOpen]);
  return (
    <header className="sticky top-0 z-40 w-full nav-polished safe-area-inset-top border-b-0">
      <div className="container-mobile mx-auto flex mobile-header-height items-center mobile-gap">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {/* Sidebar toggle button - show when sidebar is closed (for all users) */}
          {!sidebarOpen && onToggleSidebar && (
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
            {/* Show logo when sidebar is closed */}
            {!sidebarOpen && (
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
            {sidebarOpen && (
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
                {/* Notifications */}
                <NotificationsDropdown />

                {/* Share chat button - only show when there's an active chat with at least one message */}
                {activeChatId && hasMessages && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={handleShareChat}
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

      {/* Share Session Modal */}
      {activeChatId && (
        <ShareSessionModal
          open={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          sessionId={activeChatId}
          sessionTitle={activeChatTitle || undefined}
          onSuccess={() => {
            // React Query will automatically update
          }}
        />
      )}
    </header>
  );
}

// Wrapper component with Suspense
export function Navbar({ onToggleSidebar, sidebarOpen }: { onToggleSidebar?: () => void; sidebarOpen?: boolean }) {
  return (
    <Suspense fallback={
      <header className="sticky top-0 z-40 w-full nav-polished safe-area-inset-top border-b-0">
        <div className="container-mobile mx-auto flex mobile-header-height items-center mobile-gap">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {!sidebarOpen && onToggleSidebar && (
              <Button variant="ghost" size="icon" className="interactive-button radius-lg touch-target">
                <LayoutPanelLeft className="h-5 w-5" />
              </Button>
            )}
          </div>
        </div>
      </header>
    }>
      <NavbarContent onToggleSidebar={onToggleSidebar} sidebarOpen={sidebarOpen} />
    </Suspense>
  );
}


