import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
} from "react";
import { demoUsers } from "../data/users";
import api, { USE_DEMO } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("eduflow_user");
    if (!USE_DEMO && !api.getToken()) return null;
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(false);
  const [booting, setBooting] = useState(!USE_DEMO && !!api.getToken());
  const [error, setError] = useState(null);

  useEffect(() => {
    if (USE_DEMO) return;
    const token = api.getToken();
    if (!token) {
      api.clearSession();
      setBooting(false);
      return;
    }
    let active = true;
    const timeout = setTimeout(() => {
      if (!active) return;
      api.clearSession();
      setUser(null);
      setBooting(false);
      if (window.location.pathname !== "/login") window.location.assign("/login");
    }, 5000);
    (async () => {
      try {
        const me = await api.get("/auth/me");
        if (!active) return;
        setUser(me);
        localStorage.setItem("eduflow_user", JSON.stringify(me));
      } catch {
        if (!active) return;
        api.clearSession();
        setUser(null);
        if (window.location.pathname !== "/login") window.location.assign("/login");
      } finally {
        clearTimeout(timeout);
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, []);

  const login = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      if (USE_DEMO) {
        const found = demoUsers.find(
          (u) => u.email.toLowerCase() === email.toLowerCase(),
        );
        if (!found) throw new Error("Invalid email or password");
        await new Promise((r) => setTimeout(r, 300));
        localStorage.setItem("eduflow_user", JSON.stringify(found));
        setUser(found);
        return found;
      }

      const data = await api.post("/auth/login", { email, password });
      api.setToken(data.token);
      const profile = data.user || (await api.get("/auth/me"));
      localStorage.setItem("eduflow_user", JSON.stringify(profile));
      setUser(profile);
      return profile;
    } catch (err) {
      const msg = err?.data?.message || err?.message || "Sign in failed";
      setError(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    if (USE_DEMO) {
      api.clearSession();
      setUser(null);
      return;
    }
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore; local session is still cleared
    } finally {
      api.clearSession();
      setUser(null);
    }
  }, []);

  const switchRole = useCallback(
    (role) => {
      if (!USE_DEMO || !user) return;
      const target = demoUsers.find((u) => u.role === role);
      if (target) {
        localStorage.setItem("eduflow_user", JSON.stringify(target));
        setUser(target);
      }
    },
    [user],
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      booting,
      error,
      isAuthenticated: !!user,
      useDemo: USE_DEMO,
      login,
      logout,
      switchRole,
    }),
    [user, loading, booting, error, login, logout, switchRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export default AuthContext;
