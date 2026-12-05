import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View, Image, Modal } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "./ThemeContext";
import { useCurrency } from "./CurrencyContext";

// Theme-based UI colors
function createUI(colors, isDark) {
  return {
    text: colors.primary,
    muted: isDark ? "#AAB8AC" : "#73796B",
    border: isDark ? "#35483D" : "#DDE3D5",
    receiptBackground: isDark ? "#293D32" : "#EAE8E1",
  };
}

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
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Format date section header
export function formatExpenseDate(date) {
  const dateKey = getDateKey(date);

  if (!dateKey) {
    return "Unknown date";
  }

  const [year, month, day] = dateKey.split("-").map(Number);

  return `${MONTH_NAMES[month - 1]} ${day}, ${year}`;
}

// Shared date section title
export function ExpenseDateHeader({ date }) {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);

  return <Text style={styles.dateHeader}>{formatExpenseDate(date)}</Text>;
}

export default function ExpenseRow({ expense, onPress, showReceipt = false }) {
  const { colors, isDark } = useTheme();

  const { defaultCurrency, formatFromCad, currencyLoading, currencyError } =
    useCurrency();

  const amountCad =
    expense.currency === "CAD" ? expense.amount : expense.amountCad;

  const showConvertedAmount =
    !currencyLoading &&
    !currencyError &&
    expense.currency !== defaultCurrency &&
    Number.isFinite(amountCad);

  const ui = createUI(colors, isDark);
  const styles = createStyles(colors, isDark);

  const [receiptVisible, setReceiptVisible] = useState(false);
  const [failedUri, setFailedUri] = useState(null);

  const expenseName = expense.expenseName ?? expense.name ?? "Expense";

  const category = expense.category || "Other";

  const categoryStyle = categoryStyles[category] ?? categoryStyles.Other;

  const hasReceipt =
    showReceipt &&
    Boolean(expense.receiptUri) &&
    failedUri !== expense.receiptUri;

  return (
    <View style={styles.expenseContainer}>
      {/* Expense information */}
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

          {showConvertedAmount && (
            <Text style={styles.convertedAmount}>
              ≈ {formatFromCad(amountCad)}
            </Text>
          )}
        </View>

        <Ionicons
          name="chevron-forward"
          size={18}
          color={ui.muted}
          style={styles.expenseArrow}
        />
      </Pressable>

      {/* Receipt thumbnail */}
      {hasReceipt && (
        <Pressable
          style={styles.receiptRow}
          onPress={() => setReceiptVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="View receipt photo"
        >
          <Image
            source={{ uri: expense.receiptUri }}
            style={styles.receiptThumbnail}
            resizeMode="cover"
            onError={() => setFailedUri(expense.receiptUri)}
          />

          <View style={styles.receiptInfo}>
            <Text style={styles.receiptTitle}>View receipt</Text>

            <Text style={styles.receiptSubtitle}>Tap to enlarge</Text>
          </View>

          <Ionicons name="expand-outline" size={20} color={ui.muted} />
        </Pressable>
      )}

      {/* Full-size receipt preview */}
      <Modal
        visible={receiptVisible && hasReceipt}
        transparent
        animationType="fade"
        onRequestClose={() => setReceiptVisible(false)}
      >
        <View style={styles.receiptOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setReceiptVisible(false)}
            accessibilityLabel="Close receipt preview"
          />

          <View style={styles.receiptModal}>
            <View style={styles.receiptModalHeader}>
              <Text style={styles.receiptModalTitle}>Receipt</Text>

              <Pressable
                onPress={() => setReceiptVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close"
                hitSlop={10}
              >
                <Ionicons name="close" size={28} color="#FFFFFF" />
              </Pressable>
            </View>

            <Image
              source={{ uri: expense.receiptUri }}
              style={styles.fullReceiptImage}
              resizeMode="contain"
            />

            <Text style={styles.receiptModalName}>{expenseName}</Text>

            <Text style={styles.receiptModalDate}>
              {formatExpenseDate(expense.date)}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Create styles based on the current appearance
function createStyles(colors, isDark) {
  const ui = createUI(colors, isDark);

  return StyleSheet.create({
    dateHeader: {
      color: ui.muted,
      fontSize: 15,
      fontWeight: "600",
      marginTop: 18,
      marginBottom: 4,
    },

    expenseContainer: {
      borderBottomWidth: 1,
      borderBottomColor: ui.border,
    },

    expenseCard: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 18,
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

    receiptRow: {
      flexDirection: "row",
      alignItems: "center",
      marginLeft: 66,
      marginBottom: 18,
      gap: 12,
    },

    receiptThumbnail: {
      width: 72,
      height: 88,
      borderRadius: 10,
      backgroundColor: ui.receiptBackground,
    },

    receiptInfo: {
      flex: 1,
    },

    receiptTitle: {
      color: colors.primary,
      fontSize: 14,
      fontWeight: "600",
    },

    receiptSubtitle: {
      color: ui.muted,
      fontSize: 12,
      marginTop: 4,
    },

    receiptOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.85)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },

    receiptModal: {
      width: "100%",
      maxWidth: 540,
    },

    receiptModalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 20,
    },

    receiptModalTitle: {
      color: "#FFFFFF",
      fontSize: 22,
      fontWeight: "700",
    },

    fullReceiptImage: {
      width: "100%",
      height: 420,
      borderRadius: 12,
    },

    receiptModalName: {
      color: "#FFFFFF",
      fontSize: 18,
      fontWeight: "600",
      textAlign: "center",
      marginTop: 20,
    },

    receiptModalDate: {
      color: "#CCCCCC",
      fontSize: 14,
      textAlign: "center",
      marginTop: 6,
    },
  });
}
