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


