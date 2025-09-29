"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { Navbar } from "@/components/navbar";
import { ChatSessionsProvider } from "@/components/chat-sessions-provider";
import { useAuth } from "@/components/auth-provider";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const { isLoggedIn, isLoading } = useAuth();
  const [hasAutoOpened, setHasAutoOpened] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);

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
      <div className="flex h-screen w-full">
        {isLoggedIn && (
          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onNewChat={handleNewChat} />
        )}
        <div className="flex flex-1 flex-col">
          <Navbar onToggleSidebar={() => setSidebarOpen((v) => !v)} sidebarOpen={sidebarOpen} />
          {children}
        </div>
      </div>
    </ChatSessionsProvider>
  );
}


