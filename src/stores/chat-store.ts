"use client";

import { create } from "zustand";
import * as React from "react";
import { useSearchParams } from "next/navigation";

interface ChatState {
  activeChatId: string | null;
  setActiveChatId: (id: string | null) => void;
  
  // Reply state
  replyTo: { id: string; content: string; role: "user" | "assistant" } | null;
  setReplyTo: (message: { id: string; content: string; role: "user" | "assistant" } | null) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  activeChatId: null,
  setActiveChatId: (id) => set({ activeChatId: id }),
  
  replyTo: null,
  setReplyTo: (message) => set({ replyTo: message }),
}));

// Hook to sync chat store with URL params
export function useSyncChatWithURL() {
  const searchParams = useSearchParams();
  const { setActiveChatId } = useChatStore();
  
  React.useEffect(() => {
    const chatId = searchParams.get("c");
    setActiveChatId(chatId);
  }, [searchParams, setActiveChatId]);
}

