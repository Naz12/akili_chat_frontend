"use client";

import * as React from "react";
import ChatClient from "@/components/chat-client";
import { ChatSessionsProvider } from "@/components/chat-sessions-provider";

export default function ChatPage() {
  // Chat page now supports both authenticated and guest users
  // Guest users can chat without logging in
  return (
    <ChatSessionsProvider>
      <ChatClient />
    </ChatSessionsProvider>
  );
}
