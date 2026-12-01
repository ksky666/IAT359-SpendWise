import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "./firebaseConfig";

// Create an expense in the top-level expenses collection.
export async function createExpense(expense) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("You must sign in before saving an expense.");
  }

  const expenseRef = await addDoc(collection(db, "expenses"), {
    userId: user.uid,
    name: expense.name,
    store: expense.store ?? "",
    category: expense.category,
    amount: expense.amount,
    currency: expense.currency,
    date: expense.date,
    note: expense.note ?? "",

    // Save receipt photo URI
    receiptUri: expense.receiptUri ?? null,

    amountCad:
      expense.amountCad ?? (expense.currency === "CAD" ? expense.amount : null),
    exchangeRate: expense.exchangeRate ?? null,
    exchangeRateDate: expense.exchangeRateDate ?? null,
    createdAt: serverTimestamp(),
  });

  return expenseRef.id;
}

// Subscribe to expenses belonging to the signed-in user.
export function subscribeToExpenses(userId, onExpenses, onError) {
  const expensesQuery = query(
    collection(db, "expenses"),
    where("userId", "==", userId),
    orderBy("createdAt", "desc"),
  );

  return onSnapshot(
    expensesQuery,
    (snapshot) => {
      const expenses = snapshot.docs.map((document) => ({
        ...document.data(),
        id: document.id,
      }));

      onExpenses(expenses);
    },
    onError,
  );
}

// Get a reference to an expense document.
function getExpenseRef(expenseId) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("You must sign in to manage expenses.");
  }

  return doc(db, "expenses", expenseId);
}

// Update an existing expense.
export async function updateExpense(expenseId, expense) {
  await updateDoc(getExpenseRef(expenseId), {
    name: expense.name,
    store: expense.store ?? "",
    category: expense.category,
    amount: expense.amount,
    currency: expense.currency,
    date: expense.date,
    note: expense.note ?? "",

    // Update receipt photo URI
    receiptUri: expense.receiptUri ?? null,

    amountCad:
      expense.amountCad ?? (expense.currency === "CAD" ? expense.amount : null),
    exchangeRate: expense.exchangeRate ?? null,
    exchangeRateDate: expense.exchangeRateDate ?? null,
    updatedAt: serverTimestamp(),
  });
}

// Delete an existing expense.
export async function deleteExpense(expenseId) {
  await deleteDoc(getExpenseRef(expenseId));
}
