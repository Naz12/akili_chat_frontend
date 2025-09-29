"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { X, MoreVertical, Share2, Pencil, Trash } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { getStoredUser, logout } from "@/lib/auth";
import { deleteSession, renameSession, listChatSessions } from "@/lib/chat";
import { useChatSessions } from "@/components/chat-sessions-provider";
import { UserAvatar } from "@/components/user-avatar";

 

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
          "z-50 flex flex-col overflow-y-auto overflow-x-visible sidebar-polished transition-all duration-200 ease-in-out swipeable safe-area-inset-all ios-scroll-fix",
          // mobile: overlay slide in/out
          "fixed inset-y-0 left-0 w-[85vw] max-w-[95vw]",
          open ? "translate-x-0" : "-translate-x-full",
          // desktop: push layout with width transition  
          "md:relative md:inset-auto md:h-screen md:translate-x-0",
          open ? "md:w-72 lg:w-80" : "md:w-0",
          className
        )}
      >
        {/* Section 1: Header with toggle */}
        <div className="-mx-4 -mt-4 bg-background/95 px-4 py-3 backdrop-blur md:mx-0 md:mt-0">
          <div className="flex items-center justify-between">
            <span className="text-heading-md">Akili</span>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close sidebar" className="md:hidden touch-target mobile-focus">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Section 2: Actions (fixed) */}
        <div className="-mx-4 bg-background/95 px-4 py-3 backdrop-blur md:mx-0">
          <div className="flex gap-2">
            <Button
              onClick={onNewChat}
              className="w-full bg-gradient-primary-soft text-white elevation-sm interactive-button radius-lg focus-ring touch-target mobile-focus"
            >
              New Chat
            </Button>
          </div>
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
            <p className="text-body-sm text-muted-foreground">No chats yet</p>
          ) : (
            sessions.map((c) => {
              const isActive = c.id === activeId;
              return (
                <div key={c.id} className="relative">
                  <div
                    className={cn(
                      "group flex items-center justify-between gap-2 truncate radius-lg px-3 py-2 text-body-sm interactive hover:elevation-sm transition-all duration-200 mobile-nav-item mobile-focus",
                      "hover:bg-accent hover:text-accent-foreground",
                      isActive && "bg-accent text-accent-foreground elevation-sm border border-border/50"
                    )}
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
                            upsertSession({ id: res.id, title: res.title });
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
                              upsertSession({ id: res.id, title: res.title });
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
                      <Link
                        href={`/chat?c=${c.id}`}
                        className="min-w-0 flex-1 truncate"
                        onClick={() => setOpenMenuId(null)}
                      >
                        {c.title}
                      </Link>
                    )}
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
                  </div>

                  {openMenuId === c.id ? (
                    <div className="absolute right-0 top-10 z-[100] w-36 card-polished elevation-xl animate-scale-in p-1">
                      <button
                        className="flex w-full items-center gap-2 radius-sm px-2 py-2 text-left text-sm interactive hover:bg-primary-subtle focus-ring"
                        onClick={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          try {
                            const url = `${window.location.origin}/chat?c=${c.id}`;
                            if (navigator.share) {
                              await navigator.share({ title: c.title || "Chat", url });
                            } else if (navigator.clipboard?.writeText) {
                              await navigator.clipboard.writeText(url);
                              setCopiedId(c.id);
                              setTimeout(() => setCopiedId((prev) => (prev === c.id ? null : prev)), 1500);
                            }
                          } finally {
                            setOpenMenuId(null);
                          }
                        }}
                      >
                        <Share2 className="h-4 w-4" />
                        <span>{copiedId === c.id ? "Link copied" : "Share"}</span>
                      </button>
                      <button
                        className="flex w-full items-center gap-2 radius-sm px-2 py-2 text-left text-sm interactive hover:bg-primary-subtle focus-ring"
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
                      <button
                        className="flex w-full items-center gap-2 radius-sm px-2 py-2 text-left text-sm text-error interactive hover:bg-error-subtle focus-ring"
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
    <div className="sticky bottom-0 z-10 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur-md elevation-sm">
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


