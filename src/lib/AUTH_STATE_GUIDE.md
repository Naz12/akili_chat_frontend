# Authentication State Management Guide

## Overview

This project uses a **centralized authentication state system** to clearly distinguish between **logged-in users** and **guest users**. This ensures consistency across the entire codebase and prevents mixing up authenticated and unauthenticated states.

## Key Principle

**A user is considered "logged in" ONLY if they have BOTH:**
1. ✅ A stored user object (from localStorage)
2. ✅ A valid access token (JWT token)

**If either is missing, the user is treated as a guest.**

## Centralized Functions

All authentication state checks should use the functions from `src/lib/auth-state.ts`:

### `isUserLoggedIn(): boolean`
- Returns `true` if user has both user object AND token
- Returns `false` if either is missing (guest user)

### `isGuestUser(): boolean`
- Inverse of `isUserLoggedIn()`
- Returns `true` if user is a guest
- Returns `false` if user is logged in

### `getCurrentUser(): User | null`
- Returns the user object if logged in
- Returns `null` if guest

### `getAuthStatus(): { isLoggedIn, isGuest, user, hasToken }`
- Returns detailed authentication status object
- Useful for debugging or complex logic

### `shouldUseAuth(): boolean`
- Alias for `isUserLoggedIn()`
- Used to determine if API calls should include Authorization header

## Usage Examples

### ✅ CORRECT: Using Centralized Functions

```typescript
import { isUserLoggedIn, isGuestUser, getCurrentUser } from "@/lib/auth-state";

// Check if logged in
if (isUserLoggedIn()) {
  // User is authenticated
  const user = getCurrentUser();
  // Make authenticated API call
}

// Check if guest
if (isGuestUser()) {
  // User is a guest
  // Include guest_uuid in payload
}

// In API functions
const isGuest = isGuestUser();
return apiFetch("/endpoint", {
  method: "POST",
  body: payload,
  auth: !isGuest, // Use auth only if logged in
});
```

### ❌ WRONG: Manual Checks

```typescript
// DON'T do this - inconsistent and error-prone
const user = getStoredUser();
const token = getAccessToken();
const isGuest = !user || !token; // ❌ Duplicated logic
```

## React Hook: `useAuth()`

For React components, use the `useAuth()` hook from `src/components/auth-provider.tsx`:

```typescript
import { useAuth } from "@/components/auth-provider";

function MyComponent() {
  const { isLoggedIn, user, isLoading } = useAuth();
  
  if (isLoading) return <Loading />;
  if (isLoggedIn) {
    return <div>Welcome, {user?.name}!</div>;
  }
  return <div>Please log in</div>;
}
```

**Note:** The `useAuth()` hook now uses the centralized `isUserLoggedIn()` function internally, so it's consistent with the rest of the codebase.

## Files Updated

The following files have been updated to use centralized auth state:

- ✅ `src/lib/chat.ts` - All chat API functions
- ✅ `src/lib/billing.ts` - Plans and subscription functions
- ✅ `src/components/auth-provider.tsx` - React auth context
- ✅ `src/lib/auth.ts` - Exports auth state functions

## Migration Checklist

When adding new code, ensure you:

1. ✅ Import from `@/lib/auth-state` instead of manual checks
2. ✅ Use `isUserLoggedIn()` or `isGuestUser()` instead of `!user || !token`
3. ✅ Use `getCurrentUser()` instead of `getStoredUser()` when you need the user
4. ✅ Use `shouldUseAuth()` to determine if API calls need auth header

## Benefits

1. **Consistency**: Same logic everywhere
2. **Maintainability**: Change auth logic in one place
3. **Clarity**: Clear distinction between logged-in and guest users
4. **Reliability**: Prevents bugs from inconsistent checks
5. **Type Safety**: TypeScript ensures correct usage

## Guest User Features

Guest users can:
- ✅ Use chat features (with `guest_uuid`)
- ✅ View public plans
- ✅ Browse the app

Guest users cannot:
- ❌ Access authenticated-only endpoints
- ❌ View billing/subscription info
- ❌ Share chat sessions
- ❌ Access notifications

## Testing Auth State

```typescript
import { getAuthStatus } from "@/lib/auth-state";

// Debug auth state
const status = getAuthStatus();
console.log({
  isLoggedIn: status.isLoggedIn,
  isGuest: status.isGuest,
  hasUser: !!status.user,
  hasToken: status.hasToken,
});
```

