import axiosInstance from "./axios-client";
import { getUserRegion } from "../config";

export async function getMe<TUser = unknown>(): Promise<TUser> {
  const region = getUserRegion();
  const res = await axiosInstance.get<TUser>(`/${region}/user`);
  return res.data;
}

export async function changePassword(payload: {
  current_password: string;
  password: string;
  password_confirmation: string;
}): Promise<{ message: string }> {
  const res = await axiosInstance.post<{ message: string }>("/change-password", payload);
  return res.data;
}

export async function storeFCMToken(token: string): Promise<{ message: string }> {
  const region = getUserRegion();
  const res = await axiosInstance.post<{ message: string }>(`/${region}/fcm-token`, { token });
  return res.data;
}

