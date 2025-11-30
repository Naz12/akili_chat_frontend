/**
 * Centralized Authentication State Management
 * 
 * This module provides clear, consistent functions to determine
 * whether a user is logged in or is a guest user.
 * 
 * IMPORTANT: A user is considered "logged in" ONLY if:
 * 1. They have a stored user object (from localStorage)
 * 2. They have a valid access token (JWT token)
 * 
 * If either is missing, the user is treated as a guest.
 */

import { getStoredUser, getAccessToken, type User } from "./api-client";

/**
 * Check if a user is currently logged in
 * 
 * A user is logged in if they have BOTH:
 * - A stored user object
 * - A valid access token
 * 
 * @returns true if user is logged in, false if guest
 */
export function isUserLoggedIn(): boolean {
  const user = getStoredUser();
  const token = getAccessToken();
  
  // User is logged in only if BOTH user and token exist
  return !!(user && token);
}

/**
 * Check if the current user is a guest (not logged in)
 * 
 * This is the inverse of isUserLoggedIn()
 * 
 * @returns true if user is a guest, false if logged in
 */
export function isGuestUser(): boolean {
  return !isUserLoggedIn();
}

/**
 * Get the current user if logged in, null if guest
 * 
 * @returns User object if logged in, null if guest
 */
export function getCurrentUser(): User | null {
  if (isUserLoggedIn()) {
    return getStoredUser();
  }
  return null;
}

/**
 * Get authentication status with detailed information
 * 
 * @returns Object with logged in status, user, and token info
 */
export function getAuthStatus(): {
  isLoggedIn: boolean;
  isGuest: boolean;
  user: User | null;
  hasToken: boolean;
} {
  const user = getStoredUser();
  const token = getAccessToken();
  const isLoggedIn = !!(user && token);
  
  return {
    isLoggedIn,
    isGuest: !isLoggedIn,
    user: isLoggedIn ? user : null,
    hasToken: !!token,
  };
}

/**
 * Check if user has valid authentication for API calls
 * 
 * This is used to determine if API calls should include
 * the Authorization header
 * 
 * @returns true if auth header should be included
 */
export function shouldUseAuth(): boolean {
  return isUserLoggedIn();
}

