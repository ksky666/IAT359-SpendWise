import React from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors } from "../theme";

const ui = {
  text: colors.primary,
  muted: "#73796B",
  expenseBackground: "#EAF0DE",
};

// Support both Firestore Timestamp and string dates.
function getExpenseDate(date) {
  if (date?.toDate) {
    return date.toDate();
  }

  return new Date(date);
}

function formatExpenseDate(date) {
  if (typeof date === "string") {
    return date.slice(0, 10);
  }

  const parsedDate = getExpenseDate(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function AllExpensesContent({ navigation, expenses = [] }) {
  // Sort expenses from newest to oldest.
  const sortedExpenses = [...expenses].sort(
    (a, b) =>
      getExpenseDate(b.date).getTime() - getExpenseDate(a.date).getTime(),
  );

  function renderExpense({ item: expense }) {
    const expenseName = expense.expenseName ?? expense.name;

    return (
      <Pressable
        style={styles.expenseCard}
        onPress={() =>
          navigation.navigate("ExpenseDetails", {
            expenseId: expense.id,
          })
        }
        accessibilityRole="button"
        accessibilityLabel={`View expense: ${expenseName}`}
      >
        <View style={styles.expenseIcon}>
          <Ionicons name="receipt-outline" size={26} color={colors.primary} />
        </View>

        <View style={styles.expenseDetails}>
          <Text style={styles.expenseName}>{expenseName}</Text>

          <Text style={styles.expenseDate}>
            {formatExpenseDate(expense.date)}
          </Text>
        </View>

        <View style={styles.expenseAmounts}>
          <Text style={styles.expenseAmount}>
            {Number(expense.amount).toFixed(2)} {expense.currency}
          </Text>

          {expense.currency !== "CAD" && Number.isFinite(expense.amountCad) && (
            <Text style={styles.convertedAmount}>
              ≈ {expense.amountCad.toFixed(2)} CAD
            </Text>
          )}
        </View>
      </Pressable>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={26} color={colors.primary} />
          </Pressable>

          <Text style={styles.title}>All Expenses</Text>
        </View>

        {/* Total number of expenses */}
        <Text style={styles.expenseCount}>
          {sortedExpenses.length}{" "}
          {sortedExpenses.length === 1 ? "expense" : "expenses"}
        </Text>

        {/* Expense list */}
        <FlatList
          data={sortedExpenses}
          renderItem={renderExpense}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No expenses yet.</Text>
          }
        />
      </View>
    </SafeAreaView>
  );
}

export default function AllExpensesScreen(props) {
  return (
    <SafeAreaProvider>
      <AllExpensesContent {...props} />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    width: "100%",
    maxWidth: 540,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 38,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    gap: 16,
  },
  title: {
    color: ui.text,
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.8,
  },
  expenseCount: {
    color: ui.muted,
    fontSize: 15,
    marginBottom: 16,
  },
  listContent: {
    paddingBottom: 24,
  },
  expenseCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: ui.expenseBackground,
    borderRadius: 17,
    paddingHorizontal: 12,
    paddingVertical: 15,
    marginBottom: 12,
  },
  expenseIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  expenseDetails: {
    flex: 1,
    marginRight: 8,
  },
  expenseName: {
    color: ui.text,
    fontSize: 16,
    fontWeight: "700",
  },
  expenseDate: {
    color: ui.muted,
    fontSize: 13,
    marginTop: 4,
  },
  expenseAmounts: {
    alignItems: "flex-end",
    flexShrink: 1,
  },
  expenseAmount: {
    color: ui.text,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "right",
  },
  convertedAmount: {
    color: ui.muted,
    fontSize: 13,
    marginTop: 4,
    textAlign: "right",
  },
  emptyText: {
    color: ui.muted,
    fontSize: 15,
    textAlign: "center",
    marginTop: 40,
  },
});
