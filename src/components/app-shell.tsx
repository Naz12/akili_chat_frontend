"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { Navbar } from "@/components/navbar";
import { useAuth } from "@/components/auth-provider";
import { useSwipeElement } from "@/hooks/use-swipe";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { NavigationLoading } from "@/components/navigation-loading";
import { DeepLinkHandler } from "@/components/deep-link-handler";
import { useBrowserNavigationHandler, useScrollRestoration } from "@/hooks/use-browser-navigation";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { useUIStore } from "@/stores/ui-store";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { sidebarOpen, setSidebarOpen, toggleSidebar } = useUIStore();
  const { isLoggedIn, isLoading } = useAuth();
  const [hasAutoOpened, setHasAutoOpened] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const prevPathnameRef = React.useRef<string>(pathname);
  const isProfilePage = pathname === '/profile';
  const isPricingPage = pathname === '/pricing';
  const isBillingPage = pathname === '/billing';
  const isScrollablePage = isProfilePage || isPricingPage || isBillingPage;
  const isMobile = useIsMobile();

  // Browser navigation handling
  useBrowserNavigationHandler({
    onBackNavigation: () => {
      // Close sidebar if open when navigating back
      if (sidebarOpen) {
        setSidebarOpen(false);
      }
    },
    onAfterNavigate: (path) => {
      // Log navigation for analytics (optional)
      console.log('Navigated to:', path);
    },
  });

  // Preserve scroll position during navigation
  useScrollRestoration();

  // Ensure component is mounted before showing conditional content
  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Auto-open sidebar when user logs in (desktop only)
  // Also allow guest users to access sidebar
  React.useEffect(() => {
    if (!hasAutoOpened && !isLoading && mounted && !isMobile) {
      setSidebarOpen(true);
      setHasAutoOpened(true);
    }
  }, [hasAutoOpened, isLoading, mounted, isMobile]);

  // Close sidebar on mobile when navigating to profile page
  React.useEffect(() => {
    const prevPathname = prevPathnameRef.current;
    // Only close if we just navigated TO the profile page (not already on it)
    if (isProfilePage && prevPathname !== '/profile' && isMobile && sidebarOpen) {
      setSidebarOpen(false);
    }
    prevPathnameRef.current = pathname;
  }, [pathname, isMobile, sidebarOpen]);

  const handleNewChat = () => {
    // Generate a new chat ID and navigate to it
    const newChatId = crypto.randomUUID();
    try { router.push(`/chat?c=${newChatId}`); } catch {}
    // Close sidebar on mobile so chat area is visible (desktop sidebar doesn't cover chat area)
    if (isMobile) {
      setSidebarOpen(false);
    }
  };

  // Keyboard shortcuts
  useKeyboardShortcuts([
    {
      key: "k",
      ctrlKey: true,
      metaKey: true, // Will work for both Ctrl+K and Cmd+K
      action: handleNewChat,
      description: "Create new chat"
    },
    {
      key: "b",
      ctrlKey: true,
      metaKey: true,
      action: () => {
        // Allow sidebar toggle for all users (authenticated and guest)
        toggleSidebar();
      },
      description: "Toggle sidebar"
    },
    {
      key: "Escape",
      action: () => {
        if (sidebarOpen) {
          setSidebarOpen(false);
        }
      },
      description: "Close sidebar"
    }
  ], true); // Enable keyboard shortcuts for all users

  // Swipe gesture support for mobile sidebar (available for all users)
  useSwipeElement(containerRef, {
    onSwipeRight: () => {
      if (!sidebarOpen) {
        setSidebarOpen(true);
      }
    },
    onSwipeLeft: () => {
      if (sidebarOpen) {
        setSidebarOpen(false);
      }
    },
    minSwipeDistance: 60,
  });

  // Always render the same structure during SSR and initial hydration
  if (!mounted || isLoading) {
    return (
      <div className="flex h-screen w-full">
        <div className="flex flex-1 flex-col">
          <Navbar onToggleSidebar={() => setSidebarOpen((v) => !v)} sidebarOpen={sidebarOpen} />
          {children}
        </div>
      </div>
    );
  }

  return (
    <>
      <NavigationLoading />
      <div ref={containerRef} className="flex h-screen w-full mobile-full-height overflow-hidden">
        {/* Sidebar available for both authenticated and guest users */}
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onNewChat={handleNewChat} />
        <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
          <Navbar onToggleSidebar={toggleSidebar} sidebarOpen={sidebarOpen} />
          
          <DeepLinkHandler>
            <div className={cn(
              "flex-1 min-h-0",
              isScrollablePage ? "overflow-y-auto" : "overflow-hidden"
            )}>
              {children}
            </div>
          </DeepLinkHandler>
        </div>
      </div>
    </>
  );
}


