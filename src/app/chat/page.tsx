"use client";

import * as React from "react";
import ChatClient from "@/components/chat-client";

export default function ChatPage() {
  // Chat page now supports both authenticated and guest users
  // Guest users can chat without logging in
  // React Query is now provided at the root layout level
  // Suspense is handled inside ChatClient component
  return <ChatClient />;
}
