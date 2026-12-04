import React, { createContext, useContext } from "react";
import { LIGHT_THEME } from "../theme/colors";

const ThemeContext = createContext(null);

export const ThemeProvider = ({ children }) => {
  const value = {
    theme: "light",
    resolvedMode: "light",
    colors: LIGHT_THEME,
    setTheme: () => {},
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
