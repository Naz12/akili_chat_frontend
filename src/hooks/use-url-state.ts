"use client";

import * as React from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";

interface URLStateOptions {
  replace?: boolean;
  shallow?: boolean;
  debounceMs?: number;
}

/**
 * Hook to manage URL state synchronization
 * Allows reading and writing search parameters while maintaining browser history
 */
export function useURLState<T extends Record<string, string | null>>(
  defaultState: T,
  options: URLStateOptions = {}
) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { replace = false, shallow = true, debounceMs = 300 } = options;

  // Parse current URL state
  const urlState = React.useMemo(() => {
    const state = { ...defaultState };
    searchParams.forEach((value, key) => {
      if (key in state) {
        (state as any)[key] = value;
      }
    });
    return state;
  }, [searchParams, defaultState]);

  // Debounced update function
  const updateURL = React.useCallback(
    React.useMemo(() => {
      let timeoutId: NodeJS.Timeout;
      
      return (newState: Partial<T>) => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          const params = new URLSearchParams(searchParams.toString());
          
          Object.entries(newState).forEach(([key, value]) => {
            if (value === null || value === undefined || value === '') {
              params.delete(key);
            } else {
              params.set(key, String(value));
            }
          });

          const newURL = `${pathname}${params.toString() ? `?${params.toString()}` : ''}`;
          
          if (replace) {
            router.replace(newURL, { scroll: false });
          } else {
            router.push(newURL, { scroll: false });
          }
        }, debounceMs);
      };
    }, [router, pathname, searchParams, replace, debounceMs]),
    [router, pathname, searchParams, replace, debounceMs]
  );

  // Immediate update function (no debounce)
  const updateURLImmediate = React.useCallback((newState: Partial<T>) => {
    const params = new URLSearchParams(searchParams.toString());
    
    Object.entries(newState).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
    });

    const newURL = `${pathname}${params.toString() ? `?${params.toString()}` : ''}`;
    
    if (replace) {
      router.replace(newURL, { scroll: false });
    } else {
      router.push(newURL, { scroll: false });
    }
  }, [router, pathname, searchParams, replace]);

  return {
    state: urlState,
    updateState: updateURL,
    updateStateImmediate: updateURLImmediate,
    getParam: (key: keyof T) => urlState[key],
    setParam: (key: keyof T, value: string | null) => updateURL({ [key]: value } as Partial<T>),
    clearParams: () => updateURLImmediate({} as Partial<T>),
  };
}

/**
 * Hook for managing chat-specific URL state
 */
export function useChatURLState() {
  return useURLState({
    c: null as string | null, // chat id
    m: null as string | null, // message id (for deep linking to specific messages)
    view: null as string | null, // view mode (chat, settings, etc.)
  }, {
    replace: false,
    debounceMs: 100, // Faster updates for chat navigation
  });
}

/**
 * Hook for managing search/filter URL state
 */
export function useSearchURLState() {
  return useURLState({
    q: null as string | null, // search query
    filter: null as string | null, // filter type
    sort: null as string | null, // sort order
    page: null as string | null, // pagination
  }, {
    replace: true, // Replace history for search to avoid cluttering
    debounceMs: 500, // Longer debounce for search
  });
}

/**
 * Hook to get a single URL parameter with type safety
 */
export function useURLParam(paramName: string, defaultValue: string | null = null): [string | null, (value: string | null) => void] {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const value = searchParams.get(paramName) ?? defaultValue;

  const setValue = React.useCallback((newValue: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    
    if (newValue === null || newValue === '') {
      params.delete(paramName);
    } else {
      params.set(paramName, newValue);
    }

    const newURL = `${pathname}${params.toString() ? `?${params.toString()}` : ''}`;
    router.push(newURL, { scroll: false });
  }, [paramName, searchParams, pathname, router]);

  return [value, setValue];
}

/**
 * Hook to detect if we're navigating back/forward (browser history navigation)
 */
export function useBrowserNavigation() {
  const [isBackForward, setIsBackForward] = React.useState(false);
  
  React.useEffect(() => {
    const handlePopState = () => {
      setIsBackForward(true);
      // Reset after a short delay
      setTimeout(() => setIsBackForward(false), 100);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return isBackForward;
}
