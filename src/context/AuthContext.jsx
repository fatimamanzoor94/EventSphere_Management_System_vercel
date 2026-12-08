import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { http, setStoredToken, getStoredToken } from "../api/client";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(getStoredToken());
    const [loading, setLoading] = useState(Boolean(getStoredToken()));

    const fetchMe = useCallback(async () => {
        try {
            const response = await http.get("/auth/me");
            setUser(response.user);
        } catch (error) {
            // Only an explicit 401 invalidates the session. Network failures
            // and rate-limit responses must not silently log the user out.
            if (error?.status === 401) {
                setStoredToken(null);
                setToken(null);
                setUser(null);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (token) {
            fetchMe();
        } else {
            setLoading(false);
        }
    }, [token, fetchMe]);

    useEffect(() => {
        const handleUnauthorized = () => {
            setStoredToken(null);
            setToken(null);
            setUser(null);
        };

        window.addEventListener("EventSphere:unauthorized", handleUnauthorized);
        return () =>
            window.removeEventListener("EventSphere:unauthorized", handleUnauthorized);
    }, []);

    const login = useCallback(async (email, password) => {
        const response = await http.post("/auth/login", { email, password });
        setStoredToken(response.token);
        setToken(response.token);
        setUser(response.user);
        return response.user;
    }, []);

    const register = useCallback(async (payload) => {
        return http.post("/auth/register", payload);
    }, []);

    const logout = useCallback(async () => {
        try {
            if (getStoredToken()) {
                await http.post("/auth/logout");
            }
        } catch {
            // Always clear local state even if the network call fails.
        } finally {
            setStoredToken(null);
            setToken(null);
            setUser(null);
        }
    }, []);

    const refreshUser = useCallback(async () => {
        await fetchMe();
    }, [fetchMe]);

    const value = useMemo(
        () => ({
            user,
            token,
            loading,
            isAuthenticated: Boolean(token && user),
            role: user?.role || null,
            login,
            register,
            logout,
            refreshUser
        }),
        [user, token, loading, login, register, logout, refreshUser]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside an AuthProvider.");
    }

    return context;
};
