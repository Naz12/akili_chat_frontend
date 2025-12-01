"use client";

import * as React from "react";
import { Bell, Check, CheckCheck, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useNotifications } from "@/hooks/use-notifications";
import { type ParsedNotification } from "@/lib/api/notifications";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/user-avatar";

export function NotificationsDropdown() {
  const [isOpen, setIsOpen] = React.useState(false);
  const [isMarkingRead, setIsMarkingRead] = React.useState(false);
  const router = useRouter();
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  const {
    notifications,
    unreadCount,
    isLoading,
    isConnected,
    markAsRead,
    markAllAsRead,
    refresh,
  } = useNotifications();

  // Refresh notifications when dropdown opens
  React.useEffect(() => {
    if (isOpen) {
      refresh();
    }
  }, [isOpen, refresh]);

  // Close dropdown when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || isMarkingRead) return;

    setIsMarkingRead(true);
    try {
      await markAllAsRead();
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    } finally {
      setIsMarkingRead(false);
    }
  };

  const handleNotificationClick = async (notification: ParsedNotification) => {
    // Mark notification as read if it's unread
    if (notification.read_at === null) {
      try {
        await markAsRead(notification.id);
      } catch (error) {
        console.error("Failed to mark notification as read:", error);
        // Continue with navigation even if marking as read fails
      }
    }

    // Navigate based on notification type and action_url
    if (notification.data.type === "chat_session_shared") {
      let targetUrl: string | null = null;
      
      // Use action_url if available
      if (notification.data.action_url) {
        const actionUrl = notification.data.action_url;
        
        // Handle different action_url formats:
        // - /chat/sessions/{sessionId} -> /chat?c={sessionId}
        // - /chat/shares/{shareId} -> /chat/shares/{shareId}
        // - /chat/{sessionId} -> /chat?c={sessionId}
        // - Just a UUID -> /chat?c={uuid}
        if (actionUrl.startsWith('/chat/sessions/')) {
          const sessionId = actionUrl.replace('/chat/sessions/', '');
          targetUrl = `/chat?c=${sessionId}`;
        } else if (actionUrl.startsWith('/chat/shares/')) {
          targetUrl = actionUrl; // Keep as is
        } else if (actionUrl.startsWith('/chat/') && !actionUrl.includes('?')) {
          // If it's just /chat/{id}, convert to /chat?c={id}
          const sessionId = actionUrl.replace('/chat/', '');
          // Check if it looks like a UUID (has dashes)
          if (sessionId.includes('-')) {
            targetUrl = `/chat?c=${sessionId}`;
          } else {
            targetUrl = actionUrl; // Might be a share ID
          }
        } else if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(actionUrl)) {
          // If action_url is just a UUID, treat it as a session ID
          targetUrl = `/chat?c=${actionUrl}`;
        } else {
          targetUrl = actionUrl;
        }
      } else if (notification.data.share_id) {
        targetUrl = `/chat/shares/${notification.data.share_id}`;
      } else if (notification.data.duplicated_session_id) {
        // If share is accepted, navigate to the duplicated session
        targetUrl = `/chat?c=${notification.data.duplicated_session_id}`;
      }
      
      if (targetUrl) {
        router.push(targetUrl);
      }
    } else if (notification.data.type === "quota_warning") {
      router.push("/plans");
    }
    setIsOpen(false);
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(!isOpen)}
              className="relative interactive-button radius-lg touch-target mobile-focus"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-white text-xs font-medium flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Notifications {unreadCount > 0 && `(${unreadCount} unread)`}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-background border border-border rounded-lg shadow-lg z-50 max-h-[500px] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-border">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold">Notifications</h3>
              {isConnected ? (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Wifi className="h-4 w-4 text-green-500" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Real-time connected</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <WifiOff className="h-4 w-4 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Using polling fallback</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={refresh}
                disabled={isLoading}
                className="p-1.5 hover:bg-accent rounded-md transition-colors disabled:opacity-50"
                aria-label="Refresh notifications"
                title="Refresh"
              >
                <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
              </button>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  disabled={isMarkingRead}
                  className="text-sm text-primary hover:text-primary/80 disabled:opacity-50 flex items-center gap-1"
                >
                  {isMarkingRead ? (
                    <>
                      <Check className="h-4 w-4" />
                      Marking...
                    </>
                  ) : (
                    <>
                      <CheckCheck className="h-4 w-4" />
                      Mark all read
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Notifications List */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="p-8 text-center text-muted-foreground">
                <p>Loading notifications...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No notifications</p>
                <p className="text-xs mt-2">Check the browser console for API response details</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {notifications.map((notification) => {
                  const isUnread = notification.read_at === null;
                  const isChatShare = notification.data?.type === "chat_session_shared";

                  // Debug log for chat session shared notifications
                  if (isChatShare) {
                    console.log("Chat share notification:", {
                      id: notification.id,
                      data: notification.data,
                      share_id: notification.data?.share_id,
                    });
                  }

                  return (
                    <button
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      className={cn(
                        "w-full p-4 text-left hover:bg-accent/50 transition-colors",
                        isUnread && "bg-primary/5"
                      )}
                    >
                      <div className="flex items-start gap-3">
                        {isChatShare && notification.data?.sharer_name && (
                          <UserAvatar
                            name={notification.data.sharer_name}
                            size={32}
                            className="flex-shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <p className="text-sm font-medium">
                              {notification.data?.title || "Notification"}
                            </p>
                            {isUnread && (
                              <span className="h-2 w-2 rounded-full bg-primary flex-shrink-0 mt-1.5" />
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mb-1">
                            {notification.data?.message || "No message"}
                          </p>
                          {isChatShare && notification.data?.sharer_message && (
                            <p className="text-xs text-muted-foreground italic mb-1">
                              "{notification.data.sharer_message}"
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            {formatTime(notification.created_at)}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

