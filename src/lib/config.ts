export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://chat.akmicroservice.com/api/v1";

export type Region = "local" | "intl";

/**
 * Get user's region (defaults to "local")
 */
export function getUserRegion(): Region {
  if (typeof window === "undefined") return "local";
  
  // Try to get from stored user
  try {
    const userStr = window.localStorage.getItem("akili_user");
    if (userStr) {
      const user = JSON.parse(userStr);
      if (user?.region === "intl" || user?.region === "local") {
        return user.region;
      }
    }
  } catch {
    // Ignore parse errors
  }
  
  return "local";
}

/**
 * Public endpoints that don't require region prefix
 * These are at /v1/ level, not /v1/{region}/
 * Note: API_BASE_URL already includes /v1, so these paths should NOT include /v1/
 */
const PUBLIC_ENDPOINTS = [
  "/login",
  "/register",
  "/login/google",
  "/send-reset-code",
  "/reset-password-code",
  "/refresh-token",
];

/**
 * Build API URL with region support
 * Path should be in format: "/{region}/endpoint" or "/endpoint" (will use user's region)
 * Public auth endpoints (login, register, etc.) don't need region prefix
 */
export function buildApiUrl(path: string, region?: Region): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  
  // If path already includes region (starts with /local/ or /intl/), use as-is
  if (normalizedPath.startsWith("/local/") || normalizedPath.startsWith("/intl/")) {
    return `${API_BASE_URL}${normalizedPath}`;
  }
  
  // Public endpoints don't need region prefix
  if (PUBLIC_ENDPOINTS.some(endpoint => normalizedPath === endpoint || normalizedPath.startsWith(endpoint + "/"))) {
    return `${API_BASE_URL}${normalizedPath}`;
  }
  
  // Otherwise, prepend region
  const finalRegion = region || getUserRegion();
  return `${API_BASE_URL}/${finalRegion}${normalizedPath}`;
}



