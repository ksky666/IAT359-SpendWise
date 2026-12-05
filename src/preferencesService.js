import { doc, setDoc, getDoc } from "firebase/firestore";
import { db } from "./firebaseConfig";
import { getCurrencyRate } from "./CurrencyContext";

// Convert a budget to the CAD base currency.
export async function convertBudgetToCad(amount, currency) {
  const budget = Number(amount);

  if (!Number.isFinite(budget) || budget < 0) {
    throw new Error("Invalid monthly budget");
  }

  if (budget === 0 || currency === "CAD") {
    return budget;
  }

  const rate = await getCurrencyRate(currency);

  return Number((budget / rate).toFixed(2));
}

// Save preferences to Firestore.
export async function savePreferencesToFirestore(uid, preferences) {
  if (!uid) throw new Error("User ID is required");

  const userRef = doc(db, "users", uid);

  const defaultCurrency = preferences.defaultCurrency ?? "CAD";

  const monthlyBudget = await convertBudgetToCad(
    preferences.monthlyBudget ?? 0,
    defaultCurrency,
  );

  await setDoc(
    userRef,
    {
      defaultCurrency,
      monthlyBudget,
      budgetBaseCurrency: "CAD",
      setupCompleted: true,
    },
    { merge: true },
  );
}

// Load preferences from Firestore.
export async function loadPreferencesFromFirestore(uid) {
  if (!uid) throw new Error("User ID is required");

  const userRef = doc(db, "users", uid);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  return {
    defaultCurrency: data.defaultCurrency ?? "CAD",
    monthlyBudget: data.monthlyBudget ?? 0,
    budgetBaseCurrency: data.budgetBaseCurrency ?? "CAD",
  };
}
