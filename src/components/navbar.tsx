"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, PanelLeftClose } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/components/auth-provider";
import { useIsMac } from "@/hooks/use-keyboard-shortcuts";
 
 
export function Navbar({ onToggleSidebar, sidebarOpen }: { onToggleSidebar?: () => void; sidebarOpen?: boolean }) {
  const { isLoggedIn, isLoading } = useAuth();
  const isMac = useIsMac();
  const brandHref = isLoggedIn ? "/chat" : "/";
  return (
    <header className="sticky top-0 z-40 w-full nav-polished safe-area-inset-top">
      <div className="container-mobile mx-auto flex mobile-header-height items-center mobile-gap">
        <div className="flex items-center gap-2">
          {/* Sidebar toggle button - responsive design */}
          {isLoggedIn && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={onToggleSidebar} className="interactive-button radius-lg touch-target mobile-focus">
                    {/* Show Menu icon on mobile, PanelLeftClose on desktop */}
                    <Menu className="h-5 w-5 md:hidden" />
                    <PanelLeftClose className="h-5 w-5 hidden md:block" />
                    <span className="sr-only">Toggle sidebar</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Toggle sidebar ({isMac ? '⌘' : 'Ctrl'}+B)</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          <Link href={brandHref} className="flex items-center gap-2">
            <Image
              src="/logo 1.jpg"
              alt="Akili"
              width={28}
              height={28}
              className="block dark:hidden rounded"
              priority
            />
            <Image
              src="/logo 2.jpg"
              alt="Akili"
              width={28}
              height={28}
              className="hidden dark:block rounded"
              priority
            />
            {/* Show "Akili" text only when sidebar is closed or user is not logged in */}
            {(!isLoggedIn || !sidebarOpen) && (
              <span className="text-heading-md">Akili</span>
            )}
            {isLoggedIn && sidebarOpen && (
              <span className="sr-only">Akili</span>
            )}
          </Link>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {isLoading ? null : (
            !isLoggedIn ? (
              <>
                <Button variant="ghost" asChild className="bg-primary-subtle button-polished focus-ring touch-target mobile-focus">
                  <Link href="/auth/login">Log in</Link>
                </Button>
                <Button asChild className="bg-gradient-primary text-white elevation-sm interactive-button focus-ring touch-target mobile-focus">
                  <Link href="/auth/signup">Sign up</Link>
                </Button>
              </>
            ) : (
              <>
                {/* Profile link removed - available in sidebar footer */}
              </>
            )
          )}
        </div>
      </div>
    </header>
  );
}


