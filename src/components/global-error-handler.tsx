"use client";

import * as React from "react";

/**
 * Global error handler to suppress non-critical errors like WebSocket HMR failures
 * and expected authentication errors
 */
export function GlobalErrorHandler() {
  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const isProduction = process.env.NODE_ENV === "production";
    
    // Suppress WebSocket HMR errors (they're expected in both dev and prod)
    const originalError = console.error;
    console.error = (...args: unknown[]) => {
      const message = args[0]?.toString() || "";
      const fullMessage = args.map(a => String(a)).join(" ");
      
      // Suppress WebSocket HMR connection errors
      if (
        message.includes("WebSocket connection to") ||
        message.includes("webpack-hmr") ||
        message.includes("_next/webpack-hmr") ||
        fullMessage.includes("webpack-hmr") ||
        fullMessage.includes("use-websocket")
      ) {
        return; // Silently ignore
      }
      
      // Suppress expected 401 errors during token refresh attempts
      if (
        message.includes("401") &&
        (fullMessage.includes("/refresh-token") || 
         fullMessage.includes("refresh") ||
         fullMessage.includes("Unauthorized"))
      ) {
        return; // Silently ignore expected auth errors during refresh
      }
      
      originalError.apply(console, args);
    };

    // Handle unhandled promise rejections for WebSocket and expected auth errors
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason?.toString() || "";
      const errorMessage = event.reason instanceof Error ? event.reason.message : reason;
      
      if (
        reason.includes("WebSocket") ||
        reason.includes("webpack-hmr") ||
        (reason.includes("Failed to fetch") && reason.includes("_next/webpack-hmr")) ||
        (errorMessage.includes("401") && errorMessage.includes("refresh"))
      ) {
        event.preventDefault(); // Suppress the error
        return;
      }
    };

    // Suppress network errors for HMR WebSocket
    const originalWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      const message = args[0]?.toString() || "";
      const fullMessage = args.map(a => String(a)).join(" ");
      
      if (
        message.includes("WebSocket") ||
        message.includes("webpack-hmr") ||
        fullMessage.includes("webpack-hmr")
      ) {
        return; // Silently ignore
      }
      
      originalWarn.apply(console, args);
    };

    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      console.error = originalError;
      console.warn = originalWarn;
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  return null;
}


