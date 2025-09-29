"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useNavigationLoading } from "@/hooks/use-navigation";

interface NavigationLoadingProps {
  className?: string;
  position?: "top" | "bottom";
}

export function NavigationLoading({ className, position = "top" }: NavigationLoadingProps) {
  const isLoading = useNavigationLoading();
  const [isVisible, setIsVisible] = React.useState(false);

  // Add a small delay before showing loading to avoid flicker on fast navigation
  React.useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    
    if (isLoading) {
      timeoutId = setTimeout(() => setIsVisible(true), 100);
    } else {
      setIsVisible(false);
    }

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [isLoading]);

  if (!isVisible) {
    return null;
  }

  return (
    <div
      className={cn(
        "fixed z-50 left-0 right-0 h-1 bg-gradient-to-r from-primary-500 via-accent-500 to-primary-500 animate-pulse",
        position === "top" ? "top-0" : "bottom-0",
        className
      )}
      role="progressbar"
      aria-label="Loading page..."
    >
      <div className="h-full w-full bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
    </div>
  );
}

// Hook to use loading state in components
export function usePageLoading() {
  return useNavigationLoading();
}

// Component for inline loading states
export function InlineLoading({ children, className }: { children?: React.ReactNode; className?: string }) {
  const isLoading = useNavigationLoading();

  if (!isLoading) {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-2 text-responsive-sm text-muted-foreground", className)}>
      <div className="h-4 w-4 animate-spin radius-full border-2 border-current border-t-transparent" />
      {children || "Loading..."}
    </div>
  );
}
