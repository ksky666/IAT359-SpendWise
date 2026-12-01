import React, { createContext, useContext, useEffect, useState } from "react";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { lightColors, darkColors } from "./theme";

const ThemeContext = createContext(null);

const THEME_KEY = "@spendwise_appearance";

export function ThemeProvider({ children }) {
  const [themeMode, setThemeMode] = useState("light");

  // Load the saved appearance preference.
  useEffect(() => {
    async function loadTheme() {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_KEY);

        if (savedTheme === "dark" || savedTheme === "light") {
          setThemeMode(savedTheme);
        }
      } catch (error) {
        console.warn("Unable to load appearance:", error);
      }
    }

    loadTheme();
  }, []);

  // Update and save the appearance preference.
  async function changeTheme(mode) {
    if (mode !== "light" && mode !== "dark") return;

    await AsyncStorage.setItem(THEME_KEY, mode);
    setThemeMode(mode);
  }

  const isDark = themeMode === "dark";

  const colors = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        isDark,
        colors,
        changeTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// Access the current theme from any screen.
export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }

  return context;
}
