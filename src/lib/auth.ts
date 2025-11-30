// Re-export auth API functions and types
export * from "./api/auth";
export type { LoginPayload, SignupPayload, AuthResponse } from "./api/auth";

// Re-export user API functions
export { getMe, changePassword, storeFCMToken } from "./api/user";

// Re-export token management functions
export { saveTokens, setStoredUser, clearTokens, getStoredUser, type User } from "./api-client";

// Re-export auth state functions
export { isUserLoggedIn, isGuestUser, getCurrentUser, getAuthStatus, shouldUseAuth } from "./auth-state";


