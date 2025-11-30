import axiosInstance from "./axios-client";
import { getStoredUser } from "../api-client";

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
  
  const res = await axiosInstance.get<Notification[]>(`/${region}/notifications`);
  
  // Parse data field if it's a string
  return res.data.map((notification) => {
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
  
  const res = await axiosInstance.post<MarkAllReadResponse>(
    `/${region}/notifications/read`
  );
  return res.data;
}

export interface MarkNotificationReadResponse {
  status: string;
  notification: ParsedNotification;
}

export async function markNotificationAsRead(notificationId: string): Promise<MarkNotificationReadResponse> {
  const user = getStoredUser();
  const region = user?.region || "local";
  
  const res = await axiosInstance.post<{
    status: string;
    notification: Notification;
  }>(`/${region}/notifications/${notificationId}/read`);
  
  // Parse the notification data if it's a string
  let parsedData: any;
  if (typeof res.data.notification.data === 'string') {
    try {
      parsedData = JSON.parse(res.data.notification.data);
    } catch (e) {
      console.error('Failed to parse notification data:', e);
      parsedData = { title: 'Notification', message: 'Unable to parse notification data', type: 'unknown' };
    }
  } else {
    parsedData = res.data.notification.data;
  }
  
  return {
    status: res.data.status,
    notification: {
      ...res.data.notification,
      data: parsedData,
    } as ParsedNotification,
  };
}

