"use client";

import * as React from "react";
import { getStoredUser, type User } from "@/lib/auth";
import { isUserLoggedIn, getCurrentUser } from "@/lib/auth-state";

interface AuthContextType {
  user: User | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  login: (user: User) => void;
  logout: () => void;
  refreshUser: () => void;
}

const AuthContext = React.createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [mounted, setMounted] = React.useState(false);

  // Initialize auth state on mount
  React.useEffect(() => {
    setMounted(true);
    // Use centralized auth state check (checks both user AND token)
    const currentUser = getCurrentUser();
    setUser(currentUser);
    setIsLoading(false);
  }, []);

  const login = React.useCallback((userData: User) => {
    setUser(userData);
  }, []);

  const logout = React.useCallback(() => {
    setUser(null);
  }, []);

  const refreshUser = React.useCallback(() => {
    // Use centralized auth state check
    const currentUser = getCurrentUser();
    setUser(currentUser);
  }, []);

  // Use centralized auth state check (checks both user AND token)
  const isLoggedIn = mounted && isUserLoggedIn();

  const value = React.useMemo(
    () => ({
      user,
      isLoggedIn,
      isLoading: !mounted || isLoading,
      login,
      logout,
      refreshUser,
    }),
    [user, isLoggedIn, isLoading, mounted, login, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
