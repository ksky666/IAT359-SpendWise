import React, { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Modal,
} from "react-native";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../ThemeContext";
import { useCurrency } from "../CurrencyContext";

import ExpenseRow, { ExpenseDateHeader, getDateKey } from "../ExpenseRow";

// Theme-based UI colors
function createUI(colors, isDark) {
  return {
    text: colors.primary,
    muted: isDark ? "#AAB8AC" : "#73796B",
    expenseBackground: isDark ? "#293D32" : "#EAF0DE",
    ringBackground: isDark ? "#405548" : "#CEDDB5",
  };
}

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

function CircularProgress({ percentage }) {
  const { colors, isDark } = useTheme();
  const ui = createUI(colors, isDark);
  const styles = createStyles(colors, isDark);

  const size = 132;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(percentage, 100));

  return (
    <View
      style={styles.ring}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Monthly budget spent"
      accessibilityValue={{
        min: 0,
        max: 100,
        now: progress,
        text: `${percentage.toFixed(0)} percent spent`,
      }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ui.ringBackground}
          strokeWidth={strokeWidth}
          fill="none"
        />

        {progress > 0 && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={colors.secondary}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - progress / 100)}
            strokeLinecap="round"
            rotation={-90}
            origin={`${size / 2}, ${size / 2}`}
          />
        )}
      </Svg>

      <View style={styles.ringLabel}>
        <Text style={styles.percentage}>{percentage.toFixed(0)}%</Text>
      </View>
    </View>
  );
}

function HomeContent({ navigation, expenses = [] }) {
  const { colors, isDark } = useTheme();
  const {
    defaultCurrency,
    convertFromCad,
    formatFromCad,
    currencyLoading,
    currencyError,
  } = useCurrency();
  const styles = createStyles(colors, isDark);

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const today = new Date();

    return {
      year: today.getFullYear(),
      month: today.getMonth() + 1,
    };
  });

  const [pickerYear, setPickerYear] = useState(null);

  const monthLabel = `${MONTH_NAMES[selectedMonth.month - 1]} ${selectedMonth.year}`;

  const monthKey = `${selectedMonth.year}-${String(selectedMonth.month).padStart(2, "0")}`;

  // Filter expenses by selected month
  const monthlyExpenses = expenses.filter(
    (expense) => getDateKey(expense.date).slice(0, 7) === monthKey,
  );

  // Sort expenses from newest to oldest
  const recentExpenses = [...monthlyExpenses]
    .sort((a, b) => getDateKey(b.date).localeCompare(getDateKey(a.date)))
    .slice(0, 3);

  const [monthlyBudget, setMonthlyBudget] = useState(0);

  const user = auth.currentUser;

  const userName =
    user?.displayName?.trim() || user?.email?.split("@")[0] || "there";

  // Load monthly budget from Firestore
  useEffect(() => {
    const userId = auth.currentUser?.uid;

    if (!userId) return;

    const userRef = doc(db, "users", userId);

    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();

          setMonthlyBudget(Number(data.monthlyBudget) || 0);
        }
      },
      (error) => {
        console.error("Failed to load monthly budget:", error);
      },
    );

    return () => unsubscribe();
  }, []);

  const totalSpent =
    monthlyExpenses.reduce((total, expense) => {
      const amountCad =
        expense.currency === "CAD" ? expense.amount : expense.amountCad;

      return Number.isFinite(amountCad)
        ? total + Math.round(amountCad * 100)
        : total;
    }, 0) / 100;

  const remaining = monthlyBudget - totalSpent;
  const currencyReady = !currencyLoading && !currencyError;

  function displayAmount(amount) {
    if (currencyLoading) return "Loading...";
    if (currencyError) return "Unavailable";

    return formatFromCad(amount);
  }

  const spendingPercentage =
    monthlyBudget > 0 ? (totalSpent / monthlyBudget) * 100 : 0;

  const progress = Math.max(0, Math.min(spendingPercentage, 100));

  function openScreen(route) {
    if (navigation?.navigate) {
      navigation.navigate(route);
      return;
    }

    Alert.alert(
      "Navigation placeholder",
      `Connect this button to your ${route} screen.`,
    );
  }

  function openMonthPicker() {
    setPickerYear(selectedMonth.year);
  }

  function selectMonth(month) {
    setSelectedMonth({ year: pickerYear, month });
    setPickerYear(null);
  }

  const budgetMessage =
    remaining < 0
      ? "You've exceeded your monthly budget limit. Keep an eye on your spending!"
      : remaining === 0
        ? "You've reached your monthly budget limit. Keep an eye on your spending!"
        : "You're approaching your monthly budget limit. Keep an eye on your spending!";

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.greeting}>Hi, {userName}!</Text>

          <Pressable
            onPress={openMonthPicker}
            style={styles.monthButton}
            accessibilityRole="button"
            accessibilityLabel={`Select month, ${monthLabel}`}
            hitSlop={8}
          >
            <Text style={styles.month}>{monthLabel}</Text>

            <Ionicons name="chevron-down" size={19} color={colors.primary} />
          </Pressable>
        </View>

        <View style={styles.budgetCard}>
          <View style={styles.budgetTop}>
            <View style={styles.budgetDetails}>
              <Text style={styles.cardLabel}>Monthly Budget</Text>

              <Text style={styles.budgetAmount}>
                {currencyReady
                  ? convertFromCad(monthlyBudget).toFixed(2)
                  : currencyLoading
                    ? "Loading..."
                    : "Unavailable"}

                {currencyReady && (
                  <Text style={styles.budgetCurrency}> {defaultCurrency}</Text>
                )}
              </Text>
            </View>

            <CircularProgress percentage={spendingPercentage} />
          </View>

          <View style={styles.progressBackground}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>

          <View style={styles.budgetRow}>
            <Text style={styles.budgetCaption}>
              {displayAmount(totalSpent)} spent
            </Text>

            <Text style={styles.budgetCaption}>
              {displayAmount(Math.abs(remaining))}{" "}
              {remaining < 0 ? "over" : "left"}
            </Text>
          </View>

          {spendingPercentage >= 70 && (
            <View style={styles.warningRow}>
              <Ionicons
                name="notifications-outline"
                size={29}
                color={colors.primary}
              />

              <Text style={styles.warningText}>{budgetMessage}</Text>
            </View>
          )}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Expenses</Text>

          <Pressable
            onPress={() => openScreen("AllExpenses")}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.seeAll}>See All</Text>
          </Pressable>
        </View>

        {/* Recent expense list */}
        {recentExpenses.length === 0 ? (
          <Text style={styles.expenseDate}>No expenses yet.</Text>
        ) : (
          recentExpenses.map((expense, index) => {
            const currentDate = getDateKey(expense.date);

            const previousDate =
              index > 0 ? getDateKey(recentExpenses[index - 1].date) : null;

            const showDateHeader = index === 0 || currentDate !== previousDate;

            return (
              <View key={expense.id}>
                {/* Show date only once for each group */}
                {showDateHeader && <ExpenseDateHeader date={expense.date} />}

                <ExpenseRow
                  expense={expense}
                  onPress={() =>
                    navigation.navigate("ExpenseDetails", {
                      expenseId: expense.id,
                    })
                  }
                />
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Month picker */}
      <Modal
        visible={pickerYear !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerYear(null)}
      >
        <View style={styles.monthPickerOverlay}>
          <View style={styles.monthPickerCard} accessibilityViewIsModal>
            <Text style={styles.monthPickerTitle}>Select month</Text>

            <View style={styles.monthPickerYearRow}>
              <Pressable
                style={styles.monthPickerArrow}
                onPress={() => setPickerYear((year) => year - 1)}
                accessibilityRole="button"
                accessibilityLabel="Previous year"
              >
                <Ionicons
                  name="chevron-back"
                  size={22}
                  color={colors.primary}
                />
              </Pressable>

              <Text style={styles.monthPickerTitle}>{pickerYear}</Text>

              <Pressable
                style={styles.monthPickerArrow}
                onPress={() => setPickerYear((year) => year + 1)}
                accessibilityRole="button"
                accessibilityLabel="Next year"
              >
                <Ionicons
                  name="chevron-forward"
                  size={22}
                  color={colors.primary}
                />
              </Pressable>
            </View>

            <View style={styles.monthPickerGrid}>
              {MONTH_NAMES.map((name, index) => {
                const month = index + 1;

                const selected =
                  selectedMonth.year === pickerYear &&
                  selectedMonth.month === month;

                return (
                  <Pressable
                    key={name}
                    onPress={() => selectMonth(month)}
                    style={[
                      styles.monthPickerOption,
                      selected && styles.monthPickerSelected,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${name} ${pickerYear}`}
                    accessibilityState={{ selected }}
                  >
                    <Text style={styles.monthPickerText}>
                      {name.slice(0, 3)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={styles.monthPickerCancel}
              onPress={() => setPickerYear(null)}
              accessibilityRole="button"
            >
              <Text style={styles.monthPickerText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function HomeScreen(props) {
  return (
    <SafeAreaProvider>
      <HomeContent {...props} />
    </SafeAreaProvider>
  );
}

// Create styles based on the current appearance
function createStyles(colors, isDark) {
  const ui = createUI(colors, isDark);

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },

    scroll: {
      flex: 1,
    },

    content: {
      width: "100%",
      maxWidth: 540,
      alignSelf: "center",
      paddingHorizontal: 24,
      paddingTop: 38,
      paddingBottom: 24,
    },

    header: {
      marginBottom: 28,
    },

    greeting: {
      color: ui.text,
      fontSize: 32,
      fontWeight: "800",
      letterSpacing: -1,
    },

    monthButton: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      marginTop: 10,
      minHeight: 32,
    },

    month: {
      color: ui.text,
      fontSize: 19,
      marginRight: 10,
    },

    budgetCard: {
      backgroundColor: colors.sage,
      borderRadius: 18,
      padding: 20,
      marginBottom: 30,
    },

    budgetTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 27,
    },

    budgetDetails: {
      flex: 1,
      paddingTop: 6,
      paddingRight: 8,
    },

    cardLabel: {
      color: ui.text,
      fontSize: 17,
      fontWeight: "700",
    },

    budgetAmount: {
      color: ui.text,
      fontSize: 30,
      fontWeight: "800",
      marginTop: 12,
      letterSpacing: -0.8,
    },

    budgetCurrency: {
      fontSize: 21,
      fontWeight: "700",
      letterSpacing: 0,
    },

    ring: {
      width: 132,
      height: 132,
      position: "relative",
      flexShrink: 0,
    },

    ringLabel: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: "center",
      justifyContent: "center",
    },

    percentage: {
      color: ui.text,
      fontSize: 29,
      fontWeight: "800",
    },

    progressBackground: {
      height: 12,
      backgroundColor: isDark ? "#405548" : colors.white,
      borderRadius: 6,
      overflow: "hidden",
    },

    progressFill: {
      height: "100%",
      backgroundColor: colors.secondary,
      borderRadius: 6,
    },

    budgetRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      flexWrap: "wrap",
      marginTop: 12,
    },

    budgetCaption: {
      color: ui.text,
      fontSize: 16,
      fontWeight: "600",
    },

    warningRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 25,
      paddingHorizontal: 2,
    },

    warningText: {
      flex: 1,
      color: ui.text,
      fontSize: 15,
      fontWeight: "500",
      lineHeight: 22,
      marginLeft: 17,
    },

    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 0,
    },

    sectionTitle: {
      flex: 1,
      color: ui.text,
      fontSize: 21,
      fontWeight: "800",
      marginRight: 12,
      letterSpacing: -0.5,
    },

    seeAll: {
      color: ui.text,
      fontSize: 17,
      fontWeight: "600",
    },

    expenseDate: {
      color: ui.muted,
      fontSize: 13,
      marginTop: 4,
    },

    monthPickerOverlay: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
      backgroundColor: "rgba(0, 0, 0, 0.35)",
    },

    monthPickerCard: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: colors.background,
      borderRadius: 20,
      padding: 20,
    },

    monthPickerTitle: {
      color: colors.primary,
      fontSize: 18,
      fontWeight: "700",
    },

    monthPickerYearRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginVertical: 12,
    },

    monthPickerArrow: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },

    monthPickerGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 8,
    },

    monthPickerOption: {
      width: "23%",
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ui.expenseBackground,
      borderRadius: 10,
    },

    monthPickerSelected: {
      backgroundColor: colors.sage,
      borderWidth: 2,
      borderColor: colors.secondary,
    },

    monthPickerText: {
      color: colors.primary,
      fontSize: 15,
      fontWeight: "600",
    },

    monthPickerCancel: {
      alignSelf: "flex-end",
      padding: 12,
      marginTop: 8,
    },
  });
}
