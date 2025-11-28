import { apiFetch, getStoredUser } from "./api-client";

export interface ChatMessagePayload {
  message: string;
  session_id?: string;
  attachment_url?: string;
}

export interface ChatMessageResponse {
  session_id: string;
  message: {
    role: "assistant" | "user";
    content: string;
  };
  // Genius-mode features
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
  return apiFetch<ChatMessageResponse, ChatMessagePayload>(`/${region}/chat`, {
    method: "POST",
    body: payload,
  });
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
  const form = new FormData();
  form.append("file", file);
  return apiFetch<UploadResponse, FormData>(`/${region}/chat/upload`, {
    method: "POST",
    body: form,
    rawBody: true,
    headers: {},
  });
}

// History APIs
export interface ChatSessionSummary {
  id: string;
  title: string;
  created_at: string;
  messages?: Array<{ id: string | number; role: "user" | "assistant"; content: string; created_at: string }>;
}

export async function listChatSessions(opts?: { with_messages?: boolean }): Promise<ChatSessionSummary[]> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const query = opts?.with_messages ? "?with_messages=true" : "";
  return apiFetch<ChatSessionSummary[]>(`/${region}/chat/sessions${query}`, { method: "GET" });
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
  return apiFetch<ChatSessionMessage[]>(`/${region}/chat/messages/${sessionId}`, { method: "GET" });
}

export async function renameSession(sessionId: string, title: string): Promise<{ id: string; title: string; updated_at: string }> {
  const user = getStoredUser();
  const region = user?.region || "local";
  return apiFetch<{ id: string; title: string; updated_at: string }, { title: string }>(`/${region}/chat/sessions/${sessionId}`, {
    method: "PUT",
    body: { title },
  });
}

export async function deleteSession(sessionId: string): Promise<{ message: string }> {
  const user = getStoredUser();
  const region = user?.region || "local";
  return apiFetch<{ message: string }>(`/${region}/chat/sessions/${sessionId}`, { method: "DELETE" });
}

// Workflow Insights & Optimization APIs
export interface WorkflowSummary {
  period: string;
  total_workflows: number;
  cache_hit_rate: string;
  avg_duration: string;
  total_cost: string;
  slow_workflows: number;
  top_workflows: Array<{ type: string; count: number }>;
}

export interface OptimizationRecommendation {
  type: "performance" | "cost" | "optimization";
  priority: "high" | "medium" | "low";
  message: string;
  suggestion?: string;
  potential_savings?: string;
  stats?: any;
}

export async function getWorkflowSummary(days: number = 7): Promise<WorkflowSummary> {
  const user = getStoredUser();
  const region = user?.region || "local";
  return apiFetch<WorkflowSummary>(`/${region}/insights/summary?days=${days}`, { method: "GET" });
}

export async function getOptimizationRecommendations(): Promise<OptimizationRecommendation[]> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const response = await apiFetch<{ data: OptimizationRecommendation[]; count: number }>(`/${region}/insights/recommendations`, { method: "GET" });
  return response.data;
}

// Chat Session Sharing APIs
export interface ShareUser {
  id: number;
  name: string;
  email: string;
}

export interface ChatSessionShare {
  id: number;
  shared_by_user_id: number;
  shared_to_user_id: number;
  original_chat_session_id: string;
  duplicated_chat_session_id: string | null;
  status: "pending" | "accepted" | "declined";
  message: string | null;
  created_at: string;
  updated_at: string;
  shared_by?: ShareUser;
  shared_to?: ShareUser;
  original_session?: {
    id: string;
    title: string;
    user_id: number;
    created_at?: string;
  };
  duplicated_session?: {
    id: string;
    title: string;
    user_id: number;
    created_at?: string;
  };
}

export interface ShareSessionRequest {
  email?: string;
  user_id?: number;
  message?: string;
}

export interface ShareSessionResponse {
  message: string;
  share: ChatSessionShare;
}

export async function shareChatSession(sessionId: string, payload: ShareSessionRequest): Promise<ShareSessionResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";
  return apiFetch<ShareSessionResponse, ShareSessionRequest>(`/${region}/chat/sessions/${sessionId}/share`, {
    method: "POST",
    body: payload,
  });
}

export interface AcceptShareResponse {
  message: string;
  share: ChatSessionShare;
  session_id: string;
  session: {
    id: string;
    title: string;
    user_id: number;
    created_at: string;
    updated_at: string;
  };
}

export async function acceptChatShare(shareId: number): Promise<AcceptShareResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";
  return apiFetch<AcceptShareResponse>(`/${region}/chat/shares/${shareId}/accept`, {
    method: "POST",
  });
}

export interface DeclineShareResponse {
  message: string;
  share: ChatSessionShare;
}

export async function declineChatShare(shareId: number): Promise<DeclineShareResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";
  return apiFetch<DeclineShareResponse>(`/${region}/chat/shares/${shareId}/decline`, {
    method: "POST",
  });
}

export interface GetSharesResponse {
  shares: ChatSessionShare[];
}

export async function getIncomingShares(): Promise<ChatSessionShare[]> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const response = await apiFetch<GetSharesResponse>(`/${region}/chat/shares/incoming`, { method: "GET" });
  return response.shares;
}

export async function getOutgoingShares(): Promise<ChatSessionShare[]> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const response = await apiFetch<GetSharesResponse>(`/${region}/chat/shares/outgoing`, { method: "GET" });
  return response.shares;
}

export interface GetShareResponse {
  share: ChatSessionShare;
}

export async function getShare(shareId: number): Promise<ChatSessionShare> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const response = await apiFetch<GetShareResponse>(`/${region}/chat/shares/${shareId}`, { method: "GET" });
  return response.share;
}

// Notifications APIs
export interface Notification {
  id: string;
  type: string;
  notifiable_type: string;
  notifiable_id: number;
  data: string | {
    title: string;
    message: string;
    type: string;
    [key: string]: any;
  };
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ParsedNotification extends Omit<Notification, 'data'> {
  data: {
    title: string;
    message: string;
    type: string;
    [key: string]: any;
  };
}

export async function getNotifications(): Promise<ParsedNotification[]> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const notifications = await apiFetch<Notification[]>(`/${region}/notifications`, { method: "GET" });
  
  // Parse data field if it's a string
  return notifications.map((notification) => {
    let parsedData: any;
    if (typeof notification.data === 'string') {
      try {
        parsedData = JSON.parse(notification.data);
      } catch (e) {
        console.error('Failed to parse notification data:', e);
        parsedData = { title: 'Notification', message: 'Unable to parse notification data', type: 'unknown' };
      }
    } else {
      parsedData = notification.data;
    }
    
    return {
      ...notification,
      data: parsedData,
    } as ParsedNotification;
  });
}

export interface MarkAllReadResponse {
  status: string;
}

export async function markAllNotificationsAsRead(): Promise<MarkAllReadResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";
  return apiFetch<MarkAllReadResponse>(`/${region}/notifications/read`, {
    method: "POST",
  });
}

export interface MarkNotificationReadResponse {
  status: string;
  notification: ParsedNotification;
}

export async function markNotificationAsRead(notificationId: string): Promise<MarkNotificationReadResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";
  const response = await apiFetch<{
    status: string;
    notification: Notification;
  }>(`/${region}/notifications/${notificationId}/read`, {
    method: "POST",
  });
  
  // Parse the notification data if it's a string
  let parsedData: any;
  if (typeof response.notification.data === 'string') {
    try {
      parsedData = JSON.parse(response.notification.data);
    } catch (e) {
      console.error('Failed to parse notification data:', e);
      parsedData = { title: 'Notification', message: 'Unable to parse notification data', type: 'unknown' };
    }
  } else {
    parsedData = response.notification.data;
  }
  
  return {
    status: response.status,
    notification: {
      ...response.notification,
      data: parsedData,
    } as ParsedNotification,
  };
}


