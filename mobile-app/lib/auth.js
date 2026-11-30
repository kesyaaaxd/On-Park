// lib/auth.js — AuthProvider + useAuth shared across all Expo Router screens (Week 13 S49).
import { createContext, useContext, useEffect, useState } from "react";
import { apiFetch } from "./api";
import { clearSession, loadSession, saveSession } from "./session";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    let active = true;
    loadSession()
      .then(async (saved) => {
        if (!active) return;
        if (!saved.token) {
          setToken(null);
          setUser(null);
          return;
        }
        setToken(saved.token);
        setUser(saved.user);

        // Refresh user profile from server in background; clear if 401
        try {
          const fresh = await apiFetch("/api/auth/me", { token: saved.token });
          if (active && fresh?.user) {
            setUser(fresh.user);
            await saveSession(saved.token, fresh.user);
          }
        } catch (err) {
          if (active && err?.name === "AuthError") {
            await clearSession();
            setToken(null);
            setUser(null);
          }
        }
      })
      .finally(() => {
        if (active) setIsRestoring(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function signIn(newToken, newUser) {
    await saveSession(newToken, newUser);
    setToken(newToken);
    setUser(newUser);
  }

  async function updateUser(updatedUser) {
    setUser(updatedUser);
    if (token) {
      await saveSession(token, updatedUser);
    }
  }

  async function signOut() {
    await clearSession();
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ token, user, isRestoring, signIn, updateUser, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
