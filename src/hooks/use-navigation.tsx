"use client";

import * as React from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";

interface NavigationState {
  isNavigating: boolean;
  currentPath: string;
  previousPath: string | null;
  navigationHistory: string[];
}

interface NavigationContextValue extends NavigationState {
  navigate: (path: string, options?: { replace?: boolean; shallow?: boolean }) => void;
  goBack: () => void;
  canGoBack: boolean;
  getBreadcrumbs: () => BreadcrumbItem[];
}

interface BreadcrumbItem {
  label: string;
  path: string;
  isActive: boolean;
}

const NavigationContext = React.createContext<NavigationContextValue | undefined>(undefined);

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  
  const [state, setState] = React.useState<NavigationState>({
    isNavigating: false,
    currentPath: pathname,
    previousPath: null,
    navigationHistory: [pathname],
  });

  // Update current path when route changes
  React.useEffect(() => {
    const fullPath = pathname + (searchParams.toString() ? `?${searchParams.toString()}` : '');
    
    setState(prev => ({
      ...prev,
      previousPath: prev.currentPath !== fullPath ? prev.currentPath : prev.previousPath,
      currentPath: fullPath,
      navigationHistory: prev.currentPath !== fullPath 
        ? [...prev.navigationHistory, fullPath].slice(-10) // Keep last 10 entries
        : prev.navigationHistory,
      isNavigating: false,
    }));
  }, [pathname, searchParams]);

  const navigate = React.useCallback((path: string, options?: { replace?: boolean; shallow?: boolean }) => {
    setState(prev => ({ ...prev, isNavigating: true }));
    
    if (options?.replace) {
      router.replace(path);
    } else {
      router.push(path);
    }
  }, [router]);

  const goBack = React.useCallback(() => {
    if (state.navigationHistory.length > 1) {
      setState(prev => ({ ...prev, isNavigating: true }));
      router.back();
    }
  }, [router, state.navigationHistory.length]);

  const canGoBack = state.navigationHistory.length > 1;

  const getBreadcrumbs = React.useCallback((): BreadcrumbItem[] => {
    const breadcrumbs: BreadcrumbItem[] = [];
    const currentUrl = new URL(state.currentPath, 'http://localhost');
    const pathSegments = currentUrl.pathname.split('/').filter(Boolean);
    
    // Home
    breadcrumbs.push({
      label: 'Home',
      path: '/',
      isActive: state.currentPath === '/',
    });

    // Build breadcrumbs based on path segments
    let currentPath = '';
    for (let i = 0; i < pathSegments.length; i++) {
      currentPath += `/${pathSegments[i]}`;
      const segment = pathSegments[i];
      
      let label = segment.charAt(0).toUpperCase() + segment.slice(1);
      
      // Custom labels for known routes
      switch (segment) {
        case 'chat':
          label = 'Chat';
          if (currentUrl.searchParams.get('c')) {
            label = 'Conversation';
          }
          break;
        case 'auth':
          label = 'Authentication';
          break;
        case 'login':
          label = 'Sign In';
          break;
        case 'signup':
          label = 'Sign Up';
          break;
        case 'profile':
          label = 'Profile';
          break;
        case 'billing':
          label = 'Billing';
          break;
        case 'pricing':
          label = 'Pricing';
          break;
        default:
          // For chat IDs, show truncated version
          if (segment.length > 20) {
            label = `Chat ${segment.slice(0, 8)}...`;
          }
      }

      breadcrumbs.push({
        label,
        path: currentPath + (currentUrl.search || ''),
        isActive: currentPath === currentUrl.pathname,
      });
    }

    return breadcrumbs;
  }, [state.currentPath]);

  const value: NavigationContextValue = {
    ...state,
    navigate,
    goBack,
    canGoBack,
    getBreadcrumbs,
  };

  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const context = React.useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
}

// Hook for loading states during navigation
export function useNavigationLoading() {
  const { isNavigating } = useNavigation();
  return isNavigating;
}
