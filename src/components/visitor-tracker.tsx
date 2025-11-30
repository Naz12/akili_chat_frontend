"use client";

import * as React from "react";
import { useVisitorTracking } from "@/hooks/use-visitor-tracking";

/**
 * Visitor Tracker Component
 * 
 * This component handles visitor tracking for analytics.
 * It tracks page views on route changes and updates activity periodically.
 * 
 * Add this component to your root layout to enable visitor tracking across the app.
 * 
 * @example
 * ```tsx
 * // In layout.tsx
 * <VisitorTracker />
 * ```
 */
export function VisitorTracker() {
  // This hook handles all tracking logic
  useVisitorTracking();

  // This component doesn't render anything
  return null;
}

