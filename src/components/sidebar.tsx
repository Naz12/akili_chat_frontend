"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { X, MoreVertical, Share2, Pencil, Trash, Search, Clock, MessageCircle, Copy, Download, Pin, Archive, CheckSquare, Square, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { getStoredUser, logout } from "@/lib/auth";
import { deleteSession, renameSession, listChatSessions } from "@/lib/chat";
import { useChatSessions } from "@/components/chat-sessions-provider";
import { UserAvatar } from "@/components/user-avatar";
import { useIsMac } from "@/hooks/use-keyboard-shortcuts";

 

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
  const { sessions, loading, refreshSessions, upsertSession } = useChatSessions();
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingTitle, setEditingTitle] = React.useState<string>("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [bulkMode, setBulkMode] = React.useState(false);
  const [selectedChats, setSelectedChats] = React.useState<Set<string>>(new Set());
  const isMac = useIsMac();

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

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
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

  // Bulk action handlers
  const handleSelectAll = () => {
    if (selectedChats.size === filteredSessions.length) {
      setSelectedChats(new Set());
    } else {
      setSelectedChats(new Set(filteredSessions.map(s => s.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedChats.size === 0) return;
    
    const count = selectedChats.size;
    if (!window.confirm(`Delete ${count} chat${count > 1 ? 's' : ''}? This cannot be undone.`)) {
      return;
    }

    try {
      for (const chatId of selectedChats) {
        await deleteSession(chatId);
      }
      
      // Navigate away if active chat was deleted
      if (selectedChats.has(activeId)) {
        const remaining = sessions.filter(s => !selectedChats.has(s.id));
        if (remaining.length > 0) {
          try {
            router.replace(`/chat?c=${remaining[0].id}`);
          } catch {}
        } else {
          try {
            router.replace("/chat");
          } catch {}
        }
      }
      
      await refreshSessions();
    } finally {
      setSelectedChats(new Set());
      setBulkMode(false);
    }
  };

  const exitBulkMode = () => {
    setBulkMode(false);
    setSelectedChats(new Set());
  };

  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
      if (e.key === "Escape") setOpenMenuId(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  React.useEffect(() => {
    if (open) void refreshSessions();
  }, [open, refreshSessions]);

  React.useEffect(() => {
    setMounted(true);
    setUser(getStoredUser());
  }, []);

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
          "z-50 flex flex-col overflow-y-auto overflow-x-hidden sidebar-polished transition-all duration-200 ease-in-out swipeable safe-area-inset-all ios-scroll-fix",
          // mobile: overlay slide in/out
          "fixed inset-y-0 left-0 w-[85vw] max-w-[95vw]",
          open ? "translate-x-0" : "-translate-x-full",
          // desktop: push layout with width transition (10% smaller: 288px -> 260px, 320px -> 288px)
          "md:relative md:inset-auto md:h-screen md:translate-x-0",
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
              <span className="text-heading-md">Akili</span>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close sidebar" className="md:hidden touch-target mobile-focus">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Section 2: Actions (fixed) */}
        <div className="-mx-4 bg-background/95 px-4 py-3 backdrop-blur md:mx-0">
          {!bulkMode ? (
            <div className="flex gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      onClick={onNewChat}
                      className="flex-1 bg-gradient-primary-soft text-white elevation-sm interactive-button radius-lg focus-ring touch-target mobile-focus"
                    >
                      New Chat
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Create new chat ({isMac ? '⌘' : 'Ctrl'}+K)</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-responsive-sm text-muted-foreground">
                  {selectedChats.size} selected
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={exitBulkMode}
                  className="text-responsive-xs interactive-button radius-md focus-ring"
                >
                  Cancel
                </Button>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSelectAll}
                  className="flex-1 interactive-button radius-md focus-ring touch-target"
                >
                  {selectedChats.size === filteredSessions.length ? "Deselect All" : "Select All"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleBulkDelete}
                  disabled={selectedChats.size === 0}
                  className="text-error hover:bg-error-subtle interactive-button radius-md focus-ring touch-target"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Delete ({selectedChats.size})
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Section 2.5: Search & Bulk Select */}
        <div className="-mx-4 bg-background/95 px-4 py-2 backdrop-blur md:mx-0 border-b-0">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search chats..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 h-8 text-responsive-sm border-border/50 focus-ring input-polished"
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setBulkMode(true)}
              className="h-8 w-8 interactive-button radius-md focus-ring touch-target-sm"
              title="Select multiple chats"
            >
              <CheckSquare className="h-4 w-4" />
              <span className="sr-only">Select multiple chats</span>
            </Button>
          </div>
          
          {/* Search results indicator */}
          {searchQuery.trim() && (
            <div className="mt-2 text-responsive-xs text-muted-foreground">
              {filteredSessions.length} of {sessions.length} chats
            </div>
          )}
        </div>

        {/* Section 3: Chats (scrollable) */}
        <nav className="space-y-1 flex-1 overflow-y-auto pt-3">
          <p className="mb-2 px-2 text-label-sm uppercase text-muted-foreground">Chats</p>
          {loading ? (
            <div className="space-y-1 px-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Skeleton className="h-8 w-full" />
                </div>
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <p className="text-body-sm text-muted-foreground px-2">No chats yet</p>
          ) : filteredSessions.length === 0 && searchQuery.trim() ? (
            <p className="text-body-sm text-muted-foreground px-2">No chats match your search</p>
          ) : (
            filteredSessions.map((c) => {
              const isActive = c.id === activeId;
              return (
                <div key={c.id} className="relative">
                  <div
                    className={cn(
                      "group flex items-start justify-between gap-2 radius-lg px-3 py-2 text-body-sm interactive hover:elevation-sm transition-all duration-200 mobile-nav-item mobile-focus",
                      "hover:bg-accent hover:text-accent-foreground",
                      isActive && "bg-accent text-accent-foreground elevation-sm"
                    )}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setOpenMenuId((prev) => (prev === c.id ? null : c.id));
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
                            const res = await renameSession(c.id, next);
                            upsertSession({ 
                              id: res.id, 
                              title: res.title, 
                              created_at: c.created_at,
                              messages: c.messages 
                            });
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
                              const res = await renameSession(c.id, next);
                              upsertSession({ 
                                id: res.id, 
                                title: res.title, 
                                created_at: c.created_at,
                                messages: c.messages 
                              });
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
                        {/* Checkbox for bulk selection */}
                        {bulkMode && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const newSelected = new Set(selectedChats);
                              if (newSelected.has(c.id)) {
                                newSelected.delete(c.id);
                              } else {
                                newSelected.add(c.id);
                              }
                              setSelectedChats(newSelected);
                            }}
                            className="h-6 w-6 flex-shrink-0 interactive-button radius-sm focus-ring touch-target-sm"
                          >
                            {selectedChats.has(c.id) ? (
                              <CheckSquare className="h-4 w-4 text-primary" />
                            ) : (
                              <Square className="h-4 w-4 text-muted-foreground" />
                            )}
                          </Button>
                        )}

                        {/* Chat link content */}
                        <Link
                          href={`/chat?c=${c.id}`}
                          className="min-w-0 flex-1"
                          onClick={(e) => {
                            if (bulkMode) {
                              e.preventDefault();
                              const newSelected = new Set(selectedChats);
                              if (newSelected.has(c.id)) {
                                newSelected.delete(c.id);
                              } else {
                                newSelected.add(c.id);
                              }
                              setSelectedChats(newSelected);
                            } else {
                              setOpenMenuId(null);
                            }
                          }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {/* Activity indicator for recent chats */}
                            {!bulkMode && isRecentChat(c.created_at) && (
                              <div className="h-2 w-2 bg-primary radius-full animate-pulse flex-shrink-0" />
                            )}
                            
                            {/* Message count indicator */}
                            {!bulkMode && c.messages && c.messages.length > 0 && (
                              <MessageCircle className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                            )}
                            
                            {/* Chat title */}
                            <span className="truncate flex-1">{c.title}</span>
                          </div>
                          
                          {/* Time indicator */}
                          {!bulkMode && (
                            <div className="flex items-center gap-1 mt-0.5 text-responsive-xs text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              <span>{formatRelativeTime(new Date(c.created_at))}</span>
                              {c.messages && (
                                <span className="ml-1">• {c.messages.length} messages</span>
                              )}
                            </div>
                          )}
                        </Link>
                      </div>
                    )}
                    {!bulkMode && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="More options"
                        className="opacity-0 group-hover:opacity-100 transition-opacity interactive-scale radius-sm touch-target-sm mobile-focus"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setOpenMenuId((prev) => (prev === c.id ? null : c.id));
                        }}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {openMenuId === c.id ? (
                    <div className="absolute right-0 top-10 z-[100] w-44 card-polished elevation-xl animate-scale-in p-1 border-border">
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
                        onClick={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (!window.confirm("Delete this chat? This cannot be undone.")) {
                            setOpenMenuId(null);
                            return;
                          }
                          try {
                            await deleteSession(c.id);
                            const after = await listChatSessions({ with_messages: false });
                            if (c.id === activeId) {
                              if (after.length > 0) {
                                try {
                                  router.replace(`/chat?c=${after[0].id}`);
                                } catch {}
                              } else {
                                try {
                                  router.replace("/chat");
                                } catch {}
                              }
                            }
                            await refreshSessions();
                          } finally {
                            setOpenMenuId(null);
                          }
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
    </>
  );
}

function ProfileFooter({ userName, userEmail }: { userName?: string | null; userEmail?: string | null }) {
  const router = useRouter();
  const [showMenu, setShowMenu] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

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
        <div className="flex items-center gap-3 radius-lg px-2 py-2 interactive hover:elevation-sm transition-all duration-200">
          <Link href="/profile" className="flex items-center gap-3 min-w-0 flex-1">
            <UserAvatar name={userName} size={28} />
            <div className="min-w-0">
              <div className="truncate text-body-sm font-medium">{userName}</div>
              <div className="truncate text-caption-md text-muted-foreground">{userEmail}</div>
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
              <span className="text-body-sm">{isLoggingOut ? "Logging out..." : "Logout"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


