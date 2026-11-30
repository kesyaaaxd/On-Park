// lib/auth.js — AuthProvider + useAuth shared across all Expo Router screens (Week 13 S49).
import { createContext, useContext, useEffect, useState } from "react";
import { clearSession, loadSession, saveSession } from "./session";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    let active = true;
    loadSession()
      .then((saved) => {
        if (!active) return;
        setToken(saved.token);
        setUser(saved.user);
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

  async function signOut() {
    await clearSession();
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ token, user, isRestoring, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
