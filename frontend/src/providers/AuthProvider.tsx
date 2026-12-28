"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import type { ProfileDashboard, UserPublic } from "@/types";

interface AuthContextValue {
  user: UserPublic | null;
  profile: ProfileDashboard | null;
  loading: boolean;
  refreshAuth: () => Promise<ProfileDashboard | null>;
  setAuthenticatedUser: (user: UserPublic | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<ProfileDashboard | null>(null);
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async (): Promise<ProfileDashboard | null> => {
    try {
      const { data } = await apiFetch<ProfileDashboard>("/auth/me", { cache: "no-store" });
      setProfile(data);
      setUser(data.user);
      return data;
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
        setProfile(null);
        setUser(null);
        return null;
      }
      setProfile(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const setAuthenticatedUser = useCallback((nextUser: UserPublic | null) => {
    setUser(nextUser);
    if (!nextUser) {
      setProfile(null);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch<{ logged_out: boolean }>("/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setProfile(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, refreshAuth, setAuthenticatedUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth phải được gọi bên trong AuthProvider.");
  }
  return ctx;
}
