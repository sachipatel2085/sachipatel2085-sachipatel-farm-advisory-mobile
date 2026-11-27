import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api, { setUnauthorizedHandler } from "../api/axios";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(async () => {
    await SecureStore.deleteItemAsync("token");
    await AsyncStorage.removeItem("user");
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const refreshUser = useCallback(async () => {
    try {
      const currentToken = await SecureStore.getItemAsync("token");
      if (!currentToken) {
        setToken(null);
        setUser(null);
        setLoading(false);
        return;
      }

      setToken(currentToken);
      const cached = await AsyncStorage.getItem("user");
      if (cached) {
        try {
          setUser(JSON.parse(cached));
        } catch (_) {}
      }

      const res = await api.get("/auth/me");
      setUser(res.data);
      await AsyncStorage.setItem("user", JSON.stringify(res.data));
    } catch (err) {
      if (err.response?.status === 401) {
        await logout();
      }
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (newToken, newUser = null) => {
    if (newToken) {
      await SecureStore.setItemAsync("token", newToken);
      setToken(newToken);
    }
    if (newUser && typeof newUser === "object") {
      await AsyncStorage.setItem("user", JSON.stringify(newUser));
      setUser(newUser);
    }
    await refreshUser();
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        role: user?.role || "farmer",
        isAdmin: user?.role === "admin" || user?.role === "moderator",
        loading,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
