import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors } from "./theme";

const ui = {
  text: colors.primary,
  muted: "#73796B",
  border: "#DDE3D5",
};

// Shared category icons and colours
export const categoryStyles = {
  Shopping: {
    icon: "bag-handle-outline",
    background: "#EDE5F4",
    color: "#9875B4",
  },
  Travel: {
    icon: "airplane-outline",
    background: "#E3EAF5",
    color: "#567DB6",
  },
  Entertainment: {
    icon: "musical-notes-outline",
    background: "#F3E2E7",
    color: "#B56F89",
  },
  "Food & Drinks": {
    icon: "restaurant-outline",
    background: "#F1E9DA",
    color: "#B48B50",
  },
  Hobby: {
    icon: "game-controller-outline",
    background: "#E0EBDF",
    color: "#43836B",
  },
  Other: {
    icon: "ellipsis-horizontal",
    background: "#E8E9E4",
    color: "#73796B",
  },
};

// Support Firestore Timestamp and string dates
export function getExpenseDate(date) {
  if (date?.toDate) {
    return date.toDate();
  }

  if (typeof date === "string") {
    const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (match) {
      const [, year, month, day] = match;

      return new Date(Number(year), Number(month) - 1, Number(day));
    }
  }

  if (!date) {
    return new Date(NaN);
  }

  return new Date(date);
}

// Convert date to YYYY-MM-DD
export function getDateKey(date) {
  const parsedDate = getExpenseDate(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Format date section header
export function formatExpenseDate(date) {
  const parsedDate = getExpenseDate(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Unknown date";
  }

  return parsedDate.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// Shared date section title
export function ExpenseDateHeader({ date }) {
  return <Text style={styles.dateHeader}>{formatExpenseDate(date)}</Text>;
}

// Reusable expense row
export default function ExpenseRow({ expense, onPress }) {
  const expenseName = expense.expenseName ?? expense.name ?? "Expense";

  const category = expense.category || "Other";

  const categoryStyle = categoryStyles[category] ?? categoryStyles.Other;

  return (
    <Pressable
      style={({ pressed }) => [styles.expenseCard, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View expense: ${expenseName}`}
    >
      {/* Category icon */}
      <View
        style={[
          styles.expenseIcon,
          {
            backgroundColor: categoryStyle.background,
          },
        ]}
      >
        <Ionicons
          name={categoryStyle.icon}
          size={27}
          color={categoryStyle.color}
        />
      </View>

      {/* Expense name and category */}
      <View style={styles.expenseDetails}>
        <Text style={styles.expenseName} numberOfLines={1}>
          {expenseName}
        </Text>

        <Text style={styles.expenseCategory} numberOfLines={1}>
          {category}
        </Text>
      </View>

      {/* Expense amount */}
      <View style={styles.expenseAmounts}>
        <Text style={styles.expenseAmount}>
          {expense.currency === "CAD"
            ? `$${Number(expense.amount).toFixed(2)}`
            : `${Number(expense.amount).toFixed(2)} ${expense.currency}`}
        </Text>

        {expense.currency !== "CAD" && Number.isFinite(expense.amountCad) && (
          <Text style={styles.convertedAmount}>
            ≈ {expense.amountCad.toFixed(2)} CAD
          </Text>
        )}
      </View>

      {/* Navigation arrow */}
      <Ionicons
        name="chevron-forward"
        size={18}
        color={ui.muted}
        style={styles.expenseArrow}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dateHeader: {
    color: ui.muted,
    fontSize: 15,
    fontWeight: "600",
    marginTop: 18,
    marginBottom: 4,
  },

  expenseCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: ui.border,
  },

  expenseIcon: {
    width: 52,
    height: 52,
    borderRadius: 15,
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
    fontSize: 17,
    fontWeight: "700",
  },

  expenseCategory: {
    color: ui.muted,
    fontSize: 14,
    marginTop: 5,
  },

  expenseAmounts: {
    alignItems: "flex-end",
    flexShrink: 1,
  },

  expenseAmount: {
    color: ui.text,
    fontSize: 17,
    fontWeight: "600",
    textAlign: "right",
  },

  convertedAmount: {
    color: ui.muted,
    fontSize: 12,
    marginTop: 4,
    textAlign: "right",
  },

  expenseArrow: {
    marginLeft: 10,
  },

  pressed: {
    opacity: 0.65,
  },
});
