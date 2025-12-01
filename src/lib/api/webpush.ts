import axiosInstance from "./axios-client";
import { getStoredUser } from "../api-client";

export interface VapidKeyResponse {
  vapid_public_key: string;
}

export interface WebPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface SubscribeResponse {
  status: string;
  subscription_id?: number;
}

export interface UnsubscribeResponse {
  status: string;
}

export interface UserSubscription {
  id: number;
  endpoint: string;
  created_at: string;
}

export interface SubscriptionsResponse {
  subscriptions: UserSubscription[];
  count: number;
}

/**
 * Get VAPID public key from backend
 */
export async function getVapidKey(): Promise<string> {
  const user = getStoredUser();
  const region = user?.region || "local";

  const res = await axiosInstance.get<VapidKeyResponse>(`/${region}/webpush/vapid-key`);
  return res.data.vapid_public_key;
}

/**
 * Subscribe to Web Push notifications
 */
export async function subscribeWebPush(subscription: WebPushSubscription): Promise<SubscribeResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";

  const res = await axiosInstance.post<SubscribeResponse>(
    `/${region}/webpush/subscribe`,
    subscription
  );
  return res.data;
}

/**
 * Unsubscribe from Web Push notifications
 */
export async function unsubscribeWebPush(endpoint: string): Promise<UnsubscribeResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";

  const res = await axiosInstance.post<UnsubscribeResponse>(
    `/${region}/webpush/unsubscribe`,
    { endpoint }
  );
  return res.data;
}

/**
 * Get user's Web Push subscriptions
 */
export async function getWebPushSubscriptions(): Promise<SubscriptionsResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";

  const res = await axiosInstance.get<SubscriptionsResponse>(`/${region}/webpush/subscriptions`);
  return res.data;
}

/**
 * Convert VAPID key from base64 URL to Uint8Array
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Convert ArrayBuffer to base64 string
 */
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

