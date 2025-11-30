"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { X, MoreVertical, Share2, Pencil, Trash, Search, Clock, MessageCircle, Copy, Download, Pin, Archive, Trash2, Plus } from "lucide-react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { getStoredUser, logout } from "@/lib/auth";
import { useChatSessions, useDeleteSession, useRenameSession } from "@/lib/api/chat-queries";
import { useUIStore } from "@/stores/ui-store";
import { UserAvatar } from "@/components/user-avatar";
import { useIsMac } from "@/hooks/use-keyboard-shortcuts";
import { useI18n } from "@/lib/i18n/context";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAlertDialog } from "@/components/ui/alert-dialog";

 

export function Sidebar({
  open,
  onClose,
  onNewChat,
  className,
}: {
  open: boolean;
  onClose: () => void;
  onNewChat: () => void;
  className?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeId = searchParams.get("c") ?? "default";
  const [mounted, setMounted] = React.useState(false);
  const [user, setUser] = React.useState<ReturnType<typeof getStoredUser>>(null);
  const { data: sessions = [], isLoading: loading } = useChatSessions();
  const deleteSessionMutation = useDeleteSession();
  const renameSessionMutation = useRenameSession();
  const { openMenuId, setOpenMenuId, editingId, setEditingId, searchQuery, setSearchQuery } = useUIStore();
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [editingTitle, setEditingTitle] = React.useState<string>("");
  const [isSaving, setIsSaving] = React.useState(false);
  const isMac = useIsMac();
  const isMobile = useIsMobile();
  const { t } = useI18n();
  const menuRefs = React.useRef<Map<string, { menu: HTMLDivElement | null; button: HTMLButtonElement | null }>>(new Map());
  const { showDialog, Dialog } = useAlertDialog();
  const menuJustOpenedRef = React.useRef<string | null>(null);
  // Track long press state to prevent navigation
  const longPressActiveRef = React.useRef<Set<string>>(new Set());

  // Filter sessions based on search query
  const filteredSessions = React.useMemo(() => {
    if (!searchQuery.trim()) return sessions;
    
    const query = searchQuery.toLowerCase();
    return sessions.filter((session) => {
      // Search in session title
      if (session.title?.toLowerCase().includes(query)) return true;
      
      // Search in recent messages (first few characters)
      if (session.messages && session.messages.length > 0) {
        const lastMessage = session.messages[session.messages.length - 1];
        if (lastMessage.content.toLowerCase().includes(query)) return true;
      }
      
      return false;
    });
  }, [sessions, searchQuery]);

  // Helper function to format relative time
  const formatRelativeTime = (date: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return t.sidebar.justNow;
    if (diffMins < 60) return `${diffMins}m ${t.sidebar.ago}`;
    if (diffHours < 24) return `${diffHours}h ${t.sidebar.ago}`;
    if (diffDays < 7) return `${diffDays}d ${t.sidebar.ago}`;
    
    return date.toLocaleDateString(undefined, { 
      month: 'short', 
      day: 'numeric' 
    });
  };

  // Helper function to check if chat is recent (within 24 hours)
  const isRecentChat = (createdAt: string) => {
    const chatDate = new Date(createdAt);
    const now = new Date();
    const diffHours = (now.getTime() - chatDate.getTime()) / (1000 * 60 * 60);
    return diffHours < 24;
  };

  // Helper function to capitalize first character of chat title
  const capitalizeTitle = (title: string | null | undefined) => {
    if (!title) return "";
    if (title.length === 0) return title;
    return title.charAt(0).toUpperCase() + title.slice(1);
  };


  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
      if (e.key === "Escape") setOpenMenuId(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  // React Query automatically manages refetching, no manual refresh needed

  React.useEffect(() => {
    setMounted(true);
    setUser(getStoredUser());
  }, []);

  // Close menu when clicking outside
  React.useEffect(() => {
    if (!openMenuId) return;

    const handleClickOutside = (event: MouseEvent) => {
      // Ignore clicks immediately after opening menu
      if (menuJustOpenedRef.current === openMenuId) {
        return;
      }
      
      const menuData = menuRefs.current.get(openMenuId);
      if (!menuData) return;

      const { menu, button } = menuData;
      const target = event.target as Node;

      // Check if click is outside both menu and button
      if (
        menu &&
        button &&
        !menu.contains(target) &&
        !button.contains(target)
      ) {
        setOpenMenuId(null);
      }
    };

    // Use setTimeout to avoid immediate closure when opening menu
    // Delay to ensure the click event that opened the menu has finished propagating
    const timeoutId = setTimeout(() => {
      document.addEventListener('click', handleClickOutside);
    }, 50);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('click', handleClickOutside);
    };
  }, [openMenuId]);

  return (
    <>
      {/* Mobile overlay (render after mount to avoid SSR/CSR mismatch) */}
      {mounted && (
        <div
          className={cn(
            "fixed inset-0 z-40 mobile-sidebar-overlay transition-opacity md:hidden",
            open ? "opacity-100" : "pointer-events-none opacity-0"
          )}
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          // shared
          "flex flex-col overflow-y-auto overflow-x-hidden sidebar-polished transition-all duration-200 ease-in-out swipeable safe-area-inset-all ios-scroll-fix",
          // mobile: overlay slide in/out with higher z-index
          "fixed inset-y-0 left-0 w-[85vw] max-w-[95vw] z-[60]",
          open ? "translate-x-0" : "-translate-x-full",
          // desktop: push layout with width transition (10% smaller: 288px -> 260px, 320px -> 288px)
          "md:relative md:inset-auto md:h-screen md:translate-x-0 md:z-auto",
          open ? "md:w-[260px] lg:w-[288px]" : "md:w-0",
          className
        )}
      >
        {/* Section 1: Header with toggle */}
        <div className="-mx-4 -mt-4 bg-background/95 px-4 py-3 backdrop-blur md:mx-0 md:mt-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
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
              <span className="text-heading-md leading-snug">Akili</span>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={onClose} 
              aria-label="Close sidebar" 
              className={cn(
                "md:hidden touch-target mobile-focus",
                "h-9 w-9 rounded-full",
                "bg-background/80 dark:bg-background/60",
                "border border-border/50 dark:border-border/30",
                "hover:bg-accent hover:border-primary/40",
                "hover:scale-110 active:scale-95",
                "transition-all duration-200 ease-out",
                "shadow-sm hover:shadow-md",
                "group"
              )}
            >
              <X className="h-4.5 w-4.5 text-muted-foreground group-hover:text-foreground transition-colors duration-200" />
            </Button>
          </div>
        </div>

        {/* Section 2: Actions (fixed) */}
        <div className="-mx-4 bg-background/95 px-4 py-3 backdrop-blur md:mx-0">
          <div className="flex gap-2">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    onClick={onNewChat}
                    className={cn(
                      "flex-1 h-10",
                      "bg-gradient-to-br from-primary-500 to-primary-600",
                      "dark:from-primary-400 dark:to-primary-600",
                      "text-white font-semibold",
                      "shadow-md hover:shadow-lg",
                      "hover:shadow-primary/25",
                      "hover:from-primary-600 hover:to-primary-700",
                      "dark:hover:from-primary-500 dark:hover:to-primary-700",
                      "active:scale-[0.98]",
                      "transition-all duration-200 ease-out",
                      "radius-lg",
                      "flex items-center justify-center gap-2",
                      "focus-ring touch-target mobile-focus",
                      "border-0"
                    )}
                  >
                      <Plus className="h-4.5 w-4.5" />
                      <span>{t.sidebar.newChat}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Create new chat ({isMac ? '⌘' : 'Ctrl'}+K)</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        {/* Section 2.5: Search */}
        <div className="-mx-4 bg-background/95 px-4 py-2 backdrop-blur md:mx-0 border-b-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none z-10" />
              <Input
                placeholder={t.sidebar.searchChats}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              className={cn(
                "pl-9 pr-3 h-9",
                "text-responsive-sm",
                "border border-border/60 dark:border-border/40",
                "bg-background/95 backdrop-blur-sm",
                "radius-lg",
                "transition-all duration-200",
                "focus:border-primary/60 focus:ring-2 focus:ring-primary/20 focus:ring-offset-0",
                "focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)]",
                "hover:border-border/80 dark:hover:border-border/60",
                "placeholder:text-muted-foreground/60"
              )}
            />
          </div>
          
          {/* Search results indicator */}
          {searchQuery.trim() && (
            <div className="mt-2.5 text-caption-md text-muted-foreground leading-snug">
              {filteredSessions.length} of {sessions.length} chats
            </div>
          )}
        </div>

        {/* Section 3: Chats (scrollable) */}
        <nav className="space-y-1.5 flex-1 overflow-y-auto pt-4">
          <p className="mb-3 px-2 text-label-md uppercase text-muted-foreground tracking-wide">{t.sidebar.chats}</p>
          {loading ? (
            <div className="space-y-1 px-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Skeleton className="h-8 w-full" />
                </div>
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <p className="text-body-md text-muted-foreground px-2 leading-relaxed">{t.sidebar.noChats}</p>
          ) : filteredSessions.length === 0 && searchQuery.trim() ? (
            <p className="text-body-md text-muted-foreground px-2 leading-relaxed">{t.sidebar.noChatsMatch}</p>
          ) : (
            filteredSessions.map((c) => {
              const isActive = c.id === activeId;
              return (
                <div key={c.id} className="relative">
                  <div
                    className={cn(
                      "group flex items-start justify-between gap-2 radius-lg px-3 py-2.5 text-body-md leading-relaxed interactive hover:elevation-sm transition-all duration-200 mobile-nav-item mobile-focus",
                      "hover:bg-accent hover:text-accent-foreground",
                      "active:scale-[0.98]",
                      isActive && "bg-accent text-accent-foreground elevation-sm"
                    )}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setOpenMenuId((prev) => (prev === c.id ? null : c.id));
                    }}
                    onTouchStart={(e) => {
                      if (!isMobile) return;
                      const touch = e.touches[0];
                      const startX = touch.clientX;
                      const startY = touch.clientY;
                      let moved = false;
                      
                      const handleTouchMove = (moveEvent: TouchEvent) => {
                        if (moveEvent.touches.length === 0) return;
                        const moveTouch = moveEvent.touches[0];
                        const deltaX = Math.abs(moveTouch.clientX - startX);
                        const deltaY = Math.abs(moveTouch.clientY - startY);
                        // If user moved more than 10px, cancel long press
                        if (deltaX > 10 || deltaY > 10) {
                          moved = true;
                          clearTimeout(timer);
                          document.removeEventListener('touchmove', handleTouchMove);
                          document.removeEventListener('touchend', handleTouchEnd);
                        }
                      };
                      
                      const handleTouchEnd = () => {
                        clearTimeout(timer);
                        longPressActiveRef.current.delete(c.id);
                        document.removeEventListener('touchmove', handleTouchMove);
                        document.removeEventListener('touchend', handleTouchEnd);
                      };
                      
                      const timer = setTimeout(() => {
                        if (!moved) {
                          e.preventDefault();
                          e.stopPropagation();
                          longPressActiveRef.current.add(c.id);
                          setOpenMenuId((prev) => (prev === c.id ? null : c.id));
                          // Provide haptic feedback if available
                          if (typeof navigator !== "undefined" && navigator.vibrate) {
                            navigator.vibrate(50);
                          }
                        }
                        document.removeEventListener('touchmove', handleTouchMove);
                        document.removeEventListener('touchend', handleTouchEnd);
                      }, 500); // 500ms for long press
                      
                      // Store timer on the element for cleanup
                      (e.currentTarget as any).__longPressTimer = timer;
                      
                      // Add listeners to detect movement
                      document.addEventListener('touchmove', handleTouchMove, { passive: true });
                      document.addEventListener('touchend', handleTouchEnd, { once: true });
                    }}
                    onTouchEnd={(e) => {
                      if (!isMobile) return;
                      const timer = (e.currentTarget as any).__longPressTimer;
                      if (timer) {
                        clearTimeout(timer);
                        delete (e.currentTarget as any).__longPressTimer;
                      }
                      // Clear after a short delay to allow onClick to check
                      setTimeout(() => {
                        longPressActiveRef.current.delete(c.id);
                      }, 100);
                    }}
                    onTouchCancel={(e) => {
                      if (!isMobile) return;
                      const timer = (e.currentTarget as any).__longPressTimer;
                      if (timer) {
                        clearTimeout(timer);
                        delete (e.currentTarget as any).__longPressTimer;
                      }
                      longPressActiveRef.current.delete(c.id);
                    }}
                  >
                    {editingId === c.id ? (
                      <form
                        className="min-w-0 flex-1"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const next = editingTitle.trim();
                          if (!next || next === c.title) {
                            setEditingId(null);
                            return;
                          }
                          setIsSaving(true);
                          try {
                            await renameSessionMutation.mutateAsync({ sessionId: c.id, title: next });
                          } finally {
                            setIsSaving(false);
                            setEditingId(null);
                          }
                        }}
                      >
                        <Input
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onBlur={async () => {
                            if (isSaving) return;
                            const next = editingTitle.trim();
                            if (!next || next === c.title) {
                              setEditingId(null);
                              return;
                            }
                            setIsSaving(true);
                            try {
                            await renameSessionMutation.mutateAsync({ sessionId: c.id, title: next });
                            } finally {
                              setIsSaving(false);
                              setEditingId(null);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              e.preventDefault();
                              setEditingId(null);
                            }
                          }}
                          autoFocus
                          className="h-8"
                        />
                      </form>
                    ) : (
                      <div className="min-w-0 flex-1 flex items-center gap-2">

                        {/* Chat link content */}
                        <Link
                          href={`/chat?c=${c.id}`}
                          className="min-w-0 flex-1"
                          onContextMenu={(e) => {
                            // Prevent default context menu and let parent handle it
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          onClick={(e) => {
                            // Check if this was a long press - prevent navigation
                            if (longPressActiveRef.current.has(c.id)) {
                              e.preventDefault();
                              e.stopPropagation();
                              return;
                            }
                            // Check if menu is open - don't navigate
                            if (openMenuId === c.id) {
                              e.preventDefault();
                              return;
                            }
                            setOpenMenuId(null);
                            // Only close sidebar on mobile devices
                            if (isMobile) {
                              onClose();
                            }
                          }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {/* Activity indicator for recent chats */}
                            {isRecentChat(c.created_at) && (
                              <div className="h-2 w-2 bg-primary radius-full animate-pulse flex-shrink-0" />
                            )}
                            
                            {/* Message count indicator */}
                            {c.messages && c.messages.length > 0 && (
                              <MessageCircle className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                            )}
                            
                            {/* Chat title */}
                            <span className="truncate flex-1 font-medium">{capitalizeTitle(c.title)}</span>
                          </div>
                          
                          {/* Time indicator */}
                          <div className="flex items-center gap-1 mt-1 text-caption-md text-muted-foreground leading-snug">
                            <Clock className="h-3 w-3" />
                            <span>{formatRelativeTime(new Date(c.created_at))}</span>
                            {c.messages && (
                              <span className="ml-1">• {c.messages.length} {t.sidebar.messages}</span>
                            )}
                          </div>
                        </Link>
                      </div>
                    )}
                    <Button
                      ref={(el) => {
                        if (el) {
                          const menuData = menuRefs.current.get(c.id) || { menu: null, button: null };
                          menuData.button = el;
                          menuRefs.current.set(c.id, menuData);
                        }
                      }}
                      variant="ghost"
                      size="icon"
                      aria-label="More options"
                      className="opacity-0 group-hover:opacity-100 transition-opacity interactive-scale radius-sm touch-target-sm mobile-focus"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const newMenuId = openMenuId === c.id ? null : c.id;
                        if (newMenuId) {
                          menuJustOpenedRef.current = c.id;
                          setTimeout(() => {
                            menuJustOpenedRef.current = null;
                          }, 200);
                        }
                        setOpenMenuId(newMenuId);
                      }}
                    >
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </div>

                  {openMenuId === c.id ? (
                    <div
                      ref={(el) => {
                        if (el) {
                          const menuData = menuRefs.current.get(c.id) || { menu: null, button: null };
                          menuData.menu = el;
                          menuRefs.current.set(c.id, menuData);
                        }
                      }}
                      className="absolute right-0 top-10 z-[100] w-44 card-polished elevation-xl animate-scale-in p-1 border-border"
                      onClick={(e) => {
                        // Prevent clicks inside menu from closing it
                        e.stopPropagation();
                      }}
                    >
                      {/* Copy chat content */}
                      <button
                        className="flex w-full items-center gap-2 radius-sm px-2 py-2 text-left text-responsive-sm interactive hover:bg-primary-subtle focus-ring"
                        onClick={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          try {
                            if (c.messages && navigator.clipboard?.writeText) {
                              const content = c.messages.map((m) => `${m.role}: ${m.content}`).join('\n\n');
                              await navigator.clipboard.writeText(content);
                              setCopiedId(c.id + "_content");
                              setTimeout(() => setCopiedId((prev) => (prev === c.id + "_content" ? null : prev)), 1500);
                            }
                          } finally {
                            setOpenMenuId(null);
                          }
                        }}
                      >
                        <Copy className="h-4 w-4" />
                        <span>{copiedId === c.id + "_content" ? "Content copied" : "Copy content"}</span>
                      </button>

                      {/* Share link */}
                      <button
                        className="flex w-full items-center gap-2 radius-sm px-2 py-2 text-left text-responsive-sm interactive hover:bg-primary-subtle focus-ring"
                        onClick={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          try {
                            const url = `${window.location.origin}/chat?c=${c.id}`;
                            if (navigator.share) {
                              await navigator.share({ title: c.title || "Chat", url });
                            } else if (navigator.clipboard?.writeText) {
                              await navigator.clipboard.writeText(url);
                              setCopiedId(c.id + "_link");
                              setTimeout(() => setCopiedId((prev) => (prev === c.id + "_link" ? null : prev)), 1500);
                            }
                          } finally {
                            setOpenMenuId(null);
                          }
                        }}
                      >
                        <Share2 className="h-4 w-4" />
                        <span>{copiedId === c.id + "_link" ? "Link copied" : "Share link"}</span>
                      </button>

                      {/* Export/Download */}
                      <button
                        className="flex w-full items-center gap-2 radius-sm px-2 py-2 text-left text-responsive-sm interactive hover:bg-primary-subtle focus-ring"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          try {
                            if (c.messages) {
                              const content = c.messages.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n\n');
                              const blob = new Blob([content], { type: 'text/plain' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `${c.title || 'chat'}.txt`;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                              URL.revokeObjectURL(url);
                            }
                          } finally {
                            setOpenMenuId(null);
                          }
                        }}
                      >
                        <Download className="h-4 w-4" />
                        <span>Export as text</span>
                      </button>

                      {/* Divider */}
                      <div className="my-1 h-px bg-border/50" />

                      {/* Rename */}
                      <button
                        className="flex w-full items-center gap-2 radius-sm px-2 py-2 text-left text-responsive-sm interactive hover:bg-primary-subtle focus-ring"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setEditingId(c.id);
                          setEditingTitle(c.title || "");
                          setOpenMenuId(null);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                        <span>Rename</span>
                      </button>

                      {/* Pin/Unpin - Future feature */}
                      <button
                        className="flex w-full items-center gap-2 radius-sm px-2 py-2 text-left text-responsive-sm interactive hover:bg-primary-subtle focus-ring opacity-50 cursor-not-allowed"
                        disabled
                        title="Coming in a future update"
                      >
                        <Pin className="h-4 w-4" />
                        <span>Pin chat</span>
                      </button>

                      {/* Archive - Future feature */}
                      <button
                        className="flex w-full items-center gap-2 radius-sm px-2 py-2 text-left text-responsive-sm interactive hover:bg-primary-subtle focus-ring opacity-50 cursor-not-allowed"
                        disabled
                        title="Coming in a future update"
                      >
                        <Archive className="h-4 w-4" />
                        <span>Archive</span>
                      </button>

                      {/* Divider */}
                      <div className="my-1 h-px bg-border/50" />

                      {/* Delete */}
                      <button
                        className="flex w-full items-center gap-2 radius-sm px-2 py-2 text-left text-responsive-sm text-error interactive hover:bg-error-subtle focus-ring"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                            setOpenMenuId(null);
                          showDialog({
                            title: "Delete Chat",
                            description: "Are you sure you want to delete this chat? This action cannot be undone.",
                            type: "danger",
                            confirmText: "Delete",
                            cancelText: "Cancel",
                            onConfirm: async () => {
                              try {
                                // Handle navigation if this was the active chat
                            if (c.id === activeId) {
                                  const remainingSessions = sessions.filter((s) => s.id !== c.id);
                                  if (remainingSessions.length > 0) {
                                try {
                                      router.replace(`/chat?c=${remainingSessions[0].id}`);
                                } catch {}
                              } else {
                                try {
                                  router.replace("/chat");
                                } catch {}
                              }
                            }
                                
                                // Delete from backend (React Query will update cache automatically)
                                await deleteSessionMutation.mutateAsync(c.id);
                              } catch (error) {
                                console.error("Failed to delete session:", error);
                                throw error; // Re-throw to prevent dialog from closing on error
                              }
                            },
                          });
                        }}
                      >
                        <Trash className="h-4 w-4" />
                        <span>Delete</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </nav>

        {/* Section 4: Sticky profile */}
        <ProfileFooter userName={mounted ? user?.name : undefined} userEmail={mounted ? user?.email : undefined} />
      </aside>
      {Dialog}
    </>
  );
}

function ProfileFooter({ userName, userEmail }: { userName?: string | null; userEmail?: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const [showMenu, setShowMenu] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);
  const isProfilePage = pathname === '/profile';

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      router.push("/auth/login");
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Close menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = () => {
      if (showMenu) {
        setShowMenu(false);
      }
    };

    if (showMenu) {
      document.addEventListener('click', handleClickOutside);
    }

    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [showMenu]);

  if (!userName) return null;
  return (
    <div className="sticky bottom-0 z-10 -mx-4 border-t-0 bg-background/95 px-4 py-3 backdrop-blur-md elevation-sm">
      <div className="relative group">
        <div className={cn(
          "flex items-center gap-3 radius-lg px-3 py-2.5 text-body-md leading-relaxed",
          "interactive hover:elevation-sm transition-all duration-200",
          "hover:bg-accent hover:text-accent-foreground",
          "active:scale-[0.98]",
          "mobile-nav-item mobile-focus",
          isProfilePage && "bg-accent text-accent-foreground elevation-sm"
        )}>
          <Link href="/profile" className="flex items-center gap-3 min-w-0 flex-1">
            <UserAvatar name={userName} size={28} />
            <div className="min-w-0">
              <div className="truncate text-body-md font-medium leading-relaxed">{userName}</div>
              <div className="truncate text-caption-md text-muted-foreground leading-snug mt-0.5">{userEmail}</div>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Profile options"
            className="opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowMenu(!showMenu);
            }}
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
        </div>

        {showMenu && (
          <div className="absolute bottom-full right-0 mb-2 w-32 card-polished elevation-xl animate-scale-in p-1">
            <button
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              <span className="text-body-sm">{isLoggingOut ? t.sidebar.loggingOut : t.sidebar.logout}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


