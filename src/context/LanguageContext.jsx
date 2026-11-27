import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import en from "../locales/en";
import hi from "../locales/hi";
import gu from "../locales/gu";
import mr from "../locales/mr";

const dictionaries = { en, hi, gu, mr };

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English", nativeName: "English" },
  { code: "hi", label: "Hindi", nativeName: "हिंदी" },
  { code: "gu", label: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "mr", label: "Marathi", nativeName: "मराठी" },
];

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState("en");

  useEffect(() => {
    AsyncStorage.getItem("farm_language")
      .then((saved) => {
        if (saved && dictionaries[saved]) {
          setLanguageState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setLanguage = async (langCode) => {
    if (dictionaries[langCode]) {
      setLanguageState(langCode);
      await AsyncStorage.setItem("farm_language", langCode).catch(() => {});
    }
  };

  const t = (keyPath, fallback = "") => {
    if (!keyPath) return fallback;
    const parts = keyPath.split(".");

    let cur = dictionaries[language];
    for (const p of parts) {
      if (cur && cur[p] !== undefined) cur = cur[p];
      else {
        cur = null;
        break;
      }
    }
    if (typeof cur === "string") return cur;

    let enCur = dictionaries.en;
    for (const p of parts) {
      if (enCur && enCur[p] !== undefined) enCur = enCur[p];
      else {
        enCur = null;
        break;
      }
    }
    if (typeof enCur === "string") return enCur;

    return fallback || parts[parts.length - 1];
  };

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage, t, languages: SUPPORTED_LANGUAGES }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
