import axiosInstance from "./axios-client";
import { getStoredUser } from "../api-client";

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
  
  const res = await axiosInstance.post<ShareSessionResponse>(
    `/${region}/chat/sessions/${sessionId}/share`,
    payload
  );
  return res.data;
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
  
  const res = await axiosInstance.post<AcceptShareResponse>(
    `/${region}/chat/shares/${shareId}/accept`
  );
  return res.data;
}

export interface DeclineShareResponse {
  message: string;
  share: ChatSessionShare;
}

export async function declineChatShare(shareId: number): Promise<DeclineShareResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";
  
  const res = await axiosInstance.post<DeclineShareResponse>(
    `/${region}/chat/shares/${shareId}/decline`
  );
  return res.data;
}

export interface GetSharesResponse {
  shares: ChatSessionShare[];
}

export async function getIncomingShares(): Promise<ChatSessionShare[]> {
  const user = getStoredUser();
  const region = user?.region || "local";
  
  const res = await axiosInstance.get<GetSharesResponse>(
    `/${region}/chat/shares/incoming`
  );
  return res.data.shares;
}

export async function getOutgoingShares(): Promise<ChatSessionShare[]> {
  const user = getStoredUser();
  const region = user?.region || "local";
  
  const res = await axiosInstance.get<GetSharesResponse>(
    `/${region}/chat/shares/outgoing`
  );
  return res.data.shares;
}

export interface GetShareResponse {
  share: ChatSessionShare;
}

export async function getShare(shareId: number): Promise<ChatSessionShare> {
  const user = getStoredUser();
  const region = user?.region || "local";
  
  const res = await axiosInstance.get<GetShareResponse>(
    `/${region}/chat/shares/${shareId}`
  );
  return res.data.share;
}

