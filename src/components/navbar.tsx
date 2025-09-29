"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, PanelLeftClose } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth-provider";
 
 
export function Navbar({ onToggleSidebar, sidebarOpen }: { onToggleSidebar?: () => void; sidebarOpen?: boolean }) {
  const { isLoggedIn, isLoading } = useAuth();
  const brandHref = isLoggedIn ? "/chat" : "/";
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/80 shadow-sm">
      <div className="container mx-auto flex h-14 items-center gap-2 px-4">
        <div className="flex items-center gap-2">
          {/* Mobile: open/close sidebar drawer - only show when logged in */}
          {isLoggedIn && (
            <Button variant="ghost" size="icon" onClick={onToggleSidebar} className="md:hidden">
              <Menu className="h-5 w-5" />
              <span className="sr-only">Toggle sidebar</span>
            </Button>
          )}
          {/* Desktop: collapse/expand sidebar - only show when logged in */}
          {isLoggedIn && (
            <Button variant="ghost" size="icon" onClick={onToggleSidebar} className="hidden md:inline-flex">
              <PanelLeftClose className="h-5 w-5" />
              <span className="sr-only">Collapse sidebar</span>
            </Button>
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
                <Button variant="ghost" asChild className="bg-primary-subtle">
                  <Link href="/auth/login">Log in</Link>
                </Button>
                <Button asChild className="bg-gradient-primary text-white hover:bg-gradient-primary shadow-sm hover:shadow-md transition-all duration-200">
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


