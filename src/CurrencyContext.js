import React, { createContext, useContext, useEffect, useState } from "react";

import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebaseConfig";

const CurrencyContext = createContext(null);

export const SUPPORTED_CURRENCIES = ["CAD", "USD", "GBP", "EUR", "HKD", "TWD"];

// Get the latest exchange rate from CAD.
export async function getCurrencyRate(currency) {
  if (currency === "CAD") {
    return 1;
  }

  const response = await fetch(
    `https://api.frankfurter.dev/v2/rate/CAD/${currency}`,
  );

  if (!response.ok) {
    throw new Error("Exchange rate unavailable");
  }

  const data = await response.json();

  if (!Number.isFinite(data.rate) || data.rate <= 0) {
    throw new Error("Invalid exchange rate");
  }

  return data.rate;
}

export function CurrencyProvider({ children }) {
  const [userId, setUserId] = useState(null);
  const [defaultCurrency, setDefaultCurrency] = useState("CAD");
  const [exchangeRate, setExchangeRate] = useState(1);
  const [currencyLoading, setCurrencyLoading] = useState(true);
  const [currencyError, setCurrencyError] = useState(null);

  // Listen for account changes.
  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      setDefaultCurrency("CAD");
      setExchangeRate(1);
      setCurrencyError(null);
      setCurrencyLoading(Boolean(user));
      setUserId(user?.uid ?? null);
    });
  }, []);

  // Listen for currency preference changes.
  useEffect(() => {
    if (!userId) return;

    let active = true;
    let requestId = 0;

    const unsubscribe = onSnapshot(
      doc(db, "users", userId),
      async (snapshot) => {
        const currentRequest = ++requestId;
        const data = snapshot.data();

        const currency = SUPPORTED_CURRENCIES.includes(data?.defaultCurrency)
          ? data.defaultCurrency
          : "CAD";

        setCurrencyLoading(true);
        setCurrencyError(null);

        try {
          const rate = await getCurrencyRate(currency);

          if (!active || currentRequest !== requestId) {
            return;
          }

          setDefaultCurrency(currency);
          setExchangeRate(rate);
        } catch (error) {
          if (!active || currentRequest !== requestId) {
            return;
          }

          console.error("Currency conversion error:", error);
          setCurrencyError("Exchange rate unavailable");
        } finally {
          if (active && currentRequest === requestId) {
            setCurrencyLoading(false);
          }
        }
      },
      (error) => {
        requestId++;
        console.error("Currency preference error:", error);
        setCurrencyError("Unable to load currency preference");
        setCurrencyLoading(false);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [userId]);

  // Convert a CAD amount to the preferred currency.
  function convertFromCad(amount) {
    if (amount == null || !Number.isFinite(Number(amount))) {
      return null;
    }

    return Number(amount) * exchangeRate;
  }

  // Convert the preferred currency back to CAD.
  function convertToCad(amount) {
    if (amount == null || !Number.isFinite(Number(amount))) {
      return null;
    }

    return Number(amount) / exchangeRate;
  }

  // Format an amount using the preferred currency.
  function formatCurrency(amount) {
    if (amount == null || !Number.isFinite(Number(amount))) {
      return "Unavailable";
    }

    return `${Number(amount).toFixed(2)} ${defaultCurrency}`;
  }

  // Convert and format a CAD amount.
  function formatFromCad(amount) {
    return formatCurrency(convertFromCad(amount));
  }

  return (
    <CurrencyContext.Provider
      value={{
        defaultCurrency,
        exchangeRate,
        currencyLoading,
        currencyError,
        convertFromCad,
        convertToCad,
        formatCurrency,
        formatFromCad,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);

  if (!context) {
    throw new Error("useCurrency must be used within CurrencyProvider");
  }

  return context;
}
