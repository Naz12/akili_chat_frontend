import axiosInstance from "./axios-client";
import { getStoredUser } from "../api-client";
import { getOrCreateGuestUUID } from "../guest";
import { isGuestUser } from "../auth-state";

export interface ChatMessagePayload {
  message: string;
  session_id?: string;
  attachment_url?: string;
  guest_uuid?: string;
}

export interface ChatMessageResponse {
  session_id: string;
  message: {
    role: "assistant" | "user";
    content: string;
  };
  workflow?: {
    type: string;
    steps: number;
    total_time: string;
  };
  trace?: Array<{
    service: string;
    action: string;
    duration?: string;
    [key: string]: any;
  }>;
  suggestions?: Array<{
    type: string;
    icon: string;
    text: string;
    action: string;
  }>;
  intent?: {
    intent: string;
    confidence: number;
    reasoning?: string;
  };
  orchestration_time?: string;
}

export async function sendChatMessage(payload: ChatMessagePayload): Promise<ChatMessageResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const isGuest = isGuestUser();
  
  const finalPayload = isGuest 
    ? { ...payload, guest_uuid: getOrCreateGuestUUID() }
    : payload;
  
  const res = await axiosInstance.post<ChatMessageResponse>(
    `/${region}/chat`,
    finalPayload,
    { auth: !isGuest } as any
  );
  return res.data;
}

export interface UploadResponse {
  url: string;
  filename: string;
  extension: string;
  mime: string;
  size_kb: number;
  uploaded_at: string;
}

export async function uploadAttachment(file: File): Promise<UploadResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const isGuest = isGuestUser();
  
  const form = new FormData();
  form.append("file", file);
  
  if (isGuest) {
    form.append("guest_uuid", getOrCreateGuestUUID());
  }
  
  const res = await axiosInstance.post<UploadResponse>(
    `/${region}/chat/upload`,
    form,
    { 
      rawBody: true,
      auth: !isGuest 
    } as any
  );
  return res.data;
}

export interface ChatSessionSummary {
  id: string;
  title: string;
  created_at: string;
  messages?: Array<{ id: string | number; role: "user" | "assistant"; content: string; created_at: string }>;
}

export async function listChatSessions(opts?: { with_messages?: boolean }): Promise<ChatSessionSummary[]> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const isGuest = isGuestUser();
  const query = opts?.with_messages ? "?with_messages=true" : "";
  
  // CRITICAL: Always send auth token if user is logged in, even for guest-accessible endpoints
  // Without the token, backend returns guest sessions instead of user sessions
  // Check for token directly to ensure we send it even if isGuestUser() has timing issues
  const { getAccessToken } = await import("../api-client");
  const hasToken = !!getAccessToken();
  
  // Always try to send auth if token exists (regardless of isGuestUser() check)
  // The axios interceptor will handle sending the token if it exists
  const res = await axiosInstance.get<ChatSessionSummary[]>(
    `/${region}/chat/sessions${query}`,
    { auth: hasToken || !isGuest } as any // Send token if we have one OR if not a guest
  );
  
  // Log the response for debugging
  if (process.env.NODE_ENV === 'development') {
    console.log('listChatSessions response:', {
      sessionCount: res.data?.length || 0,
      userId: user?.id,
      userEmail: user?.email,
      region,
      hasToken,
      isGuest
    });
  }
  
  return res.data;
}

export interface ChatSessionMessage {
  id: string | number;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export async function getSessionMessages(sessionId: string): Promise<ChatSessionMessage[]> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const isGuest = isGuestUser();
  
  const res = await axiosInstance.get<ChatSessionMessage[]>(
    `/${region}/chat/messages/${sessionId}`,
    { auth: !isGuest } as any
  );
  return res.data;
}

export async function renameSession(sessionId: string, title: string): Promise<{ id: string; title: string; updated_at: string }> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const isGuest = isGuestUser();
  
  const res = await axiosInstance.put<{ id: string; title: string; updated_at: string }>(
    `/${region}/chat/sessions/${sessionId}`,
    { title },
    { auth: !isGuest } as any
  );
  return res.data;
}

export async function deleteSession(sessionId: string): Promise<{ message: string }> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const isGuest = isGuestUser();
  
  const res = await axiosInstance.delete<{ message: string }>(
    `/${region}/chat/sessions/${sessionId}`,
    { auth: !isGuest } as any
  );
  return res.data;
}

