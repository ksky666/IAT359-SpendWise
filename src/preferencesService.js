import { doc, setDoc, getDoc } from "firebase/firestore";
import { db } from "./firebaseConfig";

// Save preferences to Firestore.
export async function savePreferencesToFirestore(uid, preferences) {
  if (!uid) throw new Error("User ID is required");

  const userRef = doc(db, "users", uid);

  await setDoc(
    userRef,
    {
      defaultCurrency: preferences.defaultCurrency,
      monthlyBudget: preferences.monthlyBudget,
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
  };
}
