"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { Navbar } from "@/components/navbar";
import { ChatSessionsProvider } from "@/components/chat-sessions-provider";
import { useAuth } from "@/components/auth-provider";
import { useSwipeElement } from "@/hooks/use-swipe";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { NavigationLoading } from "@/components/navigation-loading";
import { Breadcrumbs, BreadcrumbsCompact } from "@/components/breadcrumbs";
import { DeepLinkHandler } from "@/components/deep-link-handler";
import { useBrowserNavigationHandler, useScrollRestoration } from "@/hooks/use-browser-navigation";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const { isLoggedIn, isLoading } = useAuth();
  const [hasAutoOpened, setHasAutoOpened] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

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

  // Auto-open sidebar when user logs in
  React.useEffect(() => {
    if (isLoggedIn && !hasAutoOpened && !isLoading && mounted) {
      setSidebarOpen(true);
      setHasAutoOpened(true);
    }
  }, [isLoggedIn, hasAutoOpened, isLoading, mounted]);

  const handleNewChat = () => {
    // Generate a new chat ID and navigate to it
    const newChatId = crypto.randomUUID();
    try { router.push(`/chat?c=${newChatId}`); } catch {}
    setSidebarOpen(false);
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
        if (isLoggedIn) {
          setSidebarOpen(prev => !prev);
        }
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
  ], isLoggedIn);

  // Swipe gesture support for mobile sidebar
  useSwipeElement(containerRef, {
    onSwipeRight: () => {
      if (isLoggedIn && !sidebarOpen) {
        setSidebarOpen(true);
      }
    },
    onSwipeLeft: () => {
      if (isLoggedIn && sidebarOpen) {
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
    <ChatSessionsProvider>
      <NavigationLoading />
      <div ref={containerRef} className="flex h-screen w-full mobile-full-height">
        {isLoggedIn && (
          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onNewChat={handleNewChat} />
        )}
        <div className="flex flex-1 flex-col">
          <Navbar onToggleSidebar={() => setSidebarOpen((v) => !v)} sidebarOpen={sidebarOpen} />
          
          {/* Breadcrumbs - only show when logged in and not on home page */}
          {isLoggedIn && (
            <div className="border-b border-border/30 bg-background/95 backdrop-blur">
              <div className="container-mobile mx-auto px-4 py-2">
                {/* Desktop breadcrumbs */}
                <div className="hidden sm:block">
                  <Breadcrumbs />
                </div>
                {/* Mobile compact breadcrumbs */}
                <div className="sm:hidden">
                  <BreadcrumbsCompact />
                </div>
              </div>
            </div>
          )}
          
          <DeepLinkHandler>
            {children}
          </DeepLinkHandler>
        </div>
      </div>
    </ChatSessionsProvider>
  );
}


