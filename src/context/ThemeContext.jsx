import React, { createContext, useContext, useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DARK_THEME, LIGHT_THEME } from "../theme/colors";

const ThemeContext = createContext(null);

export const ThemeProvider = ({ children }) => {
  const systemScheme = useColorScheme();
  const [theme, setThemeState] = useState("system");

  useEffect(() => {
    AsyncStorage.getItem("theme")
      .then((saved) => {
        if (saved === "light" || saved === "dark" || saved === "system") {
          setThemeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setTheme = async (nextTheme) => {
    setThemeState(nextTheme);
    if (nextTheme === "system") {
      await AsyncStorage.removeItem("theme").catch(() => {});
    } else {
      await AsyncStorage.setItem("theme", nextTheme).catch(() => {});
    }
  };

  const resolvedMode =
    theme === "system" ? (systemScheme === "light" ? "light" : "dark") : theme;
  const colors = resolvedMode === "light" ? LIGHT_THEME : DARK_THEME;

  return (
    <ThemeContext.Provider value={{ theme, resolvedMode, colors, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
