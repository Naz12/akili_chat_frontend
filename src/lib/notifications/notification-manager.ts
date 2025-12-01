"use client";

import { initializeEcho, getEcho, disconnectEcho, isWebSocketConnected, getWebSocketConfig } from "../websocket/echo";
import { getNotifications, markNotificationAsRead, markAllNotificationsAsRead, type ParsedNotification } from "../api/notifications";
import {
  getVapidKey,
  subscribeWebPush,
  unsubscribeWebPush,
  urlBase64ToUint8Array,
  arrayBufferToBase64,
  type WebPushSubscription,
} from "../api/webpush";
import { getAccessToken, getStoredUser } from "../api-client";
import { isUserLoggedIn } from "../auth-state";

export interface NotificationEventData {
  id?: string;
  title: string;
  message: string;
  type: string;
  notification_type?: string;
  timestamp?: string;
  [key: string]: any;
}

type NotificationListener = (notification: NotificationEventData) => void;
type UnreadCountListener = (count: number) => void;
type ConnectionStatusListener = (connected: boolean) => void;

class NotificationManager {
  private echo: any = null;
  private notifications: ParsedNotification[] = [];
  private unreadCount: number = 0;
  private pollingInterval: NodeJS.Timeout | null = null;
  private isPolling: boolean = false;
  private isWebSocketActive: boolean = false;
  private notificationListeners: Set<NotificationListener> = new Set();
  private unreadCountListeners: Set<UnreadCountListener> = new Set();
  private connectionStatusListeners: Set<ConnectionStatusListener> = new Set();
  private webPushSubscription: PushSubscription | null = null;
  private serviceWorkerRegistration: ServiceWorkerRegistration | null = null;

  /**
   * Initialize notification system (WebSocket + Web Push)
   */
  async initialize(): Promise<void> {
    if (!isUserLoggedIn()) {
      console.log("User not logged in, skipping notification initialization");
      return;
    }

    try {
      // Initialize WebSocket
      await this.initializeWebSocket();

      // Setup Web Push (optional, doesn't fail if not available)
      await this.setupWebPush().catch((error) => {
        console.warn("Web Push setup failed (optional):", error);
      });

      // Load initial notifications
      await this.loadNotifications();

      // Setup polling fallback (only if WebSocket is not connected)
      if (!this.isWebSocketActive) {
        this.startPolling();
      }

      // Listen for visibility changes
      this.setupVisibilityListener();
    } catch (error) {
      console.error("Failed to initialize notifications:", error);
      // Fallback to polling if WebSocket fails
      this.startPolling();
    }
  }

  /**
   * Initialize WebSocket connection
   */
  private async initializeWebSocket(): Promise<void> {
    try {
      const echo = await initializeEcho();
      this.echo = echo;

      const config = await getWebSocketConfig();
      const channelName = config.user_channel.replace("private-", "");

      // Wait for WebSocket to connect before subscribing to channels
      const pusher = echo.connector.pusher;
      
      // Check if already connected
      if (pusher.connection.state === "connected") {
        this.setupChannelListener(echo, channelName);
      } else {
        // Wait for connection
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error("WebSocket connection timeout"));
          }, 10000); // 10 second timeout

          const connectedHandler = () => {
            clearTimeout(timeout);
            pusher.connection.unbind("connected", connectedHandler);
            pusher.connection.unbind("error", errorHandler);
            this.setupChannelListener(echo, channelName);
            resolve();
          };

          const errorHandler = (error: any) => {
            clearTimeout(timeout);
            pusher.connection.unbind("connected", connectedHandler);
            pusher.connection.unbind("error", errorHandler);
            reject(error);
          };

          pusher.connection.bind("connected", connectedHandler);
          pusher.connection.bind("error", errorHandler);
        });
      }

      this.isWebSocketActive = true;
      this.notifyConnectionStatus(true);
      console.log("✅ WebSocket notifications initialized and connected");

      // Listen for disconnection to update status (reuse pusher from above)
      pusher.connection.bind("disconnected", () => {
        console.warn("⚠️ WebSocket disconnected, falling back to polling");
        this.isWebSocketActive = false;
        this.notifyConnectionStatus(false);
        this.startPolling(); // Restart polling on disconnect
      });

      // Stop polling if WebSocket is active
      this.stopPolling();
    } catch (error) {
      console.error("WebSocket initialization failed:", error);
      this.isWebSocketActive = false;
      this.notifyConnectionStatus(false);
      // Don't throw - let it fall back to polling
      console.log("📡 Falling back to polling due to WebSocket failure");
    }
  }

  /**
   * Setup channel listener for notifications
   */
  private setupChannelListener(echo: any, channelName: string): void {
    // Listen for notifications on user's private channel
    // Note: Laravel Echo automatically adds "private-" prefix when using .private()
    // So if channelName is "user.6", it becomes "private-user.6"
    const channel = echo.private(channelName);
    channel.listen(".notification", (data: NotificationEventData) => {
      console.log("🔔 Real-time notification received:", data);
      this.handleNotification(data);
    });
    console.log("📡 Subscribed to channel:", channelName, "(Echo will use: private-" + channelName + ")");
  }

  /**
   * Setup Web Push notifications
   */
  private async setupWebPush(): Promise<void> {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      console.log("Web Push not supported in this browser");
      return;
    }

    try {
      // Register service worker
      this.serviceWorkerRegistration = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
      });

      // Check if already subscribed
      const existingSubscription = await this.serviceWorkerRegistration.pushManager.getSubscription();
      if (existingSubscription) {
        this.webPushSubscription = existingSubscription;
        console.log("✅ Web Push already subscribed");
        return;
      }

      // Request permission
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        console.log("Notification permission denied");
        return;
      }

      // Get VAPID key from backend
      const vapidPublicKey = await getVapidKey();

      // Subscribe to push notifications
      const subscription = await this.serviceWorkerRegistration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      this.webPushSubscription = subscription;

      // Send subscription to backend
      const subscriptionData: WebPushSubscription = {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: arrayBufferToBase64(subscription.getKey("p256dh")!),
          auth: arrayBufferToBase64(subscription.getKey("auth")!),
        },
      };

      await subscribeWebPush(subscriptionData);
      console.log("✅ Web Push subscribed");
    } catch (error) {
      console.error("Web Push setup error:", error);
      throw error;
    }
  }

  /**
   * Load notifications from API
   */
  async loadNotifications(): Promise<ParsedNotification[]> {
    try {
      const data = await getNotifications();
      this.notifications = data;
      this.updateUnreadCount();
      return data;
    } catch (error) {
      console.error("Failed to load notifications:", error);
      return [];
    }
  }

  /**
   * Handle incoming notification (from WebSocket or polling)
   */
  private handleNotification(data: NotificationEventData): void {
    // Check if notification already exists (deduplicate)
    const existingId = data.id || `${data.type}-${data.timestamp}`;
    if (this.notifications.some((n) => n.id === existingId)) {
      return;
    }

    // Create notification object
    const notification: ParsedNotification = {
      id: existingId,
      type: data.notification_type || "App\\Notifications\\GenericNotification",
      notifiable_type: "App\\Models\\User",
      notifiable_id: getStoredUser()?.id || 0,
      data: {
        title: data.title,
        message: data.message,
        type: data.type,
        ...data,
      },
      read_at: null,
      created_at: data.timestamp || new Date().toISOString(),
      updated_at: data.timestamp || new Date().toISOString(),
    };

    // Add to beginning of list
    this.notifications.unshift(notification);
    this.updateUnreadCount();

    // Notify listeners
    this.notificationListeners.forEach((listener) => listener(data));

    // Show browser notification if tab is not focused
    if (document.hidden && this.webPushSubscription) {
      this.showBrowserNotification(data);
    }
  }

  /**
   * Show browser notification
   */
  private showBrowserNotification(data: NotificationEventData): void {
    if (!("Notification" in window) || Notification.permission !== "granted") {
      return;
    }

    new Notification(data.title, {
      body: data.message,
      icon: "/logo 1.jpg",
      badge: "/logo 1.jpg",
      tag: data.id || data.type,
      data: data,
    });
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: string): Promise<void> {
    try {
      const response = await markNotificationAsRead(notificationId);
      const index = this.notifications.findIndex((n) => n.id === notificationId);
      if (index !== -1) {
        this.notifications[index] = response.notification;
        this.updateUnreadCount();
      }
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
      throw error;
    }
  }

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(): Promise<void> {
    try {
      await markAllNotificationsAsRead();
      this.notifications.forEach((n) => {
        n.read_at = new Date().toISOString();
      });
      this.updateUnreadCount();
    } catch (error) {
      console.error("Failed to mark all as read:", error);
      throw error;
    }
  }

  /**
   * Start polling fallback
   */
  private startPolling(): void {
    if (this.isPolling || this.isWebSocketActive) return;

    this.isPolling = true;
    // Poll every 60 seconds (less frequent than before)
    this.pollingInterval = setInterval(async () => {
      if (!document.hidden && isUserLoggedIn()) {
        await this.loadNotifications();
      }
    }, 60000);

    console.log("📡 Started polling fallback (60s interval)");
  }

  /**
   * Stop polling
   */
  private stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
      this.isPolling = false;
      console.log("⏹️ Stopped polling");
    }
  }

  /**
   * Setup visibility change listener
   */
  private setupVisibilityListener(): void {
    if (typeof document === "undefined") return;

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        // Tab hidden - can rely on Web Push
        if (this.isWebSocketActive) {
          this.stopPolling();
        }
      } else {
        // Tab visible - refresh notifications
        if (!this.isWebSocketActive) {
          this.loadNotifications();
        }
      }
    });
  }

  /**
   * Update unread count and notify listeners
   */
  private updateUnreadCount(): void {
    const count = this.notifications.filter((n) => n.read_at === null).length;
    if (count !== this.unreadCount) {
      this.unreadCount = count;
      this.unreadCountListeners.forEach((listener) => listener(count));
    }
  }

  /**
   * Notify connection status listeners
   */
  private notifyConnectionStatus(connected: boolean): void {
    this.connectionStatusListeners.forEach((listener) => listener(connected));
  }

  /**
   * Subscribe to notification events
   */
  onNotification(listener: NotificationListener): () => void {
    this.notificationListeners.add(listener);
    return () => this.notificationListeners.delete(listener);
  }

  /**
   * Subscribe to unread count changes
   */
  onUnreadCountChange(listener: UnreadCountListener): () => void {
    this.unreadCountListeners.add(listener);
    return () => this.unreadCountListeners.delete(listener);
  }

  /**
   * Subscribe to connection status changes
   */
  onConnectionStatusChange(listener: ConnectionStatusListener): () => void {
    this.connectionStatusListeners.add(listener);
    return () => this.connectionStatusListeners.delete(listener);
  }

  /**
   * Get current notifications
   */
  getNotifications(): ParsedNotification[] {
    return [...this.notifications];
  }

  /**
   * Get current unread count
   */
  getUnreadCount(): number {
    return this.unreadCount;
  }

  /**
   * Check if WebSocket is connected
   */
  isConnected(): boolean {
    return this.isWebSocketActive && isWebSocketConnected();
  }

  /**
   * Cleanup and disconnect
   */
  disconnect(): void {
    this.stopPolling();
    disconnectEcho();
    this.echo = null;
    this.isWebSocketActive = false;
    this.notificationListeners.clear();
    this.unreadCountListeners.clear();
    this.connectionStatusListeners.clear();
    console.log("🔌 Notification manager disconnected");
  }
}

// Singleton instance
let notificationManagerInstance: NotificationManager | null = null;

/**
 * Get or create notification manager instance
 */
export function getNotificationManager(): NotificationManager {
  if (!notificationManagerInstance) {
    notificationManagerInstance = new NotificationManager();
  }
  return notificationManagerInstance;
}

/**
 * Initialize notification system (call on app startup)
 */
export async function initializeNotifications(): Promise<void> {
  const manager = getNotificationManager();
  await manager.initialize();
}

/**
 * Disconnect notification system (call on logout)
 */
export function disconnectNotifications(): void {
  if (notificationManagerInstance) {
    notificationManagerInstance.disconnect();
    notificationManagerInstance = null;
  }
}

