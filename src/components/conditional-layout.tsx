"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { AppShell } from "@/components/app-shell";

interface ConditionalLayoutProps {
  children: React.ReactNode;
}

export function ConditionalLayout({ children }: ConditionalLayoutProps) {
  const pathname = usePathname();
  
  // Pages that should NOT have the sidebar (auth pages, landing, etc.)
  const noSidebarPages = [
    "/auth/login",
    "/auth/signup",
    "/auth/forgot-password",
    "/", // landing page
  ];
  
  const shouldShowSidebar = !noSidebarPages.includes(pathname);
  
  if (shouldShowSidebar) {
    return <AppShell>{children}</AppShell>;
  }
  
  // For auth pages and landing, just render children without sidebar
  return <>{children}</>;
}

// Also export as default for compatibility
export default ConditionalLayout;

