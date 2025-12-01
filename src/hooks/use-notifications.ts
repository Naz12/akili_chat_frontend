"use client";

import { useState, useEffect, useCallback } from "react";
import {
  getNotificationManager,
  type NotificationEventData,
} from "../lib/notifications/notification-manager";
import { type ParsedNotification } from "../lib/api/notifications";

export interface UseNotificationsReturn {
  notifications: ParsedNotification[];
  unreadCount: number;
  isLoading: boolean;
  isConnected: boolean;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refresh: () => Promise<void>;
}

/**
 * Hook for managing notifications with WebSocket real-time updates
 */
export function useNotifications(): UseNotificationsReturn {
  const [notifications, setNotifications] = useState<ParsedNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);

  const manager = getNotificationManager();

  // Load initial notifications
  useEffect(() => {
    let mounted = true;

    async function load() {
      setIsLoading(true);
      try {
        const data = await manager.loadNotifications();
        if (mounted) {
          setNotifications(data);
          setUnreadCount(manager.getUnreadCount());
          setIsConnected(manager.isConnected());
        }
      } catch (error) {
        console.error("Failed to load notifications:", error);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    load();

    return () => {
      mounted = false;
    };
  }, [manager]);

  // Subscribe to notification events
  useEffect(() => {
    const unsubscribeNotification = manager.onNotification((data: NotificationEventData) => {
      // Reload notifications to get the latest state
      manager.loadNotifications().then((data) => {
        setNotifications(data);
      });
    });

    const unsubscribeUnreadCount = manager.onUnreadCountChange((count: number) => {
      setUnreadCount(count);
    });

    const unsubscribeConnection = manager.onConnectionStatusChange((connected: boolean) => {
      setIsConnected(connected);
    });

    return () => {
      unsubscribeNotification();
      unsubscribeUnreadCount();
      unsubscribeConnection();
    };
  }, [manager]);

  // Sync notifications periodically (in case of missed updates)
  useEffect(() => {
    const interval = setInterval(() => {
      manager.loadNotifications().then((data) => {
        setNotifications(data);
        setUnreadCount(manager.getUnreadCount());
      });
    }, 30000); // Every 30 seconds as backup

    return () => clearInterval(interval);
  }, [manager]);

  const markAsRead = useCallback(
    async (id: string) => {
      try {
        await manager.markAsRead(id);
        const data = await manager.loadNotifications();
        setNotifications(data);
        setUnreadCount(manager.getUnreadCount());
      } catch (error) {
        console.error("Failed to mark as read:", error);
        throw error;
      }
    },
    [manager]
  );

  const markAllAsRead = useCallback(async () => {
    try {
      await manager.markAllAsRead();
      const data = await manager.loadNotifications();
      setNotifications(data);
      setUnreadCount(manager.getUnreadCount());
    } catch (error) {
      console.error("Failed to mark all as read:", error);
      throw error;
    }
  }, [manager]);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await manager.loadNotifications();
      setNotifications(data);
      setUnreadCount(manager.getUnreadCount());
      setIsConnected(manager.isConnected());
    } catch (error) {
      console.error("Failed to refresh notifications:", error);
    } finally {
      setIsLoading(false);
    }
  }, [manager]);

  return {
    notifications,
    unreadCount,
    isLoading,
    isConnected,
    markAsRead,
    markAllAsRead,
    refresh,
  };
}

