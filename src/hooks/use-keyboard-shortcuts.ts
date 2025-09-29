"use client";

import * as React from "react";

export interface KeyboardShortcut {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  action: () => void;
  description: string;
}

export function useKeyboardShortcuts(shortcuts: KeyboardShortcut[], enabled = true) {
  React.useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Don't trigger shortcuts when user is typing in input fields
      const target = event.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      // Debug logging (remove in production)
      if (event.ctrlKey || event.metaKey) {
        console.log('Keyboard shortcut detected:', {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          target: target.tagName
        });
      }

      for (const shortcut of shortcuts) {
        const matchesKey = event.key.toLowerCase() === shortcut.key.toLowerCase();
        
        // Handle modifier keys - if both ctrlKey and metaKey are specified, 
        // it means it should work with either Ctrl OR Cmd
        const hasCtrlOrMeta = shortcut.ctrlKey && shortcut.metaKey;
        const matchesModifier = hasCtrlOrMeta 
          ? (event.ctrlKey || event.metaKey)
          : (
              (!!shortcut.ctrlKey === event.ctrlKey) &&
              (!!shortcut.metaKey === event.metaKey)
            );
        
        const matchesShift = !!shortcut.shiftKey === event.shiftKey;
        const matchesAlt = !!shortcut.altKey === event.altKey;

        if (matchesKey && matchesModifier && matchesShift && matchesAlt) {
          console.log('Shortcut matched!', shortcut.description);
          event.preventDefault();
          event.stopPropagation();
          shortcut.action();
          break;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shortcuts, enabled]);
}

// Hook to detect if user is on Mac (for displaying correct shortcuts)
export function useIsMac() {
  const [isMac, setIsMac] = React.useState(false);

  React.useEffect(() => {
    setIsMac(navigator.platform.toUpperCase().indexOf("MAC") >= 0);
  }, []);

  return isMac;
}

// Helper to format keyboard shortcuts for display
export function formatShortcut(shortcut: KeyboardShortcut, isMac: boolean) {
  const parts: string[] = [];
  
  if (shortcut.ctrlKey && !isMac) parts.push("Ctrl");
  if (shortcut.metaKey || (shortcut.ctrlKey && isMac)) parts.push(isMac ? "⌘" : "Cmd");
  if (shortcut.altKey) parts.push(isMac ? "⌥" : "Alt");
  if (shortcut.shiftKey) parts.push(isMac ? "⇧" : "Shift");
  
  parts.push(shortcut.key.toUpperCase());
  
  return parts.join(isMac ? "" : "+");
}
