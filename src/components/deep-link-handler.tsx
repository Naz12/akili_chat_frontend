"use client";

import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useNavigation } from "@/hooks/use-navigation";

interface DeepLinkHandlerProps {
  children: React.ReactNode;
}

/**
 * Component to handle deep linking within the chat application
 * Supports linking to specific messages, chat sessions, and views
 */
export function DeepLinkHandler({ children }: DeepLinkHandlerProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { navigate } = useNavigation();
  const [hasProcessedDeepLink, setHasProcessedDeepLink] = React.useState(false);

  React.useEffect(() => {
    if (hasProcessedDeepLink) return;

    const chatId = searchParams.get('c');
    const messageId = searchParams.get('m');
    const view = searchParams.get('view');

    // Handle deep link to specific message
    if (messageId && chatId) {
      setTimeout(() => {
        const messageElement = document.getElementById(`msg-${messageId}`);
        if (messageElement) {
          messageElement.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          });
          
          // Highlight the message briefly
          messageElement.classList.add('animate-pulse', 'bg-accent/20', 'radius-lg');
          setTimeout(() => {
            messageElement.classList.remove('animate-pulse', 'bg-accent/20', 'radius-lg');
          }, 2000);
        }
      }, 500); // Wait for chat to load
    }

    // Handle view-specific deep links
    if (view && chatId) {
      switch (view) {
        case 'settings':
          // Could navigate to chat settings
          break;
        case 'share':
          // Could open share dialog
          break;
        case 'export':
          // Could open export dialog
          break;
      }
    }

    setHasProcessedDeepLink(true);
  }, [searchParams, hasProcessedDeepLink]);

  return <>{children}</>;
}

/**
 * Hook to generate deep links for chat elements
 */
export function useDeepLinks() {
  const searchParams = useSearchParams();
  const currentChatId = searchParams.get('c');

  const generateMessageLink = React.useCallback((messageId: string, chatId?: string) => {
    const id = chatId || currentChatId;
    if (!id) return '#';
    
    const params = new URLSearchParams();
    params.set('c', id);
    params.set('m', messageId);
    
    return `/chat?${params.toString()}`;
  }, [currentChatId]);

  const generateChatLink = React.useCallback((chatId: string, view?: string) => {
    const params = new URLSearchParams();
    params.set('c', chatId);
    if (view) params.set('view', view);
    
    return `/chat?${params.toString()}`;
  }, []);

  const generateShareableLink = React.useCallback((chatId?: string, messageId?: string) => {
    const id = chatId || currentChatId;
    if (!id) return '';
    
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const params = new URLSearchParams();
    params.set('c', id);
    if (messageId) params.set('m', messageId);
    
    return `${baseUrl}/chat?${params.toString()}`;
  }, [currentChatId]);

  const copyMessageLink = React.useCallback(async (messageId: string, chatId?: string) => {
    const link = generateShareableLink(chatId, messageId);
    
    if (navigator.clipboard && link) {
      try {
        await navigator.clipboard.writeText(link);
        return true;
      } catch (err) {
        console.error('Failed to copy link:', err);
        return false;
      }
    }
    return false;
  }, [generateShareableLink]);

  return {
    generateMessageLink,
    generateChatLink,
    generateShareableLink,
    copyMessageLink,
  };
}

/**
 * Component to add deep link capabilities to chat messages
 */
export function MessageDeepLink({ 
  messageId, 
  children, 
  className 
}: { 
  messageId: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { generateMessageLink, copyMessageLink } = useDeepLinks();
  const messageLink = generateMessageLink(messageId);

  const handleCopyLink = React.useCallback(async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const success = await copyMessageLink(messageId);
    if (success) {
      // Could show a toast notification here
      console.log('Message link copied to clipboard');
    }
  }, [messageId, copyMessageLink]);

  return (
    <div className={className} id={`msg-${messageId}`}>
      {children}
      
      {/* Hidden deep link for accessibility and sharing */}
      <a 
        href={messageLink}
        className="sr-only"
        aria-label={`Direct link to this message`}
      >
        Link to message
      </a>
      
      {/* Optional: Add a small link icon that appears on hover */}
      <button
        onClick={handleCopyLink}
        className="opacity-0 group-hover:opacity-50 hover:opacity-100 transition-opacity absolute top-2 right-2 p-1 radius-sm interactive focus-ring"
        title="Copy link to this message"
        aria-label="Copy link to this message"
      >
        <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
        </svg>
      </button>
    </div>
  );
}
