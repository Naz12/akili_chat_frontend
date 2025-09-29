"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";

interface BrowserNavigationState {
  canGoBack: boolean;
  canGoForward: boolean;
  currentEntry: number;
  totalEntries: number;
}

/**
 * Enhanced hook for browser navigation handling
 * Provides better integration with browser back/forward buttons
 */
export function useBrowserNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const [navigationState, setNavigationState] = React.useState<BrowserNavigationState>({
    canGoBack: false,
    canGoForward: false,
    currentEntry: 0,
    totalEntries: 1,
  });

  const [isNavigating, setIsNavigating] = React.useState(false);

  // Track browser navigation events
  React.useEffect(() => {
    const updateNavigationState = () => {
      if (typeof window !== 'undefined' && window.history) {
        setNavigationState({
          canGoBack: window.history.length > 1,
          canGoForward: false, // Browser doesn't expose forward history info
          currentEntry: window.history.length,
          totalEntries: window.history.length,
        });
      }
    };

    // Update on mount
    updateNavigationState();

    const handlePopState = (event: PopStateEvent) => {
      setIsNavigating(true);
      updateNavigationState();
      
      // Reset navigation state after a short delay
      setTimeout(() => setIsNavigating(false), 100);
    };

    const handleBeforeUnload = () => {
      setIsNavigating(true);
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  // Update state when pathname changes
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      setNavigationState(prev => ({
        ...prev,
        canGoBack: window.history.length > 1,
        currentEntry: window.history.length,
        totalEntries: window.history.length,
      }));
    }
  }, [pathname]);

  const goBack = React.useCallback(() => {
    if (navigationState.canGoBack) {
      setIsNavigating(true);
      window.history.back();
    }
  }, [navigationState.canGoBack]);

  const goForward = React.useCallback(() => {
    setIsNavigating(true);
    window.history.forward();
  }, []);

  const navigateWithHistory = React.useCallback((
    path: string, 
    options?: { replace?: boolean; state?: any }
  ) => {
    setIsNavigating(true);
    
    if (options?.replace) {
      router.replace(path);
    } else {
      router.push(path);
    }

    // Update state after navigation
    setTimeout(() => {
      setIsNavigating(false);
      if (typeof window !== 'undefined') {
        setNavigationState(prev => ({
          ...prev,
          canGoBack: window.history.length > 1,
          currentEntry: window.history.length,
          totalEntries: window.history.length,
        }));
      }
    }, 100);
  }, [router]);

  return {
    ...navigationState,
    isNavigating,
    goBack,
    goForward,
    navigate: navigateWithHistory,
  };
}

/**
 * Hook to handle browser navigation events with custom handlers
 */
export function useBrowserNavigationHandler(
  handlers: {
    onBeforeNavigate?: () => boolean | Promise<boolean>; // Return false to prevent navigation
    onAfterNavigate?: (path: string) => void;
    onBackNavigation?: () => void;
    onForwardNavigation?: () => void;
  }
) {
  const pathname = usePathname();
  const previousPath = React.useRef(pathname);

  React.useEffect(() => {
    const handlePopState = async (event: PopStateEvent) => {
      // Check if this is back or forward navigation
      const isBack = previousPath.current !== pathname;
      
      if (isBack && handlers.onBackNavigation) {
        handlers.onBackNavigation();
      } else if (handlers.onForwardNavigation) {
        handlers.onForwardNavigation();
      }

      // Call general after navigate handler
      if (handlers.onAfterNavigate) {
        handlers.onAfterNavigate(pathname);
      }
    };

    const handleBeforeUnload = async (event: BeforeUnloadEvent) => {
      if (handlers.onBeforeNavigate) {
        const shouldContinue = await handlers.onBeforeNavigate();
        if (!shouldContinue) {
          event.preventDefault();
          event.returnValue = '';
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [pathname, handlers]);

  // Update previous path when pathname changes
  React.useEffect(() => {
    previousPath.current = pathname;
  }, [pathname]);
}

/**
 * Hook for preserving scroll position during navigation
 */
export function useScrollRestoration() {
  const pathname = usePathname();
  const scrollPositions = React.useRef<Map<string, number>>(new Map());

  React.useEffect(() => {
    const handleScroll = () => {
      scrollPositions.current.set(pathname, window.scrollY);
    };

    const handlePopState = () => {
      // Restore scroll position after navigation
      setTimeout(() => {
        const savedPosition = scrollPositions.current.get(pathname);
        if (savedPosition !== undefined) {
          window.scrollTo(0, savedPosition);
        }
      }, 0);
    };

    window.addEventListener('scroll', handleScroll);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [pathname]);
}
