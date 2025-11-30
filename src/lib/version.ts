/**
 * Version check API
 */

import { apiFetch } from "./api-client";
import { getUserRegion } from "./config";

export interface VersionCheckResponse {
  version: string;
  latest_version: string;
  update_required: boolean;
  message?: string;
}

/**
 * Check app version (region-specific endpoint, no auth required)
 */
export async function checkVersion(): Promise<VersionCheckResponse> {
  const region = getUserRegion();
  return apiFetch<VersionCheckResponse>(`/${region}/check-version`, {
    method: "GET",
    auth: false,
  });
}

