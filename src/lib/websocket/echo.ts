"use client";

import Echo from "laravel-echo";
import Pusher from "pusher-js";
import { getAccessToken } from "../api-client";
import { buildApiUrl, getUserRegion } from "../config";

// Make Pusher available globally for Laravel Echo
if (typeof window !== "undefined") {
  (window as any).Pusher = Pusher;
}

let echoInstance: Echo | null = null;

export interface WebSocketConfig {
  websocket_url: string; // Full URL for reference
  ws_host: string; // Hostname only (for Pusher.js wsHost)
  ws_port: number; // Port number (for Pusher.js wsPort)
  wss_port: number; // WSS port (for Pusher.js wssPort)
  force_tls: boolean; // Whether to force TLS
  app_key: string;
  user_channel: string;
  user_id?: number; // Optional, for backward compatibility
  cluster?: string; // Optional cluster (for Pusher.com, empty for self-hosted)
}

/**
 * Get WebSocket configuration from backend
 */
export async function getWebSocketConfig(): Promise<WebSocketConfig> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("No access token available");
  }

  const region = getUserRegion();
  const url = buildApiUrl(`/${region}/websocket/config`);

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to get WebSocket config: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Initialize Laravel Echo WebSocket connection
 */
export async function initializeEcho(): Promise<Echo> {
  if (echoInstance) {
    return echoInstance;
  }

  try {
    const config = await getWebSocketConfig();
    const token = getAccessToken();

    if (!token) {
      throw new Error("No access token available");
    }

    const region = getUserRegion();
    
    // Use structured data from backend (preferred) or fallback to parsing URL
    const wsHost = config.ws_host || (() => {
      const wsUrl = new URL(config.websocket_url);
      return wsUrl.hostname;
    })();
    
    const wsPort = config.ws_port || (() => {
      const wsUrl = new URL(config.websocket_url);
      return wsUrl.port ? parseInt(wsUrl.port) : wsUrl.protocol === "wss:" ? 443 : 80;
    })();
    
    const wssPort = config.wss_port || 443;
    const forceTLS = config.force_tls !== undefined ? config.force_tls : (() => {
      const wsUrl = new URL(config.websocket_url);
      return wsUrl.protocol === "wss:";
    })();

    // Log configuration for debugging
    console.log("🔌 Initializing WebSocket:", {
      websocket_url: config.websocket_url,
      wsHost,
      wsPort,
      wssPort,
      forceTLS,
      app_key: config.app_key,
      user_channel: config.user_channel,
    });

    echoInstance = new Echo({
      broadcaster: "pusher",
      key: config.app_key,
      wsHost: wsHost, // Hostname only (e.g., "chat.akmicroservice.com")
      wsPort: wsPort,
      wssPort: wssPort,
      forceTLS: forceTLS,
      disableStats: true,
      enabledTransports: ["ws", "wss"],
      cluster: config.cluster || "", // Use cluster from backend or empty for self-hosted servers
      authEndpoint: buildApiUrl(`/${region}/websocket/authenticate`),
      auth: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    // Handle connection events
    const pusher = echoInstance.connector.pusher;
    
    pusher.connection.bind("connected", () => {
      console.log("✅ WebSocket connected to:", wsHost);
      console.log("✅ WebSocket URL:", pusher.connection.socket?.url || "N/A");
      console.log("✅ Channel from config:", config.user_channel);
      console.log("✅ App Key:", config.app_key);
    });

    pusher.connection.bind("disconnected", () => {
      console.log("❌ WebSocket disconnected from:", wsHost);
    });

    pusher.connection.bind("error", (error: any) => {
      const errorDetails = {
        error: error?.error || error,
        errorType: error?.type,
        errorData: error?.data,
        errorMessage: error?.error?.message || error?.message,
        host: wsHost,
        port: wsPort,
        wssPort: 443,
        app_key: config.app_key,
        url: config.websocket_url,
        connectionState: pusher.connection.state,
        socketUrl: pusher.connection.socket?.url,
      };
      console.error("❌ WebSocket error:", errorDetails);
      
      // Log specific error types for debugging
      if (error?.error?.type === "WebSocketError") {
        console.error("🔍 WebSocket connection failed - check:");
        console.error("  1. Is Soketi server running?");
        console.error("  2. Is Nginx reloaded? (sudo systemctl reload nginx)");
        console.error("  3. Is port 443 accessible?");
        console.error("  4. Check Nginx error logs: tail -f /var/log/nginx/chat.akmicroservice.error.log");
      }
    });

    pusher.connection.bind("state_change", (states: any) => {
      console.log("🔄 WebSocket state changed:", states.previous, "->", states.current, "on", wsHost);
    });

    pusher.connection.bind("unavailable", () => {
      console.error("❌ WebSocket unavailable - server may be down or unreachable", {
        host: wsHost,
        port: wsPort,
        url: config.websocket_url,
      });
    });

    pusher.connection.bind("failed", () => {
      console.error("❌ WebSocket connection failed", {
        host: wsHost,
        port: wsPort,
        url: config.websocket_url,
      });
    });

    return echoInstance;
  } catch (error) {
    console.error("Failed to initialize Echo:", error);
    throw error;
  }
}

/**
 * Get existing Echo instance or null
 */
export function getEcho(): Echo | null {
  return echoInstance;
}

/**
 * Disconnect and cleanup Echo instance
 */
export function disconnectEcho(): void {
  if (echoInstance) {
    echoInstance.disconnect();
    echoInstance = null;
  }
}

/**
 * Check if WebSocket is connected
 */
export function isWebSocketConnected(): boolean {
  if (!echoInstance) return false;
  const pusher = echoInstance.connector.pusher;
  return pusher.connection.state === "connected";
}

